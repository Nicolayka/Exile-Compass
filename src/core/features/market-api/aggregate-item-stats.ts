import type {ItemStatRow} from './stat-catalog';
import {itemTextSegments} from '../price-check/item-text';

/** Local flat defences and increased ES from standalone and hybrid prefixes are added by the game.
 * Deliberately do not combine arbitrary equal wording, more multipliers or sources. */
export function aggregateItemStats(rows:ItemStatRow[]):ItemStatRow[]{
 const result:ItemStatRow[]=[],seen=new Map<string,ItemStatRow>();
 for(const row of rows){
  const explicit=row.candidates.find(c=>['explicit.stat_4015621042','explicit.stat_3489782002','explicit.stat_2144192055','explicit.stat_809229260'].includes(c.id));
  if(!explicit||explicit.values.length!==1||row.affix?.kind!=='prefix'||row.sourceKind==='implicit'||row.lineIndex===undefined){result.push(row);continue;}
  const key=JSON.stringify(row.candidates.map(c=>[c.type,c.id,c.text,c.alternativeIds]).sort());
  const previous=seen.get(key);
  const contribution={text:row.text,lineIndex:row.lineIndex,affix:row.affix};
  if(!previous){const copy={...row,contributions:[contribution],candidates:row.candidates.map(c=>({...c,values:[...c.values]}))};seen.set(key,copy);result.push(copy);continue;}
  previous.contributions!.push(contribution);
  for(const candidate of previous.candidates){const next=row.candidates.find(c=>c.id===candidate.id)!;candidate.values[0]=Number((candidate.values[0]!+next.values[0]!).toFixed(6));}
  const value=previous.candidates.find(c=>c.id===explicit.id)!.values[0]!;
  const fmt=(n:number)=>String(Number(n.toFixed(6))).replace('.',row.text.includes(',')?',':'.');
  previous.text=explicit.text.replace('#',(row.text.startsWith('+')&&!explicit.text.includes('+#')&&value>=0?'+':'')+fmt(value));previous.segments=itemTextSegments(previous.text);
 }
 return result.map(row=>row.contributions?.length===1?((({contributions,...rest})=>rest)(row)):row);
}
