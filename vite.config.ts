import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { cpSync, existsSync, readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const web = resolve('web');
const games: { slug: string }[] = JSON.parse(readFileSync(resolve(web, 'public/games.json'), 'utf8'));
const warned = new Set<string>();

function gameAssets(): Plugin {
  return {
    name: 'game-assets',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0];
      for (const { slug } of games) {
        if (file.startsWith(resolve(web, slug) + sep)) {
          const base = JSON.stringify(`/${slug}/`);
          const transformed = code.replaceAll('import.meta.env.BASE_URL', base)
            .replaceAll("(import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'", base);
          if (transformed !== code) return { code: transformed, map: null };
        }
      }
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        for (const { slug } of games) {
          const prefix = `/${slug}/`;
          if (!url.pathname.startsWith(prefix)) continue;
          const publicDir = resolve(web, slug, 'public');
          const file = resolve(publicDir, decodeURIComponent(url.pathname.slice(prefix.length)));
          if (file.startsWith(publicDir + sep) && existsSync(file) && statSync(file).isFile()) {
            req.url = `/${slug}/public/${url.pathname.slice(prefix.length)}${url.search}`;
          }
          break;
        }
        next();
      });
    },
    writeBundle() {
      for (const { slug } of games) {
        const source = resolve(web, slug, 'public');
        if (existsSync(source)) cpSync(source, resolve('dist', slug), { recursive: true });
      }
    },
  };
}

export default defineConfig(({ mode, command }) => {
  const env = { ...loadEnv(mode, resolve(web, 'rune-tactics'), ''), ...process.env };
  const value = (name: string, legacy: string) => {
    if (env[name] !== undefined) return env[name];
    if (env[legacy] !== undefined && !warned.has(legacy)) {
      warned.add(legacy);
      console.warn(`[env] ${legacy} is deprecated; use ${name}.`);
    }
    return env[legacy];
  };
  if (command === 'build' && process.env.VITE_RUNE_TACTICS_ENVIRONMENT === undefined && process.env.ENVIRONMENT !== undefined && !warned.has('ENVIRONMENT')) {
    warned.add('ENVIRONMENT');
    console.warn('[env] ENVIRONMENT is deprecated; use VITE_RUNE_TACTICS_ENVIRONMENT.');
  }
  const environment = command === 'build'
    ? process.env.VITE_RUNE_TACTICS_ENVIRONMENT ?? process.env.ENVIRONMENT ?? 'production'
    : value('VITE_RUNE_TACTICS_ENVIRONMENT', 'ENVIRONMENT');
  const disableHmr = process.env.RPG_FANTASY_MEDIEVAL_DISABLE_HMR ?? process.env.DISABLE_HMR;
  if (process.env.RPG_FANTASY_MEDIEVAL_DISABLE_HMR === undefined && process.env.DISABLE_HMR !== undefined && !warned.has('DISABLE_HMR')) {
    warned.add('DISABLE_HMR');
    console.warn('[env] DISABLE_HMR is deprecated; use RPG_FANTASY_MEDIEVAL_DISABLE_HMR.');
  }
  return {
    root: web,
    base: '/',
    envPrefix: [],
    plugins: [gameAssets(), react(), tailwindcss()],
    server: { hmr: disableHmr !== 'true', watch: disableHmr === 'true' ? null : {} },
    define: {
      'import.meta.env.VITE_RUNE_TACTICS_ENVIRONMENT': JSON.stringify(environment),
      'import.meta.env.VITE_RUNE_TACTICS_PVP_SERVER_URL': JSON.stringify(value('VITE_RUNE_TACTICS_PVP_SERVER_URL', 'VITE_PVP_SERVER_URL')),
    },
    build: {
      outDir: resolve('dist'),
      emptyOutDir: true,
      rollupOptions: { input: [resolve(web, 'index.html'), ...games.map(({ slug }) => resolve(web, slug, 'index.html'))] },
    },
  };
});
