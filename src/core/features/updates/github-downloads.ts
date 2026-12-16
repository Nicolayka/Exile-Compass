import type { ReleaseFetch } from './github-releases';
export const DOWNLOADS_API = 'https://api.github.com/repos/Nicolayka/Exile-Compass/releases';
export type DownloadState = { total: number | null; status: 'ready' | 'error'; checkedAt?: number };
/** Counts public release EXE assets, not unique users or source/checksum downloads. */
export class GitHubDownloadCounter {
  private state: DownloadState = {total:null,status:'error'};
  private inflight: Promise<DownloadState> | null = null;
  private attemptedAt: number | null = null;
  constructor(private readonly fetcher:ReleaseFetch,private readonly now=Date.now) {}
  check():Promise<DownloadState> {
    if(this.inflight)return this.inflight;
    if(this.attemptedAt!==null && this.now()-this.attemptedAt < (this.state.status==='ready'?3600000:60000))return Promise.resolve({...this.state});
    this.attemptedAt=this.now();this.inflight=this.request().finally(()=>{this.inflight=null;});return this.inflight;
  }
  private async request():Promise<DownloadState> {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try {
      let total=0;const seen=new Set<number>();
      for(let page=1;page<=100;page++) {
        const response=await this.fetcher(DOWNLOADS_API+'?per_page=100&page='+page,{headers:{accept:'application/vnd.github+json','user-agent':'ExileCompass'},signal:controller.signal,redirect:'error'});
        if(response.status!==200)throw Error('Release statistics unavailable');
        const releases=await response.json();if(!Array.isArray(releases))throw Error('Invalid release list');
        for(const release of releases) {
          if(!release||typeof release!=='object')throw Error('Invalid release');
          if(release.draft===true)continue;
          if(!Array.isArray(release.assets))throw Error('Invalid asset list');
          for(const asset of release.assets) {
            if(!asset||typeof asset.name!=='string')throw Error('Invalid asset');
            if(!/^(?:ExileCompass|MarketRitual)-.+\.exe$/i.test(asset.name))continue;
            if(!Number.isSafeInteger(asset.id)||!Number.isSafeInteger(asset.download_count)||asset.download_count<0)throw Error('Invalid count');
            if(seen.has(asset.id))continue;seen.add(asset.id);total+=asset.download_count;
            if(!Number.isSafeInteger(total))throw Error('Invalid total');
          }
        }
        if(releases.length<100){this.state={total,status:'ready',checkedAt:this.now()};return {...this.state};}
      }
      throw Error('Release pagination limit');
    } catch {this.state={...this.state,status:'error'};return {...this.state};}
    finally {clearTimeout(timer);}
  }
}
