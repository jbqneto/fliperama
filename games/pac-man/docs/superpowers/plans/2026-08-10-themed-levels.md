# Themed Levels (Seasons + Holidays) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From level 5 onward, each level takes on one of 7 themes (the four
seasons plus Christmas, New Year, Easter), cycling indefinitely — a
different environment palette, a lightly reshaped maze, one decorative
particle effect, and a HUD name per theme — while levels 1–4 and all
gameplay rules stay exactly as they are today.

**Architecture:** A new `src/game/data/themes.ts` module owns theme data
(id, display name, maze layout, environment palette, particle config) and
`themeForLevel()`. `Maze` gains `applyThemeLayout()` to swap its tile grid
in place (every system already holds a live reference to the one `Maze`
instance, so the layout must mutate it, not replace it). `GameState`
already re-derives per-level rules unconditionally on every level
transition (see `tunnelsUnlockLevel`); this plan extends that same
"always reapply, never conditionally skip" method to also pick and apply
the level's maze layout. On the rendering side, `MazeView`'s instanced
mesh sizes are baked at construction time, so a level transition that may
change the maze's wall/pellet layout must rebuild `MazeView` from scratch
(not just re-sync it) — `SceneRenderer` gains a `syncLevel()` method that
does this, recolors the background/fog, and swaps a new generic
`ThemeParticles` component in.

**Tech Stack:** TypeScript, Vitest, three.js. Every themed maze layout is
derived from `DEFAULT_MAZE` by *opening* (never adding) interior wall
cells — since the classic maze is already fully connected, opening a wall
can only add reachability, never remove it, so every generated layout is
provably connected without needing a solver. A dedicated automated test
still checks this for real, as a regression guard.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-10-themed-levels-design.md` — read
  it before starting if anything below is ambiguous.
- All code, identifiers, UI copy, and docs stay in **English**, even though
  this feature was discussed in Portuguese — confirmed during spec review.
- Levels 1–4 always use the classic maze, the classic palette, and no
  particles. Themes apply from level 5 onward, cycling through the 7
  themes in `THEME_ORDER` in a fixed 7-level cycle (level 12 = the first
  theme again).
- Every themed maze keeps the exact same 19×20 dimensions, player spawn,
  4 ghost spawns, and 4 tunnel cells as `DEFAULT_MAZE`. Only interior wall
  cells may differ, and only by opening them — never by adding new ones.
- Player and ghost colors never vary by theme — only the environment
  palette (walls, floor, background/fog, pellets) does.
- One particle effect per theme, through a single generic, data-driven
  component — no per-theme one-off effects.
- No new gameplay rules, no per-theme speed/scoring changes, no per-theme
  tunnel positions.

---

### Task 1: Theme data — `src/game/data/themes.ts`

**Files:**
- Create: `src/game/data/themes.ts`
- Test: `src/game/data/themes.spec.ts`

**Interfaces:**
- Produces: `ThemeId`, `EnvironmentPalette`, `ThemeParticleConfig`,
  `ThemeDefinition`, `THEME_ORDER: readonly ThemeId[]`,
  `THEMES: Readonly<Record<ThemeId, ThemeDefinition>>`,
  `themeForLevel(level: number): ThemeDefinition | null`.

- [ ] **Step 1: Write the failing tests**

Create `src/game/data/themes.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { tileKey } from '../core/GridPosition';
import type { GridPosition } from '../core/GridPosition';
import { DEFAULT_MAZE } from './maze';
import { THEME_ORDER, THEMES, themeForLevel } from './themes';
import { MazeParser } from '../world/MazeParser';
import type { Maze } from '../world/Maze';
import { Tile } from '../world/Tile';

const NEIGHBOR_OFFSETS: readonly GridPosition[] = [
  { col: 1, row: 0 }, { col: -1, row: 0 }, { col: 0, row: 1 }, { col: 0, row: -1 },
];

function reachableFromSpawn(maze: Maze): Set<string> {
  const visited = new Set<string>([tileKey(maze.playerSpawn)]);
  const queue: GridPosition[] = [maze.playerSpawn];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const offset of NEIGHBOR_OFFSETS) {
      const next = { col: current.col + offset.col, row: current.row + offset.row };
      const key = tileKey(next);
      if (visited.has(key)) continue;
      // 'ghost' never treats a tunnel as open, so this checks connectivity
      // through ordinary corridors alone, never relying on the wrap.
      if (!maze.isWalkable(next.col, next.row, 'ghost')) continue;
      visited.add(key);
      queue.push(next);
    }
  }

  return visited;
}

function everyPelletAndSpawnReachable(maze: Maze): boolean {
  const visited = reachableFromSpawn(maze);

  for (let row = 0; row < maze.height; row += 1) {
    for (let col = 0; col < maze.width; col += 1) {
      const tile = maze.getTile(col, row);
      if (
        (tile === Tile.Pellet || tile === Tile.PowerPellet)
        && !visited.has(tileKey({ col, row }))
      ) {
        return false;
      }
    }
  }

  return maze.ghostSpawns.every((spawn) => visited.has(tileKey(spawn)));
}

describe('themeForLevel', () => {
  it('has no theme for levels 1-4', () => {
    expect(themeForLevel(1)).toBeNull();
    expect(themeForLevel(4)).toBeNull();
  });

  it('maps levels 5-11 to the 7 themes in order', () => {
    THEME_ORDER.forEach((id, index) => {
      expect(themeForLevel(5 + index)?.id).toBe(id);
    });
  });

  it('repeats the 7-theme cycle from level 12 onward', () => {
    expect(themeForLevel(12)?.id).toBe(THEME_ORDER[0]);
    expect(themeForLevel(18)?.id).toBe(THEME_ORDER[6]);
    expect(themeForLevel(19)?.id).toBe(THEME_ORDER[0]);
  });
});

describe('theme maze layouts', () => {
  const classic = MazeParser.parse(DEFAULT_MAZE);
  const layouts = [
    { name: 'classic', rows: DEFAULT_MAZE },
    ...THEME_ORDER.map((id) => ({ name: id, rows: THEMES[id].maze })),
  ];

  it.each(layouts)('$name matches the classic contract and stays fully connected', ({ rows }) => {
    const maze = MazeParser.parse(rows);

    expect(maze.width).toBe(classic.width);
    expect(maze.height).toBe(classic.height);
    expect(maze.playerSpawn).toEqual(classic.playerSpawn);
    expect(maze.ghostSpawns).toEqual(classic.ghostSpawns);
    expect(maze.getTile(0, 4)).toBe(Tile.Tunnel);
    expect(maze.getTile(18, 4)).toBe(Tile.Tunnel);
    expect(maze.getTile(0, 10)).toBe(Tile.Tunnel);
    expect(maze.getTile(18, 10)).toBe(Tile.Tunnel);
    expect(everyPelletAndSpawnReachable(maze)).toBe(true);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- themes`
Expected: FAIL — `./themes` does not exist yet.

- [ ] **Step 3: Create `src/game/data/themes.ts`**

```ts
import type { GridPosition } from '../core/GridPosition';
import { DEFAULT_MAZE } from './maze';

export type ThemeId =
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'christmas'
  | 'new-year'
  | 'easter';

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
  /** Fraction of `velocity` randomized per-particle, for a natural look. */
  readonly velocityJitter: number;
}

export interface ThemeDefinition {
  readonly id: ThemeId;
  readonly displayName: string;
  readonly maze: readonly string[];
  readonly environment: EnvironmentPalette;
  readonly particles: ThemeParticleConfig;
}

/**
 * Opens (`#` -> floor) a handful of interior wall cells in the classic maze
 * to sketch a per-theme accent in its four corners. Opening a wall cell can
 * only add reachability, never remove it, so the result stays fully
 * connected as long as `DEFAULT_MAZE` is (it is — the game already ships
 * with it). Dimensions and every spawn/tunnel position are untouched
 * because this only ever rewrites cells it finds equal to `'#'`.
 */
function withOpenedCells(cells: readonly GridPosition[]): readonly string[] {
  const rows = DEFAULT_MAZE.map((row) => [...row]);

  for (const { col, row } of cells) {
    const current = rows[row]?.[col];
    if (current !== '#') {
      throw new Error(`Expected a wall at (${col}, ${row}) to open, found "${current}".`);
    }
    rows[row]![col] = ' ';
  }

  return rows.map((row) => row.join(''));
}

export const THEME_ORDER: readonly ThemeId[] = [
  'spring', 'summer', 'autumn', 'winter', 'christmas', 'new-year', 'easter',
];

export const THEMES: Readonly<Record<ThemeId, ThemeDefinition>> = {
  spring: {
    id: 'spring',
    displayName: 'Spring',
    maze: withOpenedCells([
      { col: 3, row: 2 }, { col: 15, row: 2 },
      { col: 3, row: 13 }, { col: 15, row: 13 },
    ]),
    environment: {
      background: 0x0c1408,
      floor: 0x10230f,
      wall: 0x3fae52,
      wallEmissive: 0x1c6b2c,
      pellet: 0xffd7ec,
      pelletEmissive: 0xff8fc7,
      powerPellet: 0xfff0f8,
    },
    particles: {
      color: 0xffc2e6,
      count: 90,
      size: 0.09,
      velocity: { x: 0.3, y: -0.6, z: 0 },
      velocityJitter: 0.4,
    },
  },
  summer: {
    id: 'summer',
    displayName: 'Summer',
    maze: withOpenedCells([
      { col: 2, row: 2 }, { col: 4, row: 2 }, { col: 14, row: 2 }, { col: 16, row: 2 },
      { col: 2, row: 13 }, { col: 4, row: 13 }, { col: 14, row: 13 }, { col: 16, row: 13 },
    ]),
    environment: {
      background: 0x0c1015,
      floor: 0x0f1c22,
      wall: 0xff8a1e,
      wallEmissive: 0x9c4b00,
      pellet: 0x6df0e8,
      pelletEmissive: 0x1fc2c9,
      powerPellet: 0xe6fffb,
    },
    particles: {
      color: 0xffd27a,
      count: 70,
      size: 0.07,
      velocity: { x: 0.1, y: 0.5, z: 0.1 },
      velocityJitter: 0.6,
    },
  },
  autumn: {
    id: 'autumn',
    displayName: 'Autumn',
    maze: withOpenedCells([
      { col: 2, row: 2 }, { col: 3, row: 2 }, { col: 15, row: 2 }, { col: 16, row: 2 },
      { col: 3, row: 13 }, { col: 4, row: 13 }, { col: 14, row: 13 }, { col: 15, row: 13 },
    ]),
    environment: {
      background: 0x120c08,
      floor: 0x1d130a,
      wall: 0xb5511c,
      wallEmissive: 0x6b2a08,
      pellet: 0xffcf7a,
      pelletEmissive: 0xff9f2e,
      powerPellet: 0xfff0d6,
    },
    particles: {
      color: 0xd97a2e,
      count: 80,
      size: 0.1,
      velocity: { x: 0.4, y: -0.45, z: 0.1 },
      velocityJitter: 0.7,
    },
  },
  winter: {
    id: 'winter',
    displayName: 'Winter',
    maze: withOpenedCells([
      { col: 2, row: 2 }, { col: 3, row: 2 }, { col: 4, row: 2 },
      { col: 14, row: 2 }, { col: 15, row: 2 }, { col: 16, row: 2 },
      { col: 2, row: 13 }, { col: 3, row: 13 }, { col: 4, row: 13 },
      { col: 14, row: 13 }, { col: 15, row: 13 }, { col: 16, row: 13 },
    ]),
    environment: {
      background: 0x0a0e14,
      floor: 0x101823,
      wall: 0x8fd6ff,
      wallEmissive: 0x3f7fa8,
      pellet: 0xeaf7ff,
      pelletEmissive: 0xbfe6ff,
      powerPellet: 0xffffff,
    },
    particles: {
      color: 0xffffff,
      count: 110,
      size: 0.06,
      velocity: { x: 0, y: -0.7, z: 0 },
      velocityJitter: 0.2,
    },
  },
  christmas: {
    id: 'christmas',
    displayName: 'Christmas',
    maze: withOpenedCells([
      { col: 3, row: 2 }, { col: 15, row: 2 },
    ]),
    environment: {
      background: 0x070f08,
      floor: 0x0a1a0c,
      wall: 0x1f8a3d,
      wallEmissive: 0x0d4a1e,
      pellet: 0xff5a4d,
      pelletEmissive: 0xd4231a,
      powerPellet: 0xfff0ee,
    },
    particles: {
      color: 0xffffff,
      count: 130,
      size: 0.06,
      velocity: { x: 0, y: -0.7, z: 0 },
      velocityJitter: 0.25,
    },
  },
  'new-year': {
    id: 'new-year',
    displayName: 'New Year',
    maze: withOpenedCells([
      { col: 2, row: 2 }, { col: 4, row: 2 }, { col: 14, row: 2 }, { col: 16, row: 2 },
      { col: 3, row: 13 }, { col: 15, row: 13 },
    ]),
    environment: {
      background: 0x05050a,
      floor: 0x0a0a12,
      wall: 0x1a1a24,
      wallEmissive: 0x2a2a3a,
      pellet: 0xffd76a,
      pelletEmissive: 0xffb020,
      powerPellet: 0xfff4d6,
    },
    particles: {
      color: 0xffd76a,
      count: 100,
      size: 0.08,
      velocity: { x: 0.2, y: 0.8, z: 0.2 },
      velocityJitter: 0.8,
    },
  },
  easter: {
    id: 'easter',
    displayName: 'Easter',
    maze: withOpenedCells([
      { col: 3, row: 2 }, { col: 15, row: 2 },
      { col: 2, row: 13 }, { col: 4, row: 13 }, { col: 14, row: 13 }, { col: 16, row: 13 },
    ]),
    environment: {
      background: 0x110c16,
      floor: 0x1a1220,
      wall: 0xc79bff,
      wallEmissive: 0x6f3fb0,
      pellet: 0xfff6a3,
      pelletEmissive: 0xffe066,
      powerPellet: 0xfffbe0,
    },
    particles: {
      color: 0xd7c1ff,
      count: 80,
      size: 0.09,
      velocity: { x: 0.15, y: 0.4, z: 0.15 },
      velocityJitter: 0.5,
    },
  },
};

/** null for levels 1-4 (classic). Cycles through THEME_ORDER from level 5. */
export function themeForLevel(level: number): ThemeDefinition | null {
  if (level < 5) return null;
  return THEMES[THEME_ORDER[(level - 5) % THEME_ORDER.length]!];
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- themes`
Expected: PASS (11 tests: 3 for `themeForLevel`, 8 for the parametrized
layout check — classic + 7 themes).

- [ ] **Step 5: Commit**

```bash
git add src/game/data/themes.ts src/game/data/themes.spec.ts
git commit -m "Add theme data model: 7 seasonal/holiday themes, level cycling"
```

---

### Task 2: `Maze.applyThemeLayout` — swap the layout in place

**Files:**
- Modify: `src/game/world/Maze.ts:20` (drop `readonly` on `initialTiles`),
  add a new method after `reset()`
- Test: `src/game/world/Maze.spec.ts` (new file)

**Interfaces:**
- Consumes: nothing new.
- Produces: `Maze.applyThemeLayout(tiles: readonly (readonly Tile[])[]): void`.

- [ ] **Step 1: Write the failing test**

Create `src/game/world/Maze.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { MazeParser } from './MazeParser';
import { Tile } from './Tile';

describe('Maze.applyThemeLayout', () => {
  it('swaps the tile grid and resets collectibles onto it', () => {
    const maze = MazeParser.parse(['#####', '#P.G#', '#####']);
    expect(maze.getTile(2, 1)).toBe(Tile.Pellet);

    maze.applyThemeLayout([
      [Tile.Wall, Tile.Wall, Tile.Wall, Tile.Wall, Tile.Wall],
      [Tile.Wall, Tile.Floor, Tile.PowerPellet, Tile.Floor, Tile.Wall],
      [Tile.Wall, Tile.Wall, Tile.Wall, Tile.Wall, Tile.Wall],
    ]);

    expect(maze.getTile(2, 1)).toBe(Tile.PowerPellet);
    expect(maze.remainingCollectibles).toBe(1);
  });

  it('a later reset() restores the newly applied layout, not the original one', () => {
    const maze = MazeParser.parse(['#####', '#P.G#', '#####']);
    maze.applyThemeLayout([
      [Tile.Wall, Tile.Wall, Tile.Wall, Tile.Wall, Tile.Wall],
      [Tile.Wall, Tile.Floor, Tile.PowerPellet, Tile.Floor, Tile.Wall],
      [Tile.Wall, Tile.Wall, Tile.Wall, Tile.Wall, Tile.Wall],
    ]);
    maze.consumeCollectible(2, 1);
    expect(maze.remainingCollectibles).toBe(0);

    maze.reset();

    expect(maze.getTile(2, 1)).toBe(Tile.PowerPellet);
    expect(maze.remainingCollectibles).toBe(1);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- Maze.spec`
Expected: FAIL — `maze.applyThemeLayout is not a function`.

- [ ] **Step 3: Implement `applyThemeLayout`**

In `src/game/world/Maze.ts`, change line 20 from:

```ts
  private readonly initialTiles: readonly (readonly Tile[])[];
```

to:

```ts
  private initialTiles: readonly (readonly Tile[])[];
```

Then add this method directly after `reset()` (after line 48):

```ts
  /** Swaps the base layout (e.g. for a themed level) and resets onto it. */
  applyThemeLayout(tiles: readonly (readonly Tile[])[]): void {
    this.initialTiles = tiles.map((row) => [...row]);
    this.reset();
  }
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- Maze.spec`
Expected: PASS

- [ ] **Step 5: Run the full suite to check nothing else broke**

Run: `npm test`
Expected: PASS (all existing tests still green — this task only widens
`initialTiles`'s mutability and adds a new method, no existing behavior
changed)

- [ ] **Step 6: Commit**

```bash
git add src/game/world/Maze.ts src/game/world/Maze.spec.ts
git commit -m "Maze: add applyThemeLayout to swap the base tile grid in place"
```

---

### Task 3: `MazeParser.parseThemeTiles` — parse a themed layout against a live maze

**Files:**
- Modify: `src/game/world/MazeParser.ts` (full rewrite — factors the
  existing symbol-parsing loop into a shared private helper)
- Test: `src/game/world/MazeParser.spec.ts`

**Interfaces:**
- Consumes: `Maze` (from Task 2, unchanged public shape).
- Produces: `MazeParser.parseThemeTiles(rows: readonly string[], maze: Maze): Tile[][]`.
  `MazeParser.parse()` keeps its existing signature and behavior exactly.

- [ ] **Step 1: Write the failing tests**

Add to `src/game/world/MazeParser.spec.ts`, inside the existing
`describe('MazeParser', ...)` block, after the current tests:

```ts
  it('parses a themed layout that matches the base maze exactly', () => {
    const base = MazeParser.parse(['#####', '#P.G#', '#####']);
    const tiles = MazeParser.parseThemeTiles(['#####', '#P G#', '#####'], base);

    expect(tiles[1]![2]).toBe(Tile.Floor);
  });

  it('rejects a themed layout with the wrong dimensions', () => {
    const base = MazeParser.parse(['#####', '#P.G#', '#####']);

    expect(() => MazeParser.parseThemeTiles(['####', '#PG#', '####'], base))
      .toThrow(/must be/i);
  });

  it('rejects a themed layout with the player spawn moved', () => {
    const base = MazeParser.parse(['#####', '#P.G#', '#####']);

    expect(() => MazeParser.parseThemeTiles(['#####', 'P..G#', '#####'], base))
      .toThrow(/player spawn/i);
  });

  it('rejects a themed layout with a ghost spawn moved', () => {
    const base = MazeParser.parse(['#####', '#P.G#', '#####']);

    expect(() => MazeParser.parseThemeTiles(['#####', '#P.#G', '#####'], base))
      .toThrow(/ghost spawn/i);
  });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- MazeParser`
Expected: FAIL — `MazeParser.parseThemeTiles is not a function`.

- [ ] **Step 3: Rewrite `MazeParser.ts`**

Replace the full contents of `src/game/world/MazeParser.ts` with:

```ts
import type { GridPosition } from '../core/GridPosition';
import { Maze, type MazeDefinition } from './Maze';
import { Tile } from './Tile';

interface ParsedGrid {
  readonly tiles: Tile[][];
  readonly playerSpawn: GridPosition;
  readonly ghostSpawns: GridPosition[];
}

export class MazeParser {
  static parse(rows: readonly string[]): Maze {
    const { tiles, playerSpawn, ghostSpawns } = MazeParser.parseGrid(rows);

    const definition: MazeDefinition = {
      width: rows[0]!.length,
      height: rows.length,
      tiles,
      playerSpawn,
      ghostSpawns,
    };

    return new Maze(definition);
  }

  /**
   * Parses a themed layout against an already-built `Maze`, requiring its
   * dimensions and every spawn to land exactly where `maze` already has
   * them — an authoring mistake (a theme's `P` one cell off) fails loudly
   * here instead of silently moving the player's spawn.
   */
  static parseThemeTiles(rows: readonly string[], maze: Maze): Tile[][] {
    const { tiles, playerSpawn, ghostSpawns } = MazeParser.parseGrid(rows);

    if (rows.length !== maze.height || rows[0]?.length !== maze.width) {
      throw new Error(
        `Theme layout must be ${maze.width}x${maze.height}, got `
        + `${rows[0]?.length ?? 0}x${rows.length}.`,
      );
    }
    if (playerSpawn.col !== maze.playerSpawn.col || playerSpawn.row !== maze.playerSpawn.row) {
      throw new Error(
        `Theme layout's player spawn (${playerSpawn.col},${playerSpawn.row}) must match `
        + `the classic spawn (${maze.playerSpawn.col},${maze.playerSpawn.row}).`,
      );
    }
    if (
      ghostSpawns.length !== maze.ghostSpawns.length
      || ghostSpawns.some((spawn, i) => (
        spawn.col !== maze.ghostSpawns[i]!.col || spawn.row !== maze.ghostSpawns[i]!.row
      ))
    ) {
      throw new Error("Theme layout's ghost spawns must match the classic ghost spawns exactly.");
    }

    return tiles;
  }

  private static parseGrid(rows: readonly string[]): ParsedGrid {
    if (rows.length === 0) {
      throw new Error('Maze cannot be empty.');
    }

    const width = rows[0]!.length;
    if (width === 0) {
      throw new Error('Maze rows cannot be empty.');
    }

    const tiles: Tile[][] = [];
    const ghostSpawns: GridPosition[] = [];
    let playerSpawn: GridPosition | undefined;

    rows.forEach((sourceRow, row) => {
      if (sourceRow.length !== width) {
        throw new Error(
          `Maze must be rectangular. Row ${row} has width ${sourceRow.length}; expected ${width}.`,
        );
      }

      const parsedRow: Tile[] = [];

      [...sourceRow].forEach((symbol, col) => {
        switch (symbol) {
          case '#': parsedRow.push(Tile.Wall); break;
          case 'T': parsedRow.push(Tile.Tunnel); break;
          case '.': parsedRow.push(Tile.Pellet); break;
          case 'o': parsedRow.push(Tile.PowerPellet); break;
          case 'P':
            if (playerSpawn) {
              throw new Error('Maze must contain exactly one player spawn.');
            }
            playerSpawn = { col, row };
            parsedRow.push(Tile.Floor);
            break;
          case 'G':
            ghostSpawns.push({ col, row });
            parsedRow.push(Tile.Floor);
            break;
          case ' ':
            parsedRow.push(Tile.Floor);
            break;
          default:
            throw new Error(`Unsupported maze symbol "${symbol}" at ${col},${row}.`);
        }
      });

      tiles.push(parsedRow);
    });

    if (!playerSpawn) {
      throw new Error('Maze must contain a player spawn (P).');
    }

    return { tiles, playerSpawn, ghostSpawns };
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- MazeParser`
Expected: PASS (existing `parse()` tests still pass unchanged, plus the
4 new `parseThemeTiles` tests)

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/game/world/MazeParser.ts src/game/world/MazeParser.spec.ts
git commit -m "MazeParser: add parseThemeTiles, validated against a live maze"
```

---

### Task 4: `GameState` — select and apply the level's theme layout

**Files:**
- Modify: `src/game/GameState.ts:1-6` (imports), `:98-131`
  (`startNewGame`, `startNextLevel`, `applyLevelRules`)
- Test: `src/game/GameState.spec.ts`

**Interfaces:**
- Consumes: `themeForLevel` and `ThemeDefinition` (Task 1),
  `Maze.applyThemeLayout` (Task 2), `MazeParser.parseThemeTiles` (Task 3).
- Produces: `GameState.theme: ThemeDefinition | null` (getter).

**Note for later tasks:** `GameState`'s constructor now calls
`applyLevelRules()`, which calls `MazeParser.parseThemeTiles(DEFAULT_MAZE, this.maze)`
for level 1. That throws if `this.maze` isn't shaped like the classic
19×20 layout — so every `Maze` passed into `GameState` must come from
`MazeParser.parse(DEFAULT_MAZE)` (every current call site already does
this; grep `new GameState(` before adding a new one with a different
maze).

- [ ] **Step 1: Write the failing tests**

Add to `src/game/GameState.spec.ts`. First, update the imports at the top
of the file:

```ts
import { GAME_CONFIG, ghostSpeedForLevel } from './config/gameConfig';
import { Direction } from './core/Direction';
import { DEFAULT_MAZE, LEVEL_ONE_BONUS_POWER_PELLET } from './data/maze';
import { THEME_ORDER } from './data/themes';
import { GameState } from './GameState';
import { MazeParser } from './world/MazeParser';
import { Tile } from './world/Tile';
```

Then add these tests inside the existing `describe('GameState', ...)`
block, after the tunnel test at the end:

```ts
  it('has no theme for levels 1-4 and cycles through the 7 themes from level 5', () => {
    const state = createState();
    expect(state.theme).toBeNull();

    for (let level = 2; level <= 4; level += 1) {
      state.startNextLevel();
      expect(state.theme).toBeNull();
    }

    for (let i = 0; i < THEME_ORDER.length; i += 1) {
      state.startNextLevel();
      expect(state.theme?.id).toBe(THEME_ORDER[i]);
    }

    // Level 12: the cycle wraps back to the first theme.
    state.startNextLevel();
    expect(state.theme?.id).toBe(THEME_ORDER[0]);
  });

  it('applies a theme maze layout once the level reaches it, and reverts to classic on a new game', () => {
    const state = createState();
    while (state.theme?.id !== 'winter') {
      state.startNextLevel();
    }

    // Winter opens a wall cell the classic maze keeps closed.
    expect(state.maze.getTile(2, 2)).toBe(Tile.Floor);

    state.startNewGame();

    expect(state.theme).toBeNull();
    expect(state.maze.getTile(2, 2)).toBe(Tile.Wall);
  });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- GameState`
Expected: FAIL — `state.theme` is `undefined`, not a getter yet.

- [ ] **Step 3: Wire up theme selection in `GameState.ts`**

Change the import block at the top of `src/game/GameState.ts` (lines 1-6)
from:

```ts
import { GAME_CONFIG, ghostSpeedForLevel } from './config/gameConfig';
import { Direction } from './core/Direction';
import type { GhostPersonality, GhostState, PlayerState } from './core/Entity';
import { LEVEL_ONE_BONUS_POWER_PELLET } from './data/maze';
import type { Maze } from './world/Maze';
```

to:

```ts
import { GAME_CONFIG, ghostSpeedForLevel } from './config/gameConfig';
import { Direction } from './core/Direction';
import type { GhostPersonality, GhostState, PlayerState } from './core/Entity';
import { DEFAULT_MAZE, LEVEL_ONE_BONUS_POWER_PELLET } from './data/maze';
import { themeForLevel, type ThemeDefinition } from './data/themes';
import type { Maze } from './world/Maze';
import { MazeParser } from './world/MazeParser';
```

Then, inside the `GameState` class, add the getter right after the
`level = 1;` field:

```ts
  level = 1;

  get theme(): ThemeDefinition | null {
    return themeForLevel(this.level);
  }
```

Then replace `startNewGame()`, `startNextLevel()`, and `applyLevelRules()`
(currently lines 98-131) with:

```ts
  startNewGame(): void {
    this.score = 0;
    this.lives = GAME_CONFIG.startingLives;
    this.level = 1;
    this.applyLevelRules();
    this.resetEntities();
    this.enterPhase('ready');
  }

  startNextLevel(): void {
    this.level += 1;
    this.applyLevelRules();
    this.resetEntities();
    this.enterPhase('ready');
  }

  /**
   * Per-level maze tuning, applied on top of a freshly reset maze.
   *
   * Always reapplies the layout for `this.level` (classic for levels 1-4,
   * the matching theme from level 5) rather than conditionally skipping —
   * `applyThemeLayout` resets the maze as part of swapping tiles, so this
   * is also what re-closes tunnels and clears every themed layout back to
   * classic when a new game starts after reaching a themed level.
   *
   * Level 1 keeps a fifth power pellet as a training wheel; from level 2 it
   * drops back to an ordinary pellet, so the tile still has to be cleared.
   */
  private applyLevelRules(): void {
    const theme = themeForLevel(this.level);
    const layoutRows = theme ? theme.maze : DEFAULT_MAZE;
    this.maze.applyThemeLayout(MazeParser.parseThemeTiles(layoutRows, this.maze));

    if (this.level >= 2) {
      this.maze.downgradePowerPellet(
        LEVEL_ONE_BONUS_POWER_PELLET.col,
        LEVEL_ONE_BONUS_POWER_PELLET.row,
      );
    }

    this.maze.setTunnelsOpen(this.level >= GAME_CONFIG.tunnelsUnlockLevel);
  }
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- GameState`
Expected: PASS

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS — including `GhostAi.spec.ts`, which also constructs a
`GameState` from `MazeParser.parse(DEFAULT_MAZE)` and is unaffected.

- [ ] **Step 6: Commit**

```bash
git add src/game/GameState.ts src/game/GameState.spec.ts
git commit -m "GameState: select and apply the level's theme layout"
```

---

### Task 5: `palette.ts` split + `MazeView` takes the environment as a parameter

**Files:**
- Modify: `src/rendering/palette.ts` (full rewrite — short file)
- Modify: `src/rendering/models/MazeView.ts:1-9, 30, 53-159`
- Modify: `src/rendering/models/MazeView.spec.ts:1-16`

**Interfaces:**
- Consumes: `EnvironmentPalette` (Task 1).
- Produces: `CLASSIC_ENVIRONMENT: EnvironmentPalette` (`PALETTE` keeps only
  the character keys — `player`, `playerEmissive`, `eyeWhite`, `pupil`,
  `frightened`, `frightenedFlash`; `GHOST_COLORS` is unchanged), and
  `new MazeView(bin, maze, environment: EnvironmentPalette)` — the
  constructor gains a required third parameter.

Bundled as one task because splitting the palette and updating its one
color consumer are only independently *reviewable*, not independently
*testable*: stopping between them leaves `MazeView` reading
`PALETTE.floor`/`.wall`/etc., which no longer exist post-split, so the
build stays red until both land together.

- [ ] **Step 1: Rewrite `palette.ts`**

Replace the full contents of `src/rendering/palette.ts` with:

```ts
import type { GhostPersonality } from '../game/core/Entity';
import type { EnvironmentPalette } from '../game/data/themes';

/** Classic arcade identity: yellow player, four coloured ghosts. */
export const PALETTE = {
  player: 0xffd400,
  playerEmissive: 0x8a6b00,
  eyeWhite: 0xfdfdff,
  pupil: 0x1b2a8f,
  frightened: 0x2036f0,
  frightenedFlash: 0xf0f2ff,
} as const;

/** The environment for classic levels (1-4) and the fallback for no theme. */
export const CLASSIC_ENVIRONMENT: EnvironmentPalette = {
  background: 0x05050c,
  floor: 0x0a0a18,
  wall: 0x1636e0,
  wallEmissive: 0x0b1f8a,
  pellet: 0xffe3ae,
  pelletEmissive: 0xff9f2e,
  powerPellet: 0xfff4d6,
};

export const GHOST_COLORS: Readonly<Record<GhostPersonality, number>> = {
  blinky: 0xff2a1c,
  pinky: 0xffa7dd,
  inky: 0x2ae4ff,
  clyde: 0xffa63d,
};
```

- [ ] **Step 2: Update `MazeView.ts`**

Change the imports at the top (lines 1-8) from:

```ts
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { tileKey } from '../../game/core/GridPosition';
import type { Maze } from '../../game/world/Maze';
import { Tile } from '../../game/world/Tile';
import { PALETTE } from '../palette';
import type { ResourceBin } from '../ResourceBin';
```

to:

```ts
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { tileKey } from '../../game/core/GridPosition';
import type { EnvironmentPalette } from '../../game/data/themes';
import type { Maze } from '../../game/world/Maze';
import { Tile } from '../../game/world/Tile';
import type { ResourceBin } from '../ResourceBin';
```

Change the constructor signature (line 30) from:

```ts
  constructor(bin: ResourceBin, private readonly maze: Maze) {
```

to:

```ts
  constructor(
    bin: ResourceBin,
    private readonly maze: Maze,
    private readonly environment: EnvironmentPalette,
  ) {
```

Then replace every `PALETTE.` reference in the file with `this.environment.`:
- Line 57: `color: PALETTE.floor,` → `color: this.environment.floor,`
- Line 88: `color: PALETTE.wall,` → `color: this.environment.wall,`
- Line 89: `emissive: PALETTE.wallEmissive,` → `emissive: this.environment.wallEmissive,`
- Line 120: `color: PALETTE.pellet,` → `color: this.environment.pellet,`
- Line 121: `emissive: PALETTE.pelletEmissive,` → `emissive: this.environment.pelletEmissive,`
- Line 143: `color: PALETTE.powerPellet,` → `color: this.environment.powerPellet,`
- Line 144: `emissive: PALETTE.pelletEmissive,` → `emissive: this.environment.pelletEmissive,`

- [ ] **Step 3: Update `MazeView.spec.ts`**

Change the imports and `createView()` helper (lines 1-16) from:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MAZE, LEVEL_ONE_BONUS_POWER_PELLET } from '../../game/data/maze';
import { GameState } from '../../game/GameState';
import { MazeParser } from '../../game/world/MazeParser';
import { ResourceBin } from '../ResourceBin';
import { MazeView } from './MazeView';

function createView() {
  const state = new GameState(MazeParser.parse(DEFAULT_MAZE));
  const bin = new ResourceBin();
  return { state, view: new MazeView(bin, state.maze), bin };
}
```

to:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MAZE, LEVEL_ONE_BONUS_POWER_PELLET } from '../../game/data/maze';
import { GameState } from '../../game/GameState';
import { MazeParser } from '../../game/world/MazeParser';
import { CLASSIC_ENVIRONMENT } from '../palette';
import { ResourceBin } from '../ResourceBin';
import { MazeView } from './MazeView';

function createView() {
  const state = new GameState(MazeParser.parse(DEFAULT_MAZE));
  const bin = new ResourceBin();
  return { state, view: new MazeView(bin, state.maze, CLASSIC_ENVIRONMENT), bin };
}
```

- [ ] **Step 4: Run the full test suite**

Run: `npm test`
Expected: PASS. Use `npm test`, not `npm run typecheck`/`npm run build`,
to check this task: vitest transpiles each file independently (no
project-wide type-checking) and nothing in the suite constructs a real
`SceneRenderer` (it needs a WebGL context, so it has no automated spec —
see Task 6). `SceneRenderer.ts` still calls `new MazeView(this.bin,
state.maze)` with only 2 arguments at this point, which is a real,
expected type error — `tsc` (`npm run typecheck` / `npm run build`) will
correctly fail on it until Task 6 updates that call site next. Don't run
those two commands until Task 6 is done.

- [ ] **Step 5: Commit**

```bash
git add src/rendering/palette.ts src/rendering/models/MazeView.ts src/rendering/models/MazeView.spec.ts
git commit -m "MazeView: take the environment palette as a parameter"
```

---

### Task 6: `SceneRenderer` — rebuild the maze view and recolor on level transitions

**Files:**
- Modify: `src/rendering/SceneRenderer.ts` (imports, fields, constructor,
  `render`, `dispose`; replace `restoreAllCollectibles` with `syncLevel`)
- Modify: `src/game/Game.ts:192, 230` (call site rename)

**Interfaces:**
- Consumes: `CLASSIC_ENVIRONMENT` (Task 5), `GameState.theme` (Task 4).
- Produces: `SceneRenderer.syncLevel(): void`, replacing
  `restoreAllCollectibles()` one-for-one at both call sites.

**Why this task exists:** `MazeView` bakes wall/pellet instance *counts*
at construction time. That was safe while every level reused the same
maze; themed layouts change those counts, so a level transition must
rebuild `MazeView`, not just re-sync it. `MazeView`'s geometries/materials
are registered on the `ResourceBin` passed into it — rebuilding it
repeatedly on the *shared* `bin` (also used by `PlayerModel`/`GhostModel`,
which never rebuild) would leak GPU resources every level from 5 onward,
since `ResourceBin.dispose()` only runs once at full teardown. This task
gives `MazeView` (and, from Task 7, `ThemeParticles`) their own dedicated
bin that gets fully disposed and reused on every rebuild.

No dedicated unit test for this task — `SceneRenderer` needs a WebGL
context, matching the project's existing pattern (see `MazeView.spec.ts`'s
comment on why *it* doesn't need one, and contrast with `SceneRenderer`,
which does). Verified by typecheck + the full suite + manual in-browser
verification in Task 9.

- [ ] **Step 1: Update imports in `SceneRenderer.ts`**

Change:

```ts
import { GhostModel } from './models/GhostModel';
import { MazeView } from './models/MazeView';
import { PlayerModel } from './models/PlayerModel';
import { PALETTE } from './palette';
import { ResourceBin } from './ResourceBin';
```

to:

```ts
import type { EnvironmentPalette } from '../game/data/themes';
import { GhostModel } from './models/GhostModel';
import { MazeView } from './models/MazeView';
import { PlayerModel } from './models/PlayerModel';
import { CLASSIC_ENVIRONMENT } from './palette';
import { ResourceBin } from './ResourceBin';
```

- [ ] **Step 2: Update fields**

Change:

```ts
  private readonly bin = new ResourceBin();
  private readonly mazeView: MazeView;
```

to:

```ts
  private readonly bin = new ResourceBin();
  /** MazeView's geometry/material lifecycle differs from bin's (it rebuilds
   * every themed level transition), so it gets its own bin to dispose. */
  private readonly mazeViewBin = new ResourceBin();
  private mazeView: MazeView;
```

- [ ] **Step 3: Update the constructor**

Change:

```ts
    this.scene.background = new THREE.Color(PALETTE.background);
    this.scene.fog = new THREE.Fog(PALETTE.background, 26, 48);

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);

    this.addLights();

    this.mazeView = new MazeView(this.bin, state.maze);
    this.scene.add(this.mazeView.object);
```

to:

```ts
    const environment = this.currentEnvironment();
    this.scene.background = new THREE.Color(environment.background);
    this.scene.fog = new THREE.Fog(environment.background, 26, 48);

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);

    this.addLights();

    this.mazeView = new MazeView(this.mazeViewBin, state.maze, environment);
    this.scene.add(this.mazeView.object);
```

- [ ] **Step 4: Replace `restoreAllCollectibles` with `syncLevel`**

Change:

```ts
  removeCollectible(col: number, row: number): void {
    this.mazeView.remove(col, row);
  }

  restoreAllCollectibles(): void {
    this.mazeView.syncWithMaze();
    this.mazeView.setTunnelGatesOpen(this.state.maze.tunnelsOpen);
  }
```

to:

```ts
  removeCollectible(col: number, row: number): void {
    this.mazeView.remove(col, row);
  }

  /**
   * Rebuilds the maze view and recolors the scene for `this.state`'s
   * current level. Called on every level transition (a themed level can
   * change wall/pellet counts, which MazeView bakes at construction).
   */
  syncLevel(): void {
    const environment = this.currentEnvironment();

    this.scene.remove(this.mazeView.object);
    this.mazeView.dispose();
    this.mazeViewBin.dispose();

    this.mazeView = new MazeView(this.mazeViewBin, this.state.maze, environment);
    this.scene.add(this.mazeView.object);
    // createWalls() always seeds tunnel gates closed; a fresh MazeView
    // doesn't otherwise know this level's actual tunnel state.
    this.mazeView.setTunnelGatesOpen(this.state.maze.tunnelsOpen);

    (this.scene.background as THREE.Color).set(environment.background);
    (this.scene.fog as THREE.Fog).color.set(environment.background);
  }

  private currentEnvironment(): EnvironmentPalette {
    return this.state.theme?.environment ?? CLASSIC_ENVIRONMENT;
  }
```

- [ ] **Step 5: Dispose the new bin on full teardown**

Change:

```ts
  dispose(): void {
    this.resizeObserver.disconnect();
    this.composer?.dispose();
    this.mazeView.dispose();
    this.bin.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
```

to:

```ts
  dispose(): void {
    this.resizeObserver.disconnect();
    this.composer?.dispose();
    this.mazeView.dispose();
    this.mazeViewBin.dispose();
    this.bin.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
```

- [ ] **Step 6: Update the two call sites in `Game.ts`**

In `src/game/Game.ts`, in `advancePhaseTimer` (around line 192), change:

```ts
      case 'level-complete':
        this.state.startNextLevel();
        this.ghostAi.reset(this.state.level);
        this.input.clearDirection();
        this.sceneRenderer.restoreAllCollectibles();
        this.sceneRenderer.onRespawn();
        break;
```

to:

```ts
      case 'level-complete':
        this.state.startNextLevel();
        this.ghostAi.reset(this.state.level);
        this.input.clearDirection();
        this.sceneRenderer.syncLevel();
        this.sceneRenderer.onRespawn();
        break;
```

In `confirm()` (around line 230), change:

```ts
  private confirm(): void {
    if (this.state.phase !== 'game-over') return;

    this.state.startNewGame();
    this.ghostAi.reset(this.state.level);
    this.input.clearDirection();
    this.sceneRenderer.restoreAllCollectibles();
    this.sceneRenderer.onRespawn();
  }
```

to:

```ts
  private confirm(): void {
    if (this.state.phase !== 'game-over') return;

    this.state.startNewGame();
    this.ghostAi.reset(this.state.level);
    this.input.clearDirection();
    this.sceneRenderer.syncLevel();
    this.sceneRenderer.onRespawn();
  }
```

- [ ] **Step 7: Run typecheck, the full suite, and the build**

Run: `npm run typecheck && npm test && npm run build`
Expected: all three succeed.

- [ ] **Step 8: Commit**

```bash
git add src/rendering/SceneRenderer.ts src/game/Game.ts
git commit -m "SceneRenderer: rebuild the maze view and recolor on level transitions"
```

---

### Task 7: `ThemeParticles` — one generic decorative particle field

**Files:**
- Create: `src/rendering/models/ThemeParticles.ts`
- Test: `src/rendering/models/ThemeParticles.spec.ts`
- Modify: `src/rendering/SceneRenderer.ts` (wire creation/update/dispose
  into `syncLevel`, `render`, `dispose`)

**Interfaces:**
- Consumes: `ThemeParticleConfig` (Task 1), `Maze` (for `width`/`height`
  only).
- Produces: `new ThemeParticles(bin, maze, config)`, `.object: THREE.Points`,
  `.update(deltaSeconds: number): void`, `.dispose(): void`.

- [ ] **Step 1: Write the failing tests**

Create `src/rendering/models/ThemeParticles.spec.ts`:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MAZE } from '../../game/data/maze';
import { MazeParser } from '../../game/world/MazeParser';
import { ResourceBin } from '../ResourceBin';
import { PARTICLE_HEIGHT_BAND, ThemeParticles } from './ThemeParticles';

const CONFIG = {
  color: 0xffffff,
  count: 20,
  size: 0.1,
  velocity: { x: 0, y: -5, z: 0 },
  velocityJitter: 0,
};

function createField() {
  const maze = MazeParser.parse(DEFAULT_MAZE);
  const bin = new ResourceBin();
  return { maze, field: new ThemeParticles(bin, maze, CONFIG) };
}

function positions(field: ThemeParticles): THREE.BufferAttribute {
  return field.object.geometry.getAttribute('position') as THREE.BufferAttribute;
}

describe('ThemeParticles', () => {
  it('spawns exactly `count` particles inside the maze footprint', () => {
    const { maze, field } = createField();
    const position = positions(field);

    expect(position.count).toBe(CONFIG.count);
    for (let i = 0; i < position.count; i += 1) {
      expect(position.getX(i)).toBeGreaterThanOrEqual(-1);
      expect(position.getX(i)).toBeLessThanOrEqual(maze.width + 1);
      expect(position.getZ(i)).toBeGreaterThanOrEqual(-1);
      expect(position.getZ(i)).toBeLessThanOrEqual(maze.height + 1);
    }
  });

  it('advances particles by velocity * deltaSeconds', () => {
    const { field } = createField();
    const before = positions(field).getY(0);

    field.update(0.1);

    expect(positions(field).getY(0)).toBeCloseTo(before + CONFIG.velocity.y * 0.1, 5);
  });

  it('wraps a particle that falls past the bottom of its height band back to the top', () => {
    const { field } = createField();

    field.update(10); // velocity.y=-5 * 10s is far more than one band height

    for (let i = 0; i < positions(field).count; i += 1) {
      expect(positions(field).getY(i)).toBeGreaterThanOrEqual(0);
      expect(positions(field).getY(i)).toBeLessThanOrEqual(PARTICLE_HEIGHT_BAND);
    }
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- ThemeParticles`
Expected: FAIL — `./ThemeParticles` does not exist.

- [ ] **Step 3: Create `ThemeParticles.ts`**

```ts
import * as THREE from 'three';
import type { ThemeParticleConfig } from '../../game/data/themes';
import type { Maze } from '../../game/world/Maze';
import type { ResourceBin } from '../ResourceBin';

export const PARTICLE_HEIGHT_BAND = 3.5;

/**
 * A small looping particle field for a themed level's decoration (falling
 * snow, rising confetti, ...). A particle that drifts past the volume's
 * bound on any axis wraps back to the opposite bound — the same
 * leave-one-edge-reappear-at-the-other idea the tunnel wrap already uses —
 * so the field recycles forever without ever needing to respawn particles.
 */
export class ThemeParticles {
  readonly object: THREE.Points;

  private readonly velocities: Float32Array;
  private readonly width: number;
  private readonly height: number;

  constructor(bin: ResourceBin, maze: Maze, config: ThemeParticleConfig) {
    this.width = maze.width;
    this.height = maze.height;

    const { count } = config;
    const positions = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = -1 + Math.random() * (maze.width + 2);
      positions[i * 3 + 1] = Math.random() * PARTICLE_HEIGHT_BAND;
      positions[i * 3 + 2] = -1 + Math.random() * (maze.height + 2);

      const jitter = 1 + (Math.random() * 2 - 1) * config.velocityJitter;
      this.velocities[i * 3] = config.velocity.x * jitter;
      this.velocities[i * 3 + 1] = config.velocity.y * jitter;
      this.velocities[i * 3 + 2] = config.velocity.z * jitter;
    }

    const geometry = bin.geometry(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = bin.material(new THREE.PointsMaterial({
      color: config.color,
      size: config.size,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }));

    this.object = new THREE.Points(geometry, material);
  }

  update(deltaSeconds: number): void {
    const position = this.object.geometry.getAttribute('position') as THREE.BufferAttribute;

    for (let i = 0; i < position.count; i += 1) {
      let x = position.getX(i) + this.velocities[i * 3]! * deltaSeconds;
      let y = position.getY(i) + this.velocities[i * 3 + 1]! * deltaSeconds;
      let z = position.getZ(i) + this.velocities[i * 3 + 2]! * deltaSeconds;

      if (x < -1) x += this.width + 2;
      else if (x > this.width + 1) x -= this.width + 2;

      if (y < 0) y += PARTICLE_HEIGHT_BAND;
      else if (y > PARTICLE_HEIGHT_BAND) y -= PARTICLE_HEIGHT_BAND;

      if (z < -1) z += this.height + 2;
      else if (z > this.height + 1) z -= this.height + 2;

      position.setXYZ(i, x, y, z);
    }

    position.needsUpdate = true;
  }

  dispose(): void {
    // Geometry/material are owned by the bin passed at construction; the
    // caller disposes that bin when this level's visuals are torn down.
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- ThemeParticles`
Expected: PASS

- [ ] **Step 5: Wire `ThemeParticles` into `SceneRenderer`**

Add the import in `src/rendering/SceneRenderer.ts`:

```ts
import { ThemeParticles } from './models/ThemeParticles';
```

Add a field next to `mazeView`:

```ts
  private themeParticles: ThemeParticles | null = null;
```

In `syncLevel()`, extend the rebuild to also swap the particle field —
change:

```ts
  syncLevel(): void {
    const environment = this.currentEnvironment();

    this.scene.remove(this.mazeView.object);
    this.mazeView.dispose();
    this.mazeViewBin.dispose();

    this.mazeView = new MazeView(this.mazeViewBin, this.state.maze, environment);
    this.scene.add(this.mazeView.object);
    // createWalls() always seeds tunnel gates closed; a fresh MazeView
    // doesn't otherwise know this level's actual tunnel state.
    this.mazeView.setTunnelGatesOpen(this.state.maze.tunnelsOpen);

    (this.scene.background as THREE.Color).set(environment.background);
    (this.scene.fog as THREE.Fog).color.set(environment.background);
  }
```

to:

```ts
  syncLevel(): void {
    const environment = this.currentEnvironment();

    this.scene.remove(this.mazeView.object);
    this.mazeView.dispose();
    if (this.themeParticles) this.scene.remove(this.themeParticles.object);
    this.mazeViewBin.dispose();

    this.mazeView = new MazeView(this.mazeViewBin, this.state.maze, environment);
    this.scene.add(this.mazeView.object);
    // createWalls() always seeds tunnel gates closed; a fresh MazeView
    // doesn't otherwise know this level's actual tunnel state.
    this.mazeView.setTunnelGatesOpen(this.state.maze.tunnelsOpen);

    (this.scene.background as THREE.Color).set(environment.background);
    (this.scene.fog as THREE.Fog).color.set(environment.background);

    this.themeParticles = this.state.theme
      ? new ThemeParticles(this.mazeViewBin, this.state.maze, this.state.theme.particles)
      : null;
    if (this.themeParticles) this.scene.add(this.themeParticles.object);
  }
```

In `render()`, add the particle update alongside the maze view's — change:

```ts
    this.syncPlayer(alpha, deltaSeconds);
    this.syncGhosts(alpha, deltaSeconds);
    this.mazeView.update(deltaSeconds);
```

to:

```ts
    this.syncPlayer(alpha, deltaSeconds);
    this.syncGhosts(alpha, deltaSeconds);
    this.mazeView.update(deltaSeconds);
    this.themeParticles?.update(deltaSeconds);
```

- [ ] **Step 6: Run typecheck, the full suite, and the build**

Run: `npm run typecheck && npm test && npm run build`
Expected: all three succeed.

- [ ] **Step 7: Commit**

```bash
git add src/rendering/models/ThemeParticles.ts src/rendering/models/ThemeParticles.spec.ts src/rendering/SceneRenderer.ts
git commit -m "Add ThemeParticles, wired into SceneRenderer's level sync"
```

---

### Task 8: HUD — show the theme name on the "READY!" screen

**Files:**
- Modify: `src/ui/Hud.ts`
- Modify: `src/styles.css` (near the existing `.overlay-*` rules, line 89)

**Interfaces:**
- Consumes: `GameState.theme` (Task 4).
- Produces: `Overlay.theme?: string` (new optional field).

No dedicated automated test — `Hud` builds real DOM (`document.createElement`)
and this project has no DOM test environment configured (no jsdom/happy-dom
dependency, `vitest` defaults to Node). Adding one is out of scope for this
feature. Verified by typecheck + manual verification in Task 9, consistent
with how `Hud` already has zero test coverage today.

- [ ] **Step 1: Add the theme line to the overlay markup**

In `src/ui/Hud.ts`, change the `Overlay` interface:

```ts
interface Overlay {
  readonly title: string;
  readonly hint: string;
}
```

to:

```ts
interface Overlay {
  readonly title: string;
  readonly theme?: string;
  readonly hint: string;
}
```

Change the constructor's `innerHTML` template:

```ts
      <div class="overlay" data-overlay hidden>
        <p class="overlay-title" data-overlay-title></p>
        <p class="overlay-hint" data-overlay-hint></p>
      </div>
```

to:

```ts
      <div class="overlay" data-overlay hidden>
        <p class="overlay-title" data-overlay-title></p>
        <p class="overlay-theme" data-overlay-theme hidden></p>
        <p class="overlay-hint" data-overlay-hint></p>
      </div>
```

Add a field next to `overlayTitle`:

```ts
  private readonly overlayTitle: HTMLElement;
  private readonly overlayTheme: HTMLElement;
  private readonly overlayHint: HTMLElement;
```

and assign it next to `overlayTitle` in the constructor:

```ts
    this.overlayTitle = this.requireElement('[data-overlay-title]');
    this.overlayTheme = this.requireElement('[data-overlay-theme]');
    this.overlayHint = this.requireElement('[data-overlay-hint]');
```

- [ ] **Step 2: Include the theme in the change-detection signature and render it**

Change `updateOverlay`:

```ts
  private updateOverlay(state: GameState): void {
    const overlay = Hud.overlayFor(state);
    const signature = overlay ? `${overlay.title}|${overlay.hint}` : '';
    if (signature === this.renderedOverlay) return;

    this.renderedOverlay = signature;
    this.overlay.hidden = overlay === null;

    if (overlay) {
      this.overlayTitle.textContent = overlay.title;
      this.overlayHint.textContent = overlay.hint;
    }
  }
```

to:

```ts
  private updateOverlay(state: GameState): void {
    const overlay = Hud.overlayFor(state);
    const signature = overlay ? `${overlay.title}|${overlay.theme ?? ''}|${overlay.hint}` : '';
    if (signature === this.renderedOverlay) return;

    this.renderedOverlay = signature;
    this.overlay.hidden = overlay === null;

    if (overlay) {
      this.overlayTitle.textContent = overlay.title;
      this.overlayTheme.hidden = !overlay.theme;
      this.overlayTheme.textContent = overlay.theme ?? '';
      this.overlayHint.textContent = overlay.hint;
    }
  }
```

(The signature must include `theme` — otherwise two consecutive "READY!"
screens with the same title/hint but different themes wouldn't re-render.)

- [ ] **Step 3: Set the theme name for the ready phase**

Change `overlayFor`:

```ts
  private static overlayFor(state: GameState): Overlay | null {
    const phase: GamePhase = state.phase;

    switch (phase) {
      case 'ready':
        return { title: 'READY!', hint: 'Arrows or WASD to move' };
```

to:

```ts
  private static overlayFor(state: GameState): Overlay | null {
    const phase: GamePhase = state.phase;

    switch (phase) {
      case 'ready':
        return {
          title: 'READY!',
          theme: state.theme?.displayName,
          hint: 'Arrows or WASD to move',
        };
```

(the other `case`s — `paused`, `level-complete`, `game-over` — are
untouched, so `theme` stays `undefined` for them)

- [ ] **Step 4: Style the new line**

In `src/styles.css`, after the existing `.overlay-title` rule (around
line 87), add:

```css
.overlay-theme {
  margin: 0;
  font-size: clamp(14px, 3vw, 20px);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(255 255 255 / 85%);
}

.overlay-theme[hidden] { display: none; }
```

- [ ] **Step 5: Run typecheck and the full suite**

Run: `npm run typecheck && npm test`
Expected: both PASS.

- [ ] **Step 6: Commit**

```bash
git add src/ui/Hud.ts src/styles.css
git commit -m "Hud: show the theme name on the READY screen from level 5 on"
```

---

### Task 9: Manual verification and README update

**Files:**
- Modify: `README.md` (the "Current scope" bullet list)

**Interfaces:** none — this task is verification plus a one-line doc update.

- [ ] **Step 1: Full automated check**

Run: `npm run typecheck && npm test && npm run build`
Expected: all three succeed.

- [ ] **Step 2: Manual playthrough**

Run: `npm run dev`, open the printed local URL. Play (or briefly edit
`GameState.level`/use dev tools) through level 12. Confirm:

- levels 1–4 look exactly as before: classic blue maze, no particles, no
  theme line on "READY!";
- level 5 onward, each level shows a different environment color, the
  maze's four corners look lightly different from the classic layout, a
  particle effect is visible, and "READY!" shows the theme name below the
  title (e.g. "SPRING");
- player and ghost colors stay the classic yellow/red/pink/cyan/orange in
  every themed level;
- tunnels (opened since level 3) still visibly open/close correctly on
  every themed level, and still only the player can use them;
- level 12 shows the same theme as level 5 (the cycle repeated);
- starting a new game after reaching a themed level shows the classic
  maze/palette again at level 1, with no leftover particles.

If any of these don't hold, treat it as a bug against the relevant task
above — do not patch around it here.

- [ ] **Step 3: Update the README**

In `README.md`, add a bullet to the "Current scope" list, after the
side-tunnels bullet added by the previous feature:

```markdown
- From level 5 onward, each level takes on one of 7 themes (the four
  seasons, then Christmas, New Year, and Easter), cycling indefinitely —
  a different environment palette, a lightly reshaped maze, a decorative
  particle effect, and the theme's name on the "READY!" screen. Player and
  ghost colors always stay classic.
```

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "Document themed levels in the README"
```
