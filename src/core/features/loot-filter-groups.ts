export const lootGroups = {
  equipment: [] as string[],
  weapons: ['One Hand Maces','Two Hand Maces','One Hand Swords','Two Hand Swords','One Hand Axes','Two Hand Axes','Flails','Quarterstaves','Bows','Crossbows','Spears','Daggers','Wands','Sceptres','Staves','Talismans','Traps','Fishing Rods'],
  armour: ['Body Armours','Helmets','Gloves','Boots','Bucklers','Crest Shields','Targes','Tower Shields','Foci'],
  jewellery: ['Rings','Belts','Amulets'],
  rings: ['Rings'], belts: ['Belts'], amulets: ['Amulets'],
  body: ['Body Armours'], helmets: ['Helmets'], gloves: ['Gloves'], boots: ['Boots'],
  shields: ['Bucklers','Crest Shields','Targes','Tower Shields'], foci: ['Foci'], quivers: ['Quivers'],
};
lootGroups.equipment = [...lootGroups.weapons,...lootGroups.armour,...lootGroups.jewellery,...lootGroups.quivers];
export type LootGroupId = keyof typeof lootGroups;
export const lootGroupIds = Object.keys(lootGroups) as LootGroupId[];
export function groupClasses(groups: readonly LootGroupId[]): string[] { return [...new Set(groups.flatMap(group => lootGroups[group]))]; }
export function ruleClassSets(groups: readonly LootGroupId[], exceptions: readonly LootGroupId[]) {
  const all = groupClasses(groups); const omitted = new Set(groupClasses(exceptions));
  return { included: all.filter(name => !omitted.has(name)), excluded: all.filter(name => omitted.has(name)) };
}
export const lootTemplateIds = ['hide-white-keep-jewellery','hide-magic-keep-jewellery','hide-white-weapons','show-white-jewellery'] as const;
export type LootTemplateId = typeof lootTemplateIds[number];
/** Toggle covered classes rather than discarding an overlapping parent selection. */
export function toggleExcludedGroup(selected: readonly LootGroupId[], id: LootGroupId): LootGroupId[] {
 const classes=new Set(groupClasses(selected));const target=groupClasses([id]);
 if(target.every(name=>classes.has(name)))for(const name of target)classes.delete(name);
 else for(const name of target)classes.add(name);
 const atomic:LootGroupId[]=['weapons','body','helmets','gloves','boots','shields','foci','quivers','rings','belts','amulets'];
 return atomic.filter(group=>groupClasses([group]).every(name=>classes.has(name)));
}
export function excludedGroupSelected(selected: readonly LootGroupId[], id: LootGroupId):boolean {
 const classes=new Set(groupClasses(selected));return groupClasses([id]).every(name=>classes.has(name));
}
