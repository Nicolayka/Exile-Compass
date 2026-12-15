import { scanFilterBlocks } from './loot-filter-document';
export type FilterEdit = { original: string; local: string };
export type FilterConflict = FilterEdit & { index: number; candidates: number[]; upstream:string[] };
const marker = /^\uFEFF?# Exile Compass base edits (.+)\r?\n/mu;
const normalized = (s:string) => s.replace(/\r\n/gu,'\n').trim();
const identity = (raw:string) => {const b=scanFilterBlocks(raw)[0];return b?JSON.stringify([b.bases,b.conditions]):'';};
export function validFilterEdits(value:unknown):value is FilterEdit[]{return Array.isArray(value)&&value.length<=100&&value.every(e=>e&&typeof e.original==='string'&&typeof e.local==='string'&&e.original.length<=40000&&e.local.length<=40000&&scanFilterBlocks(e.original).length===1&&scanFilterBlocks(e.local).length===1);}
const fingerprint=(s:string)=>{let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return(n>>>0).toString(16);};
export function readFilterEdits(text:string):{source:string;edits:FilterEdit[];verified:boolean}{
 const match=marker.exec(text);if(!match)return{source:text,edits:[],verified:false};
 try{const record=JSON.parse(match[1]!);const source=text.replace(marker,text.startsWith('\uFEFF')?'\uFEFF':'');if(record?.version===1&&validFilterEdits(record.edits))return{source,edits:record.edits,verified:record.complete===true&&record.digest===fingerprint(source)};}catch{/* Unrecognized metadata stays untouched. */}
 return{source:text,edits:[],verified:false};
}
export function writeFilterEdits(text:string,edits:FilterEdit[],complete=true){if(!validFilterEdits(edits))throw Error('filter.invalid');const bom=text.startsWith('\uFEFF')?'\uFEFF':'';return !edits.length?text:bom+'# Exile Compass base edits '+JSON.stringify({version:1,digest:fingerprint(text),complete,edits})+'\n'+text.slice(bom.length);}
export function recordFilterEdit(edits:FilterEdit[],before:string,after:string):FilterEdit[]{
 const index=edits.findIndex(e=>e.local===before);const next=edits.map(e=>({...e}));
 if(index>=0)next[index]!.local=after;else next.push({original:before,local:after});
 const changed=next.filter(e=>normalized(e.original)!==normalized(e.local));if(!validFilterEdits(changed))throw Error('filter.invalid');return changed;
}
/** Matching by conditions is only a candidate, never permission to overwrite upstream changes. */
export function planFilterUpdate(upstream:string,edits:FilterEdit[]){
 const blocks=scanFilterBlocks(upstream),replacements:{start:number;end:number;text:string}[]=[],conflicts:FilterConflict[]=[],next:FilterEdit[]=[];
 for(const [index,edit] of edits.entries()){
  const exact=blocks.filter(b=>normalized(b.raw)===normalized(edit.original));
  if(exact.length===1){const b=exact[0]!;replacements.push({start:b.start,end:b.end,text:edit.local});next.push({...edit,original:b.raw});}
  else {const candidates=blocks.filter(b=>identity(b.raw)===identity(edit.original));conflicts.push({...edit,index,candidates:candidates.map(b=>b.start),upstream:candidates.map(b=>b.raw)});}
 }
 // Two local edits must not target one upstream rule.
 const duplicate=new Set(replacements.filter((r,i,a)=>a.findIndex(v=>v.start===r.start)!==i).map(r=>r.start));
 if(duplicate.size)return{source:upstream,edits:[] as FilterEdit[],conflicts:edits.map((e,index)=>({...e,index,candidates:[],upstream:[]}))};
 let source=upstream;for(const r of replacements.sort((a,b)=>b.start-a.start))source=source.slice(0,r.start)+r.text+source.slice(r.end);
 return{source,edits:next,conflicts};
}
