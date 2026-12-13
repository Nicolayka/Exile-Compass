import { beforeEach, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: native.invoke }));
import { searchItem } from '../../src/tauri-prototype/search';
beforeEach(() => { vi.clearAllMocks(); native.invoke.mockImplementation(async (command: string, args: {url: string}) => {
  expect(command).toBe('trade_request');
  return { status: 200, headers: {}, body: args.url.includes('/search/') ? { id: 'query', result: ['listing'], total: 1 } : { result: [{ id: 'listing', listing: { price: { amount: 1, currency: 'alch' }, account: { name: 'Synthetic' } }, item: { typeLine: 'Siphoning Wand', frameTypeId: 'Magic' } }] } };
}); });
it('reuses the real parser and trade client through the Rust transport', async () => {
  const view = await searchItem('Item Class: Wands\nRarity: Magic\nSiphoning Wand\n--------\nItem Level: 21', 'Synthetic League');
  expect(view.state).toBe('ok'); expect(view.totalMatches).toBe(1);
  expect(view.sourceItem?.title).toEqual(['Siphoning Wand']); expect(view.listings?.[0]?.currency).toBe('alch');
  expect(native.invoke).toHaveBeenCalledTimes(2);
});
it('refuses forged stat IDs before requesting a network operation', async () => {
  await expect(searchItem('Item Class: Wands\nRarity: Magic\nSiphoning Wand\n--------\nItem Level: 21', 'Other Synthetic League', [{ row: 0, id: 'forged' }])).rejects.toThrow();
  expect(native.invoke).not.toHaveBeenCalled();
});
