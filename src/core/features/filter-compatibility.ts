import {readFilterEdits,writeFilterEdits} from './filter-update';

/** Confirmed by GGG 1.0.0c, not a fuzzy replacement of similar names. */
export const filterBaseRenames:Readonly<Record<string,string>>={
 'Crimson Copper':'Sanguar Resin',
 'Crimson Leather':'Sanguar Thread',
 'Crimson Silver':'Sanguar Oil',
};
export const currentFilterBase=(base:string):string=>filterBaseRenames[base]??base;
export type FilterBaseMigration={from:string;to:string;count:number};
export function migrateFilterBases(text:string):{text:string;changes:FilterBaseMigration[]}{
 const counts=new Map<string,number>();
 const transform=(input:string,report=false)=>input.replace(/^[^\r\n]+/gmu,line=>{
  if(/^[ \t\uFEFF]*BaseType\b/u.test(line)){
   // Stop at an unquoted comment; never change author notices, sounds or substrings.
   const comment=/#(?=(?:[^"]*"[^"]*")*[^"]*$)/u.exec(line)?.index??line.length;
   return line.slice(0,comment).replace(/"([^"\r\n]*)"/gu,(quoted,base:string)=>{
    const next=currentFilterBase(base);if(next===base)return quoted;
    if(report)counts.set(base,(counts.get(base)??0)+1);return '"'+next+'"';
   })+line.slice(comment);
  }
  const metadata=/^(# Exile Compass (?:hidden type|group) )(.+)$/u.exec(line);
  if(metadata){try{
   const record=JSON.parse(metadata[2]!);const entry=metadata[1]!.includes('hidden type')?record:record?.rule;
   if(entry&&typeof entry.base==='string'&&currentFilterBase(entry.base)!==entry.base){entry.base=currentFilterBase(entry.base);return metadata[1]+JSON.stringify(record);}
  }catch{/* Preserve unknown metadata verbatim. */}}
  return line;
 });
 const tracked=readFilterEdits(text);
 const source=transform(tracked.source,true);
 // Recompute the digest and migrate both sides, preserving update/undo identity.
 const result=tracked.source!==text?writeFilterEdits(source,tracked.edits.map(edit=>({original:transform(edit.original),local:transform(edit.local)})),tracked.verified):source;
 return {text:result,changes:[...counts].map(([from,count])=>({from,to:currentFilterBase(from),count}))};
}
