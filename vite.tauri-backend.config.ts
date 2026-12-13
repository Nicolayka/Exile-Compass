import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  resolve: { alias: { electron: resolve('src/tauri/backend/electron.ts') } },
  build: {
    outDir: 'dist/tauri-service', emptyOutDir: true, target: 'node22', minify: false,
    lib: { entry: 'src/tauri/backend/main.ts', formats: ['cjs'], fileName: () => 'service.cjs' },
    rollupOptions: { external: [/^node:/, /^koffi$/, /^uiohook-napi$/] },
  },
});
