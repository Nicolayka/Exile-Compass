import {scanFilterBlocks} from './loot-filter-document';

type Domain={values?:Set<string|number|boolean>;min?:number;max?:number};
type Rule={domains:Map<string,Domain>;unknown:boolean;continued:boolean;action:string;line:number;index:number;importsBefore:boolean};
export type RuleOverlap={first:number;second:number;firstLine:number;secondLine:number;kind:'shadowed'|'exception'|'overlap'|'possible'};
const rank:Record<string,number>={Normal:0,Magic:1,Rare:2,Unique:3};
const actions=/^(?:Set\w+|Play\w+|CustomAlertSound\w*|MinimapIcon|Enable\w+|Disable\w+)\b/u;
const numeric=new Set(['Rarity','ItemLevel','AreaLevel','DropLevel','Quality','StackSize','Sockets','Width','Height','WaystoneTier','GemLevel','UnidentifiedItemTier','BaseArmour','BaseEvasion','BaseEnergyShield']);
const boolean=new Set(['Corrupted','Identified','Mirrored','TwiceCorrupted','IsVaalUnique','HasVaalUniqueMod','AlwaysShow','AnyEnchantment']);
function intersect(a:Domain,b:Domain):Domain{
 const min=Math.max(a.min??-Infinity,b.min??-Infinity),max=Math.min(a.max??Infinity,b.max??Infinity);
 const values=a.values??b.values;
 return {min,max,...(values?{values:new Set([...values].filter(v=>(!a.values||a.values.has(v))&&(!b.values||b.values.has(v))&&(typeof v!=='number'||v>=min&&v<=max)))}:{})};
}
function empty(d:Domain){return (d.min??-Infinity)>(d.max??Infinity)||d.values?.size===0;}
function contains(a:Domain,b:Domain):boolean{
 if(b.values)return [...b.values].every(v=>(!a.values||a.values.has(v))&&(typeof v!=='number'||v>=(a.min??-Infinity)&&v<=(a.max??Infinity)));
 return !a.values&&(a.min??-Infinity)<=(b.min??-Infinity)&&(a.max??Infinity)>=(b.max??Infinity);
}
function parse(text:string):Rule[]{
 return scanFilterBlocks(text).map((block,index)=>{
  const rule:Rule={domains:new Map(),unknown:false,continued:false,action:block.raw.trim().split(/\s/u)[0]!,line:block.line,index,importsBefore:/^[ \t\uFEFF]*Import\b/mu.test(text.slice(0,block.start))};
  for(const raw of block.raw.split(/\r?\n/u).slice(1)){
   const line=raw.replace(/#(?=(?:[^"]*"[^"]*")*[^"]*$).*$/u,'').trim();if(!line)continue;
   if(line==='Continue'){rule.continued=true;continue;}if(actions.test(line))continue;
   const m=/^(\w+)\s+(?:(==|>=|<=|!=|>|<|=|!)\s*)?(.+)$/u.exec(line);if(!m){rule.unknown=true;continue;}
   const [,key,op,value]=m;let domain:Domain|undefined;
   if((key==='Class'||key==='BaseType')&&op==='=='&&/^(?:"[^"\r\n]+"\s*)+$/u.test(value!))domain={values:new Set([...value!.matchAll(/"([^"]+)"/gu)].map(v=>v[1]!))};
   else if(boolean.has(key!)&&!op&&/^(True|False)$/u.test(value!))domain={values:new Set([value==='True'])};
   else if(numeric.has(key!)){
    const values=value!.split(/\s+/u).map(v=>key==='Rarity'?rank[v]??NaN:Number(v));
    if(values.length&&values.every(v=>Number.isFinite(v)&&Number.isInteger(v))){
     if(!op||op==='=='||op==='=')domain={values:new Set(values)};
     else if(values.length===1){const n=values[0]!;if(op==='>=')domain={min:n};if(op==='>')domain={min:n+1};if(op==='<=')domain={max:n};if(op==='<')domain={max:n-1};}
    }
   }
   if(!domain){rule.unknown=true;continue;}
   rule.domains.set(key!,intersect(rule.domains.get(key!)??{},domain));
  }
  return rule;
 });
}
/** Conservative pair analysis. Unknown conditions are explicitly possible, never proven. */
export function filterRuleConflicts(text:string,focus?:ReadonlySet<number>,maximum=200):{conflicts:RuleOverlap[];truncated:boolean}{
 const rules=parse(text),conflicts:RuleOverlap[]=[];
 for(let i=0;i<rules.length;i++)for(let j=i+1;j<rules.length;j++){
  const a=rules[i]!,b=rules[j]!;
  if(a.continued||a.action==='Minimal'||b.action==='Minimal'||a.action===b.action||focus&&!focus.has(i)&&!focus.has(j))continue;
  if([...a.domains.values(),...b.domains.values()].some(empty))continue;
  const keys=new Set([...a.domains.keys(),...b.domains.keys()]);
  if([...keys].some(key=>empty(intersect(a.domains.get(key)??{},b.domains.get(key)??{}))))continue;
  const crossType=a.domains.has('BaseType')&&!b.domains.has('BaseType')&&b.domains.has('Class')||b.domains.has('BaseType')&&!a.domains.has('BaseType')&&a.domains.has('Class');
  const uncertain=a.unknown||b.unknown||crossType||b.importsBefore;
  const covers=(x:Rule,y:Rule)=>[...x.domains].every(([key,domain])=>contains(domain,y.domains.get(key)??{}));
  const kind=uncertain?'possible':covers(a,b)?'shadowed':covers(b,a)?'exception':'overlap';
  if(conflicts.length>=maximum)return {conflicts,truncated:true};
  conflicts.push({first:i,second:j,firstLine:a.line,secondLine:b.line,kind});
 }
 return {conflicts,truncated:false};
}
