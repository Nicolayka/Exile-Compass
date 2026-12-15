import {parseMinimapIcon,minimapIconCommand} from './filter-minimap-icon';
import {setRarities,filterRarities,type FilterRarity} from './filter-rarity';
import { cloneLootRule, defaultLootRule, renderLootRule, validFilterSoundName, type LootRule } from './loot-filter';
export type FilterBlock = { start: number; end: number; line: number; raw: string; bases: string[]; conditions: string[]; settings: LootRule };
const action = /^(?:Set\w+|Play\w+|CustomAlertSound\w*|MinimapIcon|Enable\w+|Disable\w+|Continue)\b/u;
const clean = (line: string) => line.replace(/#(?=(?:[^"]*"[^"]*")*[^"]*$).*$/u, '').trim();
export function scanFilterBlocks(text: string): FilterBlock[] {
  const starts = [...text.matchAll(/^[ \t]*(Show|Hide|Minimal|Import)\b[^\r\n]*/gmu)];
  let cursor = 0, lineNumber = 1;
  return starts.flatMap((match,index) => {
    const start = match.index!;
    lineNumber += (text.slice(cursor,start).match(/\n/gu) ?? []).length; cursor = start;
    if (match[1] === 'Import') return [];
    const limit = starts[index+1]?.index ?? text.length;
    const part = text.slice(start,limit);
    const lines = [...part.matchAll(/[^\r\n]+/gu)];
    const last = lines.filter(line => clean(line[0])).at(-1)!;
    const end = start + last.index! + last[0].length;
    const raw = text.slice(start,end);
    const commands = raw.split(/\r?\n/u).map(clean).filter(Boolean);
    const baseLine = commands.find(line => /^BaseType\b/u.test(line));
    const bases = baseLine ? [...baseLine.matchAll(/"([^"]+)"/gu)].map(match => match[1]!) : [];
    const settings = { ...defaultLootRule(), base: bases[0] ?? '', show: match[1] === 'Show', text: '#c8c8c8', border: '#000000', background: '#000000', volume: 50 };
    for (const command of commands.slice(1)) {
      const color = /^Set(Text|Border|Background)Color\s+(\d+)\s+(\d+)\s+(\d+)(?:\s+\d+)?$/u.exec(command);
      if (color && color.slice(2,5).every(value => Number(value) <= 255)) {
        const key = color[1] === 'Text' ? 'text' : color[1] === 'Border' ? 'border' : 'background';
        settings[key] = '#' + color.slice(2,5).map(value => Number(value).toString(16).padStart(2,'0')).join('');
      }
      const icon=parseMinimapIcon(command);if(icon!==undefined)settings.minimapIcon=icon;
      const size = /^SetFontSize\s+(\d+)$/u.exec(command); if (size) settings.size = Number(size[1]);
      const rarity = /^Rarity\s+(?:==\s+)?((?:Normal|Magic|Rare|Unique)(?:\s+(?:Normal|Magic|Rare|Unique))*)$/u.exec(command); if (rarity) setRarities(settings,filterRarities.filter(r=>rarity[1]!.split(/\s+/u).includes(r)) as FilterRarity[]);
      const tier=/^UnidentifiedItemTier\s+(?:==\s+)?([1-5])$/u.exec(command);if(tier)settings.unidentifiedTier=Number(tier[1]);
      const level = /^ItemLevel\s+>=\s+(\d+)$/u.exec(command); if (level) settings.minLevel = Number(level[1]);
      const sound = /^PlayAlertSound(?:Positional)?\s+(\d+)(?:\s+(\d+))?$/u.exec(command);
      if (sound) { settings.sound = Number(sound[1]); settings.volume = Number(sound[2] ?? 50); settings.soundFile = null; }
      const custom = /^CustomAlertSound(?:Optional)?\s+"([^"\r\n]+)"(?:\s+(\d+))?$/u.exec(command);
      if (custom) { settings.soundFile = custom[1]; settings.sound = 0; settings.volume = Number(custom[2] ?? 100); }
    }
    return [{ start,end,line: lineNumber,raw,bases,settings,conditions: commands.slice(1).filter(line => !action.test(line) && !/^BaseType\b/u.test(line)) }];
  });
}
export function readLootFilter(text: string): { source: string; rules: LootRule[] } {
  const bom=text.startsWith('\uFEFF')?'\uFEFF':'';text=text.slice(bom.length);
  const records: Array<{ start:number; end:number; rule: LootRule }> = [];
  const normalize = (value: string) => value.split(/\r?\n/u).map(clean).filter(Boolean).map(line => line.replace(/\s+/gu,' ')).join('\n');
  const grouped = [...text.matchAll(/^# Exile Compass rule \d+\r?\n# Exile Compass group ([^\r\n]+)\r?\n([\s\S]*?)^# Exile Compass group end[ \t]*\r?$/gmu)];
  for (const match of grouped.slice(0,100)) {
    try {
      const metadata = JSON.parse(match[1]!);
      if (metadata.version !== 1 || !metadata.rule || typeof metadata.rule !== 'object') continue;
      if (match[2]!.split(/\r?\n/u).some(line => line.trim().startsWith('#'))) continue;
      const defaults = defaultLootRule();
      const own = { ...defaults, ...Object.fromEntries([...Object.keys(defaults),'rarities'].filter(key => Object.hasOwn(metadata.rule,key)).map(key => [key,metadata.rule[key]])) } as LootRule;
      if (own.scope !== 'groups' || normalize(renderLootRule(own)) !== normalize(match[2]!)) continue;
      records.push({ start: match.index!, end: match.index! + match[0].length, rule: cloneLootRule(own) });
    } catch { /* Changed or unsupported group records stay in the original text. */ }
  }
  let legacyCount = 0;
  for (const block of scanFilterBlocks(text)) {
    if (records.some(record => block.start >= record.start && block.start < record.end)) continue;
    const prefix = Math.max(0,block.start - 200);
    const marker = /(?:^|\n)# Exile Compass rule \d+[ \t]*\r?\n[\s]*$/u.exec(text.slice(prefix,block.start));
    if (!marker || legacyCount >= 100 || block.raw.split(/\r?\n/u).some(line => line.trim().startsWith('#'))) continue;
    const markerStart = prefix + marker.index + (marker[0].startsWith('\n') ? 1 : 0);
    if (markerStart && text[markerStart - 1] !== '\n') continue;
    try {
      if (!block.settings.sound && !block.settings.soundFile) block.settings.volume = 200;
      const generated = renderLootRule(block.settings).split('\n').map(line => line.trim().replace(/\s+/gu,' ')).join('\n');
      const actual = block.raw.split(/\r?\n/u).map(clean).filter(Boolean).map(line => line.replace(/\s+/gu,' ')).join('\n');
      if (actual !== generated) continue;
      records.push({ start: markerStart, end: block.end, rule: block.settings }); legacyCount++;
    } catch { /* Unsupported blocks remain untouched in the original filter. */ }
  }
  const chosen = records.sort((a,b) => a.start - b.start).slice(0,100);
  let source = text;
  for (const removal of [...chosen].reverse()) source = source.slice(0,removal.start) + source.slice(removal.end);
  return { source: bom+(chosen.length?source.replace(/^(?:[ \t]*\r?\n)+/u,''):source), rules: chosen.map(record => record.rule) };
}
export function serializeLootFilter(rules: LootRule[], source: string): string {
  const bom=source.startsWith('\uFEFF')?'\uFEFF':'';source=source.slice(bom.length);
  return bom+[...rules.map((rule,index) => '# Exile Compass rule ' + (index+1) + '\n' + (rule.scope === 'groups' ? '# Exile Compass group ' + JSON.stringify({ version: 1, rule: cloneLootRule(rule) }) + '\n' + renderLootRule(rule) + '\n# Exile Compass group end' : renderLootRule(rule))),source].filter(Boolean).join('\n\n');
}
/** Update only changed appearance fields; keep conditions, unrelated actions and comments. */
export function editFilterBlock(block: FilterBlock, next: LootRule): string {
  renderLootRule({ ...next, base: 'Validation', rarity: '', minLevel: null, soundFile: null });
  if (next.soundFile !== block.settings.soundFile && next.soundFile && !validFilterSoundName(next.soundFile)) throw new Error('Invalid sound reference');
  let text = block.raw;
  const replace = (keyword: string, value: string) => {
    const expression = new RegExp('^([ \\t]*)' + keyword + '\\b[^\\r\\n]*','mu');
    if (expression.test(text)) text = text.replace(expression, (line,space) => space + value + (line.match(/\s+#.*$/u)?.[0] ?? ''));
    else text += '\n    ' + value;
  };
  if (next.show !== block.settings.show) text = text.replace(/^(\s*)(?:Show|Hide|Minimal)\b/u, '$1' + (next.show ? 'Show' : 'Hide'));
  for (const [field,keyword] of [['text','SetTextColor'],['border','SetBorderColor'],['background','SetBackgroundColor']] as const) {
    if (next[field] === block.settings[field]) continue;
    const alpha = new RegExp('^\\s*' + keyword + '\\s+\\d+\\s+\\d+\\s+\\d+\\s+(\\d+)','mu').exec(block.raw)?.[1];
    replace(keyword, keyword + ' ' + [1,3,5].map(at => parseInt(next[field].slice(at,at+2),16)).join(' ') + (alpha ? ' ' + alpha : ''));
  }
  if(JSON.stringify(next.minimapIcon??null)!==JSON.stringify(block.settings.minimapIcon??null)){
    const command=minimapIconCommand(next.minimapIcon);
    const expression=/^([ \t]*)MinimapIcon\b[^\r\n]*/gmu;
    if(command){if(expression.test(text))text=text.replace(expression,(line,space)=>space+command+(line.match(/\s+#.*$/u)?.[0]??''));else text+='\n    '+command;}
    else text=text.replace(/^[ \t]*MinimapIcon\b[^\r\n]*(?:\r?\n)?/gmu,'');
  }
  if (next.size !== block.settings.size) replace('SetFontSize','SetFontSize ' + next.size);
  if (next.sound !== block.settings.sound || next.soundFile !== block.settings.soundFile || next.volume !== block.settings.volume) {
    const same = next.sound === block.settings.sound && next.soundFile === block.settings.soundFile;
    const original = block.raw.match(next.soundFile ? /^\s*(CustomAlertSound(?:Optional)?)\b/mu : /^\s*(PlayAlertSound(?:Positional)?)\b/mu)?.[1];
    const keyword = same && original ? original : next.soundFile ? 'CustomAlertSound' : 'PlayAlertSound';
    if (!same) text = text.replace(/^[ \t]*(?:CustomAlertSound(?:Optional)?|PlayAlertSound(?:Positional)?)\b[^\r\n]*(?:\r?\n)?/gmu,'');
    if (next.soundFile || next.sound) replace(keyword, keyword + ' ' + (next.soundFile ? '"' + next.soundFile + '"' : next.sound) + ' ' + (next.volume ?? 200));
  }
  return text;
}
