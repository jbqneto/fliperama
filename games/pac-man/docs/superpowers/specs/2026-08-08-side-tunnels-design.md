# Side tunnels (player-only), from level 3 onward — design

## Problem

The maze is fully enclosed by a wall border. Starting at level 3 — already the
point where ghosts reach full speed (`ghostSpeedMultiplierForLevel`) — the
player should be able to walk off one edge of the maze and reappear on the
opposite edge of the same row, classic-Pac-Man style. Ghosts must never be
able to use this shortcut.

## Placement

Two symmetric tunnel rows: **row 4** and **row 10** of `DEFAULT_MAZE`. Both
are already the only two non-ghost-house rows with no internal walls
(`#.................#` and `#........o........#`), so the tunnel doesn't
change the maze's internal topology — it only opens the existing border wall
at the leftmost and rightmost cell of those two rows.

Row 14 (mentioned during brainstorming) was ruled out: it has internal walls
splitting it into three segments, so it doesn't read as a clean full-width
passage.

## Data model

- New `Tile.Tunnel` value in `src/game/world/Tile.ts`.
- New ASCII symbol `T` in `DEFAULT_MAZE`, replacing the border `#` at
  `(col 0, row 4)`, `(col width-1, row 4)`, `(col 0, row 10)`,
  `(col width-1, row 10)`.
- `MazeParser` parses `T` → `Tile.Tunnel` (same as any other tile; no new
  `MazeDefinition` field needed).

A `Tile.Tunnel` cell always exists in the grid; whether it *behaves* as a
wall or as a passage is controlled by one runtime flag, not by mutating the
tile grid (see below). This keeps `Maze.reset()` — which restores
`initialTiles` — irrelevant to tunnel state, exactly like it's already
irrelevant to nothing else level-specific (level rules are reapplied after
every reset, same pattern as the level-1 bonus power pellet).

## `Maze` changes

```ts
private tunnelsOpen = false;

get tunnelsOpen(): boolean { return this.tunnelsOpen; }

setTunnelsOpen(open: boolean): void {
  this.tunnelsOpen = open;
}

isWalkable(col: number, row: number, kind: EntityKind = 'ghost'): boolean {
  const tile = this.getTile(col, row);
  if (tile === Tile.Wall) return false;
  if (tile === Tile.Tunnel) return this.tunnelsOpen && kind === 'player';
  return true;
}
```

`getTile` is unchanged and keeps returning the raw tile including
`Tile.Tunnel` — callers that need "is this solid" now go through
`isWalkable`, not a `=== Tile.Wall` check.

Defaulting the new `kind` parameter to `'ghost'` keeps every existing
call site that doesn't pass a kind (there's one, in
`GhostAi.spec.ts`) conservative: a tunnel cell reads as blocked unless a
caller explicitly asks on the player's behalf.

## Movement (`MovementSystem`)

`canMoveFrom` gains the mover's `kind` and, when the direct neighbor isn't
walkable, falls back to a wrap check: if the neighbor column is outside
`[0, width)` and the *current* tile is an open tunnel cell walkable by this
`kind`, the move is legal.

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

After the position update inside `updateMover`'s stepping loop, wrap the
column if it left `[0, width)`:

```ts
if (mover.position.col < 0) mover.position.col += this.maze.width;
else if (mover.position.col >= this.maze.width) mover.position.col -= this.maze.width;
```

This is a plain arithmetic wrap, not a teleport-then-snap: a mover crossing
the boundary mid-step reappears at the mirrored fractional offset on the
other side and keeps moving at the same speed, so motion stays continuous.
`mover.tile` re-syncs on the next tile-center check, same as it already does
every step.

Ghosts never reach this branch in practice: `GhostDecisionSystem.legalExits`
calls `maze.isWalkable(..., 'ghost')` (updated call site) when enumerating
exits from a tile, so a tunnel cell never shows up as a legal exit and a
ghost never stands on one to trigger the wrap check.

## Rendering (`MazeView`, `SceneRenderer`)

- `createWalls()` now also instances a wall block for `Tile.Tunnel` cells
  (since at construction time — always level 1 — tunnels are closed), and
  records each tunnel cell's instance index.
- New `MazeView.setTunnelGatesOpen(open: boolean)`: toggles those specific
  instances between their normal matrix and the existing `hiddenMatrix`
  (same technique already used to hide eaten pellets).
- `SceneRenderer.restoreAllCollectibles()` — already called on every new
  game and every level transition — also calls
  `mazeView.setTunnelGatesOpen(state.maze.tunnelsOpen)`, so the visual
  border opens/closes in lockstep with the simulation.
- `SceneRenderer.interpolate()` skips lerping (snaps straight to the
  mover's current position) when the column delta between frames exceeds
  half the maze width — that only ever happens on a tunnel wrap — so the
  player doesn't visibly streak across the whole screen for one frame.

## Level gating

`GAME_CONFIG.tunnelsUnlockLevel = 3` (levels are already why level 3 is a
meaningful difficulty step — it's where ghosts hit full speed). In
`GameState.applyLevelRules()`:

```ts
this.maze.setTunnelsOpen(this.level >= GAME_CONFIG.tunnelsUnlockLevel);
```

Called unconditionally (not `if level >= 3`), so starting a new game after
reaching level 3 correctly re-closes the tunnels when the level resets to 1.

## Out of scope

No per-level maze layout swapping (multiple original mazes is a larger,
separate roadmap item). No vertical tunnels. No visual embellishment beyond
opening the border gap.

## Testing

- `Maze`: `isWalkable` treats a tunnel cell as blocked for `'ghost'`
  regardless of `tunnelsOpen`, blocked for `'player'` when closed, open for
  `'player'` when open.
- `MovementSystem`: a player mover at an open tunnel cell moving outward
  wraps to the mirrored column on the same row at the correct fractional
  offset; a ghost mover at the same cell/direction does not move (tile
  reads as a dead end).
- `GameState`: `applyLevelRules` opens tunnels at level 3 and closes them
  again after `startNewGame()`.
