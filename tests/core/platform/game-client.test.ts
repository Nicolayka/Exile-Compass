import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readGameConfig } from '../../../src/core/platform/game-client/game-config';
import { iniBool, iniInt, parseIni } from '../../../src/core/platform/game-client/ini';
import { discoverGame, parseSteamLibraryPaths, type FileSystem } from '../../../src/core/platform/game-client/locate';
import { dedupeRoots, normalizeRoot, parseRegQueryValue } from '../../../src/core/platform/game-client/steam-roots';
import { formatKeybind, vkLabel } from '../../../src/core/platform/game-client/vk';

const fixture = fs.readFileSync(path.join('tests', 'fixtures', 'config-example.ini'), 'utf8');

describe('parseIni', () => {
  it('разбирает секции и значения с пробелами', () => {
    const ini = parseIni(fixture);

    expect(ini.DISPLAY?.resolution_width).toBe('1280');
    expect(ini.UI?.divination_stash_zoom).toBe('1');
    expect(iniBool(ini, 'UI', 'show_english_item_names')).toBe(false);
    expect(iniInt(ini, 'DISPLAY', 'framerate_limit')).toBe(60);
  });

  it('игнорирует пустые строки и значения до первой секции', () => {
    const ini = parseIni('orphan=1\n\n[SEC]\nkey=value\n');

    expect(ini.SEC?.key).toBe('value');
    expect(ini.orphan).toBeUndefined();
  });
});

describe('readGameConfig', () => {
  it('извлекает поля синтетического тестового конфига', () => {
    const config = readGameConfig(parseIni(fixture));

    expect(config.resolution).toEqual({ width: 1280, height: 720 });
    expect(config.windowMode).toBe('borderless');
    expect(config.language).toBe('en');
    expect(config.englishItemNames).toBe(false);
    expect(config.stashZoom).toEqual({ divination: 1, unique: 1 });
    expect(config.gatewayId).toBe('ExampleGateway');
    expect(config.missingKeys).toEqual([]);
  });

  it('собирает клавиши подсказок и сохраняет второе число без трактовки', () => {
    const config = readGameConfig(parseIni(fixture));

    expect(config.keybinds['kbm:chat']).toEqual([13]);
    expect(config.keybinds['kbm:open_market_panel']).toEqual([77]);
    expect(Object.keys(config.keybinds).every((key) => key.startsWith('kbm:'))).toBe(true);
  });

  it('помечает отсутствующие ключи вместо выдуманных значений', () => {
    const config = readGameConfig(parseIni('[DISPLAY]\n'));

    expect(config.resolution).toBeNull();
    expect(config.windowMode).toBeNull();
    expect(config.missingKeys).toContain('UI/hide_unavailable_tabs');
    expect(config.missingKeys).toContain('DISPLAY/resolution_width');
  });
});

describe('vk', () => {
  it('сопоставляет числа конфига с метками клавиш', () => {
    expect(vkLabel(87)).toBe('W');
    expect(vkLabel(13)).toBe('Enter');
    expect(vkLabel(32)).toBe('Space');
    expect(vkLabel(9)).toBe('Tab');
    expect(vkLabel(191)).toBe('/');
    expect(vkLabel(211)).toBe('VK 211');
    expect(formatKeybind([85, 2])).toBe('U + VK 2');
    expect(formatKeybind([])).toBe('—');
  });
});

describe('steam-roots', () => {
  it('разбирает вывод reg query в нормализованный путь', () => {
    const output = [
      '',
      'HKEY_CURRENT_USER\\Software\\Valve\\Steam',
      '    SteamPath    REG_SZ    x:/examplesteam',
      '',
    ].join('\r\n');

    expect(parseRegQueryValue(output, 'SteamPath')).toBe('x:\\examplesteam');
    expect(parseRegQueryValue(output, 'Missing')).toBeNull();
    expect(normalizeRoot('X:\\ExampleSteam\\')).toBe('X:\\ExampleSteam');
    expect(dedupeRoots(['X:\\ExampleSteam', 'x:\\examplesteam', null])).toEqual(['X:\\ExampleSteam']);
  });

  it('читает пути библиотек из libraryfolders.vdf', () => {
    const vdf = ['"LibraryFolders"', '{', '	"1"', '	{', '		"path"		"X:\\ExampleSteam"', '	}', '}'].join('\n');

    expect(parseSteamLibraryPaths(vdf)).toEqual(['X:\\ExampleSteam']);
  });
});

describe('discoverGame', () => {
  const files = new Set([
    'X:\\ExampleSteam\\steamapps\\libraryfolders.vdf',
    'X:\\ExampleSteam\\steamapps\\common\\Path of Exile 2',
    'X:\\ExampleSteam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt',
    'C:\\Users\\tester\\Documents\\My Games\\Path of Exile 2',
    'C:\\Users\\tester\\Documents\\My Games\\Path of Exile 2\\poe2_production_Config.ini',
  ]);

  const fsStub: FileSystem = {
    exists: (target) => files.has(target.replaceAll('/', '\\')),
    readText: () => '"path"\t\t"X:\\\\ExampleSteam"\n',
    listDir: () => ['poe2_production_Config.ini', 'Filter'],
  };

  it('находит установку, лог и Config.ini', () => {
    const found = discoverGame(fsStub, { userProfile: 'C:\\Users\\tester', steamRoots: ['X:\\ExampleSteam'] });

    expect(found.installDir).toBe('X:\\ExampleSteam\\steamapps\\common\\Path of Exile 2');
    expect(found.clientLog).toBe('X:\\ExampleSteam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt');
    expect(found.configIni).toBe('C:\\Users\\tester\\Documents\\My Games\\Path of Exile 2\\poe2_production_Config.ini');
    expect(found.checked.length).toBeGreaterThan(3);
  });

  it('ничего не выдумывает, когда игры нет', () => {
    const empty: FileSystem = { exists: () => false, readText: () => '', listDir: () => [] };
    const found = discoverGame(empty, { userProfile: 'C:\\Users\\tester', steamRoots: ['E:\\Steam'] });

    expect(found.installDir).toBeNull();
    expect(found.configIni).toBeNull();
    expect(found.clientLog).toBeNull();
  });
});
