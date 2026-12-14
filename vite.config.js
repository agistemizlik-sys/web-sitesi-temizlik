import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    cors: true,
    hmr: {
      overlay: true,
    },
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    },
  },
  build: {
    emptyOutDir: true,
    target: 'es2020',
    cssMinify: true,
  },
});
