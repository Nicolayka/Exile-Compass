import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { I18n, type Dictionary } from '../../../src/core/platform/i18n';

const ru = JSON.parse(fs.readFileSync(path.join('locales', 'ru.json'), 'utf8')) as Dictionary;
const en = JSON.parse(fs.readFileSync(path.join('locales', 'en.json'), 'utf8')) as Dictionary;

describe('словари локализации', () => {
  it('ru и en содержат одинаковые ключи (F-81)', () => {
    const i18n = new I18n({ ru, en });

    expect(i18n.diff('ru', 'en')).toEqual({ onlyInA: [], onlyInB: [] });
  });

  it('в обоих словарях нет пустых строк', () => {
    for (const [name, dict] of Object.entries({ ru, en })) {
      for (const [key, value] of Object.entries(dict)) {
        const filled = typeof value === 'string' ? value.trim() !== '' : Object.values(value).every((form) => form.trim() !== '');
        expect(filled, `${name}:${key}`).toBe(true);
      }
    }
  });

  it('плюрализация русских форм идёт через Intl.PluralRules', () => {
    const i18n = new I18n({ ru, en }, 'ru');

    expect(i18n.t('stash.presets', { count: 1 }, 1)).toBe('1 пресет калибровки');
    expect(i18n.t('stash.presets', { count: 2 }, 2)).toBe('2 пресета калибровки');
    expect(i18n.t('stash.presets', { count: 5 }, 5)).toBe('5 пресетов калибровки');
    expect(i18n.t('stash.presets', { count: 21 }, 21)).toBe('21 пресет калибровки');
  });

  it('английская форма выбирается по active-языку', () => {
    const i18n = new I18n({ ru, en }, 'en');

    expect(i18n.t('stash.presets', { count: 1 }, 1)).toBe('1 calibration preset');
    expect(i18n.t('stash.presets', { count: 3 }, 3)).toBe('3 calibration presets');
  });
});

describe('I18n', () => {
  const tiny: Dictionary = { 'a.b': 'привет {name}', 'a.pl': { one: '{count} файл', few: '{count} файла', many: '{count} файлов', other: '{count} файлов' } };
  const other: Dictionary = { 'a.b': 'hello {name}' };

  it('подставляет переменные и оставляет неизвестные', () => {
    const i18n = new I18n({ ru: tiny, en: other }, 'ru');

    expect(i18n.t('a.b', { name: 'Мира' })).toBe('привет Мира');
    expect(i18n.t('a.b')).toBe('привет {name}');
  });

  it('падает на резервный язык и запоминает пропуск', () => {
    const i18n = new I18n({ ru: tiny, en: other }, 'en');

    expect(i18n.t('a.pl', { count: 2 }, 2)).toBe('2 файла');
    expect(i18n.missingKeys).toEqual(['en:a.pl']);
  });

  it('возвращает ключ и отмечает его, когда строки нет нигде', () => {
    const i18n = new I18n({ ru: tiny, en: other }, 'ru');

    expect(i18n.t('нет.такого.ключа')).toBe('нет.такого.ключа');
    expect(i18n.missingKeys).toContain('ru:нет.такого.ключа');
  });
});
