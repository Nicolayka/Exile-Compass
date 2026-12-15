import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {emptyCompanion,validateCompanion,type CompanionState} from '../core/features/companion';
export class CompanionStore {
 constructor(private file:()=>string){}
 load():CompanionState {try {const file=this.file();if(fs.statSync(file).size>2_000_000)throw Error('Too large');const s:unknown=JSON.parse(fs.readFileSync(file,'utf8'));validateCompanion(s);return s;}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return emptyCompanion();throw error;}}
 save(s:CompanionState){validateCompanion(s);const value=JSON.stringify(s);if(Buffer.byteLength(value)>2_000_000)throw Error('Too large');const file=this.file();fs.mkdirSync(path.dirname(file),{recursive:true});const temporary=file+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(temporary,value,{encoding:'utf8',flag:'wx'});fs.renameSync(temporary,file);}finally{if(fs.existsSync(temporary))fs.unlinkSync(temporary);}}
}
