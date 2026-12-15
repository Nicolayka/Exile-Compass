import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { loadFilterPreset } from '../../src/main/filter-presets';
it('loads only allowlisted files pinned to the latest release and reuses the preview', async () => {
  const text = '# Path of Exile 2\n# VERSION: 1.0.0a\nShow\nBaseType "Divine Orb"';
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ tag_name: '1.0.0a', published_at: '2026-12-11T22:21:49Z', draft: false, prerelease: false })))
    .mockResolvedValueOnce(new Response(text));
  vi.stubGlobal('fetch', fetcher);
  try {
    await expect(loadFilterPreset('../other')).rejects.toThrow();
    const result = await loadFilterPreset('2-SEMI-STRICT');
    expect(result).toMatchObject({ id: '2-SEMI-STRICT', version: '1.0.0a', text });
    expect(fetcher.mock.calls[1]![0]).toContain('/1.0.0a/');
    expect(await loadFilterPreset('2-SEMI-STRICT')).toBe(result);
    expect(fetcher).toHaveBeenCalledTimes(2);
  } finally { vi.unstubAllGlobals(); }
});

it('downloads a recent community filter from one pinned revision and verifies its digest',async()=>{
 vi.resetModules();const {loadFilterPreset}=await import('../../src/main/filter-presets');
 const text='# Community PoE2 Auto-Loot-Filter\n# League: Test league\nShow\n    BaseType == "Divine Orb"';
 const hash=createHash('sha256').update(text).digest('hex'),sha='a'.repeat(40);
 const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({sha}))).mockResolvedValueOnce(new Response(JSON.stringify({version:hash.slice(0,12),sha256:hash,league:'Test league',generatedAtUtc:new Date().toISOString()}))).mockResolvedValueOnce(new Response(text));
 vi.stubGlobal('fetch',fetcher);try{const result=await loadFilterPreset('community-market');expect(result.text).toBe(text);expect(result.id).toBe('community-market');expect(fetcher.mock.calls[1]![0]).toContain('/'+sha+'/dist/manifest.json');expect(fetcher.mock.calls[2]![0]).toContain('/'+sha+'/dist/community-loot-filter.filter');expect(await loadFilterPreset('community-market')).toBe(result);expect(fetcher).toHaveBeenCalledTimes(3);}finally{vi.unstubAllGlobals();}
});
it('rejects stale community metadata and mismatched downloaded content',async()=>{
 for(const stale of [true,false]){
  vi.resetModules();const {loadFilterPreset}=await import('../../src/main/filter-presets');const hash='b'.repeat(64);
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({sha:'a'.repeat(40)}))).mockResolvedValueOnce(new Response(JSON.stringify({version:hash.slice(0,12),sha256:hash,league:'Test',generatedAtUtc:new Date(Date.now()-(stale?30:0)*86400000).toISOString()}))).mockResolvedValueOnce(new Response('# Community PoE2 Auto-Loot-Filter\n# League: Test\nShow')));
  try{await expect(loadFilterPreset('community-market')).rejects.toThrow(stale?'outdated':'Invalid community filter');}finally{vi.unstubAllGlobals();}
 }
});
