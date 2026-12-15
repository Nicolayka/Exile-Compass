// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CraftingHelper from '../../src/renderer/CraftingHelper.vue';
import LootFilterEditor from '../../src/renderer/LootFilterEditor.vue';
import type { OverlayApi } from '../../src/shared/ipc';
import { webcrypto } from 'node:crypto';
import { serializeHiddenTypes,readHiddenTypes } from '../../src/core/features/loot-filter-hidden-types';
import { defaultLootRule } from '../../src/core/features/loot-filter';
import { serializeLootFilter, readLootFilter } from '../../src/core/features/loot-filter-document';

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });
it('applies the white-equipment template and restores editable groups and exceptions', async () => {
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor,{ props: { language: 'ru', t: key => key } });
  await wrapper.get('.rule-template').setValue('hide-white-keep-jewellery');
  expect((wrapper.get('.rule-scope').element as HTMLSelectElement).value).toBe('groups');
  expect(wrapper.get('[data-rule-group="equipment"]').attributes('aria-pressed')).toBe('true');
  for (const id of ['rings','belts','amulets']) expect(wrapper.get('[data-rule-exception="' + id + '"]').attributes('aria-pressed')).toBe('true');
  expect(wrapper.get('.group-summary').text()).toContain('filter.forceExceptions');
  const saveButton = () => wrapper.findAll('button').find(button => button.text() === 'filter.save')!;
  await saveButton().trigger('click'); await flushPromises();
  const exported = save.mock.calls[0]![0] as string;
  expect(readLootFilter(exported).rules[0]).toMatchObject({ scope: 'groups', groups: ['equipment'], rarity: 'Normal', show: false, excludedGroups: ['rings','belts','amulets'], showExcluded: true });
  const file = wrapper.get('.filter-editor > input[type=file]');
  Object.defineProperty(file.element,'files',{ configurable: true, value: [new File([exported],'ExileCompass.filter')] });
  await file.trigger('change'); await flushPromises();
  expect(wrapper.findAll('.own-rule-list li')).toHaveLength(1);
  expect(wrapper.get('[data-rule-exception="rings"]').attributes('aria-pressed')).toBe('true');
  await wrapper.get('[data-rule-exception="rings"]').trigger('click');
  await wrapper.get('.filter-rule-body .check input[type=checkbox]').setValue(false);
  await saveButton().trigger('click'); await flushPromises();
  const changed = readLootFilter(save.mock.calls.at(-1)![0] as string);
  expect(changed.rules).toHaveLength(1);
  expect(changed.rules[0]).toMatchObject({ excludedGroups: ['belts','amulets'], showExcluded: false });
  wrapper.unmount();
});
it('allows composing group rules manually and adding a template without replacing existing rules', async () => {
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor,{ props: { t: key => key } });
  await wrapper.get('.rule-scope').setValue('groups');
  await wrapper.get('[data-rule-group="weapons"]').trigger('click');
  expect(wrapper.get('[data-rule-group="equipment"]').attributes('aria-pressed')).toBe('false');
  await wrapper.get('.rule-apply').trigger('click');
  await wrapper.get('.rule-template').setValue('hide-white-keep-jewellery');
  await wrapper.findAll('button').find(button => button.text() === 'filter.save')!.trigger('click');
  expect(readLootFilter(save.mock.calls[0]![0] as string).rules).toHaveLength(2);
  wrapper.unmount();
});
it('reloads a saved Wisdom Scroll rule and saves edits without duplicating it', async () => {
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor, { props: { language: 'ru', t: key => key } });
  const initial = serializeLootFilter([{ ...defaultLootRule(), base: 'Scroll of Wisdom', text: '#112233', size: 38, sound: 6, volume: 160 }], '# Original license\nShow\nBaseType "Divine Orb"');
  const input = wrapper.get('.filter-editor > input[type=file]');
  const load = async (text: string) => {
    Object.defineProperty(input.element,'files',{ configurable: true, value: [new File([text],'ExileCompass.filter')] });
    await input.trigger('change'); await flushPromises();
  };
  await load(initial);
  expect(wrapper.get('.own-rule-list').text()).toContain('Свиток мудрости');
  expect((wrapper.get('input[type=color]').element as HTMLInputElement).value).toBe('#112233');
  expect((wrapper.get('input[max="45"]').element as HTMLInputElement).value).toBe('38');
  expect((wrapper.get('.filter-sound-controls select').element as HTMLSelectElement).value).toBe('6');
  await wrapper.get('input[max="45"]').setValue('42');
  await wrapper.get('input[type=color]').setValue('#aabbcc');
  await wrapper.findAll('button').find(button => button.text() === 'filter.save')!.trigger('click');
  const exported = save.mock.calls[0]![0] as string;
  expect(readLootFilter(exported).rules).toHaveLength(1);
  expect(readLootFilter(exported).rules[0]).toMatchObject({ base: 'Scroll of Wisdom', size: 42, text: '#aabbcc', sound: 6, volume: 160 });
  await load(exported);
  expect(wrapper.findAll('.own-rule-list li')).toHaveLength(1);
  expect((wrapper.get('input[max="45"]').element as HTMLInputElement).value).toBe('42');
  wrapper.unmount();
});
it('loads native rule settings and preserves all conditions when editing the source', async () => {
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor,{ props: { language: 'ru', t: key => key } });
  const text = '# Original license\nShow\nClass "Stackable Currency"\nBaseType == "Scroll of Wisdom" "Transmutation Shard"\nAreaLevel <= 65\nSetFontSize 35\nSetTextColor 10 20 30 128\nPlayEffect Yellow';
  const input = wrapper.get('.filter-editor > input[type=file]');
  Object.defineProperty(input.element,'files',{ configurable: true, value: [new File([text],'source.filter')] });
  await input.trigger('change'); await flushPromises();
  expect(wrapper.get('.source-rule-context').text()).toContain('Осколок превращения');
  await wrapper.get('input[max="45"]').setValue('40');
  await wrapper.findAll('button').find(button => button.text() === 'filter.save')!.trigger('click');
  const exported = save.mock.calls[0]![0] as string;
  expect(exported).toContain('AreaLevel <= 65');
  expect(exported).toContain('SetFontSize 40');
  expect(exported).toContain('SetTextColor 10 20 30 128');
  expect(exported).toContain('# Original license');
  expect(exported).not.toContain('# Exile Compass rule');
  wrapper.unmount();
});
it('requires a preview before applying a preset and preserves user rules and author headers', async () => {
  const text = '# NeverSink copyright and license\n# Path of Exile 2\nShow\nBaseType == "Divine Orb"\nSetTextColor 255 0 0\nSetFontSize 45';
  const preset = vi.fn().mockResolvedValue({ id: '2-SEMI-STRICT', version: '1.0.0a', publishedAt: '2026-12-11T22:21:49Z', text });
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { filterPreset: preset, saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor, { props: { language: 'ru', t: key => key } });
  expect(wrapper.text()).not.toContain('filter.usePreset');
  await wrapper.get('.filter-rule input[type=search]').setValue('Железное кольцо');
  await wrapper.get('.base-choices button').trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filter.add')!.trigger('click');
  await wrapper.get('.preset-controls button').trigger('click'); await flushPromises();
  expect(preset).toHaveBeenCalledWith('2-SEMI-STRICT');
  expect(wrapper.get('.preset-version').text()).toContain('1.0.0a');
  expect(wrapper.get('.preset-samples').text()).toContain('Божественная сфера');
  await wrapper.findAll('button').find(button => button.text() === 'filter.usePreset')!.trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filterUpdate.apply')!.trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filter.save')!.trigger('click');
  const exported = save.mock.calls[0]![0] as string;
  expect(exported).toContain(text);
  expect(exported.indexOf('BaseType == "Iron Ring"')).toBeLessThan(exported.indexOf('# NeverSink copyright'));
  await wrapper.findAll('button').find(button => button.text() === 'filter.undoPreset')!.trigger('click');
  expect(wrapper.get('textarea').element.value).toBe('');
  expect(wrapper.get('.filter-rules').text()).toContain('Железное кольцо');
  wrapper.unmount();
});
it('ignores a stale preview after the strictness selection changes', async () => {
  let finish!: (value: unknown) => void;
  window.marketRitual = { filterPreset: vi.fn(() => new Promise(resolve => { finish = resolve; })) } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor, { props: { t: key => key } });
  await wrapper.get('.preset-controls button').trigger('click');
  await wrapper.get('.preset-controls select').setValue('3-STRICT');
  finish({ id: '2-SEMI-STRICT', version: '1.0.0a', publishedAt: '2026-12-11', text: 'Show' });
  await flushPromises();
  expect(wrapper.find('.preset-picker .preset-samples').exists()).toBe(false);
  expect(wrapper.text()).not.toContain('filter.usePreset');
  wrapper.unmount();
});
it.each([false,true])('exports a custom melody with an imported source rule: %s', async (imported) => {
  vi.stubGlobal('crypto', webcrypto);
  const OriginalURL = URL;
  const revoke = vi.fn();
  vi.stubGlobal('URL', class extends OriginalURL { static override createObjectURL() { return 'blob:custom-alert'; } static override revokeObjectURL = revoke; });
  const play = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('Audio', vi.fn(function () { return { play, pause: vi.fn(), volume: 1 }; }));
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor, { props: { language: 'ru', t: key => key } });
  if (imported) {
    const input = wrapper.get('.filter-editor > input[type=file]');
    Object.defineProperty(input.element,'files',{ configurable: true, value: [new File(['Show\nBaseType "Iron Ring"\nSetFontSize 32\nPlayAlertSound 2 200'],'base.filter')] });
    await input.trigger('change'); await flushPromises();
  }
  const upload = wrapper.get('.filter-sound-controls input[type=file]');
  Object.defineProperty(upload.element, 'files', { configurable: true, value: [new File(['RIFF0000WAVEdata'], 'my-alert.wav', { type: 'audio/wav' })] });
  await upload.trigger('change');
  await vi.waitFor(() => expect(play).toHaveBeenCalled());
  const fileName = (wrapper.get('.filter-sound-controls select').element as HTMLSelectElement).value;
  expect(fileName).toMatch(/^ExileCompass-alert-[a-f0-9]{20}\.wav$/);
  if (!imported) { await wrapper.get('.filter-rule input[type=search]').setValue('Железное кольцо'); await wrapper.get('.base-choices button').trigger('click'); }
  await wrapper.get('.rule-apply').trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filter.save')!.trigger('click');
  expect(save).toHaveBeenCalledWith(expect.stringContaining('CustomAlertSound "' + fileName + '" 200'), [{ name: fileName, data: Buffer.from('RIFF0000WAVEdata').toString('base64') }]);
  wrapper.unmount();
  expect(revoke).toHaveBeenCalledWith('blob:custom-alert');
});
it('previews the selected built-in sound at the chosen volume and exports it', async () => {
  const play = vi.fn().mockResolvedValue(undefined); const pause = vi.fn();
  const audio = { play, pause, volume: 1 };
  const AudioMock = vi.fn(function () { return audio; });
  vi.stubGlobal('Audio', AudioMock);
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor, { props: { language: 'ru', t: key => key } });
  await wrapper.get('.filter-sound-controls select').setValue('7');
  expect(AudioMock).toHaveBeenLastCalledWith('https://www.filterblade.xyz/assets/sounds/AlertSound7.mp3');
  expect(play).toHaveBeenCalledOnce();
  await wrapper.get('input[type=range]').setValue('120');
  expect(audio.volume).toBe(.4);
  await wrapper.get('.filter-rule input[type=search]').setValue('Железное кольцо');
  await wrapper.get('.base-choices button').trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filter.add')!.trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filter.save')!.trigger('click');
  expect(save).toHaveBeenCalledWith(expect.stringContaining('PlayAlertSound 7 120'));
  wrapper.unmount();
  expect(pause).toHaveBeenCalled();
});
it('shows countdown and preserves the actual native capture error', async () => {
  vi.useFakeTimers();
  let finish!: (value: { ok: false; code: 'cursor-moved' }) => void;
  const legacy = vi.fn();
  window.marketRitual = {
    captureCraftItem: vi.fn(() => new Promise(resolve => { finish = resolve; })),
    captureRelic: legacy,
  } as unknown as OverlayApi;
  const wrapper = mount(CraftingHelper, { props: { t: key => key === 'tools.captureCountdown' ? '{seconds} seconds' : key } });
  await wrapper.get('button').trigger('click');
  expect(wrapper.get('[role=status]').text()).toBe('3 seconds');
  await vi.advanceTimersByTimeAsync(2000);
  expect(wrapper.get('[role=status]').text()).toBe('1 seconds');
  await vi.advanceTimersByTimeAsync(1000);
  expect(wrapper.get('[role=status]').text()).toBe('tools.capturing');
  finish({ ok: false, code: 'cursor-moved' });
  await flushPromises();
  expect(wrapper.get('[role=status]').text()).toBe('price.capture.cursor-moved');
  expect(legacy).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
  wrapper.unmount();
});
it('releases editing before capture and accepts an item with a trade note', async () => {
  window.marketRitual = { captureRelic: vi.fn().mockResolvedValue('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\nItem Level: 80\n--------\nNote: ~b/o 2 exalted') } as unknown as OverlayApi;
  const wrapper = mount(CraftingHelper, { props: { t: key => key } });
  await wrapper.get('button').trigger('click');
  await flushPromises();
  expect(wrapper.emitted('capture')).toHaveLength(1);
  expect(wrapper.text()).toContain('Iron Ring');
  expect(wrapper.text()).not.toContain('tools.invalidItem');
  wrapper.unmount();
});
it('reports failed capture separately from invalid item data', async () => {
  window.marketRitual = { captureRelic: vi.fn().mockResolvedValue(null) } as unknown as OverlayApi;
  const wrapper = mount(CraftingHelper, { props: { t: key => key } });
  await wrapper.get('button').trigger('click');
  await flushPromises();
  expect(wrapper.get('[role=status]').text()).toBe('tools.captureFailed');
  wrapper.unmount();
});
it('finds a Russian base and saves the canonical English name', async () => {
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor, { props: { language: 'ru', t: key => key } });
  await wrapper.get('.filter-rule input[type=search]').setValue('Железное кольцо');
  await wrapper.get('.base-choices button').trigger('click');
  expect(wrapper.get('.selected-base').text()).toContain('Железное кольцо');
  await wrapper.findAll('button').find(button => button.text() === 'filter.add')!.trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filter.save')!.trigger('click');
  expect(save).toHaveBeenCalledWith(expect.stringContaining('BaseType == "Iron Ring"'));
  wrapper.unmount();
});

it('offers currency beyond the first page and exports Russian currency selection', async () => {
  const save = vi.fn().mockResolvedValue({ file: 'ExileCompass.filter' });
  window.marketRitual = { saveLootFilter: save } as unknown as OverlayApi;
  const wrapper = mount(LootFilterEditor, { props: { language: 'ru', t: key => key } });
  await wrapper.get('.filter-category').setValue('currency');
  expect(wrapper.findAll('.base-choices button:not(.load-more)')).toHaveLength(40);
  await wrapper.get('.load-more').trigger('click');
  expect(wrapper.findAll('.base-choices button:not(.load-more)')).toHaveLength(80);
  await wrapper.get('.filter-rule input[type=search]').setValue('Сфера возвышения');
  await wrapper.findAll('.base-choices button').find(button => button.text() === 'Сфера возвышения')!.trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filter.add')!.trigger('click');
  await wrapper.findAll('button').find(button => button.text() === 'filter.save')!.trigger('click');
  expect(save).toHaveBeenCalledWith(expect.stringContaining('BaseType == "Exalted Orb"'));
  await wrapper.get('.filter-category').setValue('sanctum');
  await wrapper.get('.filter-rule input[type=search]').setValue('');
  expect(wrapper.findAll('.base-choices button:not(.load-more)')).toHaveLength(7);
  wrapper.unmount();
});
it('selects several exclusions and only removes the clicked subtype from a selected parent',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const w=mount(LootFilterEditor,{props:{language:'en',t:key=>key}});await w.get('.rule-scope').setValue('groups');
 for(const id of ['rings','belts','amulets'])await w.get('[data-rule-exception="'+id+'"]').trigger('click');
 for(const id of ['rings','belts','amulets','jewellery'])expect(w.get('[data-rule-exception="'+id+'"]').attributes('aria-pressed')).toBe('true');
 await w.get('[data-rule-exception="rings"]').trigger('click');
 expect(w.get('[data-rule-exception="rings"]').attributes('aria-pressed')).toBe('false');
 for(const id of ['belts','amulets'])expect(w.get('[data-rule-exception="'+id+'"]').attributes('aria-pressed')).toBe('true');
 await w.get('[data-rule-exception="boots"]').trigger('click');await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();
 expect(readLootFilter(save.mock.calls[0]![0]).rules[0]!.excludedGroups).toEqual(['boots','belts','amulets']);w.unmount();
});
it('adds a captured-type Hide before the intact base, restores it after reload and removes it without touching the base',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const source='# Source license\r\nImport "original.filter" Optional\r\nShow\r\n    BaseType "Iron Ring" "Gold Ring"\r\n    SetTextColor 10 20 30 180\r\n    PlayAlertSound 7 200\r\n';
 const text='Класс предмета: Кольца\nРедкость: Редкий\nТест\nЖелезное кольцо\n--------\nУровень предмета: 80';
 const w=mount(LootFilterEditor,{props:{language:'ru',t:key=>key,initialText:text}});await flushPromises();
 expect(w.get('.hide-captured-type').attributes('disabled')).toBeDefined();
 const input=w.get('.filter-editor > input[type=file]');
 const load=async(value:string,name='base.filter')=>{Object.defineProperty(input.element,'files',{configurable:true,value:[new File([value],name)]});await input.trigger('change');await flushPromises();};
 await load(source);expect(w.get('.hide-captured-type').attributes('disabled')).toBeUndefined();
 expect(w.get('.capture-rarity [data-rarity="Rare"]').attributes('aria-pressed')).toBe('true');
 await w.get('.hide-captured-type').trigger('click');expect(w.find('.hide-captured-type').exists()).toBe(false);expect(w.get('.capture-rule-added').text()).toBe('filter.hidden.addedShort');
 expect(w.findAll('.hidden-type-row')).toHaveLength(1);
 const saveButton=()=>w.findAll('button').find(b=>b.text()==='filter.save')!;
 await saveButton().trigger('click');await flushPromises();const exported=save.mock.calls.at(-1)![0] as string;
 expect(exported).toContain('Hide\n    BaseType == "Iron Ring"\n    Rarity Rare');expect(exported.endsWith(source)).toBe(true);
 await load(exported,'ExileCompass.filter');expect(w.findAll('.hidden-type-row')).toHaveLength(1);
 await w.get('.hidden-type-row .remove-hidden-rule').trigger('click');await saveButton().trigger('click');await flushPromises();
 expect(save.mock.calls.at(-1)![0]).toBe(source);
 await w.findAll('button').find(b=>b.text()==='filter.hidden.undo')!.trigger('click');expect(w.findAll('.hidden-type-row')).toHaveLength(1);
 w.unmount();
});

it('creates all-shields rules with rarity, level and Show exceptions from a captured item',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const w=mount(LootFilterEditor,{props:{language:'en',t:key=>key,initialText:'Item Class: Tower Shields\nRarity: Magic\nAncestor Tower Shield\n--------\nItem Level: 51'}});await flushPromises();
 const input=w.get('.filter-editor > input[type=file]');Object.defineProperty(input.element,'files',{configurable:true,value:[new File(['# Original\nShow\n'],'base.filter')]});await input.trigger('change');await flushPromises();
 await w.get('.capture-scope[data-scope="group"]').trigger('click');
 expect(w.get('.capture-rarity [data-rarity="Magic"]').attributes('aria-pressed')).toBe('true');
 await w.get('.capture-rarity button').trigger('click');
 await w.get('.hide-captured-type').trigger('click');
 await w.get('.capture-hide-panel textarea').setValue('Item Class: Tower Shields\nRarity: Magic\nAncestor Tower Shield\n--------\nItem Level: 51');await w.get('.capture-scope[data-scope="group"]').trigger('click');
 await w.get('.capture-action').setValue('true');await w.get('.capture-rarity button').trigger('click');await w.get('.capture-rarity [data-rarity="Rare"]').trigger('click');
 await w.get('.capture-level-range input').setValue('70');
 await w.get('.hide-captured-type').trigger('click');
 await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();
 const output=save.mock.calls.at(-1)![0] as string;
 expect(output).toContain('Show\n    Class == "Bucklers" "Crest Shields" "Targes" "Tower Shields"\n    Rarity Rare\n    ItemLevel >= 70');
 expect(output).toContain('Hide\n    Class == "Bucklers" "Crest Shields" "Targes" "Tower Shields"');
 expect(output.endsWith('# Original\nShow\n')).toBe(true);
 expect(w.get('.capture-rule-added').text()).toBe('filter.hidden.addedShort');
 await w.get('.capture-hide-panel textarea').setValue('Item Class: Rings\nRarity: Normal\nIron Ring\n--------\nItem Level: 20');
 expect(w.find('.capture-rule-added').exists()).toBe(false);
 expect(w.get('.capture-scope[data-scope="base"]').attributes('aria-pressed')).toBe('true');
 expect((w.get('.capture-action').element as HTMLSelectElement).value).toBe('false');
 expect(w.findAll('.capture-level-range input').every(node=>(node.element as HTMLInputElement).value==='')).toBe(true);
 w.unmount();
});

it('selects several sample rarities and exports exactly those without changing the source',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const w=mount(LootFilterEditor,{props:{language:'en',t:key=>key,initialText:'Item Class: Rings\nRarity: Normal\nIron Ring\n--------\nItem Level: 51'}});await flushPromises();
 const input=w.get('.filter-editor > input[type=file]');Object.defineProperty(input.element,'files',{configurable:true,value:[new File(['# Original\nShow\n'],'base.filter')]});await input.trigger('change');await flushPromises();
 await w.get('.capture-rarity [data-rarity="Rare"]').trigger('click');
 for(const r of ['Normal','Rare'])expect(w.get('.capture-rarity [data-rarity="'+r+'"]').attributes('aria-pressed')).toBe('true');
 expect(w.get('.capture-rarity [data-rarity="Magic"]').attributes('aria-pressed')).toBe('false');
 await w.get('.hide-captured-type').trigger('click');await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();
 expect(save.mock.calls.at(-1)![0]).toContain('Rarity Normal Rare');
 expect((w.get('.capture-hide-panel textarea').element as HTMLTextAreaElement).value).toBe('');expect(w.find('.capture-hide-controls').exists()).toBe(false);
 w.unmount();
});

it('edits a saved sample rule in place, validates bounds, supports cancel and undo, and preserves the original filter',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const source='# Original license\r\nShow\r\n';
 const entries=[{base:'Iron Ring',rarity:'Rare' as const},{base:'Plate Gauntlets',rarity:'Normal' as const}];
 const original=serializeHiddenTypes(entries,source);
 const w=mount(LootFilterEditor,{props:{language:'en',t:key=>key}});const input=w.get('.filter-editor > input[type=file]');Object.defineProperty(input.element,'files',{configurable:true,value:[new File([original],'ExileCompass.filter')]});await input.trigger('change');await flushPromises();
 await w.findAll('.edit-hidden-rule')[1]!.trigger('click');
 const editor=w.get('.hidden-rule-editor');expect((editor.get('select').element as HTMLSelectElement).value).toBe('false');
 await editor.get('select').setValue('true');await editor.get('[data-rarity="Magic"]').trigger('click');
 const bounds=editor.findAll('input');await bounds[0]!.setValue('70');await bounds[1]!.setValue('60');
 await editor.get('.save-hidden-rule').trigger('click');expect(editor.get('[role="alert"]').text()).toBe('filter.hidden.invalid');
 await bounds[1]!.setValue('80');await editor.get('.save-hidden-rule').trigger('click');expect(w.find('.hidden-rule-editor').exists()).toBe(false);
 const saveFile=()=>w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await saveFile();await flushPromises();
 const result=readHiddenTypes(save.mock.calls.at(-1)![0]);expect(result.source).toBe(source);expect(result.hidden).toHaveLength(2);expect(result.hidden[0]).toEqual(entries[0]);expect(result.hidden[1]).toMatchObject({base:'Plate Gauntlets',show:true,rarities:['Normal','Magic'],minLevel:70,maxLevel:80});
 await w.findAll('.edit-hidden-rule')[1]!.trigger('click');await w.get('.hidden-rule-editor select').setValue('false');await w.findAll('.hidden-rule-editor button').find(b=>b.text()==='filter.hidden.cancelEdit')!.trigger('click');
 await saveFile();await flushPromises();expect(readHiddenTypes(save.mock.calls.at(-1)![0])).toEqual(result);
 await w.findAll('button').find(b=>b.text()==='filter.hidden.undo')!.trigger('click');await saveFile();await flushPromises();expect(readHiddenTypes(save.mock.calls.at(-1)![0]).hidden).toEqual(entries);
 w.unmount();
});

it('requires an explicit base choice for a shared Russian name and does not silently hide the whole weapon group',async()=>{
 const w=mount(LootFilterEditor,{props:{language:'ru',t:key=>key,initialText:'Класс предмета: Боевые посохи\nРедкость: Обычный\nБарьерный боевой посох\n--------\nУровень предмета: 50'}});await flushPromises();
 const input=w.get('.filter-editor > input[type=file]');Object.defineProperty(input.element,'files',{configurable:true,value:[new File(['Show\n'],'base.filter')]});await input.trigger('change');await flushPromises();
 expect(w.get('.hide-captured-type').attributes('disabled')).toBeDefined();
 const selector=w.findAll('.capture-hide-panel select').find(s=>s.find('option[value="Barrier Quarterstaff"]').exists())!;
 await selector.setValue('Warding Quarterstaff');
 expect(w.get('.hide-captured-type').attributes('disabled')).toBeUndefined();
 await w.get('.hide-captured-type').trigger('click');expect(w.findAll('.hidden-type-row')).toHaveLength(1);w.unmount();
});

it('offers visible type and base-name choices and exports the selected type with retained rarity',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const w=mount(LootFilterEditor,{props:{language:'en',t:key=>key,initialText:'Item Class: Body Armours\nRarity: Magic\nSmuggler Coat\n--------\nItem Level: 51'}});await flushPromises();
 const input=w.get('.filter-editor > input[type=file]');Object.defineProperty(input.element,'files',{configurable:true,value:[new File(['# Keep me\nShow\n'],'base.filter')]});await input.trigger('change');await flushPromises();
 expect(w.get('[data-scope="group"]').text()).toContain('filter.group.body');expect(w.get('[data-scope="base"]').text()).toContain('Smuggler Coat');
 await w.get('[data-scope="group"]').trigger('click');expect(w.get('[data-scope="group"]').attributes('aria-pressed')).toBe('true');expect(w.get('.capture-rarity [data-rarity="Magic"]').attributes('aria-pressed')).toBe('true');
 await w.get('.hide-captured-type').trigger('click');expect(w.get('.hidden-type-row').text()).toContain('filter.hidden.wholeGroup');await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();
 const result=readHiddenTypes(save.mock.calls.at(-1)![0]);expect(result.hidden).toEqual([{base:'',group:'body',rarity:'Magic'}]);expect(result.source).toBe('# Keep me\nShow\n');w.unmount();
});

it('labels the captured Jade Club as one-hand maces instead of all weapons',async()=>{
 const w=mount(LootFilterEditor,{props:{language:'ru',t:key=>key,initialText:'Класс предмета: Одноручные булавы\nРедкость: Волшебный\nНефритовая дубинка\n--------\nНеопознано'}});await flushPromises();
 expect(w.get('[data-scope="group"]').text()).toContain('filter.group.oneHandMaces');expect(w.get('[data-scope="group"]').text()).not.toContain('filter.group.weapons');w.unmount();
});

it('starts with three workflow tabs, collapsed filter sources and file import below the library',()=>{
 const w=mount(LootFilterEditor,{props:{language:'en',t:key=>key}});
 expect(w.findAll('.filter-editor-tabs button')).toHaveLength(3);expect(w.get('#filter-tab-file').attributes('aria-selected')).toBe('true');
 const presets=w.get('.ready-filter-library');expect((presets.element as HTMLDetailsElement).open).toBe(false);expect(w.findAll('.preset-picker').map(p=>p.get('summary').text())).toEqual(['NeverSink','Path of Filter']);expect(w.find('.neversink-notice').exists()).toBe(false);
 expect(presets.element.nextElementSibling).toBe(w.get('.filter-toolbar').element);w.unmount();
});

it('previews and applies the community provider with its own license and without license panels in the editor',async()=>{
 const filterPreset=vi.fn().mockResolvedValue({id:'community-market',version:'a123',publishedAt:'2026-12-15',text:'# Community PoE2 Auto-Loot-Filter\nShow\n    BaseType == "Divine Orb"'}),save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});
 window.marketRitual={filterPreset,saveLootFilter:save} as unknown as OverlayApi;const w=mount(LootFilterEditor,{props:{language:'en',t:k=>k}});
 await w.get('[data-provider="path-of-filter"] .preset-controls button').trigger('click');await flushPromises();expect(filterPreset).toHaveBeenCalledWith('community-market');expect(w.get('.preset-version').text()).toContain('Path of Filter');
 await w.findAll('button').find(b=>b.text()==='filter.usePreset')!.trigger('click');await w.findAll('button').find(b=>b.text()==='filterUpdate.apply')!.trigger('click');await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();expect(save.mock.calls.at(-1)![0]).toContain('PoE2 Community Loot Filter Contributors');expect(save.mock.calls.at(-1)![0]).not.toContain('NeverSink');expect(w.find('.neversink-notice').exists()).toBe(false);w.unmount();
});

it('prefills tier 2 from the copied spear, saves it, restores it and allows clearing it in the rule editor',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const w=mount(LootFilterEditor,{props:{language:'ru',t:k=>k,initialText:'Класс предмета: Копья\nРедкость: Волшебный\nКрестообразное копьё\n--------\nУровень предмета: 51\n--------\nНеопознано (2 уровень)'}});await flushPromises();
 const file=w.get('.filter-editor > input[type=file]');Object.defineProperty(file.element,'files',{configurable:true,value:[new File(['# Original\nShow\n'],'base.filter')]});await file.trigger('change');await flushPromises();
 expect((w.get('.capture-tier select').element as HTMLSelectElement).value).toBe('2');
 await w.get('.capture-scope[data-scope="group"]').trigger('click');await w.get('.capture-tier select').setValue('3');await w.get('.hide-captured-type').trigger('click');
 const saveFile=()=>w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await saveFile();await flushPromises();const exported=save.mock.calls.at(-1)![0];expect(exported).toContain('UnidentifiedItemTier == 3');
 Object.defineProperty(file.element,'files',{configurable:true,value:[new File([exported],'ExileCompass.filter')]});await file.trigger('change');await flushPromises();
 await w.get('.edit-hidden-rule').trigger('click');expect((w.get('.hidden-edit-tier select').element as HTMLSelectElement).value).toBe('3');await w.get('.hidden-edit-tier select').setValue('');await w.get('.save-hidden-rule').trigger('click');await saveFile();await flushPromises();expect(save.mock.calls.at(-1)![0]).not.toContain('UnidentifiedItemTier');w.unmount();
});

it('sets and restores a sample minimap icon and disables it without changing the source',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const w=mount(LootFilterEditor,{props:{language:'en',t:k=>k,initialText:'Item Class: Rings\nRarity: Rare\nTest\nIron Ring\n--------\nItem Level: 80'}});await flushPromises();
 const input=w.get('.filter-editor > input[type=file]');Object.defineProperty(input.element,'files',{configurable:true,value:[new File(['# Original\nShow\n'],'base.filter')]});await input.trigger('change');await flushPromises();
 await w.get('.capture-action').setValue('true');await w.get('.capture-minimap .minimap-mode').setValue('on');await w.get('.capture-minimap .minimap-shape').setValue('Star');await w.get('.capture-minimap .minimap-color').setValue('Purple');await w.get('.capture-minimap .minimap-size').setValue('0');
 expect(w.get('.capture-minimap svg').attributes('aria-label')).toBe('filter.minimap.preview');await w.get('.hide-captured-type').trigger('click');await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();const exported=save.mock.calls.at(-1)![0];expect(exported).toContain('MinimapIcon 0 Purple Star');
 Object.defineProperty(input.element,'files',{configurable:true,value:[new File([exported],'ExileCompass.filter')]});await input.trigger('change');await flushPromises();await w.get('.edit-hidden-rule').trigger('click');expect((w.get('.hidden-edit-minimap .minimap-color').element as HTMLSelectElement).value).toBe('Purple');
 await w.get('.hidden-edit-minimap .minimap-mode').setValue('off');await w.get('.save-hidden-rule').trigger('click');await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();expect(save.mock.calls.at(-1)![0]).toContain('MinimapIcon -1');expect(readHiddenTypes(save.mock.calls.at(-1)![0]).source).toBe('# Original\nShow\n');w.unmount();
});
it('edits an imported base minimap icon through the same controls',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;const w=mount(LootFilterEditor,{props:{language:'en',t:k=>k}});
 const input=w.get('.filter-editor > input[type=file]');Object.defineProperty(input.element,'files',{configurable:true,value:[new File(['# Author\nShow\n    BaseType == "Iron Ring"\n    AreaLevel >= 50\n    MinimapIcon 0 Red Star'],'base.filter')]});await input.trigger('change');await flushPromises();
 expect((w.get('.rule-minimap .minimap-color').element as HTMLSelectElement).value).toBe('Red');await w.get('.rule-minimap .minimap-shape').setValue('Diamond');await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();expect(save.mock.calls.at(-1)![0]).toContain('MinimapIcon 0 Red Diamond');expect(save.mock.calls.at(-1)![0]).toContain('AreaLevel >= 50');w.unmount();
});
