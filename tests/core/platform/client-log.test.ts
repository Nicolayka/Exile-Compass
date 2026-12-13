import { describe, expect, it } from 'vitest';
import { parseClientLine } from '../../../src/core/platform/client-log/line';
import { LogTailer } from '../../../src/core/platform/client-log/tailer';

describe('parseClientLine', () => {
  it('разбирает подтверждённый формат строки Client.txt', () => {
    const line = parseClientLine(
      '2026-12-12 18:44:47 2511031 4915b749 [CRIT Client 1052] Failed to preload UI assets, UI::Core is not initialised yet.',
    );

    expect(line).not.toBeNull();
    expect(line?.date).toBe('2026-12-12');
    expect(line?.time).toBe('18:44:47');
    expect(line?.uptimeMs).toBe(2511031);
    expect(line?.marker).toBe('4915b749');
    expect(line?.level).toBe('CRIT');
    expect(line?.pid).toBe(1052);
    expect(line?.message).toContain('Failed to preload UI assets');
  });

  it('не считает строкой лога обычный текст', () => {
    expect(parseClientLine('продолжение предыдущей строки')).toBeNull();
  });
});

import { parseTradeRequest, looksLikeTradeRequest } from '../../../src/core/platform/client-log/trade-line';

const REAL_LINE =
  '2026-12-13 00:31:08 23292281 3ef23181 [INFO Client 13712] @От кого Покупатель: Здравствуйте, хочу купить у вас Прохладный Гремящий скипетр за 999 exalted в лиге Conquerors of Wraeclast (секция "~price 10 exalted"; позиция: 1 столбец, 1 ряд)';

describe('parseTradeRequest', () => {
  it('detects the request text independently of incoming chat prefix and nickname', () => {
    const english = 'Hi, I would like to buy your Iron Ring listed for 1.5 exalted in Standard (stash tab "Sale"; position: left 12, top 11)';
    for (const prefix of ['@От кого', '@From']) {
      expect(parseTradeRequest(`${prefix} <Guild> Покупатель: ${english}`)).toMatchObject({ buyer: 'Покупатель', item: 'Iron Ring', amount: 1.5, column: 12, row: 11, requestLanguage: 'en' });
      const russian = REAL_LINE.slice(REAL_LINE.indexOf('Здравствуйте'));
      expect(parseTradeRequest(`${prefix} EnglishName: ${russian}`)?.requestLanguage).toBe('ru');
      expect(looksLikeTradeRequest(`${prefix} Buyer: ${english}`)).toBe(true);
    }
  });
  it('handles English requests inside client log records', () => {
    const english = REAL_LINE.replace('@От кого Покупатель:', '@From Buyer:').replace(/Здравствуйте.*$/, 'Hi, I would like to buy your Iron Ring listed for 2 chaos in Standard (stash tab "Trade"; position: left 1, top 2)');
    expect(parseTradeRequest(english)).toMatchObject({ buyer: 'Buyer', section: 'Trade', requestLanguage: 'en', row: 2 });
  });
  it('ignores outgoing whispers, ordinary chat and malformed prices or coordinates', () => {
    const message = '@From Buyer: Hi, I would like to buy your Iron Ring listed for 2 chaos in Standard (stash tab "Trade"; position: left 1, top 2)';
    for (const bad of [message.replace('@From', '@To'), message.replace('@From', '@Кому'), message.replace('2 chaos', '0 chaos'), message.replace('left 1', 'left 0'), message.replace('top 2', 'top 1001'), message.replace('listed for', 'not priced at'), message + '\n/exit']) expect(parseTradeRequest(bad)).toBeNull();
    expect(parseTradeRequest('@From Buyer: Hello!')).toBeNull();
  });
  it('разбирает подтверждённую строку запроса целиком', () => {
    const event = parseTradeRequest(REAL_LINE);

    expect(event).not.toBeNull();
    expect(event?.buyer).toBe('Покупатель');
    expect(event?.item).toBe('Прохладный Гремящий скипетр');
    expect(event?.amount).toBe(999);
    expect(event?.currency).toBe('exalted');
    expect(event?.league).toBe('Conquerors of Wraeclast');
    expect(event?.section).toBe('~price 10 exalted');
    expect(event?.column).toBe(1);
    expect(event?.row).toBe(1);
  });

  it('различает координаты 12 столбца и 11 ряда', () => {
    const event = parseTradeRequest(REAL_LINE.replace('1 столбец, 1 ряд', '12 столбец, 11 ряд'));

    expect(event?.column).toBe(12);
    expect(event?.row).toBe(11);
  });

  it('не считает запросом строку подключения к каналу', () => {
    const join = '2026-12-13 00:15:42 22366015 3ef23181 [INFO Client 13712] : Вы присоединились к чату Торговли 1.';

    expect(looksLikeTradeRequest(join)).toBe(false);
    expect(parseTradeRequest(join)).toBeNull();
    expect(looksLikeTradeRequest(REAL_LINE)).toBe(true);
  });
});

describe('LogTailer', () => {
  function fakeLog(initial: string) {
    let content = initial;
    return {
      reader: {
        size: () => content.length,
        readRange: (from: number, to: number) => content.slice(from, to),
      },
      append: (text: string) => {
        content += text;
      },
      truncate: (text: string) => {
        content = text;
      },
    };
  }

  it('выдаёт только новые целые строки и дожидается незавершённую', () => {
    const log = fakeLog('alpha\r\nbeta');
    const tailer = new LogTailer(log.reader);

    expect(tailer.poll()).toEqual(['alpha']);
    log.append('\r\ngamma\r\n');
    expect(tailer.poll()).toEqual(['beta', 'gamma']);
    expect(tailer.poll()).toEqual([]);
  });

  it('сбрасывает позицию при пересоздании или ротации файла', () => {
    const log = fakeLog('one\r\ntwo\r\n');
    const tailer = new LogTailer(log.reader);
    tailer.poll();

    log.truncate('fresh\r\n');
    expect(tailer.poll()).toEqual(['fresh']);
  });

  it('выбрасывает переполнение буфера, но не останавливает чтение', () => {
    const log = fakeLog('x'.repeat(50));
    const tailer = new LogTailer(log.reader, { maxPendingBytes: 10 });

    expect(tailer.poll()).toEqual([]);
    log.append('y'.repeat(50));
    expect(tailer.poll()).toEqual([]);
    expect(tailer.dropped).toBeGreaterThan(0);

    log.append('\r\nafter\r\n');
    expect(tailer.poll()).toEqual(['after']);
  });
});


describe('byte-based tailing in a running client', () => {
  it('preserves Cyrillic characters split between reads and bounds the work per poll', () => {
    const content = Buffer.from('Привет\r\nМир\n', 'utf8');
    const tailer = new LogTailer({ size: () => content.length, readRange: (a, b) => content.subarray(a, b) }, { maxReadBytes: 1 });
    const lines: string[] = [];
    for (let i = 0; i < content.length; i++) lines.push(...tailer.poll());
    expect(lines).toEqual(['Привет', 'Мир']);
  });
  it('starts at EOF and discards a pre-existing unfinished line', () => {
    let content = Buffer.from('old\nunfinished');
    const tailer = new LogTailer({ size: () => content.length, readRange: (a, b) => content.subarray(a, b) }, { startAtEnd: true });
    expect(tailer.poll()).toEqual([]);
    content = Buffer.concat([content, Buffer.from(' suffix\nfresh\n')]);
    expect(tailer.poll()).toEqual(['fresh']);
  });
  it('detects replacement even if the new file is larger and resets UTF-8 state', () => {
    let content = Buffer.from('я');
    let identity = 'first';
    const tailer = new LogTailer({ size: () => content.length, identity: () => identity, readRange: (a, b) => content.subarray(a, b) }, { maxReadBytes: 1 });
    expect(tailer.poll()).toEqual([]);
    identity = 'second'; content = Buffer.from('fresh\n');
    const lines: string[] = [];
    for (let i = 0; i < content.length; i++) lines.push(...tailer.poll());
    expect(lines).toEqual(['fresh']);
  });
  it('rejects quoted fake incoming requests and invalid coordinates or prices', () => {
    expect(parseTradeRequest(REAL_LINE.replace('@От кого', ': quoted @От кого'))).toBeNull();
    expect(parseTradeRequest(REAL_LINE.replace('1 столбец', '0 столбец'))).toBeNull();
    expect(parseTradeRequest(REAL_LINE.replace('999 exalted', '0 exalted'))).toBeNull();
    expect(parseTradeRequest(REAL_LINE.replace('Покупатель:', '<Гильдия> Покупатель:'))?.buyer).toBe('Покупатель');
  });
});
