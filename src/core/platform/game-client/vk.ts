const LETTERS: Record<number, string> = {};
for (let code = 0x41; code <= 0x5a; code += 1) {
  LETTERS[code] = String.fromCharCode(code);
}

const DIGITS: Record<number, string> = {};
for (let code = 0x30; code <= 0x39; code += 1) {
  DIGITS[code] = String.fromCharCode(code);
}

const FUNCTION_KEYS: Record<number, string> = {};
for (let index = 1; index <= 24; index += 1) {
  FUNCTION_KEYS[0x70 + index - 1] = `F${index}`;
}

const NAMED: Record<number, string> = {
  8: 'Backspace',
  9: 'Tab',
  13: 'Enter',
  16: 'Shift',
  17: 'Ctrl',
  18: 'Alt',
  19: 'Pause',
  20: 'Caps Lock',
  27: 'Esc',
  32: 'Space',
  33: 'Page Up',
  34: 'Page Down',
  35: 'End',
  36: 'Home',
  37: '←',
  38: '↑',
  39: '→',
  40: '↓',
  45: 'Insert',
  46: 'Delete',
  91: 'Win',
  96: 'Num 0',
  101: 'Num 5',
  106: 'Num *',
  107: 'Num +',
  109: 'Num -',
  110: 'Num .',
  111: 'Num /',
  144: 'Num Lock',
  145: 'Scroll Lock',
  160: 'Left Shift',
  161: 'Right Shift',
  162: 'Left Ctrl',
  163: 'Right Ctrl',
  164: 'Left Alt',
  165: 'Right Alt',
  186: ';',
  187: '=',
  188: ',',
  189: '-',
  190: '.',
  191: '/',
  192: '`',
  219: '[',
  220: '\\',
  221: ']',
  222: "'",
};

const TABLE: Record<number, string> = { ...LETTERS, ...DIGITS, ...FUNCTION_KEYS, ...NAMED };

/**
 * Метка клавиши по числу из секции [ACTION_KEYS] конфига POE2.
 *
 * Основание: числа в реальном `poe2_production_Config.ini` совпадают с Windows virtual-key codes —
 * `move_up=87` (W), `move_left=65` (A), `chat=13` (Enter), `close_panels=32` (Space), `open_map=9` (Tab),
 * `highlight=18` (Alt), `attack_in_place=16` (Shift), `open_market_panel=191` (OEM «/»).
 * Для кодов 192, 220, 222 метка дана по американской раскладке: она зависит от клавиатуры.
 */
export function vkLabel(code: number): string {
  return TABLE[code] ?? `VK ${code}`;
}

export function formatKeybind(codes: number[]): string {
  if (codes.length === 0) {
    return '—';
  }
  return codes.map((code) => vkLabel(code)).join(' + ');
}
