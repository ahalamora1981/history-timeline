import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BASE = '/history-timeline/';

export default defineConfig({
  base: BASE,
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/history-timeline/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
        rewrite: (p) => p.replace(/^\/history-timeline\/api/, '/api'),
      },
    },
  },
  build: { outDir: 'dist', sourcemap: false },
});
