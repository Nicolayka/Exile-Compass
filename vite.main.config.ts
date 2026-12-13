import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist/main',
    emptyOutDir: true,
    minify: false,
    sourcemap: true,
    target: 'node20',
    lib: {
      entry: {
        index: 'src/main/index.ts',
        preload: 'src/preload/index.ts',
      },
      formats: ['cjs'],
      // У vite первый аргумент fileName — это формат, а не имя точки входа.
      fileName: (_format, entryName) => `${entryName}.cjs`,
    },
    rollupOptions: {
      external: [/^node:/, /^electron$/, /^koffi$/, /^uiohook-napi$/],
    },
  },
});
