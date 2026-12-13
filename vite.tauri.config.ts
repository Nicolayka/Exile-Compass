import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
export default defineConfig({
  root: 'src/tauri-prototype', base: './', plugins: [vue()],
  build: { outDir: '../../dist/tauri-prototype', emptyOutDir: true, target: 'es2022' },
});
