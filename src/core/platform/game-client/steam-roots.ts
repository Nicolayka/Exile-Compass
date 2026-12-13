/**
 * Разбор вывода `reg query` — единственный способ найти библиотеки Steam без угадывания пути.
 * Синтетический пример формата:
 *   `    SteamPath    REG_SZ    x:/examplesteam`
 */
export function parseRegQueryValue(output: string, valueName: string): string | null {
  for (const line of output.split(/\r?\n/)) {
    const match = /^\s*(\S+)\s+REG_[A-Z_0-9]+\s+(.+?)\s*$/.exec(line);
    if (!match) {
      continue;
    }
    const [, name, value] = match;
    if (name === valueName && value !== undefined && value !== '') {
      return normalizeRoot(value);
    }
  }
  return null;
}

/** Приводит `x:/examplesteam` и `X:\ExampleSteam` к единому виду с обратными слэшами. */
export function normalizeRoot(value: string): string {
  return value.replace(/\//g, '\\').replace(/\\+$/, '');
}

export function dedupeRoots(roots: Array<string | null>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const root of roots) {
    if (!root) continue;
    const key = root.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(root);
  }
  return result;
}
