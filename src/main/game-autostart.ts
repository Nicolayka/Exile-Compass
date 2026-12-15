import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
const literal = (text: string) => "'" + text.replace(/'/g, "''") + "'";
export const powershellCommand = (script: string) => Buffer.from(script, 'utf16le').toString('base64');
export function autostartExecutable(): string | null {
  if (process.platform !== 'win32' || !app.isPackaged) return null;
  return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
}
/** Applied only after an explicit settings change, or restoration of an already enabled option. */
let pending: Promise<void> = Promise.resolve();
export function setGameAutostart(enabled: boolean): Promise<void> {
  const operation = pending.then(() => applyGameAutostart(enabled));
  pending = operation.catch(() => {});
  return operation;
}
async function applyGameAutostart(enabled: boolean): Promise<void> {
  const exePath = autostartExecutable();
  if (!exePath) throw new Error('Autostart requires a packaged Windows application');
  const directory = path.join(app.getPath('userData'), 'startup');
  const configPath = path.join(directory, 'game-launcher.json');
  const scriptPath = path.join(directory, 'game-launcher.ps1');
  const nativeWatcher = !!process.env.MR_NATIVE_PIPE;
  fs.mkdirSync(directory, { recursive: true });
  const previous = fs.existsSync(configPath) ? fs.readFileSync(configPath) : null;
  if (enabled && !nativeWatcher) fs.copyFileSync(path.join(app.getAppPath(), 'assets', 'game-launcher.ps1'), scriptPath);
  fs.writeFileSync(configPath + '.tmp', JSON.stringify({ enabled, exePath }), 'utf8');
  fs.renameSync(configPath + '.tmp', configPath);
  const ps = path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const args = ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', powershellCommand('& ' + literal(scriptPath) + ' -ConfigPath ' + literal(configPath))];
  const runValue = nativeWatcher ? '"' + exePath + '" --watch-game' : '"' + ps + '" ' + args.join(' ');
  const key = String.raw`HKCU:\Software\Microsoft\Windows\CurrentVersion\Run`;
  const registration = enabled
    ? '$ErrorActionPreference = \'Stop\'; if (-not (Test-Path -LiteralPath ' + literal(key) + ')) { New-Item -Path ' + literal(key) + ' | Out-Null }; Set-ItemProperty -LiteralPath ' + literal(key) + " -Name 'ExileCompassGameLauncher' -Value " + literal(runValue)
    : '$ErrorActionPreference = \'Stop\'; if (Get-ItemProperty -LiteralPath ' + literal(key) + " -Name 'ExileCompassGameLauncher' -ErrorAction SilentlyContinue) { Remove-ItemProperty -LiteralPath " + literal(key) + " -Name 'ExileCompassGameLauncher' }";
  const removeLegacy = "; if (Get-ItemProperty -LiteralPath " + literal(key) + " -Name 'MarketRitualGameLauncher' -ErrorAction SilentlyContinue) { Remove-ItemProperty -LiteralPath " + literal(key) + " -Name 'MarketRitualGameLauncher' }";
  try {
    await new Promise<void>((resolve, reject) => execFile(ps, ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', powershellCommand(registration + removeLegacy)], { windowsHide: true, timeout: 15000 }, error => error ? reject(new Error('Could not update game autostart')) : resolve()));
  } catch (error) {
    if (previous) fs.writeFileSync(configPath, previous); else fs.writeFileSync(configPath, JSON.stringify({ enabled: false }), 'utf8');
    throw error;
  }
  // An older watcher may still be running until Windows restarts. Keep its
  // config pointing at the updated executable, including when disabling startup.
  if(path.basename(app.getPath('userData'))==='ExileCompass'){
    const legacy=path.join(path.dirname(app.getPath('userData')),'MarketRitual','startup','game-launcher.json');
    if(fs.existsSync(legacy)){
      fs.writeFileSync(legacy+'.tmp',JSON.stringify({enabled,exePath}),'utf8');
      fs.renameSync(legacy+'.tmp',legacy);
    }
  }
  if (enabled) {
    const child = spawn(nativeWatcher ? exePath : ps, nativeWatcher ? ['--watch-game', '--from-app'] : args, { windowsHide: true, detached: true, stdio: 'ignore' });
    child.on('error', () => { /* Registration remains available for the next Windows sign-in. */ });
    child.unref();
  }
}
