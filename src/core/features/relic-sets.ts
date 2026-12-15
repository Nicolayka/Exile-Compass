import type { SavedRelic } from './sekhema-relics';

export type RelicLayout={width:number;height:number;blocked:number[];cells:Array<{relic:number;x:number;y:number;width:number;height:number}>};
export type RelicSet = { name: string; relics: SavedRelic[]; layout?:RelicLayout };
export function validRelicLayout(value:unknown,count:number):value is RelicLayout {
 if(!value||typeof value!=='object')return false;const l=value as RelicLayout;
 if(!Number.isInteger(l.width)||l.width<1||l.width>8||!Number.isInteger(l.height)||l.height<1||l.height>5||!Array.isArray(l.blocked)||l.blocked.length>40||l.blocked.some(n=>!Number.isInteger(n)||n<0||n>=l.width*l.height)||!Array.isArray(l.cells)||l.cells.length!==count)return false;
 const cells=new Set(l.blocked),relics=new Set<number>();
 for(const p of l.cells){if(!p||![p.relic,p.x,p.y,p.width,p.height].every(Number.isInteger)||p.relic<0||p.relic>=count||relics.has(p.relic)||p.x<0||p.y<0||p.width<1||p.height<1||p.x+p.width>l.width||p.y+p.height>l.height)return false;relics.add(p.relic);for(let y=p.y;y<p.y+p.height;y++)for(let x=p.x;x<p.x+p.width;x++){const c=y*l.width+x;if(cells.has(c))return false;cells.add(c);}}
 return true;
}
export function validRelicSets(value: unknown): value is RelicSet[] {
  return Array.isArray(value) && value.length <= 20 && value.every(set => set &&
    typeof set.name === 'string' && set.name.trim().length > 0 && set.name.length <= 80 &&
    Array.isArray(set.relics) && set.relics.length <= 100 && (set.layout===undefined||validRelicLayout(set.layout,set.relics.length)) && set.relics.every((relic: SavedRelic) =>
      relic && typeof relic.title === 'string' && relic.title.length <= 180 && Array.isArray(relic.mods) &&
      relic.mods.length <= 20 && relic.mods.every(mod => typeof mod === 'string' && mod.length <= 300)));
}
export function relicTotals(relics: readonly SavedRelic[]) {
  const totals = new Map<string, { text: string; value: number | null }>();
  for (const relic of relics) for (const mod of relic.mods) {
    const clean = mod.replace(/(?<=\d)\([^)]*\)/gu, '');
    const numbers = [...clean.matchAll(/[+-]?\d+(?:[.,]\d+)?/gu)];
    const numeric = numbers.length === 1;
    const text = numeric ? clean.replace(/[+-]?\d+(?:[.,]\d+)?/u, '#') : clean;
    const key = text.toLowerCase().replace(/ё/gu, 'е').replace(/\s+/gu, ' ').trim();
    const previous = totals.get(key);
    totals.set(key, { text, value: numeric ? (previous?.value ?? 0) + Number(numbers[0]![0].replace(',', '.')) : null });
  }
  return totals;
}
