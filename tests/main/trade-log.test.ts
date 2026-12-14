import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TradeLogMonitor } from '../../src/main/trade-log';
import { parseClientLine } from '../../src/core/platform/client-log/line';
import { parseTradeRequest } from '../../src/core/platform/client-log/trade-line';
import { OfferBook } from '../../src/core/features/offers/book';
import { CampaignRewardHistory } from '../../src/core/features/campaign-reward-history';

let dir: string;
let file: string;
const request = '2026-12-13 00:31:08 23292281 3ef23181 [INFO Client 13712] @От кого Buyer: хочу купить у вас Шлем за 2 divine в лиге Тест (секция "Продажа"; позиция: 2 столбец, 3 ряд)';
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marketritual-trade-test-')); file = path.join(dir, 'Client.txt'); });
afterEach(() => { vi.restoreAllMocks(); fs.rmSync(dir, { recursive: true, force: true }); });

describe('trade log file integration (temporary fixtures only)', () => {
  it('opens no file when access is disabled', () => {
    const open = vi.spyOn(fs, 'openSync');
    const monitor = new TradeLogMonitor();
    monitor.configure(false, [file]); monitor.poll();
    expect(monitor.status).toBe('disabled');
    expect(open).not.toHaveBeenCalled();
  });
  it('feeds only new complete UTF-8 whispers into the offer queue', () => {
    fs.writeFileSync(file, request + '\n');
    const monitor = new TradeLogMonitor();
    monitor.configure(true, [file]);
    expect(monitor.poll()).toEqual([]);
    const bytes = Buffer.from(request.replace('00:31:08', '00:32:08') + '\r\n', 'utf8');
    // Deliberately split inside the two-byte Cyrillic character in the item name.
    const cut = bytes.indexOf(Buffer.from('Шлем')) + 1;
    fs.appendFileSync(file, bytes.subarray(0, cut));
    expect(monitor.poll()).toEqual([]);
    fs.appendFileSync(file, bytes.subarray(cut));
    const lines = monitor.poll();
    expect(lines).toHaveLength(1);
    const event = parseTradeRequest(parseClientLine(lines[0]!)!.message)!;
    const book = new OfferBook(); book.ingest(event, lines[0]!, 1000);
    expect(book.snapshot().active[0]).toMatchObject({ item: 'Шлем', section: 'Продажа', column: 2, row: 3 });
    expect(monitor.poll()).toEqual([]);
    monitor.configure(true, [file]);
    fs.appendFileSync(file, 'after unchanged settings\n');
    expect(monitor.poll()).toEqual(['after unchanged settings']);
  });
  it('survives rotation, truncation and disabling/re-enabling without replay', () => {
    fs.writeFileSync(file, 'old\n');
    const monitor = new TradeLogMonitor(); monitor.configure(true, [file]);
    fs.renameSync(file, path.join(dir, 'old.txt'));
    fs.writeFileSync(file, 'new file is bigger\n');
    expect(monitor.poll()).toEqual(['new file is bigger']);
    fs.writeFileSync(file, 'x\n');
    expect(monitor.poll()).toEqual(['x']);
    monitor.configure(false, [file]);
    fs.appendFileSync(file, 'ignored\n');
    monitor.configure(true, [file]);
    expect(monitor.poll()).toEqual([]);
    fs.appendFileSync(file, 'live\n');
    expect(monitor.poll()).toEqual(['live']);
  });
  it('waits for a missing log and starts at EOF when it appears', () => {
    const monitor = new TradeLogMonitor(); monitor.configure(true, [file]);
    expect(monitor.status).toBe('waiting');
    fs.writeFileSync(file, 'existing on appearance\n');
    expect(monitor.poll()).toEqual([]);
    expect(monitor.status).toBe('reading');
    fs.appendFileSync(file, 'new\n');
    expect(monitor.poll()).toEqual(['new']);
  });
});

it('reads bounded recent metadata separately without replaying old trade requests', () => {
  fs.writeFileSync(file, 'x'.repeat(300000) + '\nLeague: Standard\n');
  const monitor = new TradeLogMonitor(); monitor.configure(true, [file]);
  expect(monitor.recentLines()).toContain('League: Standard');
  expect(monitor.poll()).toEqual([]);
  monitor.configure(false, [file]); expect(monitor.recentLines()).toEqual([]);
});

it('restores old rewards for the same character across client sessions without replaying chat', async () => {
  const area = (pid: number, id: string) => `2026/12/14 01:04:05 2933343 2caa1679 [DEBUG Client ${pid}] Generating level 2 area "${id}" with seed 123`;
  const info = (pid: number, message: string) => `2026/12/14 01:04:06 2933344 2caa1679 [INFO Client ${pid}] ${message}`;
  const opening = '2026/12/14 01:05:00 ***** LOG FILE OPENING *****';
  fs.writeFileSync(file, [
    area(42, 'G1_2'),
    info(42, ': TestHero получили +10% к сопротивлению [Resistances|холоду].'),
    request,
    'debug filler\n'.repeat(25000),
    opening,
    info(84, 'Character TestHero has unknown build of path: None'),
    area(84, 'G3_7'),
    '',
  ].join('\n'));
  const monitor = new TradeLogMonitor();
  monitor.configure(true, [file]);
  const history = new CampaignRewardHistory();
  const scan = monitor.scanHistory(line => history.observe(line), new AbortController().signal);
  expect(scan).not.toBeNull();
  await scan;
  expect(history.currentArea(84)).toBe('g3_7');
  expect(history.received(84, 'beira')).toBe(true);
  expect(history.received(42, 'beira')).toBe(false);
  expect(monitor.poll()).toEqual([]);
  fs.appendFileSync(file, info(84, ': TestHero has received +30 Spirit.') + '\n');
  for (const line of monitor.poll()) history.observe(line);
  expect(history.received(84, 'ignagduk')).toBe(true);
  history.observe(info(84, 'Character OtherHero has unknown build of path: None'));
  expect(history.received(84, 'beira')).toBe(false);
  expect(history.received(84, 'ignagduk')).toBe(false);
  monitor.configure(false, [file]);
  expect(monitor.scanHistory(() => {}, new AbortController().signal)).toBeNull();
});
