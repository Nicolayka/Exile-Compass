export type Ini = Record<string, Record<string, string>>;

/**
 * Парсер INI в формате Config.ini клиента POE2.
 * Формат сверен с реальным файлом `poe2_production_Config.ini` (1.0):
 * секции `[NAME]`, пары `key=value`, значения вида `85 2` и `TextureQualityLow`.
 */
export function parseIni(text: string): Ini {
  const ini: Ini = {};
  let section: string | null = null;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith(';') || line.startsWith('#')) {
      continue;
    }

    const sectionMatch = /^\[(.+?)\]$/.exec(line);
    if (sectionMatch?.[1] !== undefined) {
      section = sectionMatch[1];
      if (!ini[section]) {
        ini[section] = {};
      }
      continue;
    }

    const separator = line.indexOf('=');
    if (separator <= 0 || section === null) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (key === '') {
      continue;
    }
    const bucket = ini[section];
    if (bucket) {
      bucket[key] = value;
    }
  }

  return ini;
}

export function iniGet(ini: Ini, section: string, key: string): string | undefined {
  return ini[section]?.[key];
}

export function iniBool(ini: Ini, section: string, key: string): boolean | null {
  const value = iniGet(ini, section, key);
  if (value === undefined) {
    return null;
  }
  const lowered = value.toLowerCase();
  if (lowered === 'true') return true;
  if (lowered === 'false') return false;
  return null;
}

export function iniInt(ini: Ini, section: string, key: string): number | null {
  const value = iniGet(ini, section, key);
  if (value === undefined) {
    return null;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}
