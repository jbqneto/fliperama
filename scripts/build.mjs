// Builds every game under games/<slug> into dist/<slug> (served at /<slug>/)
// and the launcher page into dist/. Vercel runs this via vercel.json.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const games = JSON.parse(readFileSync(join(root, 'games.json'), 'utf8'));

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

if (process.env.VITE_RUNE_TACTICS_ENVIRONMENT === undefined && process.env.ENVIRONMENT !== undefined) {
  console.warn('[env] ENVIRONMENT is deprecated; use VITE_RUNE_TACTICS_ENVIRONMENT.');
}

for (const game of games) {
  const dir = join(root, 'games', game.slug);
  const out = join(dist, game.slug);
  console.log(`\n== ${game.slug}`);
  // shortcut: installs with npm ci on every build, no cache, upgrade to a shared cache if builds get slow
  // rpg-fantasy-medieval ships only bun.lock (no npm lockfile) and has an esbuild peer conflict under npm 7+;
  // --legacy-peer-deps is the workaround. shortcut: fix the peer range upstream and drop this flag
  const hasNpmLock = existsSync(join(dir, 'package-lock.json'));
  const installArgs = hasNpmLock ? ['ci', '--no-audit', '--no-fund'] : ['install', '--no-audit', '--no-fund', '--legacy-peer-deps'];
  execFileSync('npm', installArgs, { cwd: dir, stdio: 'inherit' });
  // Public builds are production unless ENVIRONMENT is set explicitly. Vite lets process env beat a local .env,
  // so a dev machine's ENVIRONMENT=development in .env cannot leak dev-only UI (Map Viewer) into the site.
  execFileSync(
    'npm',
    ['run', 'build', '--', `--base=/${game.slug}/`, `--outDir=${out}`, '--emptyOutDir'],
    { cwd: dir, stdio: 'inherit', env: { ...process.env, VITE_RUNE_TACTICS_ENVIRONMENT: process.env.VITE_RUNE_TACTICS_ENVIRONMENT ?? process.env.ENVIRONMENT ?? 'production' } },
  );
  if (!existsSync(join(out, 'index.html'))) {
    throw new Error(`${game.slug}: build did not produce index.html`);
  }
}

cpSync(join(root, 'site'), dist, { recursive: true });
cpSync(join(root, 'games.json'), join(dist, 'games.json'));
console.log(`\nOK: ${games.length} jogos em dist/`);
