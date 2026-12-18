import {campaignMapLicense} from './campaign-map-document';
import {validTemple,type TemplePlan} from './temple';
export type TempleDocument={format:'exile-compass-temple';version:1;name:string;source:string;license:string;plan:TemplePlan};
/** Export only reviewed geometry and notes, never screen samples or machine calibration. */
export function templeDocument(plan:TemplePlan,name:string):TempleDocument{
 if(!validTemple(plan)||typeof name!=='string'||name.length>80)throw Error('Invalid temple');
 const clean:TemplePlan={version:1,cells:plan.cells.map(c=>({id:c.id,room:c.room,tier:c.tier,note:c.note,...(c.mark?{mark:c.mark}:{})})),links:plan.links.map(([a,b])=>[a,b]),goal:plan.goal};
 return{format:'exile-compass-temple',version:1,name:name.trim(),source:'https://github.com/Nicolayka/Exile-Compass',license:campaignMapLicense,plan:clean};
}
export function parseTempleDocument(text:string):TempleDocument{
 if(typeof text!=='string'||text.length>128000)throw Error('Invalid temple file');const raw=JSON.parse(text);
 if(!raw||raw.format!=='exile-compass-temple'||raw.version!==1||typeof raw.name!=='string'||raw.name.length>80||!validTemple(raw.plan))throw Error('Invalid temple file');
 return templeDocument(raw.plan,raw.name);
}
export type SavedTemple={id:string;name:string;plan:TemplePlan};
export function validTempleLibrary(value:unknown):value is SavedTemple[]{return Array.isArray(value)&&value.length<=10&&new Set(value.map(p=>p?.id)).size===value.length&&value.every(p=>p&&typeof p.id==='string'&&p.id.length>0&&p.id.length<=80&&typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=80&&validTemple(p.plan));}
