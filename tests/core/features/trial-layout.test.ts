import {expect,it} from 'vitest';
import {trialRoomLayout} from '../../../src/core/features/trial-layout';
import {defaultEndgame,validEndgame,type TrialRoom} from '../../../src/core/features/endgame';
import {floorPlan} from '../../../src/core/features/trial-scan';
const room=(id:number,from:string,position?:{x:number;y:number}):TrialRoom=>({id,from,name:'',risk:0,reward:0,blocked:false,position});
it('preserves staggered screenshot geometry, gaps and aspect ratio independently of connections',()=>{
 const rooms=[room(1,'0',{x:50,y:200}),room(2,'1',{x:150,y:100}),room(3,'1',{x:150,y:200}),room(4,'2',{x:250,y:0}),room(5,'3',{x:250,y:300})];
 const layout=trialRoomLayout(rooms);
 expect(layout[0]!.y).toBe(layout[2]!.y);expect(layout[1]!.x).toBe(layout[2]!.x);
 expect(layout[3]!.y).toBeLessThan(layout[1]!.y);expect(layout[4]!.y).toBeGreaterThan(layout[2]!.y);
 expect((layout[1]!.x-layout[0]!.x)/(layout[0]!.y-layout[1]!.y)).toBeCloseTo(1);
 expect(trialRoomLayout(rooms.map(r=>({...r,from:'0'})))).toEqual(layout.map(r=>({...r,from:'0'})));
});
it('retains legacy plans and does not move captured rooms when a manual room is added',()=>{
 expect(trialRoomLayout([room(1,'0'),room(2,'1')]).map(p=>[p.x,p.y])).toEqual([[28,25],[96,25]]);
 const rooms=[room(1,'0',{x:10,y:50}),room(2,'1',{x:110,y:100})],before=trialRoomLayout(rooms);
 const mixed=trialRoomLayout([...rooms,room(3,'2')]);expect(mixed.slice(0,2)).toEqual(before);expect(mixed[2]!.x).toBeGreaterThan(mixed[1]!.x);
 expect(validEndgame({...defaultEndgame(),trialRooms:rooms})).toBe(true);
 expect(validEndgame({...defaultEndgame(),trialRooms:[room(1,'0',{x:Infinity,y:20})]})).toBe(false);
 expect(validEndgame({...defaultEndgame(),trialRooms:[room(1,'0',{x:20,y:-1})]})).toBe(false);
});
it('carries captured positions through transfer and JSON profile storage',()=>{
 const plan=floorPlan([{id:1,x:50,y:200,radius:20,parents:[],entry:true},{id:2,x:150,y:100,radius:20,parents:[1],entry:false}]);
 const saved=JSON.parse(JSON.stringify({...defaultEndgame(),trialRooms:plan}));expect(saved.trialRooms[0].position).toEqual({x:50,y:200});expect(validEndgame(saved)).toBe(true);
 expect(trialRoomLayout(saved.trialRooms)[0]!.y).toBeGreaterThan(trialRoomLayout(saved.trialRooms)[1]!.y);
});
