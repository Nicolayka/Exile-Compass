// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { defaultSettings, mergeSettings } from '../../src/core/platform/settings';
import SettingsView from '../../src/renderer/SettingsView.vue';
import { settingsModel, gameSnapshot } from './settings-fixtures';

describe('overlay themes', () => {
  it('preserves classic appearance for older profiles and rejects unknown themes', () => {
    expect(defaultSettings().overlayTheme).toBe('ornate');
    expect(mergeSettings({}).settings.overlayTheme).toBe('ornate');
    expect(mergeSettings({overlayTheme:'unknown'}).settings.overlayTheme).toBe('ornate');
    const simple = mergeSettings({overlayTheme:'simple',windowOpacity:75}).settings;
    expect(mergeSettings(JSON.parse(JSON.stringify(simple))).settings.overlayTheme).toBe('simple');
    expect(simple.windowOpacity).toBe(75);
  });
  it('loads the selected theme and disables the classic-only opacity slider', async () => {
    window.marketRitual = new Proxy({settings:async()=>({...settingsModel(),overlayTheme:'simple'}),snapshot:async()=>gameSnapshot(),onModuleShortcut:()=>()=>{},baseCatalogs:async()=>[]}, {get:(target,key)=> key in target ? target[key as keyof typeof target] : vi.fn().mockResolvedValue(undefined)}) as any;
    const w=mount(SettingsView); await flushPromises();
    const select=w.findAll('select').find(s=>s.find('option[value="simple"]').exists());
    expect(select).toBeDefined(); expect((select!.element as HTMLSelectElement).value).toBe('simple');
    expect(w.get('.settings-shell').attributes('data-overlay-theme')).toBe('simple');
    const slider=w.find('input[type="range"][min="30"]');
    expect(slider.attributes('disabled')).toBeDefined();
    await select!.setValue('ornate');
    expect(slider.attributes('disabled')).toBeUndefined();
    expect(w.get('.settings-shell').attributes('data-overlay-theme')).toBe('ornate');
    await select!.setValue('simple');
    expect(w.get('.settings-shell').attributes('data-overlay-theme')).toBe('simple');
    w.unmount();
  });
});
