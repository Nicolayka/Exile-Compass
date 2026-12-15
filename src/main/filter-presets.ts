import { createHash } from 'node:crypto';
import { filterPresetIds, type FilterPreset, type FilterPresetId } from '../core/features/filter-presets';
const repository = 'NeverSinkDev/NeverSink-Filter-for-PoE2';
const cache = new Map<string, FilterPreset>();
let release: { tag: string; publishedAt: string; checkedAt: number } | null = null;
async function read(url: string, maximum: number): Promise<string> {
  const response = await fetch(url, { headers: { 'User-Agent': 'ExileCompass', Accept: 'application/vnd.github+json' }, redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok || !response.body) throw new Error('Filter source unavailable');
  const reader = response.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) { const result = await reader.read(); if (result.done) break; size += result.value.byteLength; if (size > maximum) throw new Error('Filter source too large'); chunks.push(result.value); }
  } finally { await reader.cancel(); }
  return Buffer.concat(chunks).toString('utf8');
}
export async function loadFilterPreset(id: unknown): Promise<FilterPreset> {
  if (typeof id !== 'string' || !(filterPresetIds as readonly string[]).includes(id)) throw new Error('Unknown filter preset');
  if (id === 'community-market') return loadCommunityPreset();
  if (!release || Date.now() - release.checkedAt > 3600000) {
    const payload = JSON.parse(await read('https://api.github.com/repos/' + repository + '/releases/latest', 500000));
    if (typeof payload.tag_name !== 'string' || !/^\d+\.\d+\.\d+[a-z]?$/u.test(payload.tag_name) || typeof payload.published_at !== 'string' || !Number.isFinite(Date.parse(payload.published_at)) || payload.prerelease || payload.draft) throw new Error('Invalid filter release');
    release = { tag: payload.tag_name, publishedAt: payload.published_at, checkedAt: Date.now() }; cache.clear();
  }
  const key = release.tag + '/' + id;
  const found = cache.get(key); if (found) return found;
  const text = await read('https://raw.githubusercontent.com/' + repository + '/' + release.tag + '/' + encodeURIComponent("NeverSink's filter 2 - " + id + '.filter'), 2_000_000);
  if (!text.includes('Path of Exile 2') || !text.includes('VERSION:') || !/^\s*(Show|Hide)\b/mu.test(text) || text.includes('\0')) throw new Error('Invalid filter file');
  const version = /^#\s*VERSION:\s*(\S+)/mu.exec(text)?.[1];
  if (version !== release.tag) throw new Error('Filter version mismatch');
  const result = { id: id as FilterPresetId, version, publishedAt: release.publishedAt, text };
  cache.set(key,result); return result;
}

let community: {checkedAt:number;preset:FilterPreset}|undefined;
async function loadCommunityPreset():Promise<FilterPreset>{
 if(community&&Date.now()-community.checkedAt<3600000)return community.preset;
 const repo='KenSnyderCode/Path-of-Filter';
 const commit=JSON.parse(await read('https://api.github.com/repos/'+repo+'/commits/main',500000));
 if(typeof commit.sha!=='string'||! /^[a-f0-9]{40}$/u.test(commit.sha))throw Error('Invalid filter revision');
 const root='https://raw.githubusercontent.com/'+repo+'/'+commit.sha+'/';
 const manifest=JSON.parse(await read(root+'dist/manifest.json',10000));
 if(typeof manifest.sha256!=='string'||! /^[a-f0-9]{64}$/u.test(manifest.sha256)||typeof manifest.version!=='string'||manifest.version!==manifest.sha256.slice(0,12)||typeof manifest.generatedAtUtc!=='string'||!Number.isFinite(Date.parse(manifest.generatedAtUtc))||typeof manifest.league!=='string'||manifest.league.length>120)throw Error('Invalid community filter manifest');
 const age=Date.now()-Date.parse(manifest.generatedAtUtc);
 if(age>14*86400000||age < -86400000)throw Error('Community filter is outdated');
 const text=await read(root+'dist/community-loot-filter.filter',2000000);
 if(createHash('sha256').update(text,'utf8').digest('hex')!==manifest.sha256||!text.startsWith('# Community PoE2 Auto-Loot-Filter')||!/^Show\s*$/mu.test(text)||text.includes('\0')||!text.includes('# League: '+manifest.league))throw Error('Invalid community filter');
 const preset:FilterPreset={id:'community-market',version:manifest.version,publishedAt:manifest.generatedAtUtc,text};
 community={checkedAt:Date.now(),preset};return preset;
}
