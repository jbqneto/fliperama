import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['web/**/*.{test,spec}.ts'],
    exclude: ['**/node_modules/**', 'web/rune-tactics/server/**', 'web/hearth-and-ale/tests/**'],
  },
});
