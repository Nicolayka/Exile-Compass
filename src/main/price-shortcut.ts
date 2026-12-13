import { uIOhook, type UiohookKeyboardEvent } from 'uiohook-napi';
import { KeyPairDetector, parseKeyPair } from '../core/platform/hotkeys/key-pair';

/** Observes key states only. Does not log, inject or send keyboard events. */
export class PriceShortcut {
  private detector: KeyPairDetector | null = null;
  private running = false;
  private suspended = 0;
  private pointerAt = 0;
  get lastPointerDownAt(): number { return this.pointerAt; }
  constructor(private readonly onTrigger: () => void, private readonly isGameFocused: () => boolean, private readonly onGameClick: () => void = () => {}) {}
  private onMouseDown = (): void => { this.pointerAt = Date.now(); if (!this.suspended && this.isGameFocused()) this.onGameClick(); };
  private onDown = (event: UiohookKeyboardEvent): void => {
    if (this.suspended) return;
    if (this.detector?.keyDown(event.keycode, this.isGameFocused())) this.onTrigger();
  };
  private onUp = (event: UiohookKeyboardEvent): void => { this.detector?.keyUp(event.keycode); };
  configure(raw: string | null): boolean {
    if (raw === null) { this.stop(); return true; }
    const pair = parseKeyPair(raw);
    if (!pair) return false;
    if (!this.running) {
      uIOhook.on('mousedown', this.onMouseDown); uIOhook.on('keydown', this.onDown); uIOhook.on('keyup', this.onUp);
      try { uIOhook.start(); this.running = true; }
      catch {
        uIOhook.off('mousedown', this.onMouseDown); uIOhook.off('keydown', this.onDown); uIOhook.off('keyup', this.onUp);
        return false;
      }
    }
    this.detector = new KeyPairDetector(pair);
    return true;
  }
  /** Ignore our generated Ctrl+C, including when Ctrl+C is the configured pair. */
  suspend(): () => void {
    this.suspended += 1; this.reset();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.suspended = Math.max(0, this.suspended - 1); this.reset();
    };
  }
  reset(): void { this.detector?.reset(); }
  stop(): void {
    this.detector = null;
    if (!this.running) return;
    uIOhook.off('mousedown', this.onMouseDown); uIOhook.off('keydown', this.onDown); uIOhook.off('keyup', this.onUp);
    uIOhook.stop(); this.running = false;
  }
  get active(): boolean { return this.running; }
}
