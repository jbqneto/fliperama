import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';

const warned = new Set<string>();

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const get = (name: string, legacy: string) => {
    if (env[name] !== undefined) return env[name];
    if (env[legacy] !== undefined && !warned.has(legacy)) {
      warned.add(legacy);
      console.warn(`[env] ${legacy} is deprecated; use ${name}.`);
    }
    return env[legacy];
  };
  return {
    envPrefix: [],
    define: {
      'import.meta.env.VITE_RUNE_TACTICS_ENVIRONMENT': JSON.stringify(get('VITE_RUNE_TACTICS_ENVIRONMENT', 'ENVIRONMENT')),
      'import.meta.env.VITE_RUNE_TACTICS_PVP_SERVER_URL': JSON.stringify(get('VITE_RUNE_TACTICS_PVP_SERVER_URL', 'VITE_PVP_SERVER_URL')),
    },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  };
});
