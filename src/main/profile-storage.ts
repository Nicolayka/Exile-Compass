import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const profileFiles = ['settings.json', 'saved-searches.json', 'search-tools.json', 'farm-journal.json', 'companion.json', 'recent-filters.json', 'campaign-sample-storage.json', 'campaign-rewards.json'];
const profileFolders = ['catalogs', 'logs', 'campaign-map-samples', 'campaign-layouts'];

/** Keep only the profile locator in the Windows app-data directory. */
export class ProfileStorage {
  directory: string;

  constructor(readonly fallback: string) {
    this.directory = fallback;
    if(path.basename(fallback)==='ExileCompass'){
      const legacy=path.join(path.dirname(fallback),'MarketRitual');
      this.copyProfile(legacy,fallback);
      this.copyMissing(path.join(legacy,'game-storage.json'),this.locator);
      this.copyMissing(path.join(legacy,'startup','game-launcher.json'),path.join(fallback,'startup','game-launcher.json'));
    }
  }

  get locator(): string { return path.join(this.fallback, 'game-storage.json'); }

  rememberedInstall(): string | null {
    try {
      const { installDir } = JSON.parse(fs.readFileSync(this.locator, 'utf8'));
      return typeof installDir === 'string' && path.isAbsolute(installDir) ? installDir : null;
    } catch { return null; }
  }

  file(...parts: string[]): string { return path.join(this.directory, ...parts); }

  activate(installDir: string, source = this.directory): void {
    const target = path.join(installDir, 'ExileCompass');
    fs.mkdirSync(target, { recursive: true });
    const probe = fs.mkdtempSync(path.join(target, '.write-'));
    fs.rmdirSync(probe);
    // The profile belonging to this game takes precedence over fallback data.
    this.copyProfile(path.join(installDir,'MarketRitual'),target);
    this.copyProfile(source,target);
    fs.mkdirSync(this.fallback, { recursive: true });
    fs.writeFileSync(this.locator + '.tmp', JSON.stringify({ installDir }), 'utf8');
    fs.renameSync(this.locator + '.tmp', this.locator);
    this.directory = target;
  }

  existingProfile(installDir:string):string {
    const current=path.join(installDir,'ExileCompass');
    const legacy=path.join(installDir,'MarketRitual');
    return fs.existsSync(path.join(current,'settings.json'))?current:fs.existsSync(path.join(legacy,'settings.json'))?legacy:current;
  }

  private copyProfile(source:string,target:string):void {
    if(!path.relative(source,target)||!fs.existsSync(source))return;
    for(const name of profileFiles)this.copyMissing(path.join(source,name),path.join(target,name));
    for(const folder of profileFolders){
      const from=path.join(source,folder);
      if(!fs.existsSync(from))continue;
      for(const entry of fs.readdirSync(from,{withFileTypes:true})){
        if(entry.isFile()&&(/\.(json|log)$/u.test(entry.name)||(folder==='campaign-map-samples'&&/\.png$/u.test(entry.name))))this.copyMissing(path.join(from,entry.name),path.join(target,folder,entry.name));
        if(folder==='campaign-map-samples'&&entry.isDirectory()&&!entry.name.startsWith('.')){
          const sourceDir=path.join(from,entry.name);let targetDir=path.join(target,folder,entry.name);
          const identity=(dir:string)=>{try{return fs.readFileSync(path.join(dir,'instance.json'),'utf8');}catch{return null;}};
          const sourceIdentity=identity(sourceDir);if(sourceIdentity)for(let n=1;fs.existsSync(targetDir)&&identity(targetDir)!==sourceIdentity;n++)targetDir=path.join(target,folder,entry.name+' ('+(n+1)+')');
          for(const child of fs.readdirSync(sourceDir,{withFileTypes:true}))if(child.isFile()&&/\.(json|png)$/u.test(child.name))this.copyMissing(path.join(sourceDir,child.name),path.join(targetDir,child.name));
        }
      }
    }
  }

  private copyMissing(source: string, target: string): void {
    if (!fs.existsSync(source) || fs.existsSync(target)) return;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const temporary=target+'.migration-'+randomUUID()+'.tmp';
    try {
      fs.copyFileSync(source, temporary, fs.constants.COPYFILE_EXCL);
      if(!fs.existsSync(target))fs.renameSync(temporary,target);
    } finally { if(fs.existsSync(temporary))fs.unlinkSync(temporary); }
  }
}
