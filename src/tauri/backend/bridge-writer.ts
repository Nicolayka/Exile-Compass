import type {Writable} from 'node:stream';
/** A host restart closes stdout; late async replies must not cause an unhandled EPIPE. */
export function bridgeWriter(output:Writable,disconnected:(error:Error)=>void){
 let closed=false;
 const failed=(error:Error)=>{if(closed)return;closed=true;disconnected(error);};
 output.on('error',failed);
 return (value:unknown)=>{
  if(closed||output.destroyed||output.writableEnded)return;
  const message=JSON.stringify(value)+'\n';
  if(Buffer.byteLength(message)>8_000_000)throw Error('Application response too large');
  try{output.write(message);}catch(error){failed(error instanceof Error?error:new Error(String(error)));}
 };
}
