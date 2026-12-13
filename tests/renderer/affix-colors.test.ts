// @vitest-environment happy-dom
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import PriceFilters from '../../src/renderer/PriceFilters.vue';
import ItemTooltip from '../../src/renderer/ItemTooltip.vue';
import { parseItemString } from '../../src/core/features/price-check/item-parser';
import { sourceItemView } from '../../src/core/features/price-check/source-item-view';
import { matchItemStats } from '../../src/core/features/market-api/stat-catalog';
import { buildTooltip } from '../../src/core/features/price-check/tooltip';
let view:VueWrapper|null=null;
function sheet(){const style=document.createElement('style');style.textContent=fs.readFileSync('src/renderer/styles.css','utf8');document.head.append(style);}
afterEach(()=>{view?.unmount();view=null;document.head.innerHTML='';document.body.innerHTML='';});
describe('prefix and suffix colors',()=>{
 it('colors text, group labels and tiers consistently, including selected rows',async()=>{
  window.marketRitual={setPriceInputFocus:vi.fn().mockResolvedValue(undefined)} as never;
  sheet();const item=parseItemString('Item Class: Wands\nRarity: Rare\nName\nWand\n--------\n{ Prefix Modifier "Example" (Tier: 3) }\n+21 to maximum Mana\n{ Suffix Modifier "Example" (Tier: 4) }\n28% increased Critical Hit Chance for Spells');
  view=mount(PriceFilters,{attachTo:document.body,props:{view:{state:'ok',ranAt:1,checkId:'one',sourceItem:sourceItemView(item),modifiers:matchItemStats(item)},t:key=>key}});
  const prefix=view.get('.affix-prefix .price-property-toggle'),suffix=view.get('.affix-suffix .price-property-toggle');
  const prefixColor=getComputedStyle(prefix.element).color,suffixColor=getComputedStyle(suffix.element).color;
  expect(prefixColor).not.toBe(suffixColor);
  expect(getComputedStyle(view.get('.affix-prefix .price-affix-badge').element).color).toBe(prefixColor);
  expect(getComputedStyle(view.get('.affix-prefix .price-affix-tier').element).color).toBe(prefixColor);
  expect(getComputedStyle(view.get('.affix-suffix .price-affix-badge').element).color).toBe(suffixColor);
  expect(getComputedStyle(view.get('.affix-suffix .price-affix-tier').element).color).toBe(suffixColor);
  await prefix.trigger('click');expect(getComputedStyle(prefix.element).color).toBe(prefixColor);
  await suffix.trigger('click');expect(getComputedStyle(suffix.element).color).toBe(suffixColor);
 });
 it('colors listing tooltips from actual P/S metadata and keeps one section per adjacent group',()=>{
  sheet();const tooltip=buildTooltip({explicitMods:[{description:'+21 to maximum Mana',mods:[{tier:'P3'}]},{description:'+10 to maximum Life',mods:[{tier:'P4'}]},{description:'+12 to Intelligence',mods:[{tier:'S5'}]},{description:'Unknown modifier',mods:[{tier:'P1'},{tier:'S1'}]}]},null,'en');
  expect(tooltip.lines.filter(line=>line.kind==='mod').map(line=>line.affix)).toEqual(['prefix','prefix','suffix',undefined]);
  view=mount(ItemTooltip,{attachTo:document.body,props:{tooltip,x:20,y:20,viewport:{width:1000,height:800}}});
  expect(view.findAll('.item-tooltip-section.affix-prefix')).toHaveLength(1);
  expect(view.findAll('.item-tooltip-section.affix-suffix')).toHaveLength(1);
  expect(getComputedStyle(view.get('.line-mod.affix-prefix').element).color).not.toBe(getComputedStyle(view.get('.line-mod.affix-suffix').element).color);
 });
});
