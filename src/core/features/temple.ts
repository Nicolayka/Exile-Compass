import {validTempleScan,type TempleScanProfile} from './temple-scan';
/** Own planning model; factual room relationships checked against PoE2DB, 2026-12-17.
 * https://poe2db.tw/us/Room_Upgrades
 * https://poe2db.tw/ru/Atziris_Temple
 * No external code, artwork or descriptions are bundled.
 */
export const templeRooms = {
 path: {ru:'Коридор',en:'Path',effect:'path',upgrades:[]},
 garrison:{ru:'Гарнизон',en:'Garrison',effect:'packs',upgrades:['commander']},
 commander:{ru:'Командир',en:'Commander',effect:'rare',upgrades:['garrison']},
 armoury:{ru:'Оружейная',en:'Armoury',effect:'humanoid',upgrades:['garrison','legion']},
 smithy:{ru:'Кузница',en:'Smithy',effect:'chests',upgrades:['armoury'],power:true},
 alchemy:{ru:'Алхимическая лаборатория',en:'Alchemy Lab',effect:'rarity',upgrades:['armoury']},
 generator:{ru:'Генератор',en:'Generator',effect:'power',upgrades:[]},
 golem:{ru:'Мастерская големов',en:'Golem Works',effect:'military',upgrades:['smithy'],power:true},
 sacrifice:{ru:'Жертвенный зал',en:'Sacrificial Chamber',effect:'rareChests',upgrades:['generator','thaumaturge','corruption']},
 thaumaturge:{ru:'Волшебник',en:'Thaumaturge',effect:'treasure',upgrades:['generator','alchemy','corruption']},
 corruption:{ru:'Зал осквернения',en:'Corruption Chamber',effect:'corruption',upgrades:[]},
 synthflesh:{ru:'Лаборатория плотосинтеза',en:'Synthflesh Lab',effect:'experience',upgrades:['surgeon','transcendent'],power:true},
 surgeon:{ru:'Хирург плоти',en:'Flesh Surgeon',effect:'unique',upgrades:['synthflesh']},
 spymaster:{ru:'Соглядатай',en:'Spymaster',effect:'research',upgrades:['legion']},
 legion:{ru:'Бараки легиона',en:'Legion Barracks',effect:'rareCount',upgrades:[]},
 transcendent:{ru:'Бараки вознесённых',en:'Transcendent Barracks',effect:'magicCount',upgrades:['commander'],power:true},
 vault:{ru:'Запечатанное хранилище',en:'Sealed Vault',effect:'vault',upgrades:[]},
 architect:{ru:'Кабинет архитектора',en:"Architect’s Chamber",effect:'architect',upgrades:[]},
 atziri:{ru:'Покои Атзири',en:"Atziri’s Chamber",effect:'atziri',upgrades:[]},
 currencyVault:{ru:'Хранилище Кишары',en:"Kishara’s Vault",effect:'currencyVault',upgrades:[]},
 gemsVault:{ru:'Хранилище поклонения',en:'Vault of Reverence',effect:'gemsVault',upgrades:[]},
 augmentsVault:{ru:'Хранилище Джиквани',en:"Jiquani’s Vault",effect:'augmentsVault',upgrades:[]},
 tabletsVault:{ru:'Хранилище плиток',en:'Tablet Research Vault',effect:'tabletsVault',upgrades:[]},
 uniquesVault:{ru:'Древнее хранилище-реликварий',en:'Ancient Reliquary Vault',effect:'uniquesVault',upgrades:[]},
 extraction:{ru:'Зал извлечения',en:'Extraction Chamber',effect:'extraction',upgrades:[]},
 biomeWater:{ru:'Лаборатория терраформирования: Вода',en:'Terraforming Research: Water',effect:'biome',upgrades:[]},
 biomeMountain:{ru:'Лаборатория терраформирования: Горы',en:'Terraforming Research: Mountain',effect:'biome',upgrades:[]},
 biomeGrass:{ru:'Лаборатория терраформирования: Трава',en:'Terraforming Research: Grass',effect:'biome',upgrades:[]},
 biomeForest:{ru:'Лаборатория терраформирования: Лес',en:'Terraforming Research: Forest',effect:'biome',upgrades:[]},
 biomeSwamp:{ru:'Лаборатория терраформирования: Болота',en:'Terraforming Research: Swamp',effect:'biome',upgrades:[]},
 biomeDesert:{ru:'Лаборатория терраформирования: Пустыня',en:'Terraforming Research: Desert',effect:'biome',upgrades:[]},
 access:{ru:'Царская приёмная',en:'Royal Access Chamber',effect:'access',upgrades:[]},
} as const;
export type TempleRoomId=keyof typeof templeRooms;
export type TempleCell={mark?:'good'|'danger'|'avoid';id:number;room:TempleRoomId;tier:number;note:string};
export type TemplePlan={scan?:TempleScanProfile;version:1;cells:TempleCell[];links:[number,number][];goal:number|null};
export const emptyTemple=():TemplePlan=>({version:1,cells:[],links:[],goal:null});
export const adjacentTemple=(a:number,b:number)=>Math.abs(a%9-b%9)+Math.abs(Math.floor(a/9)-Math.floor(b/9))===1;
export function validTemple(raw:unknown):raw is TemplePlan {
 if(!raw||typeof raw!=='object')return false;const p=raw as TemplePlan;
 const id=(n:unknown):n is number=>Number.isInteger(n)&&Number(n)>=0&&Number(n)<81;
 if(p.scan!==undefined&&!validTempleScan(p.scan))return false;
 if(p.version!==1||!Array.isArray(p.cells)||p.cells.length>81||!Array.isArray(p.links)||p.links.length>144)return false;
 if(!p.cells.every(c=>c&&id(c.id)&&Object.hasOwn(templeRooms,c.room)&&Number.isInteger(c.tier)&&c.tier>=1&&c.tier<=4&&(c.mark===undefined||['good','danger','avoid'].includes(c.mark))&&typeof c.note==='string'&&c.note.length<=300))return false;
 const ids=new Set(p.cells.map(c=>c.id));if(ids.size!==p.cells.length||!(p.goal===null||id(p.goal)&&ids.has(p.goal)))return false;
 const edges=new Set<string>();return p.links.every(e=>{if(!Array.isArray(e)||e.length!==2||!id(e[0])||!id(e[1])||!ids.has(e[0])||!ids.has(e[1])||!adjacentTemple(...e))return false;const key=[...e].sort((a,b)=>a-b).join(':');if(edges.has(key))return false;edges.add(key);return true;});
}
export function templeRelations(a:TempleRoomId,b:TempleRoomId):('upgrades'|'conversion')[]{
 const result:('upgrades'|'conversion')[]=[];
 if((templeRooms[a].upgrades as readonly string[]).includes(b))result.push('upgrades');
 if((a==='synthflesh'&&(b==='garrison'||b==='legion'))||(a==='spymaster'&&b==='garrison'))result.push('conversion');
 return result;
}
/** Only explicitly confirmed edges are traversed; no guessed in-game connections. */
export function templeRoute(plan:TemplePlan,start:number,target:number):number[]|null {
 if(!plan.cells.some(c=>c.id===start)||!plan.cells.some(c=>c.id===target))return null;
 const queue=[start],previous=new Map<number,number|null>([[start,null]]);
 for(let i=0;i<queue.length;i++){const at=queue[i]!;if(at===target){const path:number[]=[];let n:number|null=at;while(n!==null){path.unshift(n);n=previous.get(n)??null;}return path;}
 for(const [a,b] of plan.links){const next=a===at?b:b===at?a:null;if(next!==null&&!previous.has(next)){previous.set(next,at);queue.push(next);}}}return null;
}
export function removeTempleCell(plan:TemplePlan,id:number):TemplePlan{return {...plan,cells:plan.cells.filter(c=>c.id!==id),links:plan.links.filter(e=>!e.includes(id)),goal:plan.goal===id?null:plan.goal};}

export const templePoweredRooms:readonly TempleRoomId[]=['smithy','synthflesh','transcendent','golem'];
export function templeUpgradedBy(id:TempleRoomId):TempleRoomId[]{return(Object.keys(templeRooms) as TempleRoomId[]).filter(from=>(templeRooms[from].upgrades as readonly string[]).includes(id));}
export function templeCondition(id:TempleRoomId):string{return id==='surgeon'?'mirrorLab':id==='thaumaturge'?'mirrorSacrifice':id==='commander'?'multipleBarracks':id==='alchemy'?'twoThaumaturges':id==='spymaster'?'spymasters':templePoweredRooms.includes(id)?'power':id==='garrison'||id==='legion'?'conversion':id==='atziri'?'access':id==='access'||id.endsWith('Vault')||id==='extraction'||id.startsWith('biome')?'restricted':'adjacency';}
