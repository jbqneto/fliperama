import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    open: true,
  },
  build: {
    sourcemap: true,
  },
});
