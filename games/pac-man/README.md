# Three.js Maze Chase

A small **Pac-Man-inspired maze-chase game** built with **TypeScript**, **Three.js**, **Vite**, and **Vitest**.

This repository is intentionally structured as a game-architecture starter rather than as a single-file Three.js demo. Its main rule is:

> **The simulation owns the game. Three.js only visualizes it.**

Maze topology, movement, collision, scoring, ghost decisions, timers, and game state belong to the simulation. The Three.js scene graph is a presentation layer. That boundary makes the project easier to test, debug, extend, optimize, and hand over to an AI coding agent.

## Current scope

The project currently contains:

- Vite + strict TypeScript + Three.js setup.
- A fixed-timestep simulation loop with render interpolation.
- ASCII maze definitions and validation.
- Logical grid coordinates independent of Three.js coordinates.
- Keyboard input (arrows/WASD), pause, restart, and on-screen touch controls.
- Buffered player turns, immediate corridor reversal, wall-constrained movement.
- Pellets and power pellets, consumed at every tile center the player crosses.
- From level 3 onward, two side tunnels let the player (only) wrap from one
  edge of the maze to the other; ghosts cannot use them.
- Four ghosts with distinct target strategies (Blinky, Pinky, Inky, Clyde).
- A global scatter/chase scheduler plus frightened and eaten ghost states.
- A full phase machine: ready, playing, paused, life-lost, level-complete, game-over.
- Lives, respawn, level progression, and high score.
- 3D presentation: an animated player, ghosts whose eyes track their direction,
  instanced maze geometry, bloom, and a camera that reframes for any aspect ratio.
- Resource ownership/disposal for Three.js geometry/materials.
- Unit tests for maze parsing, movement, ghost behaviour, and game state.
- A detailed `agent.md` engineering contract for AI-assisted development.

The starter is **not** intended to be a pixel-perfect clone of the original Pac-Man implementation or a distributable package containing proprietary assets.

## Tech stack

- TypeScript 7
- Three.js 0.185
- Vite 8
- Vitest 4

The versions in `package.json` were selected when this repository was generated. Upgrade intentionally; do not mix dependency upgrades with unrelated gameplay changes.

## Requirements

Use a Node.js version supported by the Vite release declared in `package.json`.

## Getting started

```bash
npm install
npm run dev
```

Vite prints the local URL in the terminal.

Other useful commands:

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

## Controls

| Action | Keyboard |
|---|---|
| Move up | `ArrowUp` / `W` |
| Move down | `ArrowDown` / `S` |
| Move left | `ArrowLeft` / `A` |
| Move right | `ArrowRight` / `D` |
| Pause / resume | `P` / `Esc` |
| Restart after game over | `Enter` / `Space` |

On touch devices an on-screen D-pad appears automatically, and tapping an
overlay acts as confirm.

The input system stores the latest requested direction. Movement changes direction when that turn becomes legal, rather than requiring the key to be pressed on exactly the frame the player reaches an intersection.

## Project structure

```text
pacman-threejs-starter/
├── README.md
├── agent.md
├── AGENTS.md
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
└── src/
    ├── main.ts
    ├── styles.css
    ├── game/
    │   ├── Game.ts
    │   ├── GameLoop.ts
    │   ├── GameState.ts
    │   ├── GameState.spec.ts
    │   ├── ai/
    │   │   ├── GhostAi.ts
    │   │   ├── GhostAi.spec.ts
    │   │   ├── GhostDecisionSystem.ts
    │   │   ├── GhostModeScheduler.ts
    │   │   └── GhostTargetStrategy.ts
    │   ├── config/
    │   │   └── gameConfig.ts
    │   ├── core/
    │   │   ├── Direction.ts
    │   │   ├── Entity.ts
    │   │   └── GridPosition.ts
    │   ├── data/
    │   │   └── maze.ts
    │   ├── input/
    │   │   └── InputSystem.ts
    │   ├── systems/
    │   │   ├── CollisionSystem.ts
    │   │   ├── MovementSystem.ts
    │   │   ├── MovementSystem.spec.ts
    │   │   └── PelletSystem.ts
    │   └── world/
    │       ├── Maze.ts
    │       ├── MazeParser.ts
    │       ├── MazeParser.spec.ts
    │       └── Tile.ts
    ├── rendering/
    │   ├── ResourceBin.ts
    │   ├── SceneRenderer.ts
    │   ├── palette.ts
    │   └── models/
    │       ├── GhostModel.ts
    │       ├── MazeView.ts
    │       └── PlayerModel.ts
    └── ui/
        └── Hud.ts
```

## Architecture

### Simulation layer

Everything under `src/game` represents the game model or transforms it.

Typical simulation responsibilities:

- legal movement;
- maze topology;
- entity positions;
- collectible state;
- score;
- lives;
- ghost modes;
- target selection;
- collision rules;
- timers;
- state transitions.

Simulation code must not ask a `THREE.Mesh` where an entity is.

### Rendering layer

`src/rendering` converts simulation state to Three.js visuals.

It may:

- build meshes and materials;
- create lights and cameras;
- synchronize object transforms;
- animate visuals;
- render effects;
- manage GPU resources.

It must not decide whether a wall can be crossed, whether a pellet was eaten, how many points are awarded, or which tile a ghost targets.

### UI layer

`src/ui` owns browser UI such as score, lives, menus, pause state, and debugging overlays.

### Input layer

The browser event handler creates **intent**, not movement.

```text
keyboard
   ↓
requestedDirection
   ↓
fixed simulation update
   ↓
movement system
   ↓
logical player position
   ↓
renderer sync
```

This distinction is central to keeping controls deterministic and testable.

## Game loop

The project uses an accumulator-based fixed simulation timestep:

```text
requestAnimationFrame
       |
       v
measure frame delta
       |
       v
clamp pathological delta
       |
       v
accumulate elapsed time
       |
       +---- while accumulator >= fixed step
       |          update simulation
       |          accumulator -= fixed step
       |
       v
render current state
```

The initial fixed step is `1 / 60` second.

This is preferable to driving gameplay directly from a variable frame delta because it gives more predictable movement, collision, timers, tests, and replay/debug behavior.

Rendering remains tied to `requestAnimationFrame`.

## Coordinate model

The game is logically two-dimensional even though it is rendered in 3D:

```text
maze column -> world X
maze row    -> world Z
visual height -> world Y
```

An entity halfway between two tile centers might have:

```text
position.col = 4.5
position.row = 7.0
```

The renderer can project it directly:

```ts
mesh.position.set(
  entity.position.col,
  visualHeight,
  entity.position.row,
);
```

Never replace the logical coordinates with `mesh.position` as the gameplay authority.

## Maze format

`src/game/data/maze.ts` stores a level as strings.

| Symbol | Meaning |
|---|---|
| `#` | wall |
| `.` | pellet |
| `o` | power pellet |
| `P` | player spawn |
| `G` | ghost spawn |
| space | traversable empty tile |

Example:

```text
#######
#P...G#
#.###.#
#.....#
#######
```

`MazeParser` validates the input and creates the domain `Maze`.

This representation is deliberately simple. A future JSON level format or editor can still produce the same `MazeDefinition` without forcing the rest of the game to change.

## Movement model

Movement is cardinal only:

- up;
- down;
- left;
- right.

`MovementSystem` owns physical movement through the grid.

The player stores both:

- `direction`: what it is currently doing;
- `requestedDirection`: what the player most recently asked to do.

At a legal tile center the buffered direction takes priority.

Reversal can happen immediately in a corridor because it does not require a perpendicular turn through a wall corner.

The current implementation is a starter, not the final arcade-accuracy implementation. Before increasing movement speed or adding tunnels, expand its edge-case tests.

## Ghost AI

Ghost behaviour is split into four collaborating pieces, so a personality can
change without touching movement and the schedule can change without touching
personalities:

| Piece | Responsibility |
|---|---|
| `GhostModeScheduler` | The global scatter/chase clock and frightened durations. |
| `GhostTargetStrategy` | Which tile each personality aims at. |
| `GhostDecisionSystem` | Legal exits, no-reverse rule, and tie-breaking. |
| `GhostAi` | Composition root; owns modes, speeds, and forced reversals. |

Targets follow the arcade behaviour: Blinky aims at the player's tile, Pinky
four tiles ahead, Inky doubles the vector from Blinky through a point two tiles
ahead, and Clyde chases only while more than eight tiles away. Ties at
intersections break up, left, down, right.

### The decision/movement contract

A mover travelling fast enough crosses several tile centers inside one fixed
step. A decision taken once per frame would therefore be applied to a stale
position and miss every intersection in between — the ghosts would run straight
until they hit a wall.

`MovementSystem.updateMover` takes an optional `TileCenterHandler` and calls it
at **every** center it crosses. Ghost steering and pellet consumption both hang
off that hook. `GhostAi.spec.ts` guards the behaviour.

## Why no physics engine?

A maze-chase game is grid-constrained. A rigid-body physics engine adds unnecessary continuous collision behavior, tuning, dependencies, and sources of nondeterminism.

Use explicit topology and tile rules instead.

## Why no ECS yet?

An Entity Component System could be justified later, but it is unnecessary abstraction for the initial scope.

Add architectural machinery because measured complexity requires it, not because game engines commonly use it.

## Why DOM for the HUD?

HTML is simpler for responsive and accessible score/lives/menu UI.

Three.js should render the game world. It does not need to render every interface element.

## Recommended roadmap

### Milestone 1 — movement correctness

- increase movement test coverage;
- test buffered perpendicular turns;
- test reversals at multiple offsets;
- add tunnel topology;
- add pause/restart;
- verify movement at low and high frame rates.

### Milestone 2 — game state

- explicit READY state;
- life lost state;
- respawn;
- game over;
- level complete;
- level reset;
- restart.

### Milestone 3 — ghost architecture

- intersection model;
- stable tie-breaking;
- chase target strategies;
- scatter targets;
- chase/scatter scheduler;
- frightened mode;
- eaten/returning state.

### Milestone 4 — visual identity

Only after core rules are reliable:

- an original animated player model;
- original ghost models;
- direction-aware visual animation;
- maze visual refinement;
- restrained post-processing;
- frightened/death effects.

### Milestone 5 — audio

Introduce audio as a presentation service reacting to semantic game events.

Do not play sounds directly from movement/collision algorithms.

### Milestone 6 — product polish

- multiple levels;
- high score persistence;
- title/start screen;
- mobile/swipe controls;
- settings;
- accessibility improvements;
- difficulty progression;
- performance profiling.

## Testing strategy

Most gameplay code should be testable without creating a WebGL context.

High-value tests include:

- malformed maze definitions;
- walls and walkable neighbors;
- buffered turns;
- reversals;
- tunnels;
- pellets consumed exactly once;
- scoring;
- ghost legal direction selection;
- ghost target strategies;
- collision rules;
- frightened timers;
- lives/reset;
- win condition.

Use tiny purpose-built maze fixtures rather than the complete production level when testing a single rule.

## Performance guidelines

Clarity comes first for this project size, but preserve sane rendering habits:

- reuse geometries and materials;
- cap renderer pixel ratio;
- do not rebuild the maze each frame;
- avoid per-frame allocations in hot paths;
- store direct references to dynamic objects instead of searching the scene every frame;
- dispose GPU resources when their owner is destroyed;
- never dispose a shared geometry/material merely because one visual instance disappears;
- use `InstancedMesh` for repeated geometry only when profiling or scale makes it worthwhile.

## First serious MVP acceptance criteria

The game is not a serious MVP until:

- movement cannot cross walls;
- turns buffer predictably;
- tunnels work;
- refresh rate does not change game behavior;
- pellets are consumed once;
- scoring is correct;
- ghosts always choose legal paths;
- ghost behavior is deterministic where expected;
- power pellets and frightened mode work;
- lives and respawn work;
- restart does not leak listeners or WebGL resources;
- `npm run typecheck` passes;
- `npm test` passes;
- `npm run build` passes;
- gameplay logic does not depend on Three.js objects.

## AI-assisted development

Any coding agent should read [`agent.md`](./agent.md) completely before significant changes.

That document is intentionally stricter and more detailed than this README. It describes ownership boundaries, implementation order, testing requirements, AI workflow, performance rules, ghost-AI architecture, failure modes, and definition of done.

`AGENTS.md` is included as a discovery entry point for coding tools that automatically look for that conventional filename.

## Intellectual-property note

This codebase is suitable for studying and implementing the **mechanics** of a classic maze-chase game.

For a public or commercial release, use an original game name, original character art, original maze layouts, original audio, and original branding unless you have the necessary rights to third-party assets.
