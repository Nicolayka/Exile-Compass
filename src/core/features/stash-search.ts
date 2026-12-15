export type SearchClause = { terms: string[]; exclude: boolean; min?: number; max?: number };
export type SearchPreset = { name: string; language: 'ru' | 'en'; clauses: SearchClause[] };
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function validSearchPresets(value: unknown): value is SearchPreset[] {
  return Array.isArray(value) && value.length <= 30 && value.every(p => p && typeof p.name === 'string' && p.name.trim().length > 0 && p.name.length <= 80 && ['ru','en'].includes(p.language) && Array.isArray(p.clauses) && p.clauses.length <= 20 && p.clauses.every((c: SearchClause) => c && typeof c.exclude === 'boolean' && [c.min,c.max].every(n=>n===undefined||Number.isInteger(n)&&n>=0&&n<=9999) && (c.min??0)<=(c.max??9999) && Array.isArray(c.terms) && c.terms.length > 0 && c.terms.length <= 10 && c.terms.every(t => typeof t === 'string' && t.trim().length > 0 && t.length <= 120 && !/["\r\n\x00]/u.test(t) && !t.trim().startsWith('!') && ((c.min===undefined&&c.max===undefined)||(t.match(/#/gu)?.length===1)))));
}
function integerRange(min:number,max:number):string {
 const result:string[]=[];
 const digit=(a:number,b:number)=>a===b?String(a):'['+a+'-'+b+']';
 const any=(n:number)=>n?'[0-9]'+(n>1?'{'+n+'}':''):'';
 const walk=(lo:string,hi:string,prefix='')=>{
  const a=Number(lo[0]),b=Number(hi[0]),n=lo.length-1;
  if(n===0){result.push(prefix+digit(a,b));return;}
  if(/^0*$/u.test(lo.slice(1))&&/^9*$/u.test(hi.slice(1))){result.push(prefix+digit(a,b)+any(n));return;}
  if(a===b){walk(lo.slice(1),hi.slice(1),prefix+a);return;}
  walk(lo.slice(1),'9'.repeat(n),prefix+a);
  if(a+1<=b-1)result.push(prefix+digit(a+1,b-1)+any(n));
  walk('0'.repeat(n),hi.slice(1),prefix+b);
 };
 for(let length=1;length<=4;length++){
  const lo=Math.max(min,length===1?0:10**(length-1)),hi=Math.min(max,10**length-1);
  if(lo<=hi)walk(String(lo),String(hi));
 }
 return '('+result.join('|')+')';
}
function expression(c:SearchClause,term:string){
 if(c.min===undefined&&c.max===undefined)return term.trim().split('#').map(escape).join('[0-9]+([.,][0-9]+)?');
 const [before,after]=term.trim().split('#');
 return '(^|[^0-9.,-])'+escape(before!)+integerRange(c.min??0,c.max??9999)+escape(after!)+(after?'':'([^0-9.,]|$)');
}
/** Quoted clauses are ANDed; alternatives inside a clause are ORed. Never accept raw regex. */
export function compileStashSearch(clauses: SearchClause[]) {
  if (!validSearchPresets([{ name: 'query', language: 'en', clauses }])) throw Error('stashSearch.invalid');
  const query = clauses.map(c => '"' + (c.exclude ? '!' : '') + c.terms.map(t => expression(c,t)).join('|') + '"').join(' ');
  return { query, tooLong: query.length > 250, length: query.length };
}
export function testStashSearch(clauses: SearchClause[], text: string) {
  compileStashSearch(clauses);
  return clauses.map(c => { const matches = text.replace(/(\d)\([\d.,+\-– %]+\)/gu,'$1').split(/\r?\n/u).filter(line => c.terms.some(term => new RegExp(expression(c,term),'iu').test(line))); return { matches, pass: c.exclude ? !matches.length : !!matches.length }; });
}
