import catalog from '../../../data/instilling.json';
export const instillingCatalog=catalog;
export function emotionRequirements(ingredients:readonly string[],owned:Record<string,number>) {
 return [...new Set(ingredients)].map(id=>{const required=ingredients.filter(x=>x===id).length;const have=Math.max(0,Math.floor(owned[id]??0));return {id,required,have,missing:Math.max(0,required-have)};});
}
export function validEmotionInventory(value:unknown):value is Record<string,number>{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.entries(value).length<=catalog.emotions.length && Object.entries(value).every(([key,count])=>catalog.emotions.some(e=>e.id===key)&&typeof count==='number'&&Number.isSafeInteger(count)&&count>=0&&count<=100000);
}
