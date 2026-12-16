import {expect,it,vi} from 'vitest';
import {GitHubDownloadCounter,DOWNLOADS_API} from '../../../../src/core/features/updates/github-downloads';
const asset=(id:number,name:string,count:number)=>({id,name,download_count:count});
it('counts EXEs across pages and old names, excludes source/checksums/drafts and caches',async()=>{
 const releases: {assets:ReturnType<typeof asset>[]}[]=Array.from({length:100},()=>({assets:[]}));releases[0]={assets:[asset(1,'ExileCompass-0.1.5-win-x64.exe',12),asset(2,'SHA256SUMS.txt',300)]};
 const fetcher=vi.fn().mockResolvedValueOnce({status:200,json:async()=>releases}).mockResolvedValueOnce({status:200,json:async()=>[{assets:[asset(3,'MarketRitual-0.1.2-win-x86.exe',9),asset(1,'ExileCompass-0.1.5-win-x64.exe',12)]},{draft:true,assets:[asset(4,'ExileCompass-test.exe',99)]}]});
 const counter=new GitHubDownloadCounter(fetcher,()=>1000);
 const a=counter.check(),b=counter.check();expect(a).toBe(b);expect(await a).toMatchObject({total:21,status:'ready'});await counter.check();expect(fetcher).toHaveBeenCalledTimes(2);expect(fetcher.mock.calls[1]![0]).toBe(DOWNLOADS_API+'?per_page=100&page=2');
});
it('keeps the previous total on failure and does not cache a partial page total',async()=>{
 let now=0;const fetcher=vi.fn().mockResolvedValueOnce({status:200,json:async()=>[{assets:[asset(1,'ExileCompass-0.1.5.exe',3)]}]}).mockResolvedValue({status:429});
 const counter=new GitHubDownloadCounter(fetcher,()=>now);expect((await counter.check()).total).toBe(3);now=3600001;expect(await counter.check()).toMatchObject({total:3,status:'error'});await counter.check();expect(fetcher).toHaveBeenCalledTimes(2);
 const broken=new GitHubDownloadCounter(vi.fn().mockResolvedValue({status:200,json:async()=>[{assets:[asset(1,'ExileCompass-0.1.5.exe',-1)]}]}));expect(await broken.check()).toMatchObject({total:null,status:'error'});
});
