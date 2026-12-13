import { expect, it, vi } from 'vitest';
import { WhisperSender, validTradeWhisper, type WhisperPort } from '../../../../src/core/features/price-check/whisper';
function fixture() {
  const restore = vi.fn(async () => {});
  const port: WhisperPort = { target: () => 'game', released: () => true, wait: async () => {}, stageClipboard: vi.fn(async () => restore), tap: vi.fn() };
  return { port, restore, sender: new WhisperSender(port) };
}
it('sends one complete trade message and restores the clipboard', async () => {
  const { port, restore, sender } = fixture();
  expect(await sender.send('@Seller Hi, I would like to buy your Iron Ring')).toEqual({ ok: true, code: 'sent' });
  expect(port.tap).toHaveBeenCalledTimes(4);
  expect(vi.mocked(port.tap).mock.calls.flat()).toEqual(['enter', 'select-all', 'paste', 'enter']);
  expect(restore).toHaveBeenCalledOnce();
});
it('refuses commands, multiline messages, and non-game focus', async () => {
  for (const text of ['/invite Seller', '@Seller hello\n/destroy', '@Seller hello\rtest', 'hello']) expect(validTradeWhisper(text)).toBe(false);
  const { port, sender } = fixture(); port.target = () => null;
  expect((await sender.send('@Seller hello')).code).toBe('focus-lost');
  expect(port.tap).not.toHaveBeenCalled(); expect(port.stageClipboard).not.toHaveBeenCalled();
});
it('stops before paste or final send when focus changes, restoring the clipboard', async () => {
  const { port, restore, sender } = fixture(); let focused = true;
  port.target = () => focused ? 'game' : null;
  port.wait = async () => { focused = false; };
  expect((await sender.send('@Seller hello')).code).toBe('focus-lost');
  expect(port.tap).toHaveBeenCalledExactlyOnceWith('enter'); expect(restore).toHaveBeenCalledOnce();
});
it('waits for mouse release and blocks concurrent sends', async () => {
  const { port, sender } = fixture(); let release!: () => void;
  port.wait = () => new Promise(resolve => { release = resolve; });
  port.released = () => false;
  const first = sender.send('@Seller hello');
  expect((await sender.send('@Other hello')).code).toBe('busy');
  port.target = () => null; port.released = () => true; release();
  expect((await first).code).toBe('focus-lost');
  expect(port.tap).not.toHaveBeenCalled();
});
it('restores clipboard after a failed native paste without retrying', async () => {
  const { port, restore, sender } = fixture();
  vi.mocked(port.tap).mockImplementation(key => { if (key === 'paste') throw new Error('failed'); });
  expect((await sender.send('@Seller hello')).code).toBe('error');
  expect(vi.mocked(port.tap).mock.calls.flat()).toEqual(['enter', 'select-all', 'paste']);
  expect(restore).toHaveBeenCalledOnce();
});
