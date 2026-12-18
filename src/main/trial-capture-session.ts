type Progress={kind:'trial';phase:'countdown'|'reading'|'done'|'error'|'cancelled';seconds?:number};
/** Coordinates capture only after an explicit user request. Does not send game input. */
export async function trialCaptureSession(ports:{
 hideSettings:()=>()=>void;showOverlay:(visible:boolean)=>void;progress:(state:Progress)=>void;
 authorized:()=>boolean;capture:()=>Promise<string>;delay?:(ms:number)=>Promise<void>;
 onError?:(error:unknown)=>void;
}):Promise<string|null>{
 const delay=ports.delay??(ms=>new Promise(resolve=>setTimeout(resolve,ms)));
 const restore=ports.hideSettings();
 try{
  ports.showOverlay(true);
  for(let seconds=3;seconds>0;seconds--){
   if(!ports.authorized()){ports.progress({kind:'trial',phase:'cancelled'});return ''; }
   ports.progress({kind:'trial',phase:'countdown',seconds});
   for(let step=0;step<10;step++){await delay(100);if(!ports.authorized()){ports.progress({kind:'trial',phase:'cancelled'});return ''; }}
  }
  ports.progress({kind:'trial',phase:'reading'});ports.showOverlay(false);
  await delay(100);
  if(!ports.authorized()){ports.progress({kind:'trial',phase:'cancelled'});return ''; }
  const image=await ports.capture();
  if(!ports.authorized()){ports.progress({kind:'trial',phase:'cancelled'});return ''; }
  ports.progress({kind:'trial',phase:'done'});return image;
 }catch(error){ports.onError?.(error);ports.progress({kind:'trial',phase:'error'});return null;}
 finally{ports.showOverlay(true);restore();}
}
