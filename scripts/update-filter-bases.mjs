import fs from 'node:fs/promises';
import { Window } from 'happy-dom';
const ru = JSON.parse(await fs.readFile(new URL('../data/item-bases.ru.json', import.meta.url)));
const en = JSON.parse(await fs.readFile(new URL('../data/item-bases.en.json', import.meta.url)));
const russian = new Set(ru.groups.flatMap(group => group.types.map(type=>type.trim())));
const english = new Set(en.groups.flatMap(group => group.types.map(type=>type.trim())));
const pairs = new Map();
const aliases = new Map();
function addPair(en,ru){pairs.set(en,ru);const values=aliases.get(en)??new Set();values.add(ru.trim());aliases.set(en,values);}
const currencies = JSON.parse(await fs.readFile(new URL('../data/currencies.json', import.meta.url)));
for (const entry of currencies.entries) if (english.has(entry.en) && russian.has(entry.ru)) addPair(entry.en, entry.ru);
const pages = ['Items','Rings','Amulets','Belts','Body_Armours','Helmets','Gloves','Boots','Shields','Tower_Shields','Bucklers','Crest_Shields','Targes','Foci','Quivers','Wands','Sceptres','Staves','Quarterstaves','Bows','Crossbows','Spears','Daggers','Claws','One_Hand_Maces','Two_Hand_Maces','One_Hand_Swords','Two_Hand_Swords','One_Hand_Axes','Two_Hand_Axes','Flails','Life_Flasks','Mana_Flasks','Charms','Jewels','Stackable_Currency','Currency_Exchange','Essence','Catalysts','Omens','Soul_Core','Runes','Uncut_Skill_Gem','Uncut_Support_Gem','Uncut_Spirit_Gem','Skill_Gems','Support_Gems','Relics','Waystones','Tablets','Map_Fragments','Wombgifts','Talismans','Traps'];
function links(html) {
  const result = new Map();
  for (const match of html.matchAll(/<a\b[^>]*href="(?:\/(?:ru|us)\/)?([^"?#/]+)"[^>]*>([\s\S]*?)<\/a>/gu)) {
    const text = match[2].replace(/<[^>]*>/gu, '').replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&apos;', "'").replaceAll('&quot;', '"').replace(/\s+/gu, ' ').trim();
    if (text) result.set(decodeURIComponent(match[1]), text);
  }
  return result;
}
for (let offset = 0; offset < pages.length; offset += 4) {
  await Promise.all(pages.slice(offset, offset + 4).map(async page => {
    const [ruLinks,enLinks] = await Promise.all(['ru','us'].map(async locale => {
      const response = await fetch('https://poe2db.tw/' + locale + '/' + page);
      if (!response.ok) throw new Error(page + ': ' + response.status);
      return links(await response.text());
    }));
    for (const [slug,label] of ruLinks) {
      const base = enLinks.get(slug) ?? slug.replaceAll('_', ' ');
      if (english.has(base) && russian.has(label)) addPair(base, label);
    }
  }));
}
// Individual pages cover renamed/uncategorized bases. Match both headings against
// the bundled trade catalogs; never infer Russian names from array positions.
const missing = [...english].filter(base => !pairs.has(base) && !base.startsWith('[DNT]'));
for (let offset=0;offset<missing.length;offset+=4) {
  await Promise.all(missing.slice(offset,offset+4).map(async base => {
    const slug=encodeURIComponent(base.replaceAll(' ','_'));
    const headings=await Promise.all(['us','ru'].map(async locale=>{
      const response=await fetch('https://poe2db.tw/'+locale+'/'+slug);
      if(!response.ok) return [];
      const window=new Window();
      try { window.document.body.innerHTML=await response.text();return [...window.document.querySelectorAll('h1,h2,.itemName,.item_name')].map(h=>h.textContent.trim()); }
      finally { window.happyDOM.abort(); }
    }));
    const local=headings[1].filter(name=>russian.has(name));
    if(headings[0].includes(base)&&new Set(local).size===1)addPair(base,local[0]);
  }));
}
const legacyAliases=JSON.parse(await fs.readFile(new URL('../data/filter-base-aliases.json',import.meta.url)));
for(const entry of legacyAliases.entries){if(!english.has(entry.en)||!russian.has(entry.ru))throw Error('Invalid verified alias');addPair(entry.en,entry.ru);}
const report={checkedOn:new Date().toISOString().slice(0,10),total:english.size,translated:pairs.size,
 excluded:[...english].filter(base=>base.startsWith('[DNT]')),
 missing:[...english].filter(base=>!pairs.has(base)&&!base.startsWith('[DNT]')),
 missingRussian:[...russian].filter(base=>!new Set([...aliases.values()].flatMap(values=>[...values])).has(base)&&!base.startsWith('[DNT]'))};
await fs.mkdir(new URL('../DOCS/',import.meta.url),{recursive:true});
await fs.writeFile(new URL('../DOCS/FILTER-BASE-COVERAGE.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log('Coverage:',JSON.stringify(report));
if(report.missing.length||report.missingRussian.length)throw Error('Incomplete base translations; see DOCS/FILTER-BASE-COVERAGE.json');
if (pairs.size < 100) throw new Error('Insufficient verified translations');
await fs.writeFile(new URL('../data/filter-base-names.json', import.meta.url), JSON.stringify({ source: 'https://poe2db.tw/ru/', retrievedOn: new Date().toISOString().slice(0,10), entries: [...aliases].sort(([a],[b]) => a.localeCompare(b)).flatMap(([en,values]) => [...values].sort().map(ru=>({en,ru}))) }, null, 2) + '\n');
console.log('Verified base translations:', pairs.size);
