import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildTooltip, nameColorClass, stripBilingual } from '../../../../src/core/features/price-check/tooltip';
import { parseListings } from '../../../../src/core/features/market-api/client';

const payload = JSON.parse(fs.readFileSync(path.join('tests', 'fixtures', 'trade-fetch-response.json'), 'utf8'));

describe('двуязычная разметка ответов сайта', () => {
  it('сворачивает [English|Русское] в нужную половину', () => {
    expect(stripBilingual('15% увеличение [Spirit|духа]', 'ru')).toBe('15% увеличение духа');
    expect(stripBilingual('15% increased [Spirit|духа]', 'en')).toBe('15% increased Spirit');
    expect(stripBilingual('обычный текст без скобок', 'ru')).toBe('обычный текст без скобок');
  });
});

describe('тултип предмета из живого ответа', () => {
  it('показывает собственные свойства обоих форматов перед явными свойствами', () => {
    const [listing] = parseListings({ result: [{ id: 'implicit', item: {
      implicitMods: ['Удары из засады подпитываются Лунарис', { description: '+10 к [Strength|силе]' }, null, {}],
      explicitMods: [{ description: '20% увеличение физического урона' }],
    } }] }, 'ru');
    expect(listing?.item.tooltip.lines).toEqual([
      { text: 'Удары из засады подпитываются Лунарис', kind: 'mod', affix: 'implicit' },
      { text: '+10 к силе', kind: 'mod', affix: 'implicit' },
      { text: '20% увеличение физического урона', kind: 'mod' },
    ]);
  });

  const listing = parseListings(payload, 'ru')[0];
  if (!listing) throw new Error('в фикстуре нет объявлений');
  const tooltip = listing.item.tooltip;

  it('собирает строки в порядке игрового окна предмета', () => {
    expect(tooltip.lines.map((line) => line.kind)).toEqual([
      'name',
      'type',
      'property',
      'property',
      'requirement',
      'meta',
      'mod',
      'mod',
      'mod',
      'mod',
      'mod',
      'mod',
      'meta',
      'skill',
    ]);
    expect(tooltip.lines[0]?.text).toBe('Символическая звезда');
    expect(tooltip.lines[1]?.text).toBe('Гремящий скипетр');
  });

  it('свойства и требования читаемы, модификаторы переведены', () => {
    const texts = tooltip.lines.map((line) => line.text);

    expect(texts).toContain('Дух: 115');
    expect(texts.some((text) => text.startsWith('Требуется: Уровень 12'))).toBe(true);
    expect(texts).toContain('Уровень предмета: 15');
    expect(texts).toContain('15% увеличение духа');
    expect(texts).toContain('+21 к максимуму маны');
  });

  it('размер предмета в ячейках приходит из w и h', () => {
    expect([tooltip.width, tooltip.height]).toEqual([2, 3]);
  });

  it('цвет имени соответствует типу рамки', () => {
    expect(nameColorClass(tooltip.frameType)).toBe('tone-rare');
    expect(nameColorClass('Unique')).toBe('tone-unique');
    expect(nameColorClass(null)).toBe('tone-normal');
  });

  it('английская версия не содержит русской половины разметки', () => {
    const en = parseListings(payload, 'en')[0]?.item.tooltip;
    const mod = en?.lines.find((line) => line.kind === 'mod');

    expect(mod?.text).toContain('Spirit');
    expect(mod?.text).not.toContain('|');
  });
});
