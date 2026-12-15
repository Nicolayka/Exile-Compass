import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import pkg from '../../../package.json';
import lock from '../../../package-lock.json';
import tauri from '../../../src-tauri/tauri.conf.json';
import { changelog } from '../../../src/shared/changelog';

it('keeps the application, native binary and newest release notes on the same version',()=>{
  expect(pkg.version).toBe('0.1.5');
  expect(lock.version).toBe(pkg.version);
  expect(lock.packages[''].version).toBe(pkg.version);
  expect(tauri.version).toBe(pkg.version);
  expect(changelog[0]?.version).toBe(pkg.version);
  const manifest=readFileSync('src-tauri/Cargo.toml','utf8');
  const cargoLock=readFileSync('src-tauri/Cargo.lock','utf8');
  expect(manifest.match(/^version = "([^"]+)"/m)?.[1]).toBe(pkg.version);
  expect(cargoLock.match(/name = "marketritual"\r?\nversion = "([^"]+)"/)?.[1]).toBe(pkg.version);
  expect(changelog.some(release=>release.version==='0.1.3')).toBe(true);
});
