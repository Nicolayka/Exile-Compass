import { currentGameWindow } from './game-window';
import { app } from 'electron';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseCatalog } from '../core/features/stash/tabs';
import { readGameConfig } from '../core/platform/game-client/game-config';
import { parseIni } from '../core/platform/game-client/ini';
import { discoverGame, type FileSystem } from '../core/platform/game-client/locate';
import { dedupeRoots, parseRegQueryValue } from '../core/platform/game-client/steam-roots';
import type { Settings } from '../core/platform/settings';
import type { GameSnapshot } from '../shared/ipc';
import type { Diagnostics } from './stores';

const nodeFs: FileSystem = {
  exists: (target) => fs.existsSync(target),
  readText: (target) => fs.readFileSync(target, 'utf8'),
  listDir: (target) => fs.readdirSync(target),
};

const REG_QUERIES = [
  { key: 'HKCU\\Software\\Valve\\Steam', value: 'SteamPath' },
  { key: 'HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', value: 'InstallPath' },
] as const;

/** Библиотеки Steam из реестра Windows. Пустой список — это норма: часть систем ставит игру вне Steam. */
export function readSteamRoots(diag: Pick<Diagnostics, 'log'>): string[] {
  const roots: Array<string | null> = [];

  for (const query of REG_QUERIES) {
    try {
      // stdio[2]='ignore' обязателен: reg.exe пишет сообщения об отсутствии ключа в OEM-кодировке,
      // а execFileSync пропускает stderr ребёнка в консоль приложения — там появляется нечитаемое «мусорное»
      // сообщение вместо тишины.
      const output = execFileSync('reg.exe', ['query', query.key, '/v', query.value], {
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      roots.push(parseRegQueryValue(output, query.value));
    } catch {
      diag.log('debug', 'steam', `ключ ${query.key}\\${query.value} не найден`);
    }
  }

  const result = dedupeRoots(roots);
  diag.log('info', 'steam', `библиотек найдено: ${result.length}`);
  return result;
}

/** Каталог standalone-клиента из реестра: игра может стоять вне Steam вообще. */
export function readInstallDirsFromRegistry(diag: Pick<Diagnostics, 'log'>): string[] {
  const keys = [
    'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Path of Exile 2_is1',
    'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Path of Exile 2_is1',
    'HKCU\\Software\\Valve\\Steam\\AppState\\2694490',
  ];
  const dirs: Array<string | null> = [];

  for (const key of keys) {
    try {
      const output = execFileSync('reg.exe', ['query', key], {
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      for (const value of ['InstallLocation', 'installpath']) {
        dirs.push(parseRegQueryValue(output, value));
      }
    } catch {
      diag.log('debug', 'registry', `ключ ${key} не найден`);
    }
  }

  return dedupeRoots(dirs);
}

function readCatalog(): { total: number; verified: number; problems: string[] } {
  const file = path.join(app.getAppPath(), 'data', 'tab-grids.json');
  try {
    const { catalog, problems } = parseCatalog(JSON.parse(fs.readFileSync(file, 'utf8')) as unknown);
    return {
      total: catalog.tabs.length,
      verified: catalog.tabs.filter((tab) => tab.verified).length,
      problems,
    };
  } catch (error) {
    return { total: 0, verified: 0, problems: [`tab-grids.json не читается: ${String(error)}`] };
  }
}

/**
 * Снимок для renderer. Поиск каталога выполняется всегда — он не имеет отношения к запрету
 * читать файлы; чтение содержимого отдельно управляется настройками gameFiles.
 */
export function findGamePaths(manualDir: string | null, diag: Pick<Diagnostics, 'log'>) {
  return discoverGame(nodeFs, {
    userProfile: os.homedir(),
    manualDir,
    registryDirs: readInstallDirsFromRegistry(diag),
    steamRoots: readSteamRoots(diag),
  });
}

export function buildSnapshot(settings: Settings, diag: Diagnostics): GameSnapshot {
  const problems: string[] = [];
  const paths = findGamePaths(settings.manual.installDir, diag);

  if (!paths.installDir) {
    problems.push('Каталог игры не найден: проверьте библиотеки Steam или укажите папку вручную в настройках');
  }

  let config: GameSnapshot['config'] = null;
  if (settings.gameFiles.readConfig) {
    if (paths.configIni) {
      try {
        config = readGameConfig(parseIni(fs.readFileSync(paths.configIni, 'utf8')));
      } catch (error) {
        problems.push(`Config.ini найден, но не разобран: ${String(error)}`);
      }
    } else {
      problems.push('Config.ini не найден в Documents\\My Games\\Path of Exile 2');
    }
  } else if (paths.configIni) {
    problems.push('Config.ini найден, но не читается: чтение файлов игры выключено в настройках');
  }

  if (settings.gameFiles.readLog && !paths.clientLog) {
    problems.push('Лог клиента не найден в каталоге установки');
  } else if (!settings.gameFiles.readLog && paths.clientLog) {
    problems.push('Лог клиента найден, но не читается: чтение файлов игры выключено в настройках');
  }

  const catalog = readCatalog();
  problems.push(...catalog.problems);

  diag.log(
    'info',
    'snapshot',
    `source=${paths.source} install=${paths.installDir ?? 'нет'} config=${paths.configIni ?? 'нет'} ` +
      `log=${paths.clientLog ?? 'нет'} read=${settings.gameFiles.readConfig || settings.gameFiles.readLog ? 'on' : 'off'}`,
  );

  return {
    capturedAt: Date.now(),
    windowState: currentGameWindow(settings),
    gameFound: paths.installDir !== null,
    source: paths.source,
    installDir: paths.installDir,
    profileDir: path.dirname(diag.dir),
    profileInGame: !!paths.installDir && !path.relative(path.join(paths.installDir, 'MarketRitual'), path.dirname(diag.dir)),
    clientLogName: paths.clientLog ? path.basename(paths.clientLog) : null,
    configPath: paths.configIni,
    config,
    tabKinds: { total: catalog.total, verified: catalog.verified },
    calibrationPresets: Object.keys(settings.stashCalibration).length,
    stashTabs: structuredClone(settings.stashTabs),
    gameFiles: { ...settings.gameFiles },
    gameWindow: currentGameWindow(settings).bounds,
    anchor: settings.stashAnchor,
    panels: { ...settings.panels },
    pricePlacement: settings.priceCheck.placement,
    problems,
  };
}
