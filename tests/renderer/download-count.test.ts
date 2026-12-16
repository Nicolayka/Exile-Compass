// @vitest-environment happy-dom
import {mount,flushPromises} from '@vue/test-utils';import {expect,it,vi} from 'vitest';import DownloadCount from '../../src/renderer/DownloadCount.vue';import type {OverlayApi} from '../../src/shared/ipc';
it('displays the total in the app language and explains the count',async()=>{
 window.marketRitual={releaseDownloads:vi.fn().mockResolvedValue({total:12345,status:'ready'})} as unknown as OverlayApi;
 const w=mount(DownloadCount,{props:{language:'en',t:(k,v)=>k==='about.downloadsMore'?'over '+v?.count:k}});await flushPromises();expect(w.text()).toBe('over 10,000');expect(w.get('span').attributes('title')).toBe('about.downloadsHint');w.unmount();
});
it('shows unavailable rather than a misleading zero on failure',async()=>{
 window.marketRitual={releaseDownloads:vi.fn().mockRejectedValue(Error())} as unknown as OverlayApi;const w=mount(DownloadCount,{props:{language:'ru',t:k=>k}});await flushPromises();expect(w.text()).toBe('about.downloadsUnavailable');w.unmount();
});

it.each([[25,20],[100,90],[1000,900],[1,0]])('rounds %s down to a strictly lower bound %s',async(total,lower)=>{
 window.marketRitual={releaseDownloads:vi.fn().mockResolvedValue({total,status:'ready'})} as unknown as OverlayApi;const w=mount(DownloadCount,{props:{language:'en',t:(k,v)=>k==='about.downloadsMore'?'over '+v?.count:k}});await flushPromises();expect(w.text()).toBe('over '+lower);w.unmount();
});
