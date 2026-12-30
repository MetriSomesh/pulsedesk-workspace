import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5175,
    host: 'localhost',
  },
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});
