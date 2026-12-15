import {onMounted,onBeforeUnmount,ref} from 'vue';
import {emptyCompanion,type CompanionCommand} from '../core/features/companion';
export function useCompanion(){
 const state=ref(emptyCompanion()),error=ref(''),busy=ref(false),loaded=ref(false);let active=true,revision=0,pendingRefresh=false;
 async function refresh(){const request=++revision;try{const s=await window.marketRitual.companion?.();if(active&&request===revision&&s){state.value=s;loaded.value=true;error.value='';}}catch{if(active&&request===revision)error.value='companion.loadFailed';}}
 async function save(command:CompanionCommand){
  if(busy.value||!active)return false;busy.value=true;revision++;error.value='';
  try{
   // Vue proxies cannot be structured-cloned by Electron IPC. Commands contain JSON data only.
   const message=JSON.parse(JSON.stringify(command)) as CompanionCommand;
   const s=await window.marketRitual.changeCompanion?.(message);
   if(!s)throw Error('Missing companion response');
   if(active){revision++;state.value=s;loaded.value=true;}return true;
  }catch{if(active)error.value='companion.saveFailed';return false;}
  finally{busy.value=false;if(pendingRefresh){pendingRefresh=false;if(active&&!error.value)void refresh();}}
 }
 let unsubscribe:(()=>void)|undefined;
 onMounted(()=>{unsubscribe=window.marketRitual.onCompanionChanged?.(()=>{if(busy.value)pendingRefresh=true;else void refresh();});void refresh();});
 onBeforeUnmount(()=>{active=false;revision++;unsubscribe?.();});return{state,error,busy,loaded,refresh,save};
}
