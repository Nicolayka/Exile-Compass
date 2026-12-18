import { beforeEach, afterEach, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ foreground: true, sequence: 10, tap: vi.fn(), read: vi.fn(), write: vi.fn(), writeText: vi.fn(), clear: vi.fn() }));
vi.mock('electron', () => ({ clipboard: { read: native.read, write: native.write, writeText: native.writeText, clear: native.clear }, ClipboardItem: class { constructor(public data: unknown) {} } }));
vi.mock('uiohook-napi', () => ({ uIOhook: { keyTap: native.tap, keyToggle: vi.fn() }, UiohookKey: { Enter: 28, Ctrl: 29, A: 30, V: 47 } }));
vi.mock('../../src/main/native-game-window', () => ({ createGameWindowReader: () => () => ({ identity: 'game', foreground: native.foreground, minimized: false }) }));
vi.mock('koffi', () => ({ default: { load: () => ({ func: (signature: string) => signature.includes('Sequence') ? () => native.sequence : () => 0 }) } }));
import { priceWhisperSender } from '../../src/main/price-whisper';
beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks(); native.tap.mockReset(); native.foreground = true; native.sequence = 10;
  native.read.mockResolvedValue([{ types: ['text/plain', 'text/html'], getType: async (type: string) => new Blob([type]) }]);
  native.write.mockResolvedValue(undefined); native.writeText.mockImplementation(async () => { native.sequence++; });
});
afterEach(() => vi.useRealTimers());
it('awaits clipboard writes and restores all captured formats after one message', async () => {
  const result = priceWhisperSender().send('@SyntheticSeller hello'); await vi.runAllTimersAsync();
  expect(await result).toEqual({ ok: true, code: 'sent' });
  expect(native.tap.mock.calls).toEqual([[28, []], [30, [29]], [47, [29]], [28, []]]);
  expect(native.writeText).toHaveBeenCalledWith('@SyntheticSeller hello'); expect(native.write).toHaveBeenCalledOnce();
});
it('stops native input on focus loss and restores clipboard', async () => {
  native.tap.mockImplementation(() => { native.foreground = false; });
  const result = priceWhisperSender().send('@SyntheticSeller hello'); await vi.runAllTimersAsync();
  expect((await result).code).toBe('focus-lost'); expect(native.tap).toHaveBeenCalledOnce(); expect(native.write).toHaveBeenCalledOnce();
});
it('does not overwrite a clipboard that changed during delivery', async () => {
  native.tap.mockImplementation((key: number) => { if (key === 47) native.sequence++; });
  const result = priceWhisperSender().send('@SyntheticSeller hello'); await vi.runAllTimersAsync();
  expect((await result).ok).toBe(true); expect(native.write).not.toHaveBeenCalled();
});

it('delivers an incoming party command with a final Enter and restores the clipboard',async()=>{const result=priceWhisperSender().sendTradeReply('/invite SyntheticBuyer');await vi.runAllTimersAsync();expect(await result).toEqual({ok:true,code:'sent'});expect(native.writeText).toHaveBeenCalledWith('/invite SyntheticBuyer');expect(native.tap.mock.calls).toEqual([[28,[]],[30,[29]],[47,[29]],[28,[]]]);expect(native.write).toHaveBeenCalledOnce();});
