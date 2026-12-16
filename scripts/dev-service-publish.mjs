import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
/** Publish one complete service entry; unchanged watch builds must not restart Tauri. */
export function publishDevService(destination,code,temporaryDirectory){
 const bytes=Buffer.from(code);
 if(fs.existsSync(destination)&&fs.readFileSync(destination).equals(bytes))return false;
 fs.mkdirSync(path.dirname(destination),{recursive:true});fs.mkdirSync(temporaryDirectory,{recursive:true});
 const staging=path.join(temporaryDirectory,randomUUID()+'.cjs');
 try{fs.writeFileSync(staging,bytes);fs.renameSync(staging,destination);}finally{if(fs.existsSync(staging))fs.unlinkSync(staging);}
 return true;
}
