import { matchItemStats } from '../../src/core/features/market-api/stat-catalog';
import { sourceItemView } from '../../src/core/features/price-check/source-item-view';
import { parseItemString } from '../../src/core/features/price-check/item-parser';
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import PriceFilters from '../../src/renderer/PriceFilters.vue';
import type { OverlayApi, PriceCheckView } from '../../src/shared/ipc';
import ru from '../../locales/ru.json';
import { I18n, type Dictionary } from '../../src/core/platform/i18n';
let view: VueWrapper | null = null;
const api = { refinePrice: vi.fn(), setPriceInputFocus: vi.fn() };
const model = (): PriceCheckView => ({ state: 'ok', ranAt: 1, checkId: 'item-1', selectedStats: [], sourceItem: { title: ['Searing Siphoning Wand'], itemClass: 'Wands', rarity: 'magic', properties: [{ label: 'Requires', value: 'Level 12', flags: [] }] }, modifiers: [
  { key: 0, text: '+23 Life', candidates: [{ id: 'explicit.life', type: 'explicit', text: '# Life', values: [23] }] },
  { key: 1, text: 'Unknown', candidates: [] },
] });
beforeEach(() => { vi.clearAllMocks(); api.refinePrice.mockResolvedValue({ ok: true, code: 'ready' }); api.setPriceInputFocus.mockResolvedValue(undefined); window.marketRitual = api as unknown as OverlayApi; });
afterEach(() => { view?.unmount(); view = null; });
function mountView(value = model()) { view = mount(PriceFilters, { global: { stubs: { teleport: true } }, props: { view: value, t: key => key } }); return view; }
const action = (panel: VueWrapper, index = 0) => panel.findAll('.price-filter-actions button')[index]!;
describe('clickable copied-item parameters', () => {
  it('localizes types in the modifier picker and falls back for new trade categories', async () => {
    const value = model();
    value.modifiers![0]!.candidates.push(
      { id: 'augment.life', type: 'augment', text: '# к максимуму здоровья', values: [23] },
      { id: 'desecrated.life', type: 'desecrated', text: '# к максимуму здоровья', values: [23] },
      { id: 'future.life', type: 'future', text: '# к максимуму здоровья', values: [23] },
    );
    const i18n = new I18n({ ru: ru as Dictionary });
    view = mount(PriceFilters, { global: { stubs: { teleport: true } }, props: { view: value, t: key => i18n.t(key) } });
    await view.get('.price-property-toggle').trigger('click');
    expect(view.get('[data-stat-id="augment.life"]').text()).toContain('Свойство усилителя');
    expect(view.get('[data-stat-id="desecrated.life"]').text()).toContain('Очернённое свойство');
    expect(view.get('[data-stat-id="future.life"]').text()).toContain('Неизвестный тип свойства');
    await view.get('[data-stat-id="augment.life"]').trigger('click');
    expect(view.get('.price-variant-toggle').text()).toBe('Свойство усилителя');
  });
  it('opens the source picker above a row near the viewport bottom', async () => {
    const value = model();
    value.modifiers![0]!.candidates.push({ id: 'implicit.life', type: 'implicit', text: '# Life', values: [23] });
    view = mount(PriceFilters, { attachTo: document.body, props: { view: value, t: key => key } });
    const row = view.get('.price-filter-row');
    const top = window.innerHeight - 22;
    vi.spyOn(row.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, top, 460, 16));
    await row.get('.price-property-toggle').trigger('click');
    const popup = document.body.querySelector<HTMLElement>('.price-variant-options')!;
    expect(popup.parentElement).toBe(document.body);
    vi.spyOn(popup, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 460, 80));
    window.dispatchEvent(new Event('resize'));
    await view.vm.$nextTick();
    expect(popup.style.top).toBe(`${top - 84}px`);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await view.vm.$nextTick();
    expect(document.body.contains(popup)).toBe(false);
  });
  it('keeps one inline range editor for combined requirements while retaining all selected filters', async () => {
    const item = parseItemString('Класс предмета: Перчатки\nРедкость: Волшебный\nПерчатки\n--------\nТребуется: Уровень 16, 22 Ловк, 12 Инт');
    const value = model(); value.sourceItem = sourceItemView(item); value.modifiers = matchItemStats(item);
    const dex = value.modifiers.find(row => row.candidates[0]?.id === 'property.dex')!;
    const intelligence = value.modifiers.find(row => row.candidates[0]?.id === 'property.int')!;
    const panel = mountView(value);
    await panel.get(`[data-stat-row="${dex.key}"] button`).trigger('click');
    await panel.get(`[data-stat-row="${intelligence.key}"] button`).trigger('click');
    expect(panel.findAll('.price-combined-range')).toHaveLength(1);
    expect(panel.get('.price-filter-combined').classes()).toContain('active');
    expect(panel.get('.price-combined-range').attributes('title')).toBe('12 Инт');
    await action(panel).trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row:dex.key, id:'property.dex', min:22 }, { row:intelligence.key, id:'property.int', min:12 }]);
  });
  it('labels each contiguous modifier group once and keeps tiers per affix rather than per line', () => {
    const item = parseItemString('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\n{ Implicit Modifier }\n+23 to maximum Life\n+12 to Dexterity\n--------\n{ Prefix Modifier "Healthy" (Tier: 5) }\n+23 to maximum Life\n+12 to maximum Mana\n{ Prefix Modifier "Other" (Tier: 6) }\n20% increased Evasion Rating\n{ Suffix Modifier "of Speed" (Tier: 4) }\n10% increased Attack Speed\n{ Suffix Modifier "of Light" (Tier: 7) }\n5% increased Light Radius');
    const value = model(); value.sourceItem = sourceItemView(item); value.modifiers = matchItemStats(item);
    const panel = mountView(value);
    expect(panel.findAll('.implicit-badge')).toHaveLength(1);
    expect(panel.findAll('.affix-prefix .price-affix-badge')).toHaveLength(1);
    expect(panel.findAll('.affix-suffix .price-affix-badge')).toHaveLength(1);
    expect(panel.findAll('.group-prefix')).toHaveLength(1); expect(panel.findAll('.group-suffix')).toHaveLength(1);
    expect(panel.findAll('.affix-prefix .price-affix-tier').map(tag => tag.text())).toEqual(['T6','T5']);
  });
  it('lets an unlevelled granted skill be selected as base-type presence', async () => {
    const item = parseItemString('Класс предмета: Ловушки\nРедкость: Редкий\nSynthetic\nЛовушка в кувшине\n--------\nДарует умение: Ловушка со шрапнелью');
    const value = model(); value.sourceItem = sourceItemView(item); value.modifiers = matchItemStats(item);
    const row = value.modifiers.find(row => row.candidates[0]?.type === 'base-skill')!;
    const panel = mountView(value); const button = panel.get(`[data-stat-row="${row.key}"] .price-property-toggle`);
    expect(button.attributes('disabled')).toBeUndefined(); await button.trigger('click');
    expect(panel.text()).toContain('price.filters.baseSkill'); await action(panel).trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row: row.key, id: row.candidates[0]!.id }]);
  });
  it('recognizes unique groups and separates them from implicit properties', () => {
    const item = parseItemString('Item Class: Rings\nRarity: Unique\nSynthetic Unique\nIron Ring\n--------\n{ Implicit Modifier }\n+23 to maximum Life\n--------\n{ Unique Modifier }\n+12 to Dexterity');
    const value = model(); value.sourceItem = sourceItemView(item); value.modifiers = matchItemStats(item);
    const panel = mountView(value);
    expect(panel.find('.price-item-separator.group-unique').exists()).toBe(true);
    expect(panel.text()).not.toContain('Unique Modifier');
  });
  it('keeps combined requirements on one original line while each value remains selectable', async () => {
    const item = parseItemString('Класс предмета: Перчатки\nРедкость: Волшебный\nПерчатки\n--------\nТребуется: Уровень 16, 22 (unmet) Ловк, 12 Инт');
    const value = model(); value.sourceItem = sourceItemView(item); value.modifiers = matchItemStats(item);
    const panel = mountView(value);
    expect(panel.findAll('.price-combined-text')).toHaveLength(1);
    expect(panel.get('.price-combined-text').text()).toBe('Требуется: Уровень 16, 22 Ловк, 12 Инт');
    expect(panel.get('.price-combined-text .source-text-unmet').text()).toBe('22');
    const dex = value.modifiers.find(row => row.candidates[0]?.id === 'property.dex')!;
    await panel.get(`[data-stat-row="${dex.key}"] button`).trigger('click');
    expect(panel.findAll('.price-combined-range')).toHaveLength(1);
    await action(panel).trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row: dex.key, id: 'property.dex', min: 22 }]);
  });
  it('places an implicit label at the start and separates affix groups without adding modifier text lines', () => {
    const item = parseItemString('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\n{ Implicit Modifier }\n+23 to maximum Life\n--------\n{ Prefix Modifier "Healthy" (Tier: 3) }\n+23 to maximum Life\n{ Suffix Modifier "of Speed" (Tier: 4) }\n10% increased Attack Speed');
    const value = model(); value.sourceItem = sourceItemView(item); value.modifiers = matchItemStats(item);
    const panel = mountView(value);
    expect(panel.find('.implicit .implicit-badge').exists()).toBe(true);
    expect(panel.find('.price-item-separator.group-prefix').exists()).toBe(true);
    expect(panel.find('.price-item-separator.group-suffix').exists()).toBe(true);
    expect(panel.findAll('.price-affix-name')).toHaveLength(0);
  });
  it('selects defence text without checkbox decorations and preserves prefix/suffix identities', async () => {
    const item = parseItemString('Класс предмета: Нательные доспехи\nРедкость: Редкий\nSynthetic\nОдеяние аскета\n--------\nУклонение: 197\nЭнергетический щит: 63\n--------\n{ Префикс "Здоровый" (Уровень: 3) }\n+23 к максимуму здоровья\n{ Суффикс "проворства" (Уровень: 4) }\n+12 к ловкости');
    const value = model(); value.sourceItem = sourceItemView(item); value.modifiers = matchItemStats(item);
    const panel = mountView(value);
    expect(panel.find('.price-property-check').exists()).toBe(false); expect(panel.find('input[type="checkbox"]').exists()).toBe(false);
    expect(panel.get('.affix-prefix .price-affix-badge').text()).toBe('price.affix.prefix'); expect(panel.get('.affix-suffix .price-affix-badge').text()).toBe('price.affix.suffix');
    expect(panel.get('.affix-prefix .price-affix-tier').text()).toBe('T3'); expect(panel.get('.affix-suffix .price-affix-tier').text()).toBe('T4');
    const evasion = value.modifiers.find(row => row.candidates.some(c => c.id === 'property.ev'))!;
    await panel.get(`[data-stat-row="${evasion.key}"] .price-property-toggle`).trigger('click');
    expect(panel.get(`[data-stat-row="${evasion.key}"]`).classes()).toContain('active');
    await action(panel).trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row: evasion.key, id: 'property.ev', min: 197 }]);
  });
  it('shows the original title and properties immediately, without a dropdown or collapsed section', () => {
    const panel = mountView();
    expect(panel.get('.price-item-header').text()).toContain('Searing Siphoning Wand');
    expect(panel.findAll('.price-item-info').map(line => line.text())).toContain('Requires: Level 12');
    expect(panel.find('select').exists()).toBe(false); expect(panel.find('details').exists()).toBe(false);
    expect(panel.find('.price-filter-range').exists()).toBe(false);
    expect(panel.get('[data-stat-row="1"] .price-property-toggle').attributes('disabled')).toBeDefined();
  });
  it('highlights a clicked row, edits bounds on the right, and preserves them when toggled off and on', async () => {
    const panel = mountView(); const toggle = panel.get('[data-stat-row="0"] .price-property-toggle');
    await toggle.trigger('click');
    expect(toggle.attributes('aria-pressed')).toBe('true'); expect(panel.get('[data-stat-row="0"]').classes()).toContain('active');
    const fields = panel.findAll('input'); expect((fields[0]!.element as HTMLInputElement).value).toBe('23');
    await fields[0]!.setValue('20'); await fields[1]!.setValue('30'); await fields[0]!.trigger('click');
    expect(toggle.attributes('aria-pressed')).toBe('true'); expect(toggle.text()).toContain('+23 Life');
    await toggle.trigger('click'); expect(panel.find('.price-filter-range').exists()).toBe(false);
    await toggle.trigger('click'); expect((panel.findAll('input')[0]!.element as HTMLInputElement).value).toBe('20');
    await action(panel).trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row: 0, id: 'explicit.life', min: 20, max: 30 }]);
  });
  it('renders the granted skill once as a clickable row, with integer numeric spinner fields', async () => {
    const value = model();
    value.sourceItem!.properties.push({ label: 'Grants Skill', value: 'Level 7 Skeletal Warrior Minion', flags: [] });
    value.modifiers!.unshift({ key: 2, propertyIndex: 1, text: 'Grants Skill: Level 7 Skeletal Warrior Minion', candidates: [{ id: 'skill.summon_skeleton_warrior', type: 'skill', text: 'Grants Skill: Level # Skeletal Warrior Minion', values: [7] }] });
    const panel = mountView(value); expect(panel.findAll('.price-item-info').map(line => line.text()).join(' ')).not.toContain('Skeletal Warrior');
    await panel.get('[data-stat-row="2"] .price-property-toggle').trigger('click');
    const input = panel.get('[data-stat-row="2"] input');
    expect(input.attributes('type')).toBe('number'); expect(input.attributes('step')).toBe('1'); expect(input.attributes('min')).toBe('1');
    await input.setValue('8'); await action(panel).trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row: 2, id: 'skill.summon_skeleton_warrior', min: 8 }]);
  });
  it('keeps the original source-line order while interleaving static and selectable properties', () => {
    const value = model(); value.sourceItem!.lines = [
      { lineIndex: 4, text: 'Requires: Level 12', separator: false },
      { lineIndex: 5, text: '+23 Life', separator: false },
      { lineIndex: 6, text: '--------', separator: true },
      { lineIndex: 7, text: 'Some description', separator: false },
    ]; value.modifiers![0]!.lineIndex = 5;
    const panel = mountView(value); const nodes = panel.findAll('.price-item-info, .price-filter-row, .price-item-separator');
    expect(nodes.slice(0, 4).map(node => node.text())).toEqual(['Requires: Level 12', '+23 Life', '', 'Some description']);
  });
  it('uses the automatically resolved ID without requiring a source-choice click', async () => {
    const value = model(); value.modifiers![0]!.candidates.push({ id: 'fractured.life', type: 'fractured', text: '# Life', values: [23] }); value.modifiers![0]!.preferredId = 'explicit.life';
    const panel = mountView(value); await panel.get('.price-property-toggle').trigger('click');
    expect(panel.find('.price-variant-toggle').exists()).toBe(false); await action(panel).trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row: 0, id: 'explicit.life', min: 23 }]);
  });
  it('renders the unmet attribute value separately from the available requirement text', () => {
    const value = model(); value.modifiers = [];
    value.sourceItem = sourceItemView(parseItemString('Класс предмета: Перчатки\nРедкость: Волшебный\nОбмотанные наручи\n--------\nТребуется: Уровень 16, 22 (unmet) Ловк'));
    const panel = mountView(value);
    expect(panel.get('.source-text-unmet').text()).toBe('22');
    expect(panel.text()).toContain('Требуется: Уровень 16, 22 Ловк'); expect(panel.text()).not.toContain('(unmet)');
  });
  it('blocks invalid ranges and allows an explicit return to base-only search', async () => {
    const panel = mountView(); await panel.get('.price-property-toggle').trigger('click');
    await panel.findAll('input')[1]!.setValue('10'); await action(panel).trigger('click');
    expect(api.refinePrice).not.toHaveBeenCalled(); expect(panel.get('[role="alert"]').text()).toBe('price.filters.invalid');
    await action(panel, 1).trigger('click'); await flushPromises(); expect(api.refinePrice).toHaveBeenCalledWith('item-1', []);
  });
  it('uses inline source buttons for ambiguous properties, without changing the property text', async () => {
    const value = model(); value.modifiers![0]!.candidates.push({ id: 'implicit.life', type: 'implicit', text: '# Life', values: [23] });
    const panel = mountView(value); await panel.get('.price-property-toggle').trigger('click');
    expect(panel.findAll('.price-variant-options button')).toHaveLength(2); expect(panel.find('select').exists()).toBe(false);
    await action(panel).trigger('click'); expect(api.refinePrice).not.toHaveBeenCalled();
    await panel.get('[data-stat-id="implicit.life"]').trigger('click'); expect(panel.find('.price-variant-options').exists()).toBe(false);
    api.refinePrice.mockResolvedValue({ ok: false, code: 'stale' }); await action(panel).trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row: 0, id: 'implicit.life', min: 23 }]);
    expect(panel.get('[role="alert"]').text()).toBe('price.filters.stale');
  });
});

it('distinguishes implicit modifiers while preserving unknown and unmet styling', () => {
  const value = model();
  value.modifiers![0]!.sourceKind = 'implicit';
  value.modifiers![1]!.sourceKind = 'implicit';
  const panel = mountView(value);
  expect(panel.get('[data-stat-row="0"]').classes()).toContain('implicit');
  expect(panel.get('[data-stat-row="1"]').classes()).toEqual(expect.arrayContaining(['implicit', 'unavailable']));
});

it('lets a skill buyer choose the exact desired number of support sockets', async () => {
  const item = parseItemString('Item Class: Skill Gems\nRarity: Gem\nSkeletal Sniper\n--------\nLevel: 2');
  const value = model(); value.sourceItem = sourceItemView(item); value.modifiers = matchItemStats(item);
  const panel = mountView(value); const row = value.modifiers.find(row => row.preferredId === 'property.gem_sockets')!;
  await panel.get('[data-stat-row="' + row.key + '"] .price-property-toggle').trigger('click');
  const fields = panel.findAll('input'); await fields[0]!.setValue('4'); await fields[1]!.setValue('4');
  await action(panel).trigger('click'); await flushPromises();
  expect(api.refinePrice).toHaveBeenCalledWith('item-1', [{ row: row.key, id: 'property.gem_sockets', min: 4, max: 4 }]);
});

it('presents corruption-upgrade metadata as a compact label and muted tags without altering the copied item',()=>{const raw='Класс предмета: Копья\nРедкость: Уникальный\nВетер Дэва\nВоинское копьё\n--------\n{ Улучшение от осквернения — Урон, Стихийный, Молния, Атака }\nДобавляет от 2 до 39 урона от молнии';const item=parseItemString(raw),value=model();value.sourceItem=sourceItemView(item);value.modifiers=matchItemStats(item);const panel=mountView(value);expect(panel.get('.price-corruption-label').text()).toBe('Улучшение от осквернения');expect(panel.get('.price-corruption-tags').text()).toBe('Урон · Стихийный · Молния · Атака');expect(panel.get('.price-corruption-heading').text()).not.toContain('{');expect(panel.get('.price-corruption-heading').text()).not.toContain('}');expect(item.raw).toBe(raw);expect(panel.text()).toContain('Добавляет от 2 до 39 урона от молнии');});
