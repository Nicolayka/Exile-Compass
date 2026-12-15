import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import type {RecentFilterFile,OpenedFilterFile} from '../shared/recent-filters';
const maximum=2_000_000;
export class RecentFiltersStore{
 constructor(private readonly file:()=>string){}
 private paths():string[]{
  if(!fs.existsSync(this.file()))return [];
  const value=JSON.parse(fs.readFileSync(this.file(),'utf8'));
  if(value.version!==1||!Array.isArray(value.paths)||value.paths.length>40||value.paths.some((p:unknown)=>typeof p!=='string'||p.length>4096||!path.isAbsolute(p)||! /\.filter$/iu.test(p)))throw Error('Invalid recent filters');
  return value.paths;
 }
 private entry(file:string):(RecentFilterFile&{file:string})|null{
  try{const stat=fs.lstatSync(file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>maximum)return null;
   const real=fs.realpathSync(file);if(!/\.filter$/iu.test(real))return null;
   return {id:createHash('sha256').update(process.platform==='win32'?real.toLowerCase():real).digest('hex'),name:path.basename(real),directory:path.dirname(real),modifiedAt:stat.mtimeMs,file:real};
  }catch{return null;}
 }
 remember(file:string):void{
  if(!path.isAbsolute(file)||! /\.filter$/iu.test(file)||!this.entry(file))throw Error('Invalid recent filter');
  const canonical=fs.realpathSync(file);const paths=[canonical,...this.paths().filter(p=>path.resolve(p).toLowerCase()!==canonical.toLowerCase())].slice(0,40);
  fs.mkdirSync(path.dirname(this.file()),{recursive:true});const temporary=this.file()+'.'+randomUUID()+'.tmp';
  try{fs.writeFileSync(temporary,JSON.stringify({version:1,paths}),{encoding:'utf8',flag:'wx'});fs.renameSync(temporary,this.file());}finally{if(fs.existsSync(temporary))fs.unlinkSync(temporary);}
 }
 private entries(defaultDirectory:string){
  let discovered:string[]=[];
  try{discovered=fs.readdirSync(defaultDirectory).filter(name=>/^(?:ExileCompass|MarketRitual)(?:-[^\r\n]*)?\.filter$/iu.test(name)).map(name=>path.join(defaultDirectory,name));}catch{/* Missing filters folder has no previous exports. */}
  const unique=new Map<string,RecentFilterFile&{file:string}>();
  for(const file of [...this.paths(),...discovered]){const entry=this.entry(file);if(entry)unique.set(entry.id,entry);}
  return [...unique.values()].sort((a,b)=>b.modifiedAt-a.modifiedAt||a.name.localeCompare(b.name)).slice(0,20);
 }
 list(defaultDirectory:string):RecentFilterFile[]{return this.entries(defaultDirectory).map(({file:_,...entry})=>entry);}
 open(id:unknown,defaultDirectory:string):OpenedFilterFile{
  if(typeof id!=='string'||! /^[a-f0-9]{64}$/u.test(id))throw Error('Invalid filter id');
  const selected=this.entries(defaultDirectory).find(entry=>entry.id===id);if(!selected)throw Error('Recent filter unavailable');
  // Recheck the file immediately before reading, so vanished/oversized files never replace editor data.
  const stat=fs.lstatSync(selected.file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>maximum)throw Error('Recent filter unavailable');
  const bytes=fs.readFileSync(selected.file);if(bytes.length>maximum)throw Error('Filter too large');
  const text=bytes.toString('utf8');if(text.includes('\0')||!/^[ \t\uFEFF]*(?:Show|Hide|Minimal|Import)\b/mu.test(text))throw Error('Invalid filter');
  return {name:selected.name,text};
 }
}
