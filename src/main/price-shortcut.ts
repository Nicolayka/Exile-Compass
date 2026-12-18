import { globalShortcut } from 'electron';
import { uIOhook, type UiohookKeyboardEvent } from 'uiohook-napi';
import { KeyPairDetector, parseKeyPair, type KeyPair } from '../core/platform/hotkeys/key-pair';

const modifiers = new Map([['Ctrl', 'CommandOrControl'], ['Alt', 'Alt'], ['Shift', 'Shift'], ['Meta', 'Super']]);
let hookUsers=0;

function nativeAccelerator(pair: KeyPair): string | null {
  const modifier = pair.find(key => modifiers.has(key));
  const key = pair.find(key => key !== modifier);
  if (!modifier || !key || !/^(?:[A-Z0-9]|F(?:[1-9]|1\d|2[0-4])|Space|Tab|Escape|Enter|Backspace|End|Home|PageUp|PageDown|Insert|Delete)$/u.test(key)) return null;
  return `${modifiers.get(modifier)}+${key}`;
}

/** Reserves standard shortcuts while the game is foreground; observes other two-key pairs. */
export class PriceShortcut {
  private detector: KeyPairDetector | null = null;
  private accelerator: string | null = null;
  private registered: string | null = null;
  private attempted: string | null = null;
  private running = false;
  private suspended = 0;
  private nativeSuspended = 0;
  private pointerAt = 0;
  get lastPointerDownAt(): number { return this.pointerAt; }
  constructor(private readonly onTrigger: () => void, private readonly isGameFocused: () => boolean, private readonly onGameClick: () => void = () => {},private readonly observeOnly=false) {}
  private onMouseDown = (): void => { this.pointerAt = Date.now(); if (!this.suspended && this.isGameFocused()) this.onGameClick(); };
  private onDown = (event: UiohookKeyboardEvent): void => {
    if (this.suspended || this.registered) return;
    if (this.detector?.keyDown(event.keycode, this.isGameFocused())) this.onTrigger();
  };
  private onUp = (event: UiohookKeyboardEvent): void => { this.detector?.keyUp(event.keycode); };
  configure(raw: string | null): boolean {
    if (raw === null) { this.stop(); return true; }
    const pair = parseKeyPair(raw);
    if (!pair) return false;
    if (!this.running) {
      uIOhook.on('mousedown', this.onMouseDown); uIOhook.on('keydown', this.onDown); uIOhook.on('keyup', this.onUp);
      try { if(!hookUsers)uIOhook.start();hookUsers++;this.running = true; }
      catch {
        uIOhook.off('mousedown', this.onMouseDown); uIOhook.off('keydown', this.onDown); uIOhook.off('keyup', this.onUp);
        return false;
      }
    }
    this.detector = new KeyPairDetector(pair);
    this.accelerator = this.observeOnly?null:nativeAccelerator(pair);
    this.syncFocus(this.isGameFocused());
    return true;
  }
  syncFocus(focused: boolean): void {
    const wanted = focused && !this.nativeSuspended ? this.accelerator : null;
    if (this.attempted === wanted) return;
    this.attempted = wanted;
    if (this.registered) {
      globalShortcut.unregister(this.registered);
      this.registered = null;
    }
    this.reset();
    if (!wanted) return;
    try {
      if (globalShortcut.register(wanted, () => {
        if (this.registered === wanted && !this.suspended && this.isGameFocused()) this.onTrigger();
      })) this.registered = wanted;
    } catch { /* Continue with the key observer if the OS cannot reserve the chord. */ }
  }
  /** Ignore our generated Ctrl+C, including when Ctrl+C is the configured pair. */
  suspend(releaseNative = false): () => void {
    this.suspended += 1; this.reset();
    if (releaseNative) {
      this.nativeSuspended += 1;
      this.syncFocus(this.isGameFocused());
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.suspended = Math.max(0, this.suspended - 1); this.reset();
      if (releaseNative) {
        this.nativeSuspended -= 1;
        this.syncFocus(this.isGameFocused());
      }
    };
  }
  reset(): void { this.detector?.reset(); }
  stop(): void {
    this.accelerator = null;
    this.syncFocus(false);
    this.detector = null;
    if (!this.running) return;
    uIOhook.off('mousedown', this.onMouseDown); uIOhook.off('keydown', this.onDown); uIOhook.off('keyup', this.onUp);
    hookUsers=Math.max(0,hookUsers-1);if(!hookUsers)uIOhook.stop(); this.running = false;
  }
  get active(): boolean { return this.running; }
}
