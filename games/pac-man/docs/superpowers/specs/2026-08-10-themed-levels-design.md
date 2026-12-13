# Themed levels (seasons + holidays), from level 5 onward — design

## Problem

Every level reuses the same maze (`DEFAULT_MAZE`) and the same fixed
`PALETTE`. From level 5 onward, each level should instead take on a themed
identity — the four seasons plus three holidays — cycling through them
indefinitely, so long play sessions keep feeling fresh instead of repeating
the same blue maze forever.

## Scope (confirmed during brainstorming)

- **Visual + maze silhouette**, not new gameplay mechanics. No new pellet
  types, no per-theme rule changes (speed, scoring, ghost behavior are
  untouched). This was chosen over a "rules per theme" option specifically
  to avoid ballooning scope.
- Player and ghost colors **stay classic** in every theme — only the
  *environment* (walls, floor, background/fog, pellet color) changes, so
  "who is who" during a chase never gets harder to read.
- One simple decorative particle effect per theme (e.g. falling snow,
  rising confetti) — a single generic, data-driven component, not 7
  hand-written effects.
- The theme name shows on the "READY!" screen when the level has one.

## Theme cycle

Levels 1–4 stay exactly as today: classic maze, classic palette, no
particles, no theme name on the HUD. From level 5, each level maps to one
of 7 themes, one theme per level, in a fixed order, repeating in a cycle of
7 (level 12 = Spring again, level 13 = Summer again, ...):

| Level (mod 7, from 5) | Theme | Environment palette | Particle effect |
|---|---|---|---|
| 5, 12, 19... | Spring | pastel green / pink | petals falling slowly, slight side-sway |
| 6, 13, 20... | Summer | orange / turquoise | golden dust rising (fireflies) |
| 7, 14, 21... | Autumn | burnt orange / brown | leaves falling with sway |
| 8, 15, 22... | Winter | ice blue / white | snow falling straight |
| 9, 16, 23... | Christmas | dark green / red | snow falling (denser) |
| 10, 17, 24... | New Year | black / gold | gold confetti/sparks rising |
| 11, 18, 25... | Easter | pastel lilac / yellow | pastel bubbles rising |

Theme names are in English (`Spring`, `Christmas`, `New Year`...),
consistent with the rest of the project — confirmed during spec review: the
whole codebase and UI stay in English regardless of the language used to
discuss the work.

## Themed maze layouts

Every themed maze keeps **exactly** the classic maze's contract:

- 19×20 dimensions.
- The same player spawn cell, the same 4 ghost spawn cells, the same 4
  tunnel cells (rows 4 and 10, both edges) as `DEFAULT_MAZE`.
- Full connectivity: every pellet and every ghost spawn reachable from the
  player spawn.

Only the internal corridors — mainly the maze's four "corners" — are
reorganized per theme to suggest a silhouette (a snowflake lattice for
Winter, a tree shape for Christmas, egg-like arches for Easter, star rays
for New Year, etc.). This is what lets every other system (`MovementSystem`,
`GhostDecisionSystem`, tunnel wrap, HUD) keep working completely unchanged —
they only ever see "a `Maze` with walls, floor, pellets, tunnels", never a
theme.

A themed layout is authored the same way `DEFAULT_MAZE` is: a `readonly
string[]` using the existing legend (`#`, `T`, `.`, `o`, `P`, `G`, space),
stored in `src/game/data/themes.ts`. `P`/`G`/`T` symbols in every themed
layout must land on the exact same coordinates as in `DEFAULT_MAZE` — this
is a data-authoring rule, enforced two ways: a loud runtime error if broken
(see `MazeParser.parseThemeTiles` below) and a dedicated automated test
that checks all 8 layouts (classic + 7 themes) for correct dimensions,
correct spawn/tunnel placement, and full connectivity via a flood fill from
the player spawn.

Drawing the actual 7 silhouettes is implementation work for the plan, not
part of this design doc.

## Data model — `src/game/data/themes.ts`

```ts
export type ThemeId = 'spring' | 'summer' | 'autumn' | 'winter'
  | 'christmas' | 'new-year' | 'easter';

export interface EnvironmentPalette {
  readonly background: number;
  readonly floor: number;
  readonly wall: number;
  readonly wallEmissive: number;
  readonly pellet: number;
  readonly pelletEmissive: number;
  readonly powerPellet: number;
}

export interface ThemeParticleConfig {
  readonly color: number;
  readonly count: number;
  readonly size: number;
  /** Tiles per second drift; negative y falls, positive y rises. */
  readonly velocity: { readonly x: number; readonly y: number; readonly z: number };
  /** Fraction of `velocity` added/subtracted per-particle at random, for a natural look. */
  readonly velocityJitter: number;
}

export interface ThemeDefinition {
  readonly id: ThemeId;
  readonly displayName: string;
  readonly maze: readonly string[];
  readonly environment: EnvironmentPalette;
  readonly particles: ThemeParticleConfig;
}

export const THEME_ORDER: readonly ThemeId[] = [
  'spring', 'summer', 'autumn', 'winter', 'christmas', 'new-year', 'easter',
];

export const THEMES: Readonly<Record<ThemeId, ThemeDefinition>> = { /* ... */ };

/** null for levels 1-4 (classic). */
export function themeForLevel(level: number): ThemeDefinition | null {
  if (level < 5) return null;
  return THEMES[THEME_ORDER[(level - 5) % THEME_ORDER.length]!];
}
```

`palette.ts`'s current `PALETTE` splits along the line that already exists
today: the environment keys (`background`, `floor`, `wall`, `wallEmissive`,
`pellet`, `pelletEmissive`, `powerPellet`) become the classic-level
`EnvironmentPalette` (exported as e.g. `CLASSIC_ENVIRONMENT`); the character
keys (`player`, `playerEmissive`, `eyeWhite`, `pupil`, `frightened`,
`frightenedFlash`) and `GHOST_COLORS` are untouched and keep being imported
directly by `PlayerModel`/`GhostModel`, since those never vary by theme.

## `Maze` — swapping the layout in place

Every system (`MovementSystem`, `PelletSystem`, `GhostAi`,
`GhostDecisionSystem`) holds a direct reference to the single `Maze`
instance created at boot — confirmed by reading each constructor. So a
level's layout change must **mutate that instance**, not replace it.

`Maze` already separates `initialTiles` (the pristine layout) from `tiles`
(the live, mutable grid `reset()` restores from). Today `initialTiles` is
fixed forever at construction. This design makes it swappable:

```ts
// Maze.ts
private initialTiles: readonly (readonly Tile[])[]; // drop `readonly` on the field

/** Swaps the base layout (e.g. for a themed level) and resets onto it. */
applyThemeLayout(tiles: readonly (readonly Tile[])[]): void {
  this.initialTiles = tiles.map((row) => [...row]);
  this.reset();
}
```

`width`, `height`, `playerSpawn`, and `ghostSpawns` stay untouched — every
layout shares them by construction, so nothing downstream that reads those
(camera framing, `GhostTargetStrategy`'s scatter corners, `GameState`'s
entity spawns) needs to change.

## `MazeParser` — parsing a themed layout against the live maze

`MazeParser.parse()` today does symbol-switching *and* collects spawns into
a brand-new `Maze`. The new path needs the same symbol-switching but must
validate against an *existing* `Maze`'s spawns instead of collecting them
fresh — an authoring mistake (a theme's `P` one cell off) should fail loudly
in dev rather than silently moving the player's spawn.

```ts
// MazeParser.ts
static parseThemeTiles(rows: readonly string[], maze: Maze): Tile[][] {
  // Same per-symbol switch as parse(). Additionally:
  // - throws if rows.length !== maze.height or any row's length !== maze.width
  // - throws if the parsed P coordinate !== maze.playerSpawn
  // - throws if the parsed G coordinates (in encounter order) !== maze.ghostSpawns
  // Returns the tile grid only (P/G cells become Tile.Floor, same as parse()).
}
```

The shared per-symbol logic is factored out of `parse()` so both paths use
one switch statement.

## `GameState` — selecting and applying the level's layout

`applyLevelRules()` already runs unconditionally after every `maze.reset()`
in both `startNewGame()` and `startNextLevel()`, and already unconditionally
re-derives tunnel state from `this.level` — the same pattern extends
naturally to the layout:

```ts
private applyLevelRules(): void {
  const theme = themeForLevel(this.level);
  const layoutRows = theme ? theme.maze : DEFAULT_MAZE;
  this.maze.applyThemeLayout(MazeParser.parseThemeTiles(layoutRows, this.maze));

  if (this.level >= 2) {
    this.maze.downgradePowerPellet(/* ... */);
  }
  this.maze.setTunnelsOpen(this.level >= GAME_CONFIG.tunnelsUnlockLevel);
}
```

Since `applyThemeLayout` already calls `reset()` internally, the standalone
`this.maze.reset()` calls at the top of `startNewGame()`/`startNextLevel()`
are removed — `applyLevelRules()` becomes the single place that puts the
maze in the correct state for `this.level`, matching the tunnel flag's
existing "always reapply, never conditionally skip" shape. This is also
what makes starting a new game correctly fall back from a themed layout
(reached in the previous game) to the classic one at level 1.

`GameState` exposes the current theme as a derived getter (no new stored
field — `level` is already the single source of truth):

```ts
get theme(): ThemeDefinition | null {
  return themeForLevel(this.level);
}
```

## Rendering — `SceneRenderer`, `MazeView`, particles

**Why `MazeView` must be rebuilt, not just re-synced:** `MazeView` bakes
wall/pellet instance *counts* at construction time from the maze it's given
(`InstancedMesh` sizes are fixed). Today that's safe because the layout
never changes shape across a level transition. With themed layouts of
different corridor shapes, the counts and positions differ per theme, so
the existing `restoreAllCollectibles()` (which only repaints instances
already sized at construction) is no longer sufficient.

`SceneRenderer` gains a `syncLevel()` method, replacing the current
`restoreAllCollectibles()` call sites (`startNextLevel`'s phase transition
and `confirm()`'s new-game path in `Game.ts`) one-for-one:

```ts
syncLevel(): void {
  const environment = this.state.theme?.environment ?? CLASSIC_ENVIRONMENT;

  this.mazeView.dispose();
  this.scene.remove(this.mazeView.object);
  this.mazeView = new MazeView(this.bin, this.state.maze, environment);
  this.scene.add(this.mazeView.object);
  // `createWalls()` always seeds tunnel gates closed; construction alone
  // doesn't know this level's actual tunnel state.
  this.mazeView.setTunnelGatesOpen(this.state.maze.tunnelsOpen);

  (this.scene.background as THREE.Color).set(environment.background);
  (this.scene.fog as THREE.Fog).color.set(environment.background);

  this.themeParticles?.dispose();
  this.themeParticles = this.state.theme
    ? new ThemeParticles(this.bin, this.state.maze, this.state.theme.particles)
    : null;
  if (this.themeParticles) this.scene.add(this.themeParticles.object);
}
```

`this.mazeView` changes from `readonly` to a plain mutable field.
`MazeView`'s constructor takes the environment palette as a parameter
instead of importing the global `PALETTE` for wall/floor/pellet colors
(`createFloor`, `createWalls`, `createPellets`, `createPowerPellets` all
read from it); the constructor call at `SceneRenderer` construction time
passes `CLASSIC_ENVIRONMENT` (level 1 is always classic).

`render()` calls `this.themeParticles?.update(deltaSeconds)` alongside the
existing `this.mazeView.update(deltaSeconds)`.

## `ThemeParticles` — one generic component

A small `THREE.Points` cloud, positioned within the maze's bounding volume
plus a margin, parametrized entirely by `ThemeParticleConfig`:

- `count` particles at random positions within a box spanning the maze's
  width/depth and a fixed height band above it.
- Each frame, every particle's position advances by `velocity *
  deltaSeconds`, with each particle's velocity nudged by a fixed random
  jitter factor picked once at spawn (not re-randomized every frame, so
  motion stays smooth).
- When a particle drifts outside the maze's vertical bounds (below the
  floor for falling effects, above the height band for rising ones), it
  wraps back to the opposite bound at a random horizontal position — the
  same "leave one edge, reappear at the other" idea already used for the
  tunnel wrap, reused here for a continuously-recycling particle field
  instead of a one-shot pool.

One `ThemeParticles` instance per active theme; `null` for classic levels
(1–4), matching "no particles" for the untouched classic look.

## HUD — theme name on "READY!"

`Hud`'s `Overlay` interface gains an optional third line:

```ts
interface Overlay {
  readonly title: string;
  readonly theme?: string;
  readonly hint: string;
}
```

`Hud.overlayFor()` sets `theme: state.theme?.displayName` only for the
`'ready'` phase; every other phase (`paused`, `level-complete`,
`game-over`) leaves it `undefined`. A new `<p class="overlay-theme"
data-overlay-theme>` element renders between the title and hint, hidden
(`hidden` attribute) when `theme` is absent — so classic levels 1–4 show
exactly the same "READY!" screen as today.

## Out of scope

No per-theme gameplay rules (speed, scoring, ghost behavior). No per-theme
player/ghost recoloring. No more than one decorative particle effect per
theme. No new tunnel positions or counts — every themed layout reuses the
classic tunnel cells exactly. No sound/music (out of scope for the whole
project so far, not just this feature).

## Testing

- `themes.ts`: a single parametrized test over all 8 layouts (classic + 7
  themes) — correct dimensions, `P` at the classic player spawn, `G`s at
  the classic ghost spawns (as a set), `T`s at the classic tunnel cells (as
  a set), and full connectivity (flood fill from the player spawn reaches
  every pellet and every ghost spawn).
- `MazeParser.parseThemeTiles`: throws on dimension mismatch, on a
  misplaced `P`, and on a misplaced `G`.
- `Maze.applyThemeLayout`: swapping layouts changes `getTile` results
  accordingly and restores full collectibles (same as `reset()`, since it
  calls through).
- `GameState.applyLevelRules`: `theme` is `null` for levels 1–4, cycles
  correctly through the 7 themes from level 5 (including the level 12 →
  Spring wraparound), and falls back to classic on `startNewGame()` after
  having reached a themed level.
- `Hud`: the "READY!" overlay includes the theme's `displayName` from level
  5 onward and omits it for levels 1–4.
- `SceneRenderer`/`MazeView`/`ThemeParticles`: same category as the
  side-tunnels feature's Task 7 — no dedicated unit spec (needs a WebGL
  context), verified instead by typecheck + full suite + manual in-browser
  verification (existing project pattern).
