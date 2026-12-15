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
