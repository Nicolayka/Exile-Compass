import {validFragmentOffsets,type FragmentOffsets} from '../core/features/campaign-map-document';
import {validCampaignMarkers,type CampaignMarker} from '../core/features/campaign-markers';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {CampaignMosaicBuilder,type CampaignMosaic} from '../core/features/campaign-mosaic';
import {campaignGuide} from '../core/features/area-guide';
import {validTrialCaptureArea,type TrialCaptureArea} from '../core/features/trial-capture-area';
export type CampaignSampleMeta={id:string;areaId:string;instanceKey?:string;capturedAt:string;appVersion:string;gameVersion:null;bounds:{width:number;height:number};captureArea:TrialCaptureArea;image:{width:number;height:number};note:string};
export function readCampaignSampleFile(file:string):Buffer {
 if(fs.statSync(file).size>64_000_000)throw Error('Sample image too large');
 return fs.readFileSync(file);
}
/** Local opt-in samples only. No screenshot is taken by this store. */
export class CampaignSampleStore {
 savedMaps(){const groups=new Set<string>();return this.files().filter(file=>/^[a-f0-9-]{36}\.json$/u.test(path.basename(file))).flatMap(file=>{try{if(fs.statSync(file).size>10000)return[];const meta=JSON.parse(fs.readFileSync(file,'utf8')) as CampaignSampleMeta;if(!Object.hasOwn(campaignGuide,meta.areaId)||!meta.captureArea||!meta.image)return[];return[meta];}catch{return[];}}).sort((a,b)=>b.capturedAt.localeCompare(a.capturedAt)).flatMap(meta=>{const key=JSON.stringify([meta.instanceKey??meta.id,meta.image,...['left','top','width','height','aspect'].map(k=>meta.captureArea[k as keyof TrialCaptureArea])]);if(groups.has(key))return[];try{const mosaic=this.loadMosaic(meta.id);if(!mosaic.fragments.length)return[];groups.add(key);return[{id:'sample:'+meta.id,areaId:meta.areaId,kind:'sample' as const}];}catch{return[];}});}
 compatibleSamples(sampleId:string){const current=this.readSample(sampleId).meta;return this.files().filter(file=>/^[a-f0-9-]{36}\.json$/u.test(path.basename(file))).map(file=>{if(fs.statSync(file).size>10000)throw Error('Invalid metadata');return JSON.parse(fs.readFileSync(file,'utf8')) as CampaignSampleMeta;}).filter(m=>m.id!==sampleId&&m.areaId===current.areaId&&m.instanceKey===current.instanceKey&&m.image.width===current.image.width&&m.image.height===current.image.height&&['left','top','width','height','aspect'].every(key=>Math.abs(m.captureArea[key as keyof TrialCaptureArea] as number-(current.captureArea[key as keyof TrialCaptureArea] as number))<.00001)).sort((a,b)=>a.capturedAt.localeCompare(b.capturedAt));}
 constructor(private root:()=>string,private maximumBytes=2_000_000_000){}
 /** Flat legacy files and one directory per map instance; never follow links. */
 private files(){
  const root=this.root();let entries:fs.Dirent[]=[];try{entries=fs.readdirSync(root,{withFileTypes:true});}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
  const files:string[]=[];for(const entry of entries){const file=path.join(root,entry.name);if(entry.isFile())files.push(file);else if(entry.isDirectory()&&!entry.name.startsWith('.'))for(const child of fs.readdirSync(file,{withFileTypes:true}))if(child.isFile())files.push(path.join(file,child.name));}return files;
 }
 private sampleFile(sampleId:string){
  if(!/^[a-f0-9-]{36}$/u.test(sampleId))throw Error('Invalid sample ID');
  const file=this.files().find(file=>path.basename(file)===sampleId+'.json');if(!file)throw Error('Sample not found');return file;
 }
 private instanceDirectory(areaId:string,instanceKey?:string){
  const root=this.root();
  if(instanceKey)for(const entry of fs.readdirSync(root,{withFileTypes:true})){if(!entry.isDirectory()||entry.name.startsWith('.'))continue;const dir=path.join(root,entry.name),file=path.join(dir,'instance.json');try{if(!fs.lstatSync(file).isFile()||fs.statSync(file).size>10000)continue;const value=JSON.parse(fs.readFileSync(file,'utf8'));if(value.areaId===areaId&&value.instanceKey===instanceKey)return dir;
 if(value.areaId===areaId&&instanceKey.startsWith('log:')&&typeof value.instanceKey==='string'){const suffix=instanceKey.split(':').slice(-3).join(':');if(value.instanceKey.endsWith(':'+suffix)){const first=fs.readdirSync(dir).find(n=>/^[a-f0-9-]{36}\.json$/u.test(n));if(first){const old=JSON.parse(fs.readFileSync(path.join(dir,first),'utf8'));const date=new Date(old.capturedAt),day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');if(instanceKey.startsWith('log:'+day+':'))return dir;}}}}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}}
  const title=campaignGuide[areaId]!.title[0].replace(/[<>:"/\\|?*\x00-\x1f]/gu,'-').slice(0,100).trim().replace(/[. ]+$/u,'');
  const base=areaId+' - '+title;
  for(let n=1;;n++){const dir=path.join(root,base+(n===1?'':' ('+n+')'));try{fs.mkdirSync(dir);}catch(error){if((error as NodeJS.ErrnoException).code==='EEXIST')continue;throw error;}fs.writeFileSync(path.join(dir,'instance.json'),JSON.stringify({areaId,instanceKey:instanceKey??null}),{flag:'wx'});return dir;}
 }
 readSample(sampleId:string){
  const metaFile=this.sampleFile(sampleId),file=path.join(path.dirname(metaFile),sampleId+'.png');
  if(fs.statSync(metaFile).size>10000||!fs.lstatSync(file).isFile()||fs.statSync(file).size>64_000_000)throw Error('Large sample');
  const meta=JSON.parse(fs.readFileSync(metaFile,'utf8')) as CampaignSampleMeta;
  if(meta.id!==sampleId||!Object.hasOwn(campaignGuide,meta.areaId))throw Error('Invalid metadata');
  return{file,meta};
 }
 private markersFile(sampleId:string){const sample=this.readSample(sampleId);const area=sample.meta.captureArea;const key=createHash('sha256').update(JSON.stringify([sample.meta.instanceKey??sampleId,...['left','top','width','height','aspect'].map(k=>area[k as keyof TrialCaptureArea]),sample.meta.image])).digest('hex').slice(0,20);return path.join(path.dirname(sample.file),'markers-'+key+'.json');}
 offsets(sampleId:string):FragmentOffsets{const file=this.markersFile(sampleId).replace('markers-','offsets-');try{if(fs.statSync(file).size>20000)throw Error('Large offset list');const offsets=JSON.parse(fs.readFileSync(file,'utf8'));if(!validFragmentOffsets(offsets))throw Error('Invalid offsets');return offsets;}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return{};throw error;}}
 saveOffsets(sampleId:string,offsets:FragmentOffsets){if(!validFragmentOffsets(offsets))throw Error('Invalid offsets');const file=this.markersFile(sampleId).replace('markers-','offsets-'),temp=file+'.tmp';fs.writeFileSync(temp,JSON.stringify(offsets));fs.renameSync(temp,file);return offsets;}
 markers(sampleId:string):CampaignMarker[]{const file=this.markersFile(sampleId);try{if(fs.statSync(file).size>100000)throw Error('Large marker list');const markers=JSON.parse(fs.readFileSync(file,'utf8'));if(!validCampaignMarkers(markers))throw Error('Invalid map markers');return markers;}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return[];throw error;}}
 saveMarkers(sampleId:string,markers:CampaignMarker[]){if(!validCampaignMarkers(markers))throw Error('Invalid map markers');const file=this.markersFile(sampleId),temporary=file+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(temporary,JSON.stringify(markers),{flag:'wx'});fs.renameSync(temporary,file);}finally{if(fs.existsSync(temporary))fs.unlinkSync(temporary);}return markers;}
 loadMosaic(sampleId:string):CampaignMosaic {
  if(!/^[a-f0-9-]{36}$/u.test(sampleId))throw Error('Invalid sample ID');
  const metaFile=this.sampleFile(sampleId);if(fs.statSync(metaFile).size>10000)throw Error('Invalid metadata');
  const meta=JSON.parse(fs.readFileSync(metaFile,'utf8')) as CampaignSampleMeta;if(typeof meta.instanceKey!=='string')throw Error('Missing instance');
  const key=createHash('sha256').update(meta.instanceKey).digest('hex').slice(0,20),file=path.join(path.dirname(metaFile),'mosaic-'+key+'.json');if(fs.statSync(file).size>8_000_000)throw Error('Large mosaic');
  const mosaic=JSON.parse(fs.readFileSync(file,'utf8')) as CampaignMosaic;if(mosaic.areaId!==meta.areaId||mosaic.instanceKey!==meta.instanceKey||!Array.isArray(mosaic.fragments)||mosaic.fragments.length>64||!mosaic.fragments.every(f=>typeof f.path==='string'&&f.path.length<2_000_000&&typeof f.viewBox==='string'&&f.viewBox.length<100))throw Error('Invalid mosaic');return{...mosaic,markers:this.markers(sampleId),offsets:this.offsets(sampleId)};
 }
 saveMosaic(sampleId:string,mosaic:CampaignMosaic){
  if(!/^[a-f0-9-]{36}$/u.test(sampleId))throw Error('Invalid sample ID');
  const file=this.sampleFile(sampleId),root=path.dirname(file);if(fs.statSync(file).size>10000)throw Error('Invalid metadata');
  const meta=JSON.parse(fs.readFileSync(file,'utf8')) as CampaignSampleMeta;
  if(!mosaic||mosaic.areaId!==meta.areaId||mosaic.instanceKey!==meta.instanceKey||!Number.isInteger(mosaic.frames)||mosaic.frames<0||mosaic.frames>1000000||!Array.isArray(mosaic.fragments)||mosaic.fragments.length>64)throw Error('Invalid mosaic');
  if(mosaic.state){const check=new CampaignMosaicBuilder();check.restore(mosaic.state);if(mosaic.state.areaId!==meta.areaId||mosaic.state.instanceKey!==meta.instanceKey||mosaic.state.frames!==mosaic.frames)throw Error('Invalid mosaic state');}
  for(const f of mosaic.fragments){const box=typeof f.viewBox==='string'?f.viewBox.split(' ').map(Number):[];if(!Number.isInteger(f.id)||f.id<1||f.id>64||!Number.isInteger(f.frames)||f.frames<1||f.frames>1000000||(f.frontierPath!==undefined&&(typeof f.frontierPath!=='string'||f.frontierPath.length>2_000_000||!/^[Mhvl0-9.\s-]*$/u.test(f.frontierPath)))||typeof f.path!=='string'||f.path.length>2_000_000||!/^[Mhvl0-9.\s-]*$/u.test(f.path)||box.length!==4||!box.every(n=>Number.isFinite(n)&&Math.abs(n)<10000)||box[2]!<=0||box[3]!<=0)throw Error('Invalid fragment');}
  if(mosaic.colors&&!Object.values(mosaic.colors).every(c=>Array.isArray(c)&&c.length===3&&c.every(n=>Number.isInteger(n)&&n>=0&&n<=255)))throw Error('Invalid colors');
  const key=createHash('sha256').update(mosaic.instanceKey).digest('hex').slice(0,20),target=path.join(root,'mosaic-'+key+'.json');
  const body=JSON.stringify(mosaic);const total=this.files().filter(file=>/\.(?:png|json)$/u.test(file)).reduce((sum,file)=>sum+fs.statSync(file).size,0);
  if(Buffer.byteLength(body)>8_000_000||total-(fs.existsSync(target)?fs.statSync(target).size:0)+Buffer.byteLength(body)>this.maximumBytes)throw Error('Sample limit reached');
  const temporary=target+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(temporary,body,{flag:'wx'});fs.renameSync(temporary,target);}finally{if(fs.existsSync(temporary))fs.unlinkSync(temporary);}return target;
 }
 info(){const folder=this.root(),files=this.files();let area:TrialCaptureArea|undefined;try{const raw=JSON.parse(fs.readFileSync(path.join(folder,'capture-area.json'),'utf8'));if(validTrialCaptureArea(raw))area=raw;}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}const pngs=files.filter(f=>/^[a-f0-9-]{36}\.png$/u.test(path.basename(f))).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs);return{folder,count:pngs.length,area,latest:pngs[0]?path.basename(pngs[0],'.png'):undefined};}
 save(image:string|Buffer,meta:Omit<CampaignSampleMeta,'id'|'capturedAt'|'image'|'gameVersion'>){
  if(!Object.hasOwn(campaignGuide,meta.areaId)||!validTrialCaptureArea(meta.captureArea)||meta.note.length>300)throw Error('Invalid sample');
  if(typeof image==='string'&&(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/u.test(image)||image.length>6_000_000))throw Error('Invalid sample');
  const png=typeof image==='string'?Buffer.from(image.split(',')[1]!,'base64'):image;
  if(!Buffer.isBuffer(png)||png.length>64_000_000)throw Error('Sample image too large');
  if(png.length<33||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||png.toString('ascii',12,16)!=='IHDR')throw Error('Invalid PNG');
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20);if(width<50||height<50||width>8192||height>4320)throw Error('Invalid dimensions');
  const root=this.root();fs.mkdirSync(root,{recursive:true});const stored=this.files().filter(f=>/\.(?:png|json)$/u.test(f));
  if(stored.reduce((sum,file)=>sum+fs.statSync(file).size,0)+png.length>this.maximumBytes)throw Error('Sample limit reached');
  const id=randomUUID(),record:CampaignSampleMeta={...meta,id,capturedAt:new Date().toISOString(),gameVersion:null,image:{width,height}};
  const directory=this.instanceDirectory(meta.areaId,meta.instanceKey);
  const identity=JSON.parse(fs.readFileSync(path.join(directory,'instance.json'),'utf8'));if(typeof identity.instanceKey==='string')record.instanceKey=identity.instanceKey;
  const pngPath=path.join(directory,id+'.png'),metaPath=path.join(directory,id+'.json');
  try{fs.writeFileSync(pngPath,png,{flag:'wx'});fs.writeFileSync(metaPath,JSON.stringify(record,null,2),{flag:'wx'});const temporary=path.join(root,'capture-area.tmp');fs.writeFileSync(temporary,JSON.stringify(meta.captureArea));fs.renameSync(temporary,path.join(root,'capture-area.json'));}catch(e){for(const file of [pngPath,metaPath])if(fs.existsSync(file))fs.unlinkSync(file);throw e;}
  return{file:pngPath,meta:record};
 }
}
