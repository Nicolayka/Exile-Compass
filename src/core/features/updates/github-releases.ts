export const RELEASES_API = 'https://api.github.com/repos/Nicolayka/Exile-Compass/releases/latest';
export const RELEASES_PAGE = 'https://github.com/Nicolayka/Exile-Compass/releases/latest';
export type UpdateState = { status: 'idle' | 'available' | 'current' | 'unavailable' | 'error'; currentVersion: string; latestVersion?: string; checkedAt?: number };
type Version = { numbers: number[]; pre: string[] };
function version(raw: string): Version | null {
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*))?(?:\+[\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*)?$/.exec(raw);
  if (!match) return null;
  const numbers = match.slice(1,4).map(Number), pre = match[4]?.split('.') ?? [];
  if (!numbers.every(Number.isSafeInteger) || pre.some(id => /^\d+$/.test(id) && (id.length > 1 && id[0] === '0' || !Number.isSafeInteger(Number(id))))) return null;
  return { numbers, pre };
}
export function newerVersion(candidate: string, current: string): boolean {
  const a = version(candidate), b = version(current); if (!a || !b) return false;
  for (let i=0; i<3; i++) if (a.numbers[i] !== b.numbers[i]) return a.numbers[i]! > b.numbers[i]!;
  if (!a.pre.length || !b.pre.length) return !a.pre.length && !!b.pre.length;
  for (let i=0; i<Math.max(a.pre.length,b.pre.length); i++) {
    const x=a.pre[i], y=b.pre[i]; if (x === y) continue;
    if (x === undefined || y === undefined) return x !== undefined;
    const xn=/^\d+$/.test(x), yn=/^\d+$/.test(y);
    return xn && yn ? Number(x)>Number(y) : xn !== yn ? !xn : x>y;
  }
  return false;
}
export type ReleaseFetch = (url: string, init: { headers: Record<string,string>; signal: AbortSignal; redirect: 'error' }) => Promise<{ status: number; json: () => Promise<unknown> }>;
export class GitHubReleaseChecker {
  private state: UpdateState;
  private inflight: Promise<UpdateState> | null = null;
  private attemptedAt: number | null = null;
  constructor(private readonly current: string, private readonly fetcher: ReleaseFetch, private readonly now = Date.now) { this.state = { status: 'idle', currentVersion: current }; }
  snapshot(): UpdateState { return { ...this.state }; }
  check(manual = false): Promise<UpdateState> {
    if (this.inflight) return this.inflight;
    const cooldown = manual ? 60_000 : 4 * 60 * 60_000;
    if (this.attemptedAt !== null && this.now() - this.attemptedAt < cooldown) return Promise.resolve(this.snapshot());
    this.attemptedAt = this.now();
    this.inflight = this.request().finally(() => { this.inflight = null; }); return this.inflight;
  }
  private async request(): Promise<UpdateState> {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const options = { headers: { accept: 'application/vnd.github+json', 'user-agent': 'ExileCompass/' + this.current }, signal: controller.signal, redirect: 'error' as const };
      const response = await this.fetcher(RELEASES_API, options);
      if (response.status === 404) { this.state = { status:'unavailable', currentVersion:this.current, checkedAt:this.now() }; return this.snapshot(); }
      if (response.status !== 200) throw new Error('Release check failed');
      const release = await response.json() as { tag_name?: unknown; draft?: boolean; prerelease?: boolean };
      if (!release || typeof release.tag_name !== 'string' || !version(release.tag_name)) throw new Error('Invalid release version');
      if (release.draft || release.prerelease) { this.state = { status:'current', currentVersion:this.current, checkedAt:this.now() }; return this.snapshot(); }
      this.state = { status: newerVersion(release.tag_name, this.current) ? 'available' : 'current', currentVersion:this.current, latestVersion:release.tag_name.replace(/^v/,''), checkedAt:this.now() };
    } catch { if (this.state.status !== 'available') this.state = { status:'error', currentVersion:this.current, checkedAt:this.now() }; }
    finally { clearTimeout(timer); }
    return this.snapshot();
  }
}
