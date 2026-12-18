import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..');
const arch = process.env.MR_BUILD_ARCH || 'x64';
if (!['x64', 'x86'].includes(arch)) throw new Error('Unsupported runtime architecture');
const cpu = arch === 'x86' ? 'ia32' : 'x64';
const stage = '.privacy-work/windows-x86';
const nativeRoot = arch === 'x86' ? stage + '/' : '';
const entries = new Map();
const add = (name, source = name) => entries.set(name, fs.readFileSync(path.resolve(root, source)));
const files = (directory, accept) => {
  for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
    const name = directory + '/' + entry.name;
    if (entry.isDirectory()) files(name, accept); else if (accept(name)) add(name);
  }
};
add('node.exe', arch === 'x86' ? stage + '/node-v22.24.0-win-x86/node.exe' : process.execPath);
if (arch === 'x64' && process.version !== 'v24.21.0') throw new Error('The packaged x64 runtime requires Node v24.21.0 to match its bundled license.');
add('NODE-LICENSE', arch === 'x86' ? stage + '/node-v22.24.0-win-x86/LICENSE' : 'assets/licenses/node-v24.21.0-LICENSE.txt');
add('service.cjs', 'dist/tauri-service-release/service.cjs');
for (const name of ['LICENSE', 'assets/licenses/NeverSink-Filter-for-PoE2-LICENSE.txt', 'assets/licenses/Path-of-Filter-LICENSE.txt', 'assets/game-launcher.ps1', 'assets/farm-pause-reader.ps1','assets/trial-screen.ps1','assets/campaign-sample-preview.ps1', 'assets/exilecompass.ico', 'assets/exilecompass-icon-256.png', 'data/tab-grids.json']) add(name);
files('node_modules/koffi', name => /\.(?:cjs|js|json)$|\/(?:LICENSE(?:\.txt)?|COPYING)$/.test(name) && !name.includes('/build/'));
const koffi = `node_modules/@koromix/koffi-win32-${cpu}`;
for (const name of ['index.js', 'package.json', `win32_${cpu}/koffi.node`]) add(koffi + '/' + name, nativeRoot + koffi + '/' + name);
files('node_modules/uiohook-napi', name => /\/dist\/.*\.js$|\/package\.json$|\/LICENSE$/.test(name));
add(`node_modules/uiohook-napi/prebuilds/win32-${cpu}/uiohook-napi.node`, arch === 'x86' ? stage + '/node_modules/uiohook-napi/build/Release/uiohook_napi.node' : 'node_modules/uiohook-napi/prebuilds/win32-x64/uiohook-napi.node');
files('node_modules/node-gyp-build', name => /\.js$|\/package\.json$|\/LICENSE$/.test(name));
for (const [name, bytes] of entries) if (/\.(exe|node)$/.test(name)) {
  if (bytes.subarray(0, 2).toString() !== 'MZ' || bytes.readUInt16LE(bytes.readUInt32LE(0x3c) + 4) !== (arch === 'x86' ? 0x14c : 0x8664)) throw new Error('Wrong native architecture: ' + name);
}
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
fs.writeFileSync(path.join(root, 'dist/tauri-runtime-manifest.json'), JSON.stringify({ arch, node: arch === 'x86' ? 'v22.24.0' : process.version, files: [...entries.keys()], bytes: archive.length, sha256: id }, null, 2));
console.log(`Runtime ${arch}: ${entries.size} files, ${(archive.length / 1048576).toFixed(2)} MiB`);
