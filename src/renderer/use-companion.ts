import {onMounted,onBeforeUnmount,ref} from 'vue';
import {emptyCompanion,type CompanionCommand} from '../core/features/companion';
export function useCompanion(){const state=ref(emptyCompanion()),error=ref(''),busy=ref(false),loaded=ref(false);
 async function refresh(){try{const s=await window.marketRitual.companion?.();if(s){state.value=s;loaded.value=true;error.value='';}}catch{error.value='companion.loadFailed';}}
 async function save(command:CompanionCommand){if(busy.value)return;busy.value=true;error.value='';try{const s=await window.marketRitual.changeCompanion?.(command);if(s)state.value=s;}catch{error.value='companion.saveFailed';}finally{busy.value=false;}}
 let unsubscribe:(()=>void)|undefined;
 onMounted(()=>{unsubscribe=window.marketRitual.onCompanionChanged?.(()=>{void refresh();});void refresh();});onBeforeUnmount(()=>unsubscribe?.());return{state,error,busy,loaded,refresh,save};}
