import {minimapIconCommand,validMinimapIcon,type MinimapSetting} from './filter-minimap-icon';
import {unidentifiedTierConditions,validUnidentifiedTier} from './filter-unidentified-tier';
import { rarityCondition, validRarities, type FilterRarity } from './filter-rarity';
import { lootGroupIds, ruleClassSets, type LootGroupId, type LootTemplateId } from './loot-filter-groups';
export type LootRule = {
  base: string; show: boolean; rarity: '' | 'Normal' | 'Magic' | 'Rare' | 'Unique';
  minLevel: number | null; size: number; text: string; border: string; background: string; sound: number;
  minimapIcon?:MinimapSetting; unidentifiedTier?:number|null; rarities?: FilterRarity[]; volume?: number; soundFile?: string | null;
  scope?: 'base' | 'groups'; groups?: LootGroupId[]; excludedGroups?: LootGroupId[]; showExcluded?: boolean;
};
export type LootFilterAudioAsset = { name: string; data: string };
export const validFilterSoundName = (name: string) => /^ExileCompass-alert-[a-f0-9]{20}\.(mp3|wav|ogg)$/u.test(name);
export function defaultLootRule(): LootRule {
  return { minimapIcon:null, unidentifiedTier:null, rarities: undefined, base: '', show: true, rarity: '', minLevel: null, size: 32, text: '#ffffff', border: '#c6a567', background: '#10151b', sound: 0, volume: 200, soundFile: null, scope: 'base', groups: [], excludedGroups: [], showExcluded: true };
}
export function cloneLootRule(rule: LootRule): LootRule { return { ...rule, minimapIcon:rule.minimapIcon?{...rule.minimapIcon}:rule.minimapIcon, rarities: rule.rarities ? [...rule.rarities] : undefined, groups: [...(rule.groups ?? [])], excludedGroups: [...(rule.excludedGroups ?? [])] }; }
export function lootRuleTemplate(id: LootTemplateId): LootRule {
  const rule = { ...defaultLootRule(), scope: 'groups' as const, groups: ['equipment'] as LootGroupId[], rarity: 'Normal' as LootRule['rarity'], show: false };
  if (id === 'hide-white-keep-jewellery' || id === 'hide-magic-keep-jewellery') rule.excludedGroups = ['rings','belts','amulets'];
  if (id === 'hide-magic-keep-jewellery') rule.rarity = 'Magic';
  if (id === 'hide-white-weapons') rule.groups = ['weapons'];
  if (id === 'show-white-jewellery') { rule.groups = ['jewellery']; rule.show = true; }
  return rule;
}
export function renderLootRule(rule: LootRule): string {
  const volume = rule.volume ?? 200;
  const grouped = rule.scope === 'groups';
  const validGroups = (value: unknown) => Array.isArray(value) && value.length <= lootGroupIds.length && value.every(group => lootGroupIds.includes(group));
  if (!validMinimapIcon(rule.minimapIcon) || !validUnidentifiedTier(rule.unidentifiedTier) || typeof rule.base !== 'string' || rule.base.length > 300 || typeof rule.show !== 'boolean' || (rule.scope !== undefined && !['base','groups'].includes(rule.scope)) ||
      (grouped ? !validGroups(rule.groups) || !validGroups(rule.excludedGroups ?? []) || !rule.groups?.length || (rule.showExcluded !== undefined && typeof rule.showExcluded !== 'boolean') : typeof rule.base !== 'string' || !rule.base.trim() || /["\r\n\x00]/u.test(rule.base) || rule.base.length > 300) ||
      (!['', 'Normal', 'Magic', 'Rare', 'Unique'].includes(rule.rarity) || !validRarities(rule.rarities)) ||
      !Number.isInteger(rule.size) || rule.size < 1 || rule.size > 45 ||
      !Number.isInteger(rule.sound) || rule.sound < 0 || rule.sound > 16 ||
      !Number.isInteger(volume) || volume < 0 || volume > 300 ||
      (rule.soundFile != null && !validFilterSoundName(rule.soundFile)) ||
      (rule.minLevel !== null && (!Number.isInteger(rule.minLevel) || rule.minLevel < 1 || rule.minLevel > 100)) ||
      ![rule.text,rule.border,rule.background].every(color => typeof color === 'string' && /^#[0-9a-f]{6}$/iu.test(color))) throw new Error('Invalid rule');
  const rgb = (color: string) => [1,3,5].map(at => parseInt(color.slice(at, at + 2),16)).join(' ');
  const conditions = [
    ...unidentifiedTierConditions(rule.unidentifiedTier).map(line=>'    '+line),
    ...(rarityCondition(rule) ? ['    ' + rarityCondition(rule)] : []),
    ...(rule.minLevel !== null ? ['    ItemLevel >= ' + rule.minLevel] : []),
  ];
  const appearance = [
    ...(minimapIconCommand(rule.minimapIcon)?['    '+minimapIconCommand(rule.minimapIcon)]:[]),
    '    SetFontSize ' + rule.size,
    '    SetTextColor ' + rgb(rule.text),
    '    SetBorderColor ' + rgb(rule.border),
    '    SetBackgroundColor ' + rgb(rule.background),
    ...(rule.show && rule.soundFile ? ['    CustomAlertSound "' + rule.soundFile + '" ' + volume] : rule.show && rule.sound ? ['    PlayAlertSound ' + rule.sound + ' ' + volume] : []),
  ];
  if (!grouped) return [rule.show ? 'Show' : 'Hide','    BaseType == "' + rule.base.trim() + '"',...conditions,...appearance].join('\n');
  const classes = ruleClassSets(rule.groups!,rule.excludedGroups ?? []);
  if (!classes.included.length) throw new Error('Empty rule groups');
  const classLine = (values: string[]) => '    Class == ' + values.map(value => '"' + value + '"').join(' ');
  const exceptions = !rule.show && rule.showExcluded && classes.excluded.length ? ['Show',classLine(classes.excluded),...conditions].join('\n') + '\n\n' : '';
  return exceptions + [rule.show ? 'Show' : 'Hide',classLine(classes.included),...conditions,...appearance].join('\n');
}

export function filterFileName(suffix:unknown=''):string {
 if(typeof suffix!=='string'||suffix.length>60||!/^[\p{L}\p{N} _-]*$/u.test(suffix))throw new Error('Invalid filter name');
 return 'ExileCompass'+(suffix.trim()?'-'+suffix.trim():'')+'.filter';
}
