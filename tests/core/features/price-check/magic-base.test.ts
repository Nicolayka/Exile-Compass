import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
const sample = fs.readFileSync('tests/fixtures/magic-wand-ru.txt', 'utf8').replace(/^\uFEFF/, '');
describe('magic base type regression from the reported wand', () => {
  it('extracts the base without confusing it with the single decorated title', () => {
    const item = parseItemString(sample);
    expect(item.baseType).toBe('Вытягивающий жезл');
    expect(item.name).toBeNull();
    expect(item.ilvl).toBe(21);
    expect(item.groups.map(group => group.affix)).toEqual(['Пылкий', 'угрозы']);
    expect(item.mods).toHaveLength(2);
    expect(item.mods[0]).toMatchObject({ value: 17, min: 16, max: 18, group: { affix: 'Пылкий' } });
    expect(item.raw).toBe(sample);
    const withDescription = parseItemString(sample + '\n--------\nОписание предмета без модификаторов');
    expect(withDescription.mods).toHaveLength(2);
    expect(withDescription.freeText).toContain('Описание предмета без модификаторов');
  });
  it('sends the bare base type through the full price-check path', async () => {
    const client = { search: vi.fn().mockResolvedValue({ id: 'query', result: [] }), listings: vi.fn() };
    expect((await runPriceCheck({ client, readClipboard: () => sample, now: () => 0 })).kind).toBe('no-results');
    expect(client.search).toHaveBeenCalledWith(expect.objectContaining({ query: expect.objectContaining({ type: 'Вытягивающий жезл' }) }));
    expect(client.search.mock.calls[0]![0].query.name).toBeUndefined();
  });
  it.each([
    ['Пылкий Вытягивающий жезл', 'Пылкий', 'prefix', 'Вытягивающий жезл'],
    ['Вытягивающий жезл угрозы', 'угрозы', 'suffix', 'Вытягивающий жезл'],
    ['Searing Siphoning Wand of Menace', 'of Menace', 'suffix', 'Searing Siphoning Wand'],
    ['Wand of the Sage', 'of the Sage', 'suffix', 'Wand'],
    ['Пылкий камень жезл', 'камень', 'prefix', 'Пылкий камень жезл'],
    ['Greater Wand', 'Great', 'prefix', 'Greater Wand'],
  ])('removes only a known boundary affix from %s', (title, affix, kind, expected) => {
    const header = kind === 'prefix' ? 'Префикс' : 'Суффикс';
    const text = `Класс предмета: Жезлы\nРедкость: Волшебный\n${title}\n--------\n{ ${header} "${affix}" (Уровень: 1) }`;
    expect(parseItemString(text, { locale: 'ru', types: [], updatedAt: 0 }).baseType).toBe(expected);
  });
  it('preserves ordinary and rare bases while resolving unannotated magic titles from the catalog', () => {
    expect(parseItemString(sample.replace('Волшебный', 'Обычный')).baseType).toBe('Пылкий Вытягивающий жезл угрозы');
    expect(parseItemString(sample.replace('Волшебный', 'Редкий').replace('Пылкий Вытягивающий жезл угрозы', 'Имя\nПылкий Вытягивающий жезл угрозы')).baseType).toBe('Пылкий Вытягивающий жезл угрозы');
    expect(parseItemString(sample.split('{ Префикс')[0]!).baseType).toBe('Вытягивающий жезл');
  });
});
