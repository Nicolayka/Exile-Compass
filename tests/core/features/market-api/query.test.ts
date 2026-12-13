import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { buildSearchQuery } from '../../../../src/core/features/market-api/query';

function fixture(name: string) {
  return parseItemString(fs.readFileSync(path.join('fixtures', 'clipboard', name), 'utf8'));
}

describe('buildSearchQuery', () => {
  it('для редкого предмета имя в запрос не идёт — сайт отвергает его как неизвестное', () => {
    const item = fixture('2026-12-12T21-15-03__003-Нательные доспехи.txt');
    const built = buildSearchQuery(item);

    expect(built.body.query.type).toBe('Вощёный плащ');
    expect(built.body.query.name).toBeUndefined();
    expect(built.assumptions.join(' ')).toContain('не попало');
    expect(built.body.query.stats).toBeUndefined();
    expect(built.unresolved.length).toBe(item.mods.length);
    expect(built.body.sort).toEqual({ price: 'asc' });
  });

  it('уникальный предмет ищет по имени', () => {
    const built = buildSearchQuery({
      ...fixture('2026-12-12T21-15-03__003-Нательные доспехи.txt'),
      rarity: 'Уникальный',
      name: 'Шива',
    });

    expect(built.body.query.name).toBe('Шива');
    expect(built.body.query.type).toBe('Вощёный плащ');
  });

  it('с резолвером собирает подтверждённую структуру stats', () => {
    const item = fixture('2026-12-12T21-15-03__003-Нательные доспехи.txt');
    const built = buildSearchQuery(item, {
      resolver: (mod) => (mod.text.includes('уклонению') ? 'explicit.stat_111' : null),
      status: 'online',
    });

    expect(built.body.query.status).toEqual({ option: 'online' });
    expect(built.body.query.stats).toEqual([
      {
        type: 'and',
        disabled: false,
        filters: [{ id: 'explicit.stat_111', value: { min: 5 }, disabled: false }],
      },
    ]);
    expect(built.unresolved.length).toBe(item.mods.length - 1);
  });

  it('обрезает слишком длинный список модификаторов и относит лишнее к unresolved', () => {
    const item = fixture('2026-12-12T21-15-03__003-Нательные доспехи.txt');
    const built = buildSearchQuery(item, { resolver: () => 'explicit.stat_any', maxStats: 2 });

    expect(built.body.query.stats?.[0]?.filters.length).toBe(2);
    expect(built.unresolved.length).toBe(item.mods.length - 2);
  });

  it('прайс-фильтр использует подтверждённую валюту лиги', () => {
    const item = fixture('2026-12-12T21-15-03__003-Нательные доспехи.txt');
    const built = buildSearchQuery(item, { price: { min: 5 }, collapse: false });

    expect(built.body.query.filters).toEqual({
      trade_filters: {
        filters: { sale_type: { option: 'any' }, collapse: { option: 'false' }, price: { option: 'exalted', min: 5 } },
      },
    });
  });

  it('валюта получает отдельную оговорку о неподтверждённой форме пакетного запроса', () => {
    const item = fixture('2026-12-12T21-15-03__006-Валюта.txt');
    const built = buildSearchQuery(item);

    expect(built.body.query.type).toBe('Сфера превращения');
    expect(built.assumptions.join(' ')).toContain('валюты');
  });
});
