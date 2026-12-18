import type {TempleRoomId} from './temple';
import {templeRooms} from './temple';
export type TempleAxes={origin:{x:number;y:number};right:{x:number;y:number};bottom:{x:number;y:number}};
export type TempleSample={room:TempleRoomId;tier:number;feature:number[]};
export type TempleScanProfile={axes:TempleAxes;samples:TempleSample[]};
export function validTempleAxes(a:unknown):a is TempleAxes{if(!a||typeof a!=='object')return false;const v=a as TempleAxes;const p=(p:{x:number;y:number})=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;if(!p(v.origin)||!p(v.right)||!p(v.bottom))return false;const u={x:v.right.x-v.origin.x,y:v.right.y-v.origin.y},w={x:v.bottom.x-v.origin.x,y:v.bottom.y-v.origin.y};const determinant=Math.abs(u.x*w.y-u.y*w.x);return determinant>.015&&[0,8,72,80].every(id=>{const c=templeScanPoint(v,id);return c.x>=0&&c.x<=1&&c.y>=0&&c.y<=1;});}
export function validTempleScan(raw:unknown):raw is TempleScanProfile{if(!raw||typeof raw!=='object')return false;const p=raw as TempleScanProfile;return validTempleAxes(p.axes)&&Array.isArray(p.samples)&&p.samples.length<=40&&p.samples.every(s=>s&&Object.hasOwn(templeRooms,s.room)&&Number.isInteger(s.tier)&&s.tier>=1&&s.tier<=4&&Array.isArray(s.feature)&&s.feature.length===144&&s.feature.every(n=>Number.isFinite(n)&&Math.abs(n)<=5));}
export function templeScanPoint(a:TempleAxes,id:number){const x=id%9/8,y=Math.floor(id/9)/8;return{x:a.origin.x+(a.right.x-a.origin.x)*x+(a.bottom.x-a.origin.x)*y,y:a.origin.y+(a.right.y-a.origin.y)*x+(a.bottom.y-a.origin.y)*y};}
/** Sample only the central icon, excluding connecting paths and tile borders. */
export function templeFeature(frame:{width:number;height:number;data:ArrayLike<number>},axes:TempleAxes,id:number):number[]|null{
 if(!validTempleAxes(axes)||!Number.isInteger(id)||id<0||id>=81||frame.width<1||frame.height<1||frame.data.length<frame.width*frame.height*4)return null;
 const c=templeScanPoint(axes,id),ux=(axes.right.x-axes.origin.x)/8,uy=(axes.right.y-axes.origin.y)/8,vx=(axes.bottom.x-axes.origin.x)/8,vy=(axes.bottom.y-axes.origin.y)/8;
 const values:number[]=[];for(let y=0;y<12;y++)for(let x=0;x<12;x++){const u=((x+.5)/12-.5)*.62,v=((y+.5)/12-.5)*.62;const px=Math.round((c.x+ux*u+vx*v)*frame.width),py=Math.round((c.y+uy*u+vy*v)*frame.height);if(px<0||py<0||px>=frame.width||py>=frame.height)return null;const offset=(py*frame.width+px)*4;values.push((Number(frame.data[offset])+Number(frame.data[offset+1])+Number(frame.data[offset+2]))/3);}
 const mean=values.reduce((a,b)=>a+b,0)/values.length,sd=Math.sqrt(values.reduce((sum,n)=>sum+(n-mean)**2,0)/values.length);if(sd<8)return null;return values.map(n=>Math.max(-5,Math.min(5,(n-mean)/sd)));
}
export function matchTempleFeature(feature:number[]|null,samples:TempleSample[]):TempleSample|null{
 if(!feature||feature.length!==144)return null;
 const similarity=(b:number[])=>{const dot=feature.reduce((s,n,i)=>s+n*(b[i]??0),0),a=feature.reduce((s,n)=>s+n*n,0),c=b.reduce((s,n)=>s+n*n,0);return dot/Math.sqrt(a*c);};
 const scores=samples.map(sample=>({sample,score:similarity(sample.feature)})).sort((a,b)=>b.score-a.score);const best=scores[0];if(!best||!Number.isFinite(best.score)||best.score<.96)return null;
 const rival=scores.find(s=>s.sample.room!==best.sample.room||s.sample.tier!==best.sample.tier);return rival&&best.score-rival.score<.06?null:best.sample;
}
