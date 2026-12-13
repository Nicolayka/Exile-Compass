const MODIFIERS: Record<string, string> = {
  ctrl: 'CommandOrControl',
  control: 'CommandOrControl',
  command: 'CommandOrControl',
  // Нормализация обязана быть идемпотентной: значения по умолчанию уже записаны в формате Electron.
  commandorcontrol: 'CommandOrControl',
  cmd: 'CommandOrControl',
  meta: 'Super',
  super: 'Super',
  option: 'Alt',
  alt: 'Alt',
  shift: 'Shift',
  win: 'Super',
  return: 'Enter',
  esc: 'Escape',
  del: 'Delete',
  ins: 'Insert',
  pgup: 'PageUp',
  pgdn: 'PageDown',
  space: 'Space',
  plus: 'Plus',
};

const SINGLE_LETTER = /^[a-z]$/;
const SINGLE_DIGIT = /^[0-9]$/;

/**
 * Приведение пользовательской записи клавиш к формату accelerator Electron (F-04).
 * «ctrl+alt+d» → «CommandOrControl+Alt+D». Возвращает null, если собрать ничего не удалось.
 */
export function normalizeAccelerator(input: string): string | null {
  const parts = input
    .split('+')
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part !== '');

  if (parts.length === 0) {
    return null;
  }

  const normalized: string[] = [];
  for (const part of parts) {
    const mapped = MODIFIERS[part];
    if (mapped) {
      normalized.push(mapped);
      continue;
    }
    if (part.length === 1 && (SINGLE_LETTER.test(part) || SINGLE_DIGIT.test(part))) {
      normalized.push(part.toUpperCase());
      continue;
    }
    if (part.length === 1) {
      normalized.push(part === '+' ? 'Plus' : part.toUpperCase());
      continue;
    }
    // F1…F24 и прочие полные названия: Ctrl+F1 → F1
    normalized.push(part.charAt(0).toUpperCase() + part.slice(1));
  }

  const unique = [...new Set(normalized)];
  const hasTrigger = unique.some((part) => !['CommandOrControl', 'Alt', 'Shift', 'Super'].includes(part));
  if (!hasTrigger) {
    return null;
  }
  return unique.join('+');
}

/** Пары одинаковых клавиш: Electron зарегистрировать их одновременно не даст. Сравниваем нормализованные значения. */
export function findAcceleratorConflicts(bindings: Record<string, string>): Array<[string, string]> {
  const seen = new Map<string, string>();
  const conflicts: Array<[string, string]> = [];

  for (const [action, accelerator] of Object.entries(bindings)) {
    const key = (normalizeAccelerator(accelerator) ?? accelerator).toLowerCase();
    const previous = seen.get(key);
    if (previous) {
      conflicts.push([previous, action]);
      continue;
    }
    seen.set(key, action);
  }

  return conflicts;
}

export function acceleratorLabel(accelerator: string): string {
  return accelerator
    .replace(/CommandOrControl/g, 'Ctrl')
    .replace(/Option/g, 'Alt')
    .split('+')
    .filter((part) => part !== '')
    .join(' + ');
}
