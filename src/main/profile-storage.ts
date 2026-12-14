import fs from 'node:fs';
import path from 'node:path';

const profileFiles = ['saved-searches.json', 'search-tools.json', 'farm-journal.json'];
const profileFolders = ['catalogs', 'logs'];

/** Keep only the profile locator in the Windows app-data directory. */
export class ProfileStorage {
  directory: string;

  constructor(readonly fallback: string) {
    this.directory = fallback;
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
    const target = path.join(installDir, 'MarketRitual');
    fs.mkdirSync(target, { recursive: true });
    const probe = fs.mkdtempSync(path.join(target, '.write-'));
    fs.rmdirSync(probe);
    if (path.relative(source, target)) {
      for (const name of profileFiles) this.copyMissing(path.join(source, name), path.join(target, name));
      for (const folder of profileFolders) {
        const from = path.join(source, folder);
        if (!fs.existsSync(from)) continue;
        for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
          if (entry.isFile() && /\.(json|log)$/u.test(entry.name)) {
            this.copyMissing(path.join(from, entry.name), path.join(target, folder, entry.name));
          }
        }
      }
      this.copyMissing(path.join(source, 'settings.json'), path.join(target, 'settings.json'));
    }
    fs.mkdirSync(this.fallback, { recursive: true });
    fs.writeFileSync(this.locator + '.tmp', JSON.stringify({ installDir }), 'utf8');
    fs.renameSync(this.locator + '.tmp', this.locator);
    this.directory = target;
  }

  private copyMissing(source: string, target: string): void {
    if (!fs.existsSync(source) || fs.existsSync(target)) return;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    try { fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
  }
}
