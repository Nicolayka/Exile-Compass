import {it,expect} from 'vitest';
import {minimapColors,minimapShapes,parseMinimapIcon,minimapIconCommand,type MinimapIcon} from '../../../src/core/features/filter-minimap-icon';
import {defaultLootRule,cloneLootRule,renderLootRule} from '../../../src/core/features/loot-filter';
import {scanFilterBlocks,editFilterBlock,serializeLootFilter,readLootFilter} from '../../../src/core/features/loot-filter-document';
import {serializeHiddenTypes,readHiddenTypes,addHiddenType,type HiddenItemType} from '../../../src/core/features/loot-filter-hidden-types';
import {previewFilter} from '../../../src/core/features/filter-presets';
it('round-trips every supported size, colour and shape and rejects injected or invalid values',()=>{
 for(const size of [0,1,2] as const)for(const color of minimapColors)for(const shape of minimapShapes){const icon={size,color,shape};expect(parseMinimapIcon(minimapIconCommand(icon))).toEqual(icon);}
 expect(minimapIconCommand(false)).toBe('MinimapIcon -1');expect(parseMinimapIcon('MinimapIcon -1')).toBe(false);expect(minimapIconCommand(null)).toBe('');
 for(const invalid of [{size:3,color:'Red',shape:'Star'},{size:0,color:'Red\nHide',shape:'Star'},{size:0,color:'Red',shape:'Other'}])expect(()=>minimapIconCommand(invalid as MinimapIcon)).toThrow();
});
it('restores base and group editor rules and clones icon settings independently',()=>{
 for(const scope of ['base','groups'] as const){
  const rule={...defaultLootRule(),base:'Iron Ring',scope,groups:['rings' as const],minimapIcon:{size:0 as const,color:'Purple' as const,shape:'Star' as const}};
  const source='# Original source\nShow\n';const exported=serializeLootFilter([rule],source);expect(readLootFilter(exported).rules[0]?.minimapIcon).toEqual(rule.minimapIcon);expect(readLootFilter(exported).source).toBe(source);
  const copy=cloneLootRule(rule);if(copy.minimapIcon)copy.minimapIcon.color='Red';expect(rule.minimapIcon.color).toBe('Purple');
 }
});
it('changes only the source icon action, retaining conditions, other styling and inline comments',()=>{
 const raw='Show\n    Class "Stackable Currency"\n    BaseType "Divine Orb"\n    AreaLevel >= 70\n    SetTextColor 1 2 3 128\n    MinimapIcon 0 Red Star # author note';
 const block=scanFilterBlocks(raw)[0]!;expect(block.settings.minimapIcon).toEqual({size:0,color:'Red',shape:'Star'});
 const changed=editFilterBlock(block,{...block.settings,minimapIcon:{size:2,color:'Cyan',shape:'Diamond'}});expect(changed).toContain('MinimapIcon 2 Cyan Diamond # author note');expect(changed).toContain('AreaLevel >= 70');expect(changed).toContain('SetTextColor 1 2 3 128');
 expect(editFilterBlock(block,{...block.settings,minimapIcon:false})).toContain('MinimapIcon -1 # author note');expect(editFilterBlock(block,{...block.settings,minimapIcon:null})).not.toContain('MinimapIcon');
 const disabled=scanFilterBlocks('Show\n    MinimapIcon -1')[0]!;expect(disabled.settings.minimapIcon).toBe(false);expect(renderLootRule({...defaultLootRule(),base:'Iron Ring',minimapIcon:false})).toContain('MinimapIcon -1');
});
it('preserves editable sample icons and replaces an identical target when its icon changes',()=>{
 const entry:HiddenItemType={base:'',group:'spears',rarity:'Magic',unidentifiedTier:2,show:true,minimapIcon:{size:1,color:'Yellow',shape:'Triangle'}};
 const source='# Original license\nShow\n',text=serializeHiddenTypes([entry],source);expect(readHiddenTypes(text)).toEqual({source,hidden:[entry]});
 const updated=addHiddenType([entry],{...entry,minimapIcon:false});expect(updated).toHaveLength(1);expect(updated[0]?.minimapIcon).toBe(false);expect(serializeHiddenTypes(updated,source)).toContain('MinimapIcon -1');
});
it('previews the effective icon from the selected filter including explicit disabling',()=>{
 const text='Show\n    BaseType == "Divine Orb"\n    MinimapIcon 0 Purple Star';expect(previewFilter(text).find(item=>item.en==='Divine Orb')?.minimapIcon).toEqual({size:0,color:'Purple',shape:'Star'});
 expect(previewFilter(text+'\n    Continue\nShow\n    BaseType == "Divine Orb"\n    MinimapIcon -1').find(item=>item.en==='Divine Orb')?.minimapIcon).toBe(false);
});
