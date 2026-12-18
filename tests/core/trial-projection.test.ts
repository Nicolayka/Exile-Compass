import { it, expect } from 'vitest';
import { trialProjectionModel, trialProjectionReady, initialTrialLiveState } from '../../src/core/features/trial-projection';
import { validEndgame, type TrialRoom } from '../../src/core/features/endgame';
import { SekhemaMapVisibility } from '../../src/core/features/sekhema-auto-open';
const rooms: TrialRoom[] = [
 { id:1,from:'0',name:'',risk:0,reward:0,blocked:false,projection:{x:.2,y:.5,aspect:2,radius:.02} },
 { id:2,from:'1',name:'',risk:1,reward:0,blocked:false,projection:{x:.4,y:.3,aspect:2} },
 { id:3,from:'1',name:'',risk:0,reward:1,blocked:false,projection:{x:.4,y:.7,aspect:2} },
 { id:4,from:'2,3',name:'',risk:0,reward:0,blocked:false,projection:{x:.7,y:.5,aspect:2} },
];
it('shows only after confirmed map recognition and hides on closure or failed recognition, then reopens',()=>{
 const visibility=new SekhemaMapVisibility();
 expect(visibility.sample(true,0)).toBe(false);expect(visibility.sample(true,750)).toBe(true);
 expect(visibility.sample(false,1500)).toBe(false);expect(visibility.sample(true,2250)).toBe(false);
 expect(visibility.sample(true,3000)).toBe(true);expect(visibility.sample(null,3750)).toBe(false);
 expect(visibility.sample(true,4500)).toBe(false);expect(visibility.sample(true,12000)).toBe(false);
});
it('preserves actual normalized coordinates, radii, links and lower-risk route at two game sizes', () => {
 for(const viewport of [{width:1200,height:600},{width:1800,height:900}]) {
  const model=trialProjectionModel(rooms,{...initialTrialLiveState(),target:4},viewport);
  expect(model.rooms[0]).toMatchObject({x:.2*viewport.width,y:.5*viewport.height,radius:.02*viewport.width});
  expect(model.rooms[1]!.tone).toBe('danger');expect(model.rooms[2]!.tone).toBe('good');expect(model.rooms[3]!.tone).toBe('target');
  expect(model.links.filter(link=>link.route).map(link=>[link.from.id,link.to.id])).toEqual([[1,3],[3,4]]);
 }
});
it('uses manually marked progress and avoidance without inventing map geometry',()=>{
 const state={...initialTrialLiveState(),target:4,current:1,passed:[1],avoided:[3]};
 const model=trialProjectionModel(rooms,state,{width:1200,height:600});
 expect(model.rooms[0]!.tone).toBe('current');expect(model.rooms[2]!.tone).toBe('avoid');
 expect(model.links.filter(link=>link.route).map(link=>[link.from.id,link.to.id])).toEqual([[1,2],[2,4]]);
 expect(trialProjectionReady(rooms.map(({projection,...room})=>room),{width:1200,height:600})).toBe(false);
 expect(trialProjectionModel(rooms,state,{width:1000,height:1000})).toEqual({rooms:[],links:[]});
});
it('accepts old plans, roundtrips projected plans, and rejects invalid stored coordinates',()=>{
 const plan={waystoneRules:'',trialRooms:rooms};
 expect(validEndgame(JSON.parse(JSON.stringify(plan)))).toBe(true);
 for(const projection of [{x:2,y:.5,aspect:2},{x:.5,y:.5,aspect:NaN},{x:.5,y:.5,aspect:2,radius:-1}]) expect(validEndgame({...plan,trialRooms:[{...rooms[0],projection}]})).toBe(false);
 expect(validEndgame({...plan,trialRooms:rooms.map(({projection,...room})=>room)})).toBe(true);
});
