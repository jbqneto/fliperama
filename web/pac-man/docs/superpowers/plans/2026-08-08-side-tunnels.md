# Side Tunnels (player-only, level 3+) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From level 3 onward, the player can walk off the left/right edge of the maze at two designated rows and reappear on the opposite edge; ghosts can never do this.

**Architecture:** A new `Tile.Tunnel` cell type marks four border positions (rows 4 and 10, both edges). A single `Maze.tunnelsOpen` flag — set by `GameState.applyLevelRules()` from a new `GAME_CONFIG.tunnelsUnlockLevel` — controls whether those cells behave as a wall or as a player-only passage. `MovementSystem` already threads `mover.kind` through every step, so it's the natural place to gate the wrap and to perform the actual column-wrap arithmetic. `MazeView` toggles the visibility of the four corresponding wall instances in lockstep with the flag; `SceneRenderer` skips interpolation on the one frame a wrap happens so the player doesn't visibly streak across the screen.

**Tech Stack:** TypeScript, Vitest (no DOM/WebGL needed for any test in this plan — `MazeView` tests already build geometry without a renderer, same pattern continues).

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-08-side-tunnels-design.md` — read it before starting if anything below is ambiguous.
- Tunnel rows are 4 and 10 of `DEFAULT_MAZE` (0-indexed), both edges (col 0 and col 18 — maze width is 19).
- Ghosts must never be able to enter or wrap through a tunnel cell, in any state (`isWalkable(..., 'ghost')` must return `false` for a tunnel cell regardless of `tunnelsOpen`).
- Tunnels unlock at `GAME_CONFIG.tunnelsUnlockLevel = 3` and re-close whenever the level resets to 1 (`GameState.startNewGame()`).
- No vertical tunnels, no new maze layouts, no visual embellishment beyond opening/closing the border gap. Keep diffs minimal and follow existing patterns exactly (e.g. the `hiddenMatrix` / instanced-mesh toggling technique already used for pellets).

---

### Task 1: Initialize the git repository

This project has no git history yet. Every later task in this plan ends with a commit, so the repo needs to exist first.

**Files:**
- Create: `.gitignore`

**Interfaces:** none (infrastructure only).

- [ ] **Step 1: Initialize the repo**

Run: `git init`

- [ ] **Step 2: Add a `.gitignore`**

```gitignore
node_modules/
dist/
```

- [ ] **Step 3: Commit the existing codebase as a baseline**

```bash
git add -A
git commit -m "Initial commit: three.js maze chase starter"
```

- [ ] **Step 4: Verify**

Run: `git log --oneline` — expect one commit, and `git status` — expect a clean working tree.

---

### Task 2: `Tile.Tunnel` and the maze data

**Files:**
- Modify: `src/game/world/Tile.ts`
- Modify: `src/game/data/maze.ts`
- Modify: `src/game/world/MazeParser.ts:29-51` (the symbol switch)
- Test: `src/game/world/MazeParser.spec.ts`

**Interfaces:**
- Produces: `Tile.Tunnel` (new enum member), the `'T'` ASCII symbol parsed by `MazeParser` into `Tile.Tunnel`.

- [ ] **Step 1: Write the failing tests**

Add to `src/game/world/MazeParser.spec.ts` (new `it` blocks inside the existing `describe('MazeParser', ...)`, after the current two):

```ts
  it('parses the tunnel symbol', () => {
    const maze = MazeParser.parse(['#####', 'T P T', '#####']);

    expect(maze.getTile(0, 1)).toBe(Tile.Tunnel);
    expect(maze.getTile(4, 1)).toBe(Tile.Tunnel);
  });

  it('keeps a tunnel cell blocked for everyone until it is opened', () => {
    const maze = MazeParser.parse(['#####', 'T P T', '#####']);

    expect(maze.isWalkable(0, 1, 'player')).toBe(false);
    expect(maze.isWalkable(0, 1, 'ghost')).toBe(false);
  });

  it('opens a tunnel cell for the player only, once enabled', () => {
    const maze = MazeParser.parse(['#####', 'T P T', '#####']);
    maze.setTunnelsOpen(true);

    expect(maze.isWalkable(0, 1, 'player')).toBe(true);
    expect(maze.isWalkable(4, 1, 'player')).toBe(true);
    expect(maze.isWalkable(0, 1, 'ghost')).toBe(false);
  });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- MazeParser`
Expected: FAIL — `'T'` is an unsupported symbol, and `Maze` has no `setTunnelsOpen` method yet.

- [ ] **Step 3: Add `Tile.Tunnel`**

In `src/game/world/Tile.ts`:

```ts
export enum Tile {
  Wall = 'wall',
  Floor = 'floor',
  Pellet = 'pellet',
  PowerPellet = 'power-pellet',
  Tunnel = 'tunnel',
}
```

- [ ] **Step 4: Parse the `'T'` symbol**

In `src/game/world/MazeParser.ts`, add a case to the `switch (symbol)` block (order doesn't matter, place it next to `'#'`):

```ts
          case 'T': parsedRow.push(Tile.Tunnel); break;
```

- [ ] **Step 5: Open the tunnel gates in `DEFAULT_MAZE`**

In `src/game/data/maze.ts`, replace the border `#` with `T` at both ends of row 4 and row 10:

```ts
export const DEFAULT_MAZE = [
  '###################',
  '#........#........#',
  '#.###.##.#.##.###.#',
  '#o###.##.#.##.###o#',
  'T.................T',
  '#.###.#.###.#.###.#',
  '#.....#..#..#.....#',
  '#####.##.#.##.#####',
  '#......GGGG.......#',
  '#####.#.###.#.#####',
  'T........o........T',
  '#####.#.###.#.#####',
  '#........#........#',
  '#.###.##.#.##.###.#',
  '#o..#.........#..o#',
  '###.#.#.###.#.#.###',
  '#.....#..#..#.....#',
  '#.#######.#######.#',
  '#........P........#',
  '###################',
] as const;
```

(Only the two rows shown with a leading/trailing `T` changed; every other row is untouched.)

This step alone still leaves the tests failing (`Maze.isWalkable`/`setTunnelsOpen` don't exist yet) — that's expected, Task 3 adds them. Move on.

- [ ] **Step 6: Commit**

```bash
git add src/game/world/Tile.ts src/game/data/maze.ts src/game/world/MazeParser.ts src/game/world/MazeParser.spec.ts
git commit -m "Add Tile.Tunnel and open tunnel gates in the maze data"
```

---

### Task 3: `Maze` — tunnel open/closed state and kind-aware walkability

**Files:**
- Modify: `src/game/world/Maze.ts`
- Modify: `src/game/ai/GhostDecisionSystem.ts:63-70` (one call site)
- Test: `src/game/world/MazeParser.spec.ts` (already written in Task 2 — this task makes them pass)

**Interfaces:**
- Consumes: `Tile.Tunnel` (Task 2), `EntityKind` from `src/game/core/Entity.ts` (already exists: `'player' | 'ghost'`).
- Produces: `Maze.tunnelsOpen: boolean` (getter), `Maze.setTunnelsOpen(open: boolean): void`, `Maze.isWalkable(col: number, row: number, kind: EntityKind = 'ghost'): boolean` (new third parameter, default preserves old behavior for the one caller that doesn't pass it).

- [ ] **Step 1: Run the Task 2 tests to confirm they still fail**

Run: `npm test -- MazeParser`
Expected: FAIL — `maze.setTunnelsOpen is not a function`.

- [ ] **Step 2: Add tunnel state and kind-aware `isWalkable` to `Maze`**

In `src/game/world/Maze.ts`, add the import and the new members:

```ts
import type { EntityKind } from '../core/Entity';
import type { GridPosition } from '../core/GridPosition';
```

Add a field next to `collectibleTiles`:

```ts
  private collectibleTiles = new Set<string>();
  private tunnelsOpenState = false;
```

Add the getter/setter and update `isWalkable` (replace the existing `isWalkable` method):

```ts
  get tunnelsOpen(): boolean {
    return this.tunnelsOpenState;
  }

  setTunnelsOpen(open: boolean): void {
    this.tunnelsOpenState = open;
  }

  isWalkable(col: number, row: number, kind: EntityKind = 'ghost'): boolean {
    const tile = this.getTile(col, row);
    if (tile === Tile.Wall) return false;
    if (tile === Tile.Tunnel) return this.tunnelsOpenState && kind === 'player';
    return true;
  }
```

- [ ] **Step 3: Update the one other `isWalkable` call site to pass an explicit kind**

In `src/game/ai/GhostDecisionSystem.ts`, `legalExits`:

```ts
  private legalExits(ghost: GhostState): Direction[] {
    const walkable = CARDINAL_DIRECTIONS.filter((direction) => {
      const vector = DIRECTION_VECTOR[direction];
      return this.maze.isWalkable(
        ghost.tile.col + vector.col,
        ghost.tile.row + vector.row,
        'ghost',
      );
    });
```

(Behaviorally identical to before — `'ghost'` is already the default — but explicit here since a ghost is exactly who must never get a tunnel exit.)

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- MazeParser`
Expected: PASS (5 tests).

- [ ] **Step 5: Run the full suite and typecheck to catch any other break**

Run: `npm run typecheck && npm test`
Expected: PASS. (`GhostAi.spec.ts`'s `maze.isWalkable(ghost.tile.col, ghost.tile.row)` call still compiles — the new third parameter is optional.)

- [ ] **Step 6: Commit**

```bash
git add src/game/world/Maze.ts src/game/ai/GhostDecisionSystem.ts
git commit -m "Give Maze a tunnel open/closed flag and kind-aware isWalkable"
```

---

### Task 4: `MovementSystem` — player-only wrap

**Files:**
- Modify: `src/game/systems/MovementSystem.ts`
- Test: `src/game/systems/MovementSystem.spec.ts`

**Interfaces:**
- Consumes: `Maze.isWalkable(col, row, kind)`, `Maze.width` (already public), `MoverState.kind` (already exists).
- Produces: no new public API — `canMoveFrom` gains a required `kind` parameter (private method, no external callers) and the stepping loop now wraps `mover.position.col`.

- [ ] **Step 1: Write the failing tests**

Add to `src/game/systems/MovementSystem.spec.ts`.

First, change the existing top-of-file import from:

```ts
import type { PlayerState } from '../core/Entity';
```

to:

```ts
import type { GhostState, PlayerState } from '../core/Entity';
```

Then add a ghost helper next to `createPlayer`:

```ts
function createGhost(): GhostState {
  return {
    id: 'ghost-1',
    kind: 'ghost',
    personality: 'blinky',
    tile: { col: 0, row: 1 },
    position: { col: 0, row: 1 },
    spawn: { col: 0, row: 1 },
    direction: Direction.Left,
    requestedDirection: Direction.Left,
    speedTilesPerSecond: 1,
    mode: 'scatter',
  };
}
```

(Adjust the existing `import type { PlayerState } from '../core/Entity';` line to the combined form above.)

Then add these `it` blocks inside `describe('MovementSystem', ...)`:

```ts
  it('keeps a closed tunnel blocked for the player', () => {
    const maze = MazeParser.parse(['######', 'TP   T', '######']);
    const movement = new MovementSystem(maze);
    const player = createPlayer();
    player.tile = { col: 0, row: 1 };
    player.position = { col: 0, row: 1 };
    player.direction = Direction.Left;
    player.requestedDirection = Direction.Left;

    movement.updateMover(player, 0.5);

    expect(player.position.col).toBe(0);
    expect(player.direction).toBe(Direction.None);
  });

  it('wraps the player through an open tunnel to the opposite edge', () => {
    const maze = MazeParser.parse(['######', 'TP   T', '######']);
    maze.setTunnelsOpen(true);
    const movement = new MovementSystem(maze);
    const player = createPlayer();
    player.tile = { col: 0, row: 1 };
    player.position = { col: 0, row: 1 };
    player.direction = Direction.Left;
    player.requestedDirection = Direction.Left;

    movement.updateMover(player, 0.5);

    expect(player.position.col).toBeCloseTo(5.5);
    expect(player.position.row).toBeCloseTo(1);
    expect(player.direction).toBe(Direction.Left);
  });

  it('never lets a ghost use an open tunnel', () => {
    const maze = MazeParser.parse(['######', 'TP   T', '######']);
    maze.setTunnelsOpen(true);
    const movement = new MovementSystem(maze);
    const ghost = createGhost();

    movement.updateMover(ghost, 0.5);

    expect(ghost.position.col).toBe(0);
    expect(ghost.direction).toBe(Direction.None);
  });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- MovementSystem`
Expected: FAIL — the closed-tunnel test likely already passes by accident (out-of-bounds already blocks), but the wrap test fails (`player.position.col` stays at a small negative number, never reaches `5.5`) and the ghost test needs `createGhost`/`GhostState` wiring to even compile.

- [ ] **Step 3: Implement the kind-aware `canMoveFrom` and the wrap**

In `src/game/systems/MovementSystem.ts`, update the import:

```ts
import type { EntityKind, MoverState } from '../core/Entity';
```

Replace `canMoveFrom`:

```ts
  private canMoveFrom(col: number, row: number, direction: Direction, kind: EntityKind): boolean {
    const vector = DIRECTION_VECTOR[direction];
    const nextCol = col + vector.col;
    const nextRow = row + vector.row;
    if (this.maze.isWalkable(nextCol, nextRow, kind)) return true;

    const outOfBounds = nextCol < 0 || nextCol >= this.maze.width;
    return outOfBounds && this.maze.isWalkable(col, row, kind);
  }
```

Update both call sites inside `updateMover` to pass `mover.kind`:

```ts
        if (
          mover.requestedDirection !== Direction.None &&
          this.canMoveFrom(mover.tile.col, mover.tile.row, mover.requestedDirection, mover.kind)
        ) {
          mover.direction = mover.requestedDirection;
        }

        if (
          mover.direction === Direction.None ||
          !this.canMoveFrom(mover.tile.col, mover.tile.row, mover.direction, mover.kind)
        ) {
          mover.direction = Direction.None;
          return;
        }
```

Wrap the column right after the position update (still inside the `while` loop, right after `mover.position.row += vector.row * step;` and before `remainingDistance -= step;`):

```ts
      const step = Math.min(remainingDistance, distanceToNextCenter);
      mover.position.col += vector.col * step;
      mover.position.row += vector.row * step;

      if (mover.position.col < 0) {
        mover.position.col += this.maze.width;
      } else if (mover.position.col >= this.maze.width) {
        mover.position.col -= this.maze.width;
      }

      remainingDistance -= step;
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- MovementSystem`
Expected: PASS (8 tests: 5 existing + 3 new).

- [ ] **Step 5: Run the full suite**

Run: `npm run typecheck && npm test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/game/systems/MovementSystem.ts src/game/systems/MovementSystem.spec.ts
git commit -m "MovementSystem: wrap the player through open tunnels, keep ghosts out"
```

---

### Task 5: Level gating — `GAME_CONFIG.tunnelsUnlockLevel` and `GameState`

**Files:**
- Modify: `src/game/config/gameConfig.ts`
- Modify: `src/game/GameState.ts:122-129` (`applyLevelRules`)
- Test: `src/game/GameState.spec.ts`

**Interfaces:**
- Consumes: `Maze.setTunnelsOpen` (Task 3).
- Produces: `GAME_CONFIG.tunnelsUnlockLevel: number`.

- [ ] **Step 1: Write the failing test**

Add to `src/game/GameState.spec.ts` inside `describe('GameState', ...)`:

```ts
  it('opens tunnels once the level reaches the configured threshold, and closes them again on a new game', () => {
    const state = createState();
    expect(state.maze.tunnelsOpen).toBe(false);

    while (state.level < GAME_CONFIG.tunnelsUnlockLevel) {
      state.startNextLevel();
    }
    expect(state.maze.tunnelsOpen).toBe(true);

    state.startNewGame();
    expect(state.maze.tunnelsOpen).toBe(false);
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- GameState`
Expected: FAIL — `state.maze.tunnelsOpen` is `false` even after reaching level 3 (no code sets it yet, so the second assertion fails since it stays `false` — actually it'll fail because it never becomes `true`).

- [ ] **Step 3: Add the config constant**

In `src/game/config/gameConfig.ts`, add to `GAME_CONFIG`:

```ts
export const GAME_CONFIG = {
  fixedStepSeconds: 1 / 60,
  maxFrameDeltaSeconds: 0.25,
  playerSpeedTilesPerSecond: 5.25,
  ghostSpeedTilesPerSecond: 4.6,
  frightenedGhostSpeedTilesPerSecond: 2.9,
  eatenGhostSpeedTilesPerSecond: 9,
  pelletScore: 10,
  powerPelletScore: 50,
  /** Eating ghosts during one frightened window scores 200, 400, 800, 1600. */
  ghostEatenBaseScore: 200,
  collisionRadiusTiles: 0.5,
  backgroundColor: 0x05050c,
  startingLives: 3,
  readyDurationSeconds: 2,
  lifeLostDurationSeconds: 1.7,
  levelCompleteDurationSeconds: 2.2,
  /** Same milestone where ghosts reach full speed — see ghostSpeedMultiplierForLevel. */
  tunnelsUnlockLevel: 3,
} as const;
```

- [ ] **Step 4: Wire it into `applyLevelRules`**

In `src/game/GameState.ts`:

```ts
  private applyLevelRules(): void {
    if (this.level >= 2) {
      this.maze.downgradePowerPellet(
        LEVEL_ONE_BONUS_POWER_PELLET.col,
        LEVEL_ONE_BONUS_POWER_PELLET.row,
      );
    }

    this.maze.setTunnelsOpen(this.level >= GAME_CONFIG.tunnelsUnlockLevel);
  }
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm test -- GameState`
Expected: PASS.

- [ ] **Step 6: Run the full suite**

Run: `npm run typecheck && npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/game/config/gameConfig.ts src/game/GameState.ts src/game/GameState.spec.ts
git commit -m "Open tunnels from level 3 onward, close them on a new game"
```

---

### Task 6: `MazeView` — render tunnel gates as toggleable walls

**Files:**
- Modify: `src/rendering/models/MazeView.ts`
- Test: `src/rendering/models/MazeView.spec.ts`

**Interfaces:**
- Consumes: `Tile.Tunnel`, `Maze.getTile`.
- Produces: `MazeView.setTunnelGatesOpen(open: boolean): void`.

- [ ] **Step 1: Write the failing tests**

Add to `src/rendering/models/MazeView.spec.ts`. First add a helper near `powerPelletAt`:

```ts
function tunnelGateVisible(view: MazeView, col: number, row: number): boolean {
  const wallMesh = view.object.children.find(
    (child): child is THREE.InstancedMesh =>
      child instanceof THREE.InstancedMesh && child.geometry.type !== 'SphereGeometry',
  );
  if (!wallMesh) return false;

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();

  for (let i = 0; i < wallMesh.count; i += 1) {
    wallMesh.getMatrixAt(i, matrix);
    position.setFromMatrixPosition(matrix);
    if (Math.abs(position.x - col) < 0.001 && Math.abs(position.z - row) < 0.001) {
      return true;
    }
  }
  return false;
}
```

Then add `it` blocks inside `describe('MazeView', ...)`:

```ts
  it('renders tunnel gates as solid walls by default', () => {
    const { view } = createView();

    expect(tunnelGateVisible(view, 0, 4)).toBe(true);
    expect(tunnelGateVisible(view, 18, 4)).toBe(true);
    expect(tunnelGateVisible(view, 0, 10)).toBe(true);
    expect(tunnelGateVisible(view, 18, 10)).toBe(true);
  });

  it('hides tunnel gates once opened', () => {
    const { view } = createView();

    view.setTunnelGatesOpen(true);

    expect(tunnelGateVisible(view, 0, 4)).toBe(false);
    expect(tunnelGateVisible(view, 18, 4)).toBe(false);
  });

  it('shows tunnel gates again once closed', () => {
    const { view } = createView();

    view.setTunnelGatesOpen(true);
    view.setTunnelGatesOpen(false);

    expect(tunnelGateVisible(view, 0, 4)).toBe(true);
  });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- MazeView`
Expected: FAIL — `view.setTunnelGatesOpen is not a function`.

- [ ] **Step 3: Implement it in `MazeView`**

In `src/rendering/models/MazeView.ts`, add a field next to `powerPellets`:

```ts
  private readonly powerPellets = new Map<string, THREE.Mesh>();
  private readonly tunnelGates: { index: number; col: number; row: number }[] = [];
  private wallMesh!: THREE.InstancedMesh;
```

Update the constructor to store the wall mesh instead of only adding it to the scene:

```ts
    this.object.add(this.createFloor(bin));
    this.wallMesh = this.createWalls(bin);
    this.object.add(this.wallMesh);
```

(Replace the current `this.object.add(this.createWalls(bin));` line with the two lines above.)

Replace `createWalls`:

```ts
  private createWalls(bin: ResourceBin): THREE.InstancedMesh {
    const positions: { col: number; row: number }[] = [];

    for (let row = 0; row < this.maze.height; row += 1) {
      for (let col = 0; col < this.maze.width; col += 1) {
        const tile = this.maze.getTile(col, row);
        if (tile !== Tile.Wall && tile !== Tile.Tunnel) continue;

        if (tile === Tile.Tunnel) {
          this.tunnelGates.push({ index: positions.length, col, row });
        }
        positions.push({ col, row });
      }
    }

    const mesh = new THREE.InstancedMesh(
      bin.geometry(new RoundedBoxGeometry(0.98, WALL_HEIGHT, 0.98, 3, 0.14)),
      bin.material(new THREE.MeshStandardMaterial({
        color: PALETTE.wall,
        emissive: PALETTE.wallEmissive,
        emissiveIntensity: 0.9,
        roughness: 0.34,
        metalness: 0.28,
      })),
      positions.length,
    );

    const matrix = new THREE.Matrix4();
    positions.forEach(({ col, row }, index) => {
      mesh.setMatrixAt(index, matrix.makeTranslation(col, WALL_HEIGHT / 2 - 0.3, row));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }
```

Add the toggle method (anywhere among the other public methods, e.g. right after `remove`):

```ts
  setTunnelGatesOpen(open: boolean): void {
    const matrix = new THREE.Matrix4();

    for (const gate of this.tunnelGates) {
      this.wallMesh.setMatrixAt(
        gate.index,
        open
          ? this.hiddenMatrix
          : matrix.makeTranslation(gate.col, WALL_HEIGHT / 2 - 0.3, gate.row),
      );
    }
    this.wallMesh.instanceMatrix.needsUpdate = true;
  }
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- MazeView`
Expected: PASS.

- [ ] **Step 5: Run the full suite**

Run: `npm run typecheck && npm test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/rendering/models/MazeView.ts src/rendering/models/MazeView.spec.ts
git commit -m "MazeView: render tunnel gates as walls that can be opened"
```

---

### Task 7: `SceneRenderer` — wire the toggle in and stop the wrap from streaking

**Files:**
- Modify: `src/rendering/SceneRenderer.ts`

**Interfaces:**
- Consumes: `MazeView.setTunnelGatesOpen` (Task 6), `Maze.tunnelsOpen` (Task 3), `Maze.width` (already public).
- Produces: no new public API — `restoreAllCollectibles()` behavior extends, `interpolate()` behavior extends.

There's no dedicated `SceneRenderer.spec.ts` in this codebase (it needs a WebGL context the test setup doesn't provide) — the two changes here are covered by manual verification in Task 8, matching how the rest of `SceneRenderer` is already tested (indirectly, through `MazeView.spec.ts` and `GameState.spec.ts`).

- [ ] **Step 1: Sync tunnel gate visibility whenever collectibles are restored**

In `src/rendering/SceneRenderer.ts`, update `restoreAllCollectibles`:

```ts
  restoreAllCollectibles(): void {
    this.mazeView.syncWithMaze();
    this.mazeView.setTunnelGatesOpen(this.state.maze.tunnelsOpen);
  }
```

- [ ] **Step 2: Skip interpolation across a tunnel wrap**

Update `interpolate`:

```ts
  private interpolate(mover: MoverState, alpha: number): Snapshot {
    const previous = this.previous.get(mover.id);
    if (!previous) return { col: mover.position.col, row: mover.position.row };

    const wrapped = Math.abs(mover.position.col - previous.col) > this.state.maze.width / 2;
    if (wrapped) return { col: mover.position.col, row: mover.position.row };

    return {
      col: previous.col + (mover.position.col - previous.col) * alpha,
      row: previous.row + (mover.position.row - previous.row) * alpha,
    };
  }
```

- [ ] **Step 3: Run typecheck and the full suite**

Run: `npm run typecheck && npm test`
Expected: PASS — this task touches no tested surface directly, so this just guards against a typo.

- [ ] **Step 4: Commit**

```bash
git add src/rendering/SceneRenderer.ts
git commit -m "SceneRenderer: open/close tunnel gates with the level, snap on wrap"
```

---

### Task 8: Manual verification and README update

**Files:**
- Modify: `README.md` (the "Current scope" bullet list)

**Interfaces:** none — this task is verification plus a one-line doc update.

- [ ] **Step 1: Full automated check**

Run: `npm run typecheck && npm test && npm run build`
Expected: all three succeed.

- [ ] **Step 2: Manual playthrough**

Run: `npm run dev`, open the printed local URL.

- Play (or briefly edit `GameState.level`/use dev tools) until level 3. Confirm:
  - the four border gaps at rows 4 and 10 open visibly the moment level 3 starts;
  - walking the player off the left edge at row 4 or row 10 reappears them on the right edge (and vice versa), at matching speed, with no visible slide across the map;
  - a ghost standing near a tunnel gate never enters it, even when chasing the player through it (it should path around instead);
  - starting a new game after reaching level 3 shows the gates closed again on level 1.

If any of these don't hold, treat it as a bug against the relevant task above — do not patch around it here.

- [ ] **Step 3: Update the README**

In `README.md`, add a bullet to the "Current scope" list (after the maze/collision bullets, e.g. near "Pellets and power pellets..."):

```markdown
- From level 3 onward, two side tunnels let the player (only) wrap from one
  edge of the maze to the other; ghosts cannot use them.
```

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "Document side tunnels in the README"
```
