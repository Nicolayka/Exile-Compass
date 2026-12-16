// Usage: node scripts/update-sekhema-catalog.mjs <english.html> <russian.html>
// Source: PoE2DB Trial_of_the_Sekhemas, game data. Does not copy application code.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { Window } from 'happy-dom';

const [english, russian] = process.argv.slice(2);
if (!english || !russian) throw new Error('Provide saved EN and RU source pages');
const sources = [english, russian].map(file => fs.readFileSync(file, 'utf8'));
const text = el => {
  const copy = el.cloneNode(true);
  copy.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  return copy.textContent.replace(/\u00a0/g, ' ').replace(/\r/g,'').replace(/\n{2,}/g,'\n').replace(/[ \t]+/g, ' ').trim();
};
function rows(source, id) {
  const start = source.indexOf(`id="${id}"`);
  if (start < 0) throw new Error(`Missing section ${id}`);
  const end = source.indexOf('class="tab-pane', start + 30);
  const document = new Window().document;
  document.body.innerHTML = '<div ' + source.slice(start, end < 0 ? undefined : end);
  return [...document.querySelectorAll('.flex-grow-1')];
}
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const entries = [];
for (const [section, category] of [['Boon', 'boon'], ['Affliction', 'affliction'], ['Pledges', 'pledge']]) {
  const en = rows(sources[0], section), ru = rows(sources[1], section === 'Boon' ? 'Благословение' : section);
  if (en.length !== ru.length) throw new Error(`Unpaired section ${section}`);
  for (let i = 0; i < en.length; i++) {
    const name = en[i].firstChild.textContent.trim();
    if (name.includes('UNUSED')) continue;
    const icon = en[i].parentElement.querySelector('img')?.getAttribute('alt');
    if (icon !== ru[i].parentElement.querySelector('img')?.getAttribute('alt')) throw new Error(`Unpaired icon ${name}`);
    const descriptions = [en[i], ru[i]].map(el => [...el.children]
      .filter(child => child.matches('.explicitMod,.text-lightning,.item_prophecy')).map(text).join('\n'));
    const major = en[i].children[0]?.textContent.startsWith('Major') ?? false;
    let id = `${category}:${slug(name)}`;
    if (entries.some(entry=>entry.id===id)) id += '-variant-' + createHash('sha256').update(descriptions[0]).digest('hex').slice(0,8);
    entries.push({ id, category, major,
      en: { name, description: descriptions[0] },
      ru: { name: ru[i].firstChild.textContent.trim(), description: descriptions[1] } });
  }
}
const basicNames = ['Испытание песочных часов', 'Испытание ритуала', 'Испытание чаши', 'Испытание побега', 'Испытание рукавицы'];
const roomEn = rows(sources[0], 'Rooms'), roomRu = rows(sources[1], 'Rooms');
if (roomEn.length !== roomRu.length || roomEn.length !== 84) throw new Error('Unexpected room table');
for (let i = 0; i < 21; i++) {
  const name = roomEn[i].firstChild.textContent.trim();
  const descriptionEn = text(roomEn[i].querySelector('.explicitMod') ?? new Window().document.createElement('span'));
  const descriptionRu = text(roomRu[i].querySelector('.explicitMod') ?? new Window().document.createElement('span'));
  // The generic boss-area placeholder is not localized in this table. Use the
  // four localized floor trial titles below instead of inventing a translation.
  if (i === 5) continue;
  if (i < 6) entries.push({ id: `room:${slug(name)}`, category: 'room', major: false,
    en: { name, description: '' }, ru: { name: basicNames[i] ?? name, description: '' } });
  else entries.push({ id: `reward:${slug(name)}-${i}`, category: 'reward', major: false,
    en: { name: descriptionEn, description: '' }, ru: { name: descriptionRu, description: '' } });
}
const floorsEn=rows(sources[0],'Floors'),floorsRu=rows(sources[1],'Floors');
if(floorsEn.length!==4||floorsRu.length!==4)throw new Error('Unexpected floor table');
for(let i=0;i<4;i++){
  const name=floorsEn[i].firstChild.textContent.trim();
  entries.push({id:`room:${slug(name)}`,category:'room',major:false,
    en:{name,description:text(floorsEn[i]).slice(name.length).trim()},
    ru:{name:floorsRu[i].firstChild.textContent.trim(),description:text(floorsRu[i]).slice(floorsRu[i].firstChild.textContent.trim().length).trim()}});
}
const result = { updated: '2026-12-16', sources: ['https://poe2db.tw/us/Trial_of_the_Sekhemas', 'https://poe2db.tw/ru/Trial_of_the_Sekhemas'], entries };
fs.writeFileSync('data/sekhema-catalog.json', JSON.stringify(result, null, 2) + '\n');
console.log(Object.fromEntries(['room','boon','affliction','reward','pledge'].map(category => [category, entries.filter(e => e.category === category).length])));
