import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..');
const arch = process.argv[2] || process.env.MR_BUILD_ARCH || 'x64';
assert(['x64', 'x86'].includes(arch));
const cpu = arch === 'x86' ? 'ia32' : 'x64';
const machine = arch === 'x86' ? 0x14c : 0x8664;
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const archive = fs.readFileSync(path.join(root, 'dist/tauri-runtime.pack.gz'));
const id = fs.readFileSync(path.join(root, 'dist/tauri-runtime.id'), 'utf8').trim();
assert.equal(createHash('sha256').update(archive).digest('hex'), id);
const raw = gunzipSync(archive); const entries = new Map(); let offset = 0;
while (true) {
  const length = raw.readUInt32LE(offset); offset += 4; if (!length) break;
  const size = Number(raw.readBigUInt64LE(offset)); offset += 8;
  const name = raw.subarray(offset, offset + length).toString(); offset += length;
  assert(!name.includes('..') && !name.includes('\\') && !name.startsWith('/'), name);
  assert(!/(?:^|\/)(?:settings(?:\..*)?\.json|saved-searches\.json[^/]*|search-tools\.json[^/]*|farm-journal\.json[^/]*|companion\.json[^/]*|equipped-item\.txt[^/]*|\.env|\.privacy[^/]*|logs|fixtures|screenshots|calibration[^/]*|stash-tabs[^/]*|window-state[^/]*)(?:\/|$)|\.ini$/i.test(name), name);
  assert(!/electron|chromium/i.test(name), name);
  entries.set(name, raw.subarray(offset, offset + size)); offset += size;
}
assert.equal(offset, raw.length);
for (const name of ['node.exe','NODE-LICENSE','LICENSE','assets/licenses/NeverSink-Filter-for-PoE2-LICENSE.txt', 'assets/licenses/Path-of-Filter-LICENSE.txt','assets/exilecompass.ico','assets/exilecompass-icon-256.png','service.cjs','assets/game-launcher.ps1','assets/farm-pause-reader.ps1','assets/trial-screen.ps1','data/tab-grids.json','node_modules/koffi/LICENSE.txt',`node_modules/@koromix/koffi-win32-${cpu}/win32_${cpu}/koffi.node`,`node_modules/uiohook-napi/prebuilds/win32-${cpu}/uiohook-napi.node`]) assert(entries.has(name), name);
assert(!/require\(["']electron["']\)/.test(entries.get('service.cjs').toString()));
for (const [name, bytes] of entries) if (/\.(exe|node)$/i.test(name)) {
  assert.equal(bytes.subarray(0,2).toString(), 'MZ', name);
  assert.equal(bytes.readUInt16LE(bytes.readUInt32LE(0x3c) + 4), machine, name + ' architecture');
}
const file = path.join(root, `release/windows/ExileCompass-${version}-win-${arch}.exe`);
const exe = fs.readFileSync(file);
assert.equal(exe.subarray(0,2).toString(), 'MZ');
const pe = exe.readUInt32LE(0x3c); assert.equal(exe.readUInt16LE(pe+4), machine);
assert(exe.includes(archive), 'The EXE must include the current runtime archive');
assert(exe.includes(Buffer.from(id)), 'The EXE must include the current runtime identifier');
const resource = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '$info=[System.Diagnostics.FileVersionInfo]::GetVersionInfo($env:EXILE_AUDIT_EXE); @{file=$info.FileVersion;product=$info.ProductVersion} | ConvertTo-Json -Compress'], {windowsHide:true,timeout:30000,encoding:'utf8',env:{...process.env,EXILE_AUDIT_EXE:file}}));
for (const [kind, actual] of Object.entries(resource)) assert(actual === version || actual === version + '.0', `Wrong EXE ${kind} version: ${actual}; expected ${version}`);
console.log(JSON.stringify({version,resource}));

if (process.argv.includes('--load-native')) {
  const directory = path.join(root, '.privacy-work/audit-runtime', arch + '-' + id);
  for (const [name, bytes] of entries) {
    const destination = path.join(directory, name);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, bytes);
  }
  const node = path.join(directory, 'node.exe');
  execFileSync(node, ['--check', path.join(directory, 'service.cjs')], { windowsHide: true, timeout: 30000 });
  const result = execFileSync(node, ['-e', `const assert=require('node:assert/strict'); assert.equal(process.arch, '${cpu}'); const koffi=require('./node_modules/koffi'); const {uIOhook}=require('./node_modules/uiohook-napi'); assert.equal(typeof uIOhook.start,'function'); assert.equal(typeof fetch,'function'); console.log(JSON.stringify({arch:process.arch,node:process.version,koffi:koffi.version,hook:'loaded without starting'}));`], { cwd: directory, windowsHide: true, timeout: 30000, encoding: 'utf8' });
  console.log(result.trim());
}
console.log(JSON.stringify({ file: path.relative(root,file), bytes: exe.length, MiB: Number((exe.length/1048576).toFixed(2)), runtimeFiles: entries.size, unpackedRuntimeMiB: Number((raw.length/1048576).toFixed(2)), sha256: createHash('sha256').update(exe).digest('hex') }, null, 2));
