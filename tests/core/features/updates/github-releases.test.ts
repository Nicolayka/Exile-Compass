import { afterEach, expect, it, vi } from 'vitest';
import { GitHubReleaseChecker, newerVersion, RELEASES_API } from '../../../../src/core/features/updates/github-releases';
afterEach(() => vi.useRealTimers());
it.each([
  ['0.1.10','0.1.9',true], ['v0.2.0','0.1.9',true], ['0.1.0','0.1.0',false], ['0.0.9','0.1.0',false],
  ['0.2.0','0.2.0-beta.1',true], ['0.2.0-beta.1','0.2.0',false], ['1.0.0-beta.10','1.0.0-beta.2',true],
  ['1.0.0+build2','1.0.0+build1',false], ['latest','0.1.0',false], ['0.01.0','0.1.0',false], ['1.0.0-beta.01','0.1.0',false],
])('compares %s with %s semantically', (next,current,newer) => expect(newerVersion(next,current)).toBe(newer));
it('offers a newer stable release and sends no credentials or user data', async () => {
  const fetcher = vi.fn().mockResolvedValue({ status:200, json:async () => ({tag_name:'v0.2.0',draft:false,prerelease:false,html_url:'https://untrusted.invalid'}) });
  const checker = new GitHubReleaseChecker('0.1.0',fetcher,()=>1000);
  expect(await checker.check()).toEqual({status:'available',currentVersion:'0.1.0',latestVersion:'0.2.0',checkedAt:1000});
  expect(fetcher.mock.calls[0]![0]).toBe(RELEASES_API);
  expect(fetcher.mock.calls[0]![1].headers).toEqual({accept:'application/vnd.github+json','user-agent':'ExileCompass/0.1.0'});
  expect(checker.snapshot()).not.toHaveProperty('url');
});
it.each([{tag_name:'v0.1.0'}, {tag_name:'v0.0.9'}, {tag_name:'v0.2.0',prerelease:true}, {tag_name:'v0.2.0',draft:true}])('does not offer equal, older, draft or preview releases: %j', async release => {
  const checker=new GitHubReleaseChecker('0.1.0',vi.fn().mockResolvedValue({status:200,json:async()=>release}));
  expect((await checker.check()).status).toBe('current');
});
it('reports missing or inaccessible releases without claiming the app is up to date', async () => {
  const fetcher=vi.fn().mockResolvedValue({status:404,json:vi.fn()});
  expect((await new GitHubReleaseChecker('0.1.0',fetcher).check()).status).toBe('unavailable');
});
it('coalesces requests and limits repeated manual checks', async () => {
  let time=0;
  const fetcher=vi.fn().mockResolvedValue({status:200,json:async()=>({tag_name:'0.2.0'})});
  const checker=new GitHubReleaseChecker('0.1.0',fetcher,()=>time);
  const first=checker.check(); expect(checker.check()).toBe(first); await first;
  await checker.check(true); expect(fetcher).toHaveBeenCalledOnce();
  time=60_001; await checker.check(true); expect(fetcher).toHaveBeenCalledTimes(2);
  time+=4*60*60_000; await checker.check(); expect(fetcher).toHaveBeenCalledTimes(3);
});
it.each([403,429,500])('handles HTTP %s without an update offer', async status => {
  const checker=new GitHubReleaseChecker('0.1.0',vi.fn().mockResolvedValue({status,json:vi.fn()}));
  expect((await checker.check()).status).toBe('error');
});
it('preserves a previously found update if a later request fails', async () => {
  let time=0; const fetcher=vi.fn().mockResolvedValueOnce({status:200,json:async()=>({tag_name:'0.2.0'})}).mockRejectedValueOnce(new Error('offline'));
  const checker=new GitHubReleaseChecker('0.1.0',fetcher,()=>time); await checker.check();time=60_001;
  expect(await checker.check(true)).toMatchObject({status:'available',latestVersion:'0.2.0'});
});
it('aborts a slow request after eight seconds', async () => {
  vi.useFakeTimers();
  const fetcher=vi.fn().mockImplementation((_url,init)=>new Promise((_resolve,reject)=>init.signal.addEventListener('abort',()=>reject(new Error('aborted')))));
  const check=new GitHubReleaseChecker('0.1.0',fetcher).check(); await vi.advanceTimersByTimeAsync(8000);
  expect((await check).status).toBe('error');
});
