export type FileSystem = {
  exists: (path: string) => boolean;
  readText: (path: string) => string;
  listDir: (path: string) => string[];
};

export type GamePathsSource = 'manual' | 'registry' | 'steam' | 'not-found';

export type GamePaths = {
  /** Каталог установки игры: содержит exe-файлы и папку logs. */
  installDir: string | null;
  clientLog: string | null;
  latestLog: string | null;
  /** Config.ini игрока: `[DISPLAY]`, `[UI]`, `[LANGUAGE]`, `[ACTION_KEYS]`. */
  configIni: string | null;
  documentsDir: string | null;
  /** Где именно нашли — нужно, чтобы не врать «не найдено», когда поиск не запускался или был иной источник. */
  source: GamePathsSource;
  /** Все проверенные пути — выводятся в диагностике (F-63). */
  checked: string[];
};

const GAME_DIR_NAMES = ['Path of Exile 2', 'Path of Exile 2 Beta'];

/**
 * Каталог игры обязан выглядеть как игра: иначе остаток от удаления примет роль установки
 * и панель сообщит о найденном каталоге без логов и exe.
 */
export function isGameInstall(fs: FileSystem, dir: string): boolean {
  return [
    join(dir, 'PathOfExileSteam.exe'),
    join(dir, 'PathOfExile_x64Steam.exe'),
    join(dir, 'PathOfExile.exe'),
    join(dir, 'PathOfExile_x64.exe'),
    join(dir, 'logs', 'Client.txt'),
  ].some((marker) => fs.exists(marker));
}

/**
 * Пути библиотек Steam из `libraryfolders.vdf`.
 * Формат подтверждён на реальном файле: строки `"path"\t\t"D:\\Steam"`.
 */
export function parseSteamLibraryPaths(vdf: string): string[] {
  const paths: string[] = [];
  for (const match of vdf.matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/g)) {
    const raw = match[1];
    if (raw === undefined) {
      continue;
    }
    paths.push(raw.replace(/\\\\/g, '\\'));
  }
  return paths;
}

function join(...parts: string[]): string {
  return parts
    .map((part, index) => (index === 0 ? part.replace(/[\\/]+$/, '') : part.replace(/^[\\/]+|[/\\]+$/g, '')))
    .filter((part) => part !== '')
    .join('\\');
}

function firstConfigIni(fs: FileSystem, documentsDir: string, checked: string[]): string | null {
  const preferred = join(documentsDir, 'poe2_production_Config.ini');
  checked.push(preferred);
  if (fs.exists(preferred)) {
    return preferred;
  }

  let entries: string[] = [];
  try {
    entries = fs.listDir(documentsDir);
  } catch {
    return null;
  }

  const candidates = entries
    .filter((name) => /^poe2_.*_Config\.ini$/i.test(name))
    .sort((a, b) => a.localeCompare(b));

  for (const candidate of candidates) {
    const full = join(documentsDir, candidate);
    checked.push(full);
    if (fs.exists(full)) {
      return full;
    }
  }
  return null;
}

export type DiscoverOptions = {
  userProfile: string;
  /** Каталог, указанный пользователем вручную. Проверяется первым: игра может стоять где угодно. */
  manualDir?: string | null;
  /** Пути из реестра установки (клиент вне Steam). */
  registryDirs?: string[];
  /** Корни Steam из реестра и libraryfolders.vdf. */
  steamRoots?: string[];
};

function findInstall(fs: FileSystem, options: DiscoverOptions, checked: string[]) {
  const manual = options.manualDir?.replace(/[\\/]+$/, '');
  if (manual) {
    checked.push(manual);
    if (fs.exists(manual) && isGameInstall(fs, manual)) {
      return { installDir: manual, source: 'manual' as GamePathsSource };
    }
    for (const gameDir of GAME_DIR_NAMES) {
      const nested = join(manual, gameDir);
      checked.push(nested);
      if (fs.exists(nested) && isGameInstall(fs, nested)) {
        return { installDir: nested, source: 'manual' as GamePathsSource };
      }
    }
    checked.push(`${manual} (есть, но не похоже на установку)`);
  }

  for (const dir of options.registryDirs ?? []) {
    const candidate = dir.replace(/[\\/]+$/, '');
    checked.push(candidate);
    if (fs.exists(candidate) && isGameInstall(fs, candidate)) {
      return { installDir: candidate, source: 'registry' as GamePathsSource };
    }
  }

  const libraries = new Set<string>();
  for (const root of options.steamRoots ?? []) {
    const vdf = join(root, 'steamapps', 'libraryfolders.vdf');
    checked.push(vdf);
    if (fs.exists(vdf)) {
      for (const library of parseSteamLibraryPaths(fs.readText(vdf))) {
        libraries.add(library);
      }
    }
    libraries.add(root);
  }

  for (const library of libraries) {
    for (const gameDir of GAME_DIR_NAMES) {
      const candidate = join(library, 'steamapps', 'common', gameDir);
      checked.push(candidate);
      if (fs.exists(candidate) && isGameInstall(fs, candidate)) {
        return { installDir: candidate, source: 'steam' as GamePathsSource };
      }
    }
  }

  return { installDir: null, source: 'not-found' as GamePathsSource };
}

/**
 * Поиск клиента. **Не зависит от настроек чтения файлов**: найти каталог и прочитать его содержимое —
 * два разных действия. Порядок: ручная папка → реестр → библиотеки Steam.
 * Каталог игрока (`Documents\My Games\Path of Exile 2`) ищется всегда: он не входит в установку.
 */
export function discoverGame(fs: FileSystem, options: DiscoverOptions): GamePaths {
  const checked: string[] = [];
  const found = findInstall(fs, options, checked);

  const clientLog = found.installDir ? join(found.installDir, 'logs', 'Client.txt') : null;
  const latestLog = found.installDir ? join(found.installDir, 'logs', 'LatestClient.txt') : null;
  if (clientLog) checked.push(clientLog);
  if (latestLog) checked.push(latestLog);

  const documentsDir = join(options.userProfile, 'Documents', 'My Games', 'Path of Exile 2');
  const documentsFound = fs.exists(documentsDir);
  if (!documentsFound) {
    checked.push(documentsDir);
  }
  const configIni = documentsFound ? firstConfigIni(fs, documentsDir, checked) : null;

  return {
    installDir: found.installDir,
    source: found.installDir ? found.source : 'not-found',
    clientLog: clientLog && fs.exists(clientLog) ? clientLog : null,
    latestLog: latestLog && fs.exists(latestLog) ? latestLog : null,
    configIni,
    documentsDir: documentsFound ? documentsDir : null,
    checked,
  };
}
