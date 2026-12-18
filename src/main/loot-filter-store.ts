import fs from 'node:fs';
import {migrateFilterBases} from '../core/features/filter-compatibility';
import {licensedFilterExport} from '../core/features/filter-export-notice';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { validFilterSoundName, filterFileName, type LootFilterAudioAsset } from '../core/features/loot-filter';

export function defaultFilterDirectory(documents: string): string {
  if (!path.isAbsolute(documents)) throw new Error('Invalid Documents directory');
  const directory = path.join(documents, 'My Games', 'Path of Exile 2');
  fs.mkdirSync(directory, { recursive: true });
  return directory;
}

export function saveLootFilter(directory: string, text: string, assets: LootFilterAudioAsset[] = [], suffix = ''): { file: string; backup: string | null } {
  if (!path.isAbsolute(directory) || typeof text !== 'string' || Buffer.byteLength(text, 'utf8') > 2_000_000 ||
      text.includes('\0') || !/^\s*(?:Show|Hide|Minimal|Import)\b/mu.test(text)) throw new Error('Invalid filter');
  const filename=filterFileName(suffix);
  text=migrateFilterBases(text).text;
  if(Buffer.byteLength(text,'utf8')>2_000_000)throw new Error('Invalid filter');
  const root = fs.realpathSync(directory);
  if (!Array.isArray(assets) || assets.length > 32) throw new Error('Invalid filter sounds');
  let total = 0;
  const sounds = assets.map(asset => {
    if (!asset || typeof asset.name !== 'string' || !validFilterSoundName(asset.name) || typeof asset.data !== 'string' || asset.data.length > 1_333_336) throw new Error('Invalid filter sound');
    const bytes = Buffer.from(asset.data, 'base64');
    total += bytes.length;
    if (!bytes.length || total > 1_000_000 || bytes.toString('base64') !== asset.data || !asset.name.includes(createHash('sha256').update(bytes).digest('hex').slice(0,20))) throw new Error('Invalid filter sound');
    const extension = path.extname(asset.name);
    const valid = extension === '.wav' ? bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WAVE' : extension === '.ogg' ? bytes.subarray(0,4).toString() === 'OggS' : bytes.subarray(0,3).toString() === 'ID3' || (bytes[0] === 255 && ((bytes[1] ?? 0) & 224) === 224);
    if (!valid) throw new Error('Invalid filter sound format');
    return { file: path.join(root, asset.name), bytes };
  });
  const file = path.join(root, filename);
  // Keep imported filters and mandatory sounds usable in the selected destination.
  const planned=new Set(sounds.map(sound=>sound.file.toLowerCase()));
  for(const reference of text.matchAll(/^[ \t]*(Import|CustomAlertSound|CustomAlertSoundOptional)\s+"([^"\r\n]+)"([^\r\n]*)$/gmu)){
    const target=path.resolve(root,reference[2]!);
    if(target.toLowerCase()===file.toLowerCase())throw new Error('Filter imports itself');
    const relative=path.relative(root,target);
    if(relative.startsWith('..')||path.isAbsolute(relative))continue;
    const optional=reference[1]==='CustomAlertSoundOptional'||reference[1]==='Import'&&/^\s+Optional(?:\s|$)/u.test(reference[3]!);
    if(optional||planned.has(target.toLowerCase()))continue;
    let exists=false;try{exists=fs.statSync(target).isFile();}catch{/* A missing dependency must not replace a working filter. */}
    if(!exists)throw new Error('Filter dependency missing');
  }
  if (fs.existsSync(file) && (!fs.lstatSync(file).isFile() || fs.lstatSync(file).isSymbolicLink())) throw new Error('Invalid filter target');
  const temporary = path.join(root, '.ExileCompass-' + randomUUID() + '.tmp');
  let backup: string | null = null;
  const created: string[] = [];
  let saved = false;
  try {
    for (const sound of sounds) {
      if (fs.existsSync(sound.file)) {
        if (fs.lstatSync(sound.file).isSymbolicLink() || !fs.lstatSync(sound.file).isFile() || !fs.readFileSync(sound.file).equals(sound.bytes)) throw new Error('Invalid existing filter sound');
      } else {
        fs.writeFileSync(sound.file, sound.bytes, { flag: 'wx' });
        created.push(sound.file);
      }
    }
    fs.writeFileSync(temporary, licensedFilterExport(text), { encoding: 'utf8', flag: 'wx' });
    if (fs.existsSync(file)) {
      backup = path.join(root, path.parse(filename).name + '-' + Date.now() + '-' + randomUUID().slice(0,8) + '.filter.bak');
      fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
    }
    fs.renameSync(temporary, file);
    saved = true;
    return { file, backup };
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    if (!saved) for (const name of created) fs.unlinkSync(name);
  }
}
