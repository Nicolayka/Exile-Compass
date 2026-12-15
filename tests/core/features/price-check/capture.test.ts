import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { captureHoveredItem, type CapturePort, type CaptureTarget } from '../../../../src/core/features/price-check/capture';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';

const itemText = fs.readFileSync(path.join('fixtures', 'clipboard', '2026-12-12T21-15-03__003-Нательные доспехи.txt'), 'utf8');
function fixture() {
  const state = { now: 0, sequence: 10, text: itemText, enabled: true, released: true, owner: 321 as number | null,
    target: { identity: 'game-1', processId: 321, bounds: { x: 900, y: 30, width: 1920, height: 1000 }, cursor: { x: 1500, y: 500 } } as CaptureTarget | null,
    onWait: (_now: number) => {} };
  const port: CapturePort = {
    target: () => structuredClone(state.target), enabled: () => state.enabled, keysReleased: () => state.released,
    clipboardSequence: () => state.sequence, clipboardOwnerProcess: () => state.owner,
    readText: vi.fn(async () => state.text), sendCopy: vi.fn(() => true),
    now: () => state.now, wait: async ms => { state.now += ms; state.onWait(state.now); },
  };
  return { state, port };
}

describe('capture the hovered item with one shortcut', () => {
  it('waits for held keys to be released, then copies once and waits for a new generation', async () => {
    const { state, port } = fixture();
    state.released = false;
    state.onWait = now => { if (now >= 80) state.released = true; if (now >= 160) state.sequence = 11; };
    const result = await captureHoveredItem(port);
    expect(result).toMatchObject({ kind: 'ok', text: itemText.trim() });
    expect(port.sendCopy).toHaveBeenCalledOnce();
    expect(state.now).toBeGreaterThanOrEqual(160);
  });
  it('accepts a fresh copy of the exact same item text', async () => {
    const { state, port } = fixture();
    vi.mocked(port.sendCopy).mockImplementation(() => { state.sequence += 1; return true; });
    expect(await captureHoveredItem(port)).toMatchObject({ kind: 'ok', text: itemText.trim() });
  });
  it('never falls back to a valid old clipboard when copying produces no update', async () => {
    const { port } = fixture();
    const capture = await captureHoveredItem(port);
    const search = vi.fn(async () => ({ id: 'query', result: [] }));
    if (capture.kind === 'ok') await runPriceCheck({ client: { search, listings: async () => [] }, readClipboard: () => capture.text, now: () => 1 });
    expect(capture).toMatchObject({ kind: 'error', code: 'copy-timeout' });
    expect(port.readText).not.toHaveBeenCalled();
    expect(search).not.toHaveBeenCalled();
  });
  it('does not send Ctrl+C if the game is not focused, keys remain down, or checking is disabled', async () => {
    for (const reason of ['no-game', 'keys-held', 'disabled'] as const) {
      const { state, port } = fixture();
      if (reason === 'no-game') state.target = null;
      if (reason === 'keys-held') state.released = false;
      if (reason === 'disabled') state.enabled = false;
      expect(await captureHoveredItem(port)).toMatchObject({ kind: 'error', code: reason });
      expect(port.sendCopy).not.toHaveBeenCalled();
    }
  });
  it('aborts on Alt+Tab, window changes and cursor movement before copying', async () => {
    for (const reason of ['focus-lost', 'target-changed', 'cursor-moved'] as const) {
      const { state, port } = fixture();
      state.onWait = () => {
        if (reason === 'focus-lost') state.target = null;
        if (reason === 'target-changed') state.target!.bounds.width += 100;
        if (reason === 'cursor-moved') state.target!.cursor.x += 50;
      };
      expect(await captureHoveredItem(port)).toMatchObject({ kind: 'error', code: reason });
      expect(port.sendCopy).not.toHaveBeenCalled();
    }
  });
  it('aborts if focus is lost after sending the copy command', async () => {
    const { state, port } = fixture();
    vi.mocked(port.sendCopy).mockImplementation(() => { state.target = null; state.sequence = 11; return true; });
    expect(await captureHoveredItem(port)).toMatchObject({ kind: 'error', code: 'focus-lost' });
    expect(port.readText).not.toHaveBeenCalled();
  });
  it('rejects clipboard updates belonging to another process', async () => {
    const { state, port } = fixture();
    vi.mocked(port.sendCopy).mockImplementation(() => { state.sequence = 11; state.owner = 999; return true; });
    expect(await captureHoveredItem(port)).toMatchObject({ kind: 'error', code: 'copy-timeout' });
    expect(port.readText).not.toHaveBeenCalled();
  });
  it('retries when the clipboard generation changes during asynchronous reading', async () => {
    const { state, port } = fixture();
    vi.mocked(port.sendCopy).mockImplementation(() => { state.sequence = 11; return true; });
    vi.mocked(port.readText).mockImplementationOnce(async () => { state.sequence = 12; return 'stale text'; });
    expect(await captureHoveredItem(port)).toMatchObject({ kind: 'ok' });
    expect(port.readText).toHaveBeenCalledTimes(2);
  });
  it('reports an invalid description or a locked clipboard without pricing old text', async () => {
    for (const code of ['not-item', 'clipboard-error'] as const) {
      const { state, port } = fixture();
      vi.mocked(port.sendCopy).mockImplementation(() => { state.sequence = 11; return true; });
      if (code === 'not-item') state.text = 'chat message';
      else vi.mocked(port.readText).mockRejectedValue(new Error('locked'));
      expect(await captureHoveredItem(port)).toMatchObject({ kind: 'error', code });
    }
  });
  it('does not proceed after native input failure or disabling during capture', async () => {
    const first = fixture(); vi.mocked(first.port.sendCopy).mockReturnValue(false);
    expect(await captureHoveredItem(first.port)).toMatchObject({ kind: 'error', code: 'input-error' });
    const second = fixture(); second.state.onWait = () => { second.state.enabled = false; };
    expect(await captureHoveredItem(second.port)).toMatchObject({ kind: 'error', code: 'disabled' });
    expect(second.port.sendCopy).not.toHaveBeenCalled();
  });
});

const chieftain = `Класс предмета: Нательные доспехи
Редкость: Обычный
Доспех вождя
--------
Броня: 390
--------
Требуется: Уровень 50, 80 (unmet) Сила
--------
Уровень предмета: 50`;
it('reads the reported Chieftain Cuirass after a missed first copy',async()=>{
 const {state,port}=fixture();state.text=chieftain;
 vi.mocked(port.sendCopy).mockImplementationOnce(()=>true).mockImplementationOnce(()=>{state.sequence++;return true;});
 expect(await captureHoveredItem(port)).toMatchObject({kind:'ok',text:chieftain});expect(port.sendCopy).toHaveBeenCalledTimes(2);
});
it('does not retry after moving to another item during the retry delay',async()=>{
 const {state,port}=fixture();state.onWait=now=>{if(now>=1300)state.target!.cursor.x+=20;};
 expect(await captureHoveredItem(port)).toMatchObject({kind:'error',code:'cursor-moved'});expect(port.sendCopy).toHaveBeenCalledOnce();
});
it('limits missing-copy retries and never accepts the old Chieftain description',async()=>{
 const {state,port}=fixture();state.text=chieftain;
 expect(await captureHoveredItem(port)).toMatchObject({kind:'error',code:'copy-timeout'});expect(port.sendCopy).toHaveBeenCalledTimes(2);expect(port.readText).not.toHaveBeenCalled();
});
it('never retries over a fresh clipboard owned by another process',async()=>{
 const {state,port}=fixture();vi.mocked(port.sendCopy).mockImplementation(()=>{state.sequence++;state.owner=999;return true;});
 expect(await captureHoveredItem(port)).toMatchObject({kind:'error',code:'copy-timeout'});expect(port.sendCopy).toHaveBeenCalledOnce();
});
