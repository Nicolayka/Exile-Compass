import {it,expect,afterEach} from 'vitest';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {CampaignSampleStore} from '../../src/main/campaign-samples';
const directories:string[]=[];
afterEach(()=>{for(const root of directories.splice(0)){if(!path.resolve(root).startsWith(path.resolve(os.tmpdir())+path.sep))throw Error('Unsafe test path');fs.rmSync(root,{recursive:true,force:true});}});
function setup(){const root=fs.mkdtempSync(path.join(os.tmpdir(),'campaign-sample-test-'));directories.push(root);return{root,store:new CampaignSampleStore(()=>root)};}
function image(width=800,height=600){const png=Buffer.alloc(33);Buffer.from('89504e470d0a1a0a','hex').copy(png);png.writeUInt32BE(13,8);png.write('IHDR',12);png.writeUInt32BE(width,16);png.writeUInt32BE(height,20);return'data:image/png;base64,'+png.toString('base64');}
const meta={areaId:'g1_2',appVersion:'0.1.6',bounds:{width:1920,height:1080},captureArea:{left:.1,top:.1,width:.8,height:.8,aspect:1920/1080},note:'100% map zoom'};
it('saves cropped sample metadata and restores the selected area',()=>{
 const {root,store}=setup();expect(store.info().count).toBe(0);const saved=store.save(image(),meta);
 expect(saved.file.startsWith(root+path.sep)).toBe(true);expect(fs.readFileSync(saved.file).subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 const data=JSON.parse(fs.readFileSync(path.join(path.dirname(saved.file),saved.meta.id+'.json'),'utf8'));
 expect(data).toMatchObject({...meta,gameVersion:null,image:{width:800,height:600}});expect(Date.parse(data.capturedAt)).toBeGreaterThan(0);
 expect(store.info()).toMatchObject({count:1,area:meta.captureArea});
});
it('rejects unknown areas, invalid regions and malformed images without saving files',()=>{
 const {store,root}=setup();expect(()=>store.save(image(),{...meta,areaId:'../../escape'})).toThrow();
 expect(()=>store.save(image(),{...meta,captureArea:{...meta.captureArea,width:2}})).toThrow();expect(()=>store.save('data:image/png;base64,AAAA',meta)).toThrow();expect(()=>store.save(image(9000),meta)).toThrow();expect(fs.readdirSync(root)).toEqual([]);
});
it('does not silently overwrite a corrupt saved configuration',()=>{
 const {store,root}=setup();const file=path.join(root,'capture-area.json');fs.writeFileSync(file,'broken');expect(()=>store.info()).toThrow();expect(fs.readFileSync(file,'utf8')).toBe('broken');
});
it('keeps saving beyond 200 original frames',()=>{
 const {store,root}=setup();for(let i=0;i<200;i++)fs.writeFileSync(path.join(root,i+'.png'),'');const saved=store.save(image(),meta);expect(fs.existsSync(saved.file)).toBe(true);expect(store.readSample(saved.meta.id).meta.areaId).toBe(meta.areaId);
});

it('stores native PNG bytes larger than the old stdout limit without base64 IPC',()=>{
 const {store}=setup();const png=Buffer.alloc(7_000_000);Buffer.from(image(3840,2160).split(',')[1]!,'base64').copy(png);
 const saved=store.save(png,meta);expect(fs.statSync(saved.file).size).toBe(7_000_000);expect(saved.meta.image).toEqual({width:3840,height:2160});
});

it('writes and reloads a mosaic with separate frontier strokes without changing the source PNG',()=>{
 const {store}=setup();const saved=store.save(image(),{...meta,instanceKey:'instance-one'}),before=fs.readFileSync(saved.file);
 const mosaic={areaId:meta.areaId,instanceKey:'instance-one',frames:1,status:'first' as const,selected:1,colors:{boundary:[184,178,239],frontier:[108,176,224]},fragments:[{id:1,frames:1,path:'M1 1h1 M2 1l0 1 ',frontierPath:'M4 5h.5 ',viewBox:'0 0 20 20',points:3}]};
 expect(store.saveMosaic(saved.meta.id,mosaic)).toContain('mosaic-');expect(store.loadMosaic(saved.meta.id)).toEqual({...mosaic,markers:[],offsets:{}});expect(fs.readFileSync(saved.file)).toEqual(before);
 expect(()=>store.saveMosaic(saved.meta.id,{...mosaic,instanceKey:'another'})).toThrow('Invalid mosaic');expect(()=>store.readSample('../escape')).toThrow('Invalid sample');
});

it('groups frames by map instance and numbers repeat locations without overwriting',()=>{
 const {root,store}=setup();const first=store.save(image(),{...meta,instanceKey:'seed-1'}),second=store.save(image(),{...meta,instanceKey:'seed-1'}),other=store.save(image(),{...meta,instanceKey:'seed-2'}),different=store.save(image(),{...meta,areaId:'g2_1',instanceKey:'seed-3'});
 expect(path.dirname(first.file)).toBe(path.dirname(second.file));expect(path.basename(path.dirname(other.file))).toBe(path.basename(path.dirname(first.file))+' (2)');expect(path.dirname(different.file)).not.toBe(path.dirname(first.file));expect(new CampaignSampleStore(()=>root).save(image(),{...meta,instanceKey:'seed-1'}).file.startsWith(path.dirname(first.file)+path.sep)).toBe(true);expect(store.info().count).toBe(5);expect(store.readSample(other.meta.id).file).toBe(other.file);
});
it('still reads legacy flat samples and mosaics alongside instance directories',()=>{
 const {root,store}=setup();const saved=store.save(image(),{...meta,instanceKey:'old-seed'});fs.renameSync(saved.file,path.join(root,saved.meta.id+'.png'));fs.renameSync(path.join(path.dirname(saved.file),saved.meta.id+'.json'),path.join(root,saved.meta.id+'.json'));store.save(image(),{...meta,instanceKey:'new-seed'});expect(store.info().count).toBe(2);expect(store.readSample(saved.meta.id).file).toBe(path.join(root,saved.meta.id+'.png'));
 const mosaic={areaId:meta.areaId,instanceKey:'old-seed',frames:1,status:'empty' as const,selected:0,fragments:[]};expect(store.saveMosaic(saved.meta.id,mosaic)).toContain(root+path.sep+'mosaic-');expect(store.loadMosaic(saved.meta.id)).toEqual({...mosaic,markers:[],offsets:{}});
});
it('counts nested samples toward the byte budget without deleting them',()=>{
 const {root,store}=setup();const saved=store.save(image(),{...meta,instanceKey:'one'});for(let n=0;n<199;n++)fs.writeFileSync(path.join(path.dirname(saved.file),n+'.png'),'');const bounded=new CampaignSampleStore(()=>root,1);expect(()=>bounded.save(image(),{...meta,instanceKey:'two'})).toThrow('Sample limit');expect(fs.existsSync(saved.file)).toBe(true);expect(fs.readdirSync(root).filter(name=>name.startsWith('g1_2'))).toHaveLength(1);
});

it('reuses legacy instance folders with a stable game-log identity after an app restart',()=>{
 const {store}=setup();const saved=store.save(image(),{...meta,instanceKey:'old-app-session:123:g1_2:987'});const date=new Date(saved.meta.capturedAt),day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');const resumed=store.save(image(),{...meta,instanceKey:`log:${day}:123:g1_2:987`});expect(path.dirname(resumed.file)).toBe(path.dirname(saved.file));expect(resumed.meta.instanceKey).toBe(saved.meta.instanceKey);expect(store.compatibleSamples(resumed.meta.id).map(m=>m.id)).toEqual([saved.meta.id]);const another=store.save(image(),{...meta,instanceKey:`log:${day}:123:g1_2:988`});expect(path.dirname(another.file)).not.toBe(path.dirname(saved.file));
});

it('preserves manual markers across new frames and mosaic rewrites and separates new seeds',()=>{
 const {root,store}=setup();const first=store.save(image(),{...meta,instanceKey:'one'});const markers=[{id:'marker-1',fragmentId:1,x:10,y:15,kind:'checkpoint' as const,label:'Entrance'}];store.saveMarkers(first.meta.id,markers);const next=store.save(image(),{...meta,instanceKey:'one'});expect(new CampaignSampleStore(()=>root).markers(next.meta.id)).toEqual(markers);const mosaic={areaId:meta.areaId,instanceKey:'one',frames:1,status:'first' as const,selected:1,fragments:[{id:1,frames:1,path:'M1 1h1 ',viewBox:'0 0 20 20',points:1}]};store.saveMosaic(next.meta.id,mosaic);expect(store.loadMosaic(next.meta.id).markers).toEqual(markers);expect(store.markers(store.save(image(),{...meta,instanceKey:'two'}).meta.id)).toEqual([]);expect(()=>store.saveMarkers(next.meta.id,[{...markers[0]!,x:Infinity}])).toThrow();expect(store.markers(next.meta.id)).toEqual(markers);store.saveMarkers(next.meta.id,[]);expect(store.markers(next.meta.id)).toEqual([]);
});

it('lists captured maps once per generation and skips frames without a saved diagram',()=>{const {store}=setup();const first=store.save(image(),{...meta,instanceKey:'one'});store.saveMosaic(first.meta.id,{areaId:meta.areaId,instanceKey:'one',frames:1,status:'first',selected:1,fragments:[{id:1,frames:1,path:'M1 1h1 ',viewBox:'0 0 20 20',points:1}]});store.save(image(),{...meta,instanceKey:'one'});store.save(image(),{...meta,instanceKey:'two'});const choices=store.savedMaps();expect(choices).toHaveLength(1);expect(choices[0]).toMatchObject({areaId:meta.areaId,kind:'sample'});});
