import {onBeforeUnmount,ref} from 'vue';
import type {CaptureError} from '../core/features/price-check/capture';
type Result={ok:true;text:string;tribute?:number|null}|{ok:false;code:CaptureError};
/** All callers share countdown, cancellation and actionable capture errors. */
export function useItemCapture(){
 const busy=ref(false),remaining=ref(0),notice=ref('');let timer:ReturnType<typeof setInterval>|undefined,generation=0,active=true;
 function stop(){clearInterval(timer);timer=undefined;remaining.value=0;}
 async function cancel(){generation++;stop();notice.value='capture.cancelled';try{await window.marketRitual.cancelToolCapture?.();}catch{if(active)notice.value='tools.captureFailed';}finally{busy.value=false;}}
 async function read(capture:()=>Promise<Result|undefined>=async()=>{if(window.marketRitual.captureCraftItem)return window.marketRitual.captureCraftItem();const text=await window.marketRitual.captureRelic?.();return text?{ok:true,text}:undefined;}){
  if(busy.value)return null;const token=++generation;busy.value=true;remaining.value=3;notice.value='tools.captureWait';
  timer=setInterval(()=>remaining.value=Math.max(0,remaining.value-1),1000);
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  try{const result=await capture();if(!active||token!==generation)return null;if(!result?.ok){notice.value=result?'price.capture.'+result.code:'tools.captureFailed';return null;}notice.value='';return result;}
  catch{if(active&&token===generation)notice.value='tools.captureFailed';return null;}
  finally{if(token===generation){stop();busy.value=false;}}
 }
 onBeforeUnmount(()=>{active=false;if(busy.value)cancel();else stop();});return {busy,remaining,notice,read,cancel};
}
