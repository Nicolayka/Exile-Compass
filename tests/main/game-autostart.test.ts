import { beforeEach, expect, it, vi } from 'vitest';
const fake = vi.hoisted(() => ({ packaged: true, fail: false, userData: 'C:/Synthetic User/AppData/MarketRitual', legacy: false, writes: vi.fn(), copy: vi.fn(), run: vi.fn(), spawn: vi.fn(), unref: vi.fn() }));
vi.mock('electron', () => ({ app: { get isPackaged() { return fake.packaged; }, getPath: () => fake.userData, getAppPath: () => 'C:/Synthetic/App' } }));
vi.mock('node:fs', () => ({ default: { mkdirSync: vi.fn(), existsSync: (file:string) => fake.legacy && file.includes('MarketRitual') && file.endsWith('game-launcher.json'), readFileSync: vi.fn(), copyFileSync: fake.copy, writeFileSync: fake.writes, renameSync: vi.fn() } }));
vi.mock('node:child_process', () => ({ execFile: (...args: unknown[]) => { fake.run(...args); (args.at(-1) as (error: Error | null) => void)(fake.fail ? new Error('denied') : null); }, spawn: (...args: unknown[]) => { fake.spawn(...args); return { on: vi.fn(), unref: fake.unref }; } }));
import { setGameAutostart } from '../../src/main/game-autostart';
beforeEach(() => { vi.clearAllMocks(); fake.packaged = true; fake.fail = false; fake.userData='C:/Synthetic User/AppData/MarketRitual';fake.legacy=false; vi.stubEnv('PORTABLE_EXECUTABLE_FILE', 'C:/Synthetic Folder/MarketRitual.exe'); vi.stubEnv('MR_NATIVE_PIPE', undefined); });
it('registers a hidden per-user watcher for the older Electron package', async () => {
  await setGameAutostart(true);
  const args = fake.run.mock.calls[0]!;
  const command = Buffer.from(args[1].at(-1), 'base64').toString('utf16le');
  expect(command).toContain(String.raw`HKCU:\Software\Microsoft\Windows\CurrentVersion\Run`);
  expect(command).toContain("Set-ItemProperty");
  expect(command).toContain("-Name 'ExileCompassGameLauncher'");
  expect(command).toContain("Remove-ItemProperty -LiteralPath");
  expect(command).toContain("-Name 'MarketRitualGameLauncher' }");
  expect(command.indexOf("Set-ItemProperty")).toBeLessThan(command.indexOf("Remove-ItemProperty"));
  expect(args[2].windowsHide).toBe(true);
  expect(fake.writes).toHaveBeenCalledWith(expect.stringContaining('game-launcher.json.tmp'), expect.stringContaining('C:/Synthetic Folder/MarketRitual.exe'), 'utf8');
  expect(fake.spawn.mock.calls[0]![2]).toMatchObject({ windowsHide: true, detached: true, stdio: 'ignore' });
});
it('replaces the login command with the Windows EXE watcher in the current package', async () => {
  vi.stubEnv('MR_NATIVE_PIPE', 'synthetic');
  await setGameAutostart(true);
  const args = fake.run.mock.calls[0]!;
  const command = Buffer.from(args[1].at(-1), 'base64').toString('utf16le');
  expect(command).toContain('"C:/Synthetic Folder/MarketRitual.exe" --watch-game');
  expect(command).not.toContain('powershell.exe');
  expect(fake.copy).not.toHaveBeenCalled();
  expect(fake.spawn).toHaveBeenCalledWith('C:/Synthetic Folder/MarketRitual.exe', ['--watch-game', '--from-app'], expect.objectContaining({ windowsHide: true }));
});
it('disables the watcher without launching a process', async () => {
  await setGameAutostart(false); expect(fake.spawn).not.toHaveBeenCalled();
  expect(Buffer.from(fake.run.mock.calls[0]![1].at(-1), 'base64').toString('utf16le')).toContain('Remove-ItemProperty');
});
it('refuses development mode and rolls back state on registry failure', async () => {
  fake.packaged = false; await expect(setGameAutostart(true)).rejects.toThrow(); expect(fake.run).not.toHaveBeenCalled();
  fake.packaged = true; fake.fail = true; await expect(setGameAutostart(true)).rejects.toThrow(); expect(fake.spawn).not.toHaveBeenCalled();
  expect(fake.writes).toHaveBeenLastCalledWith(expect.stringContaining('game-launcher.json'), '{"enabled":false}', 'utf8');
});

it('keeps the existing watcher config compatible after migrating the data directory',async()=>{
 fake.userData='C:/Synthetic User/AppData/ExileCompass';fake.legacy=true;vi.stubEnv('PORTABLE_EXECUTABLE_FILE','C:/Updated/ExileCompass.exe');vi.stubEnv('MR_NATIVE_PIPE','synthetic');
 await setGameAutostart(true);
 expect(fake.writes.mock.calls.some(([file,text])=>String(file).includes('MarketRitual')&&String(text).includes('ExileCompass.exe'))).toBe(true);
 fake.writes.mockClear();await setGameAutostart(false);
 expect(fake.writes.mock.calls.some(([file,text])=>String(file).includes('MarketRitual')&&JSON.parse(String(text)).enabled===false)).toBe(true);
});
