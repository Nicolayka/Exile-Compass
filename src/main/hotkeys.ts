import { globalShortcut } from 'electron';
import { normalizeAccelerator } from '../core/platform/hotkeys';

/**
 * Глобальные клавиши (F-04). Регистрация идёт до тех пор, пока окно игры в фокусе:
 * Electron перехватывает нажатия сам, в игру при этом ничего не отправляется.
 */
export class HotkeyRegistry {
  private readonly registered = new Map<string, string>();

  register(
    bindings: Record<string, string>,
    handlers: Record<string, () => void>,
    onFailure: (action: string, reason: string) => void,
  ): void {
    for (const [action, raw] of Object.entries(bindings)) {
      const handler = handlers[action];
      if (!handler) {
        onFailure(action, 'нет обработчика — функция ещё не реализована');
        continue;
      }

      const accelerator = normalizeAccelerator(raw);
      if (!accelerator) {
        onFailure(action, `клавиши «${raw}» недостаточно для акселератора`);
        continue;
      }

      let ok = false;
      try {
        ok = globalShortcut.register(accelerator, handler);
      } catch (error) {
        onFailure(action, `исключение при регистрации ${accelerator}: ${String(error)}`);
        continue;
      }

      if (!ok) {
        onFailure(action, `клавиша ${accelerator} занята другим приложением`);
        continue;
      }
      this.registered.set(action, accelerator);
    }
  }

  /** Register replacement before releasing the working shortcut. */
  replace(action: string, raw: string, handler: () => void): boolean {
    const accelerator = normalizeAccelerator(raw);
    if (!accelerator) return false;
    const previous = this.registered.get(action);
    if (previous === accelerator) return true;
    if ([...this.registered.values()].includes(accelerator)) return false;
    try { if (!globalShortcut.register(accelerator, handler)) return false; }
    catch { return false; }
    if (previous) globalShortcut.unregister(previous);
    this.registered.set(action, accelerator);
    return true;
  }

  release(action: string): void {
    const accelerator = this.registered.get(action);
    if (!accelerator) return;
    globalShortcut.unregister(accelerator);
    this.registered.delete(action);
  }

  unregisterAll(): void {
    globalShortcut.unregisterAll();
    this.registered.clear();
  }

  get bindings(): Record<string, string> {
    return Object.fromEntries(this.registered);
  }
}
