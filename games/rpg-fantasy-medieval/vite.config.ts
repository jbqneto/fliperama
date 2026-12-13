import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const disableHmr = process.env.RPG_FANTASY_MEDIEVAL_DISABLE_HMR ?? process.env.DISABLE_HMR;
  if (process.env.RPG_FANTASY_MEDIEVAL_DISABLE_HMR === undefined && process.env.DISABLE_HMR !== undefined) console.warn('[env] DISABLE_HMR is deprecated; use RPG_FANTASY_MEDIEVAL_DISABLE_HMR.');
  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: disableHmr !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: disableHmr === 'true' ? null : {},
    },
  };
});
