/** libuiohook scan codes, kept separate from browser/Node native imports. */
export const keyCodes: Record<string, readonly number[]> = {
  "Backspace": [
    14
  ],
  "Tab": [
    15
  ],
  "Enter": [
    28
  ],
  "CapsLock": [
    58
  ],
  "Escape": [
    1
  ],
  "Space": [
    57
  ],
  "PageUp": [
    3657
  ],
  "PageDown": [
    3665
  ],
  "End": [
    3663
  ],
  "Home": [
    3655
  ],
  "ArrowLeft": [
    57419
  ],
  "ArrowUp": [
    57416
  ],
  "ArrowRight": [
    57421
  ],
  "ArrowDown": [
    57424
  ],
  "Insert": [
    3666
  ],
  "Delete": [
    3667
  ],
  "0": [
    11
  ],
  "1": [
    2
  ],
  "2": [
    3
  ],
  "3": [
    4
  ],
  "4": [
    5
  ],
  "5": [
    6
  ],
  "6": [
    7
  ],
  "7": [
    8
  ],
  "8": [
    9
  ],
  "9": [
    10
  ],
  "A": [
    30
  ],
  "B": [
    48
  ],
  "C": [
    46
  ],
  "D": [
    32
  ],
  "E": [
    18
  ],
  "F": [
    33
  ],
  "G": [
    34
  ],
  "H": [
    35
  ],
  "I": [
    23
  ],
  "J": [
    36
  ],
  "K": [
    37
  ],
  "L": [
    38
  ],
  "M": [
    50
  ],
  "N": [
    49
  ],
  "O": [
    24
  ],
  "P": [
    25
  ],
  "Q": [
    16
  ],
  "R": [
    19
  ],
  "S": [
    31
  ],
  "T": [
    20
  ],
  "U": [
    22
  ],
  "V": [
    47
  ],
  "W": [
    17
  ],
  "X": [
    45
  ],
  "Y": [
    21
  ],
  "Z": [
    44
  ],
  "Numpad0": [
    82,
    61010
  ],
  "Numpad1": [
    79,
    61007
  ],
  "Numpad2": [
    80,
    61008
  ],
  "Numpad3": [
    81,
    61009
  ],
  "Numpad4": [
    75,
    61003
  ],
  "Numpad5": [
    76
  ],
  "Numpad6": [
    77,
    61005
  ],
  "Numpad7": [
    71,
    60999
  ],
  "Numpad8": [
    72,
    61000
  ],
  "Numpad9": [
    73,
    61001
  ],
  "NumpadMultiply": [
    55
  ],
  "NumpadAdd": [
    78
  ],
  "NumpadSubtract": [
    74
  ],
  "NumpadDecimal": [
    83,
    61011
  ],
  "NumpadDivide": [
    3637
  ],
  "NumpadEnter": [
    3612
  ],
  "F1": [
    59
  ],
  "F2": [
    60
  ],
  "F3": [
    61
  ],
  "F4": [
    62
  ],
  "F5": [
    63
  ],
  "F6": [
    64
  ],
  "F7": [
    65
  ],
  "F8": [
    66
  ],
  "F9": [
    67
  ],
  "F10": [
    68
  ],
  "F11": [
    87
  ],
  "F12": [
    88
  ],
  "F13": [
    91
  ],
  "F14": [
    92
  ],
  "F15": [
    93
  ],
  "F16": [
    99
  ],
  "F17": [
    100
  ],
  "F18": [
    101
  ],
  "F19": [
    102
  ],
  "F20": [
    103
  ],
  "F21": [
    104
  ],
  "F22": [
    105
  ],
  "F23": [
    106
  ],
  "F24": [
    107
  ],
  "Semicolon": [
    39
  ],
  "Equal": [
    13
  ],
  "Comma": [
    51
  ],
  "Minus": [
    12
  ],
  "Period": [
    52
  ],
  "Slash": [
    53
  ],
  "Backquote": [
    41
  ],
  "BracketLeft": [
    26
  ],
  "Backslash": [
    43
  ],
  "BracketRight": [
    27
  ],
  "Quote": [
    40
  ],
  "Ctrl": [
    29,
    3613
  ],
  "CtrlRight": [
    3613
  ],
  "Alt": [
    56,
    3640
  ],
  "AltRight": [
    3640
  ],
  "Shift": [
    42,
    54
  ],
  "ShiftRight": [
    54
  ],
  "Meta": [
    3675,
    3676
  ],
  "MetaRight": [
    3676
  ],
  "NumLock": [
    69
  ],
  "ScrollLock": [
    70
  ],
  "PrintScreen": [
    3639
  ],
  "Pause": [
    3653
  ],
  "IntlBackslash": [
    3654
  ],
  "IntlRo": [
    115
  ],
  "IntlYen": [
    125
  ],
  "MediaPlayPause": [
    57378
  ],
  "MediaStop": [
    57380
  ],
  "MediaTrackPrevious": [
    57360
  ],
  "MediaTrackNext": [
    57369
  ],
  "MediaSelect": [
    57453
  ],
  "Eject": [
    57388
  ],
  "AudioVolumeMute": [
    57376
  ],
  "AudioVolumeUp": [
    57392
  ],
  "AudioVolumeDown": [
    57390
  ]
};
export type KeyPair = readonly [string, string];
export const availableKeys = Object.keys(keyCodes);
const aliases: Record<string, string> = { CommandOrControl: 'Ctrl', Super:'Meta', Control: 'Ctrl', ControlLeft: 'Ctrl', ControlRight: 'CtrlRight', ShiftLeft: 'Shift', AltLeft: 'Alt', MetaLeft: 'Meta', Return: 'Enter', Esc: 'Escape' };

export function keyboardKeyId(code: string): string | null {
  const key = /^Key[A-Z]$/.test(code) ? code.slice(3) : /^Digit[0-9]$/.test(code) ? code.slice(5) : aliases[code] ?? code;
  return Object.prototype.hasOwnProperty.call(keyCodes, key) ? key : availableKeys.find(name=>name.toLowerCase()===key.toLowerCase())??null;
}
export function parseKeyPair(raw: unknown): KeyPair | null {
  if (typeof raw !== 'string') return null;
  const keys = raw.split('+').map(part => keyboardKeyId(part.trim()));
  if (keys.length !== 2 || !keys[0] || !keys[1] || keys[0] === keys[1]) return null;
  return [keys[0], keys[1]];
}
export function isSettingsPair(pair: KeyPair): boolean {
  return pair.includes('Space') && (pair.includes('Shift') || pair.includes('ShiftRight'));
}
export function formatKeyPair(pair: KeyPair | null): string {
  return pair ? pair.join(' + ') : '—';
}

/** An unordered chord of exactly two keys; key-repeat never causes repeated requests. */
export class KeyPairDetector {
  private down = new Set<number>();
  private latched = false;
  constructor(private readonly pair: KeyPair) {}
  keyDown(code: number, active = true): boolean {
    if (!active) { this.reset(); return false; }
    if (this.down.has(code)) return false;
    this.down.add(code);
    if (this.down.size !== 2 || this.latched) return false;
    const [a, b] = [...this.down];
    const first = keyCodes[this.pair[0]]!;
    const second = keyCodes[this.pair[1]]!;
    const matches = (first.includes(a!) && second.includes(b!)) || (first.includes(b!) && second.includes(a!));
    if (matches) this.latched = true;
    return matches;
  }
  keyUp(code: number): void { this.down.delete(code); this.latched = false; }
  reset(): void { this.down.clear(); this.latched = false; }
}
