export type ExpeditionStop={name:string;text:string;reward:number;active:boolean};
export type ExpeditionPlan={damage:string[];avoid:string;stops:ExpeditionStop[]};
export const emptyExpedition=():ExpeditionPlan=>({damage:[],avoid:'',stops:[]});
export function validExpedition(value:unknown):value is ExpeditionPlan{
 if(!value||typeof value!=='object')return false;const p=value as ExpeditionPlan;
 return Array.isArray(p.damage)&&p.damage.length<=5&&p.damage.every(d=>['physical','fire','cold','lightning','chaos'].includes(d))&&typeof p.avoid==='string'&&p.avoid.length<=4000&&Array.isArray(p.stops)&&p.stops.length<=30&&p.stops.every(s=>s&&typeof s.name==='string'&&s.name.trim().length>0&&s.name.length<=100&&typeof s.text==='string'&&s.text.length<=24000&&Number.isFinite(s.reward)&&s.reward>=0&&s.reward<=5&&typeof s.active==='boolean');
}
const element:Record<string,RegExp>={physical:/physical|физичес/iu,fire:/fire|огн/iu,cold:/cold|холод/iu,lightning:/lightning|молни/iu,chaos:/chaos|хаос/iu};
export function expeditionRisks(text:string,plan:Pick<ExpeditionPlan,'damage'|'avoid'>){
 const lines=text.split(/\r?\n/u).map(s=>s.trim()).filter(Boolean);
 const immunities=lines.filter(line=>/immune|иммунитет|невосприимчив/iu.test(line)&&plan.damage.some(d=>element[d]?.test(line)));
 const terms=plan.avoid.toLowerCase().split(/\r?\n/u).map(s=>s.trim()).filter(Boolean);
 return [...new Set([...immunities,...lines.filter(line=>terms.some(t=>line.toLowerCase().includes(t)))])];
}
