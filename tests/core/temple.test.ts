import {describe,it,expect} from 'vitest';
import {emptyTemple,validTemple,templeRelations,templeRoute,removeTempleCell,type TemplePlan} from '../../src/core/features/temple';
import {emptyCompanion,changeCompanion,validateCompanion} from '../../src/core/features/companion';
const plan=():TemplePlan=>({version:1,cells:[{id:76,room:'path',tier:1,note:''},{id:67,room:'garrison',tier:2,note:''},{id:68,room:'commander',tier:1,note:''}],links:[[76,67]],goal:68});
describe('temple planning',()=>{
 it('traverses only confirmed connections',()=>{const p=plan();expect(templeRoute(p,76,68)).toBeNull();p.links.push([67,68]);expect(templeRoute(p,76,68)).toEqual([76,67,68]);expect(templeRoute(p,0,68)).toBeNull();});
 it('distinguishes upgrades from conversions without calculating tiers',()=>{expect(templeRelations('commander','garrison')).toEqual(['upgrades']);expect(templeRelations('synthflesh','garrison')).toEqual(['conversion']);expect(templeRelations('path','garrison')).toEqual([]);});
 it('validates coordinates, room ids, tiers, edges and goals',()=>{expect(validTemple(emptyTemple())).toBe(true);expect(validTemple(plan())).toBe(true);for(const mutate of [(p:TemplePlan)=>p.cells.push({...p.cells[0]!}),(p:TemplePlan)=>p.cells[0]!.id=81,(p:TemplePlan)=>p.links.push([76,68]),(p:TemplePlan)=>p.links.push([67,76]),(p:TemplePlan)=>p.goal=2,(p:TemplePlan)=>p.cells[0]!.tier=5]){const p=plan();mutate(p);expect(validTemple(p)).toBe(false);}});
 it('removes associated edges and goal and persists independently of other tools',()=>{const p=removeTempleCell(plan(),68);expect(p.goal).toBeNull();expect(p.cells).toHaveLength(2);const original=emptyCompanion();const saved=changeCompanion(original,{type:'temple',plan:p},'test');validateCompanion(JSON.parse(JSON.stringify(saved)));expect(saved.temple).toEqual(p);expect(original.temple).toBeUndefined();expect(()=>changeCompanion(saved,{type:'temple',plan:{...p,links:[[0,1]]}},'test')).toThrow();});
});
