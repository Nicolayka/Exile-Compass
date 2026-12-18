import fs from 'node:fs';import path from 'node:path';import {randomUUID} from 'node:crypto';
export class CampaignSampleLocation{
 constructor(private profileFile:(name:string)=>string){}
 directory(){try{const value=JSON.parse(fs.readFileSync(this.profileFile('campaign-sample-storage.json'),'utf8'));if(typeof value.directory!=='string'||!path.isAbsolute(value.directory))throw Error('Invalid sample storage');return value.directory;}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;return this.profileFile('campaign-map-samples');}}
 set(directory:string|null){const target=directory??this.profileFile('campaign-map-samples');if(!path.isAbsolute(target))throw Error('Invalid sample directory');fs.mkdirSync(target,{recursive:true});const probe=path.join(target,'.write-'+randomUUID());fs.writeFileSync(probe,'',{flag:'wx'});fs.unlinkSync(probe);const file=this.profileFile('campaign-sample-storage.json');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify({directory:target}));fs.renameSync(file+'.tmp',file);return target;}
}
