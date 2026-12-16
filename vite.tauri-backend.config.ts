import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import {publishDevService} from './scripts/dev-service-publish.mjs';
const atomicDev=process.env.MR_SERVICE_ATOMIC_DEV==='1';
export default defineConfig({
  plugins:atomicDev?[{name:'publish-dev-service',generateBundle(_options,bundle){const entry=bundle['service.cjs'];if(!entry||entry.type!=='chunk')throw Error('Missing service entry');publishDevService(resolve(_options.dir??'dist/tauri-service','service.cjs'),entry.code,resolve('.privacy-work/dev-service-stage'));}}]:[],
  resolve: { alias: { electron: resolve('src/tauri/backend/electron.ts') } },
  build: {
    outDir: 'dist/tauri-service', write:!atomicDev, emptyOutDir: !atomicDev, target: 'node22', minify: false,
    lib: { entry: 'src/tauri/backend/main.ts', formats: ['cjs'], fileName: () => 'service.cjs' },
    rollupOptions: { external: [/^node:/, /^koffi$/, /^uiohook-napi$/] },
  },
});
