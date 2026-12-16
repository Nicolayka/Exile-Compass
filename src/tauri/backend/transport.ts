import {bridgeWriter} from './bridge-writer';
import fs from 'node:fs';
import readline from 'node:readline';
import { EventEmitter } from 'node:events';

export const messages = new EventEmitter();
const pipe = process.env.MR_NATIVE_PIPE;
if (!pipe || !pipe.startsWith('\\\\.\\pipe\\MarketRitual-')) throw new Error('Missing native bridge');
const fd = fs.openSync(pipe, 'r+');
function exact(size: number): Buffer {
  const buffer = Buffer.alloc(size);
  let at = 0;
  while (at < size) { const read = fs.readSync(fd, buffer, at, size - at, null); if (!read) throw new Error('Native bridge disconnected'); at += read; }
  return buffer;
}
export function native<T = unknown>(op: string, args: unknown = {}): T {
  const bytes = Buffer.from(JSON.stringify({ op, args }));
  if (bytes.length > 4_000_000) throw new Error('Native request too large');
  const header = Buffer.alloc(4); header.writeUInt32LE(bytes.length);
  for (const data of [header, bytes]) { let at = 0; while (at < data.length) at += fs.writeSync(fd, data, at); }
  const length = exact(4).readUInt32LE();
  if (length > 4_000_000) throw new Error('Native response too large');
  const reply = JSON.parse(exact(length).toString('utf8'));
  if (reply.error) throw new Error(reply.error);
  return reply.result as T;
}
export const send=bridgeWriter(process.stdout,error=>{const code=(error as NodeJS.ErrnoException).code;if(code==='EPIPE'||code==='ERR_STREAM_DESTROYED')process.exit(0);console.error('Application bridge failed:',error.message);process.exit(1);});
// Stdout is reserved for framed application messages.
console.log = (...args) => console.error(...args);
const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
input.on('line', line => {
  try { const message = JSON.parse(line); messages.emit(message.kind, message); }
  catch { console.error('Invalid bridge message'); }
});
input.on('close', () => { messages.emit('shutdown', {}); setTimeout(() => process.exit(0), 100).unref(); });
