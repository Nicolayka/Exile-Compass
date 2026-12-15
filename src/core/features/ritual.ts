export type RitualQuote={ok:true;prices:Array<{currency:string;amount:number;count:number}>;checkedAt:number;league:string}|{ok:false;code:'no-results'|'rate-limited'|'unavailable'|'equipment';retryAfterMs?:number};
export function readTribute(lines:readonly string[]):number|null {
 for(const line of lines){const match=/^(?:Tribute(?:\s+Cost)?|Cost|Дань|Стоимость)\s*:?\s*([\d][\d\s,.]*)(?:\s*(?:Tribute|дани|дань))?\s*$/iu.exec(line)??/^([\d][\d\s,.]*)\s*(?:Tribute|дани|дань)$/iu.exec(line);if(!match)continue;const value=Number(match[1]!.replace(/[\s,.]/gu,''));if(Number.isSafeInteger(value)&&value>=0&&value<=10000000)return value;}
 return null;
}
export function ritualValue(amount:number,quantity:number,tribute:number|null):{total:number;perThousand:number|null}{
 const total=amount*quantity;return {total,perThousand:tribute!==null&&tribute>0?total/tribute*1000:null};
}
