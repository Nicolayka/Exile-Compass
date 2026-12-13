import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..');
const entries = new Map();
const add = (name, source = name) => entries.set(name, fs.readFileSync(path.resolve(root, source)));
const files = (directory, accept) => {
  for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
    const name = directory + '/' + entry.name;
    if (entry.isDirectory()) files(name, accept); else if (accept(name)) add(name);
  }
};
add('node.exe', process.execPath);
if (process.version !== 'v24.21.0') throw new Error('The packaged runtime requires Node v24.21.0 to match its bundled license.');
add('NODE-LICENSE', 'assets/licenses/node-v24.21.0-LICENSE.txt');
add('service.cjs', 'dist/tauri-service/service.cjs');
for (const name of ['LICENSE', 'assets/game-launcher.ps1', 'assets/marketritual.ico', 'assets/marketritual-icon-256.png', 'data/tab-grids.json']) add(name);
files('node_modules/koffi', name => /\.(?:cjs|js|json)$|\/(?:LICENSE(?:\.txt)?|COPYING)$/.test(name) && !name.includes('/build/'));
files('node_modules/@koromix/koffi-win32-x64', name => /(?:\.node|\.js|package\.json|LICENSE)$/.test(name));
files('node_modules/uiohook-napi', name => /\/dist\/.*\.js$|\/prebuilds\/win32-x64\/.*\.node$|\/package\.json$|\/LICENSE$/.test(name));
files('node_modules/node-gyp-build', name => /\.js$|\/package\.json$|\/LICENSE$/.test(name));
const chunks = [];
for (const [name, bytes] of [...entries].sort(([a], [b]) => a.localeCompare(b))) {
  const label = Buffer.from(name); const header = Buffer.alloc(12); header.writeUInt32LE(label.length); header.writeBigUInt64LE(BigInt(bytes.length), 4);
  chunks.push(header, label, bytes);
}
chunks.push(Buffer.alloc(4));
const archive = gzipSync(Buffer.concat(chunks), { level: 9 });
fs.writeFileSync(path.join(root, 'dist/tauri-runtime.pack.gz'), archive);
const id = createHash('sha256').update(archive).digest('hex');
fs.writeFileSync(path.join(root, 'dist/tauri-runtime.id'), id);
fs.writeFileSync(path.join(root, 'dist/tauri-runtime-manifest.json'), JSON.stringify({ node: process.version, files: [...entries.keys()], bytes: archive.length, sha256: id }, null, 2));
console.log(`Runtime: ${entries.size} files, ${(archive.length / 1048576).toFixed(2)} MiB, Node ${process.version}`);
