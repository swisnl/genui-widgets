import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { cspSafeNunjucks } from './vite.csp';

export default defineConfig({
  plugins: [vue(), cspSafeNunjucks()],
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: () => 'genui-widgets.esm.js',
    },
    rollupOptions: {
      external: ['vue'],
    },
    outDir: 'dist',
    emptyOutDir: true,
  },
});
