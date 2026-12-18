import type { FarmVisit } from './farm-journal';
/** Escape spreadsheet formulas as well as CSV separators and line breaks. */
const cell=(value:unknown)=>'"'+String(value??'').replace(/^[\s]*[=+@-]/u,match=>"'"+match).replace(/"/g,'""')+'"';
export function farmCsv(visits:readonly FarmVisit[]):string {
  const rows:unknown[][]=[['Started','Area','Activity','Parent run','Active seconds','Deaths','Boss confirmations','Level ups','Kills (manual)','Experience (manual)','Currency (manual)','Mechanics (manual)','Note']];
  for(const visit of visits)rows.push([new Date(visit.startedAt).toISOString(),visit.title??visit.area,visit.activity??'',visit.parentId??'',Math.floor(visit.durationMs/1000),visit.deaths,visit.bossConfirmations,visit.levelUps,visit.kills?visit.kills.end-visit.kills.start:'',visit.experience?visit.experience.end-visit.experience.start:'',visit.currency?.map(c=>`${c.amount} ${c.id}`).join('; '),visit.mechanics?.join('; '),visit.note]);
  return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
