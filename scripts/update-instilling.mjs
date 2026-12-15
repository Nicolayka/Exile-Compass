import fs from 'node:fs/promises';
import { Window } from 'happy-dom';
const refresh = !process.argv.includes('--cached');
async function read(locale) {
 const path=new URL('../DOCS/emotions-'+locale+'.html',import.meta.url);
 const html=refresh?await fetch('https://poe2db.tw/'+locale+'/Liquid_Emotions').then(r=>{if(!r.ok)throw Error(String(r.status));return r.text();}):await fs.readFile(path,'utf8');
 const w=new Window();w.document.body.innerHTML=html;return w;
}
const [en,ru]=await Promise.all(['us','ru'].map(read));
const key=a=>a.getAttribute('href').split('/').filter(Boolean).at(-1);
function extract(w){return new Map([...w.document.querySelectorAll('a.PassiveSkills')].flatMap(a=>{const box=a.parentElement.parentElement;const ingredients=[...box.querySelectorAll('.property a.BlightCraftingItems')].map(key);return ingredients.length===3?[[key(a),{name:a.textContent.trim(),ingredients,stats:[...box.querySelectorAll('.implicitMod')].map(x=>x.textContent.trim())}]]:[];}));}
const eng=extract(en),rus=extract(ru);
const needed=new Set([...eng.values()].flatMap(x=>x.ingredients));
function names(w){const m=new Map();for(const a of w.document.querySelectorAll('a.BlightCraftingItems')){let k=key(a),v=a.textContent.trim();if(needed.has(k)&&v.length>(m.get(k)?.length??0))m.set(k,v);}return m;}
const enNames=names(en),ruNames=names(ru);
const entries=[...eng].filter(([id])=>rus.has(id)).map(([id,e])=>({id,en:e.name,ru:rus.get(id).name,stats:{en:e.stats,ru:rus.get(id).stats},ingredients:e.ingredients}));
if(entries.length<200 || [...needed].some(id=>!ruNames.has(id)||!enNames.has(id)))throw Error('Incomplete recipes');
await fs.writeFile(new URL('../data/instilling.json',import.meta.url),JSON.stringify({source:'https://poe2db.tw/us/Liquid_Emotions',retrievedOn:new Date().toISOString().slice(0,10),emotions:[...needed].map(id=>({id,en:enNames.get(id),ru:ruNames.get(id)})),entries},null,2)+'\n');
console.log(entries.length+' recipes, '+needed.size+' emotions');
en.happyDOM.abort();ru.happyDOM.abort();
