// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import AtlasCard from '../../src/renderer/AtlasCard.vue';

it('groups campaign areas by act and searches both the campaign and all Atlas maps', async () => {
  const panel = mount(AtlasCard, { props: {
    card: { id: null, averages: { crypt: { count: 2, durationMs: 90_000 } } },
    languageIndex: 1,
    t: (key: string, vars?: Record<string, string | number>) => key + (vars ? JSON.stringify(vars) : ''),
  } });
  try {
    const groups = panel.findAll('.atlas-groups details');
    expect(groups).toHaveLength(7);
    expect(groups.slice(0, 6).map(group => group.get('summary').text())).toEqual(
      [1, 2, 3, 4, 5, 6].map(act => 'campaignRewards.act' + JSON.stringify({ act })),
    );
    expect(new Set(groups[6]!.findAll('.atlas-options button').map(item => item.text())).size).toBe(128);
    await panel.get('input[type="search"]').setValue('Крипта');
    expect(panel.findAll('.atlas-options button').map(item => item.text())).toEqual(['Blighted Crypt', 'Crypt']);
    await panel.findAll('.atlas-options button').find(button => button.text() === 'Crypt')!.trigger('click');
    expect(panel.get('.atlas-card-content > strong').text()).toBe('Crypt');
    expect(panel.text()).toContain('1:30');
    expect(panel.find('.atlas-options').exists()).toBe(false);
    await panel.get('.atlas-choose').trigger('click');
    await panel.get('input[type="search"]').setValue('Clearfell');
    expect(panel.findAll('.atlas-groups details')).toHaveLength(1);
    expect(panel.get('.atlas-groups summary').text()).toContain('"act":1');
    await panel.get('.atlas-options button').trigger('click');
    expect(panel.get('.atlas-card-content > strong').text()).toContain('Clearfell');
  } finally { panel.unmount(); }
});
