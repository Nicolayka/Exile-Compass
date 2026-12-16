import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const vite = path.join(root, 'node_modules/vite/bin/vite.js');
const backendEnv={...process.env,MR_SERVICE_ATOMIC_DEV:'1'};
const initial = spawnSync(process.execPath, [vite, 'build', '--config', 'vite.tauri-backend.config.ts'], { cwd: root, stdio: 'inherit', windowsHide: true,env:backendEnv });
if (initial.status !== 0) process.exit(initial.status ?? 1);
const children = [
  spawn(process.execPath, [vite, 'build', '--watch', '--config', 'vite.tauri-backend.config.ts'], { cwd: root, stdio: 'inherit', windowsHide: true,env:backendEnv }),
  spawn(process.execPath, [vite, '--config', 'vite.tauri-full.config.ts', '--port', '1420', '--strictPort'], { cwd: root, stdio: 'inherit', windowsHide: true }),
];
let stopping = false;
function stop(code = 0) { if (stopping) return; stopping = true; for (const child of children) child.kill(); process.exit(code); }
for (const child of children) { child.on('error', () => stop(1)); child.on('exit', code => stop(code ?? 1)); }
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
