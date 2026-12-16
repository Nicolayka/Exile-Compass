import {expect,it} from 'vitest';
import {editTrialLink,nearestTrialRoom,trialLink} from '../../../src/core/features/trial-links';
const nodes=()=>[{id:1,x:10,y:20,parents:[],entry:true},{id:2,x:40,y:20,parents:[1],entry:false},{id:3,x:70,y:20,parents:[],entry:false}];
it('snaps only within tolerance and orders links to keep the graph acyclic',()=>{
 expect(nearestTrialRoom(nodes(),43,21,5)?.id).toBe(2);expect(nearestTrialRoom(nodes(),54,20,5)).toBeUndefined();
 expect(trialLink(3,1)).toEqual({from:1,to:3});expect(trialLink(2,2)).toBeUndefined();
});
it('adds, removes and moves edges immutably without duplicates or dangling endpoints',()=>{
 const original=nodes(),added=editTrialLink(original,{from:2,to:3},'add');
 expect(original[2]!.parents).toEqual([]);expect(added[2]!.parents).toEqual([2]);
 expect(editTrialLink(added,{from:2,to:3},'add')[2]!.parents).toEqual([2]);
 const moved=editTrialLink(added,{from:1,to:3},'add',{from:2,to:3});expect(moved[2]!.parents).toEqual([1]);
 expect(editTrialLink(moved,{from:1,to:3},'toggle')[2]!.parents).toEqual([]);
 expect(editTrialLink(added,{from:2,to:99},'add',{from:2,to:3})).toEqual(added);
});
