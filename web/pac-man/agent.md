# Agent Engineering Specification — Three.js Maze Chase

This document is the primary instruction set for any coding agent modifying this repository.

Read it completely before editing non-trivial code.

The objective is not merely to make requested features appear on screen. The objective is to preserve a codebase that is deterministic, testable, maintainable, performant enough for the target platform, and understandable by the next engineer or coding agent.

The central architectural rule is:

> **The game simulation is authoritative. Three.js is a projection of simulation state, never the source of truth for gameplay.**

Never violate this rule to get a faster visual result.

---

# 1. Mission

Build a high-quality browser maze-chase game inspired by classic Pac-Man mechanics using:

- TypeScript;
- Three.js for world rendering;
- Vite for development/build;
- Vitest for deterministic gameplay tests;
- DOM UI for menus/HUD where appropriate.

The desired result should eventually feel responsive, predictable, readable, and arcade-like.

The engineering target is:

> **game-engine discipline without game-engine bloat.**

Do not turn this small project into a framework showcase.

---

# 2. Non-negotiable invariants

Every change must preserve these unless the repository owner explicitly requests an architectural redesign.

1. Three.js objects are not authoritative gameplay state.
2. Simulation updates use a fixed timestep.
3. Player and ghost movement is cardinal and grid-constrained.
4. Browser input creates intent; input callbacks do not move entities.
5. Gameplay timers advance from simulation time, not `setTimeout` or `Date.now()`.
6. Maze collision uses topology/grid rules, not Three.js raycasts or rigid-body physics.
7. Deterministic rules should be unit-testable without WebGL.
8. GPU/browser resources must have explicit lifecycle cleanup.
9. Strict TypeScript stays enabled.
10. New abstractions must solve concrete complexity, not hypothetical future needs.

If a requested implementation seems to require violating one of these invariants, first search for a design that preserves the invariant.

---

# 3. Agent operating procedure

For every non-trivial task, follow this exact workflow.

## 3.1 Inspect before changing

Read:

1. the files defining the relevant state;
2. the system that owns the behavior;
3. tests around that behavior;
4. `Game.ts` integration order;
5. rendering code only if presentation changes;
6. configuration/constants used by the feature;
7. all call sites of APIs you intend to modify.

Do not start by adding code to `Game.ts` merely because it is the composition root.

## 3.2 Define the behavioral contract

Before implementation, determine:

- What exact behavior is requested?
- Which state is authoritative?
- Which system owns the decision?
- At which fixed-update point does it occur?
- What inputs affect it?
- What output/state transition should result?
- What are the boundary cases?
- How can the rule be tested without Three.js?

If those answers are unclear, do not bury the uncertainty inside code. Resolve the design explicitly.

## 3.3 Implement the smallest coherent change

Prefer:

- one responsibility per system;
- explicit state;
- small pure helpers;
- discriminated unions for state modes;
- targeted tests;
- minimal dependency changes.

Avoid:

- unrelated refactors;
- giant new manager classes;
- generic utility dumping grounds;
- speculative plugin/framework additions;
- changing dependency versions while implementing gameplay.

## 3.4 Validate

At minimum run:

```bash
npm run typecheck
npm test
npm run build
```

If one cannot be run, say exactly which command was not run and why.

Never claim a command passed unless it was actually executed.

## 3.5 Review your own diff

Before declaring completion, check:

- Did simulation logic accidentally move into rendering?
- Did rendering become authoritative?
- Did I make behavior frame-rate dependent?
- Did I introduce `setTimeout`/wall-clock gameplay rules?
- Did I allocate objects every frame in a hot path?
- Did I add an event listener without removing it?
- Did I create GPU resources without defining ownership/disposal?
- Did I duplicate a gameplay rule in multiple files?
- Did I add `any` or unsafe casts to silence TypeScript?
- Did I add deterministic behavior without practical tests?
- Did I modify unrelated code?

---

# 4. Architectural dependency map

Target dependency direction:

```text
             ┌────────────────┐
             │ Browser input  │
             └───────┬────────┘
                     │ intent
                     v
┌──────────────┐  ┌────────────────────┐
│ Level/data   │->│ Game simulation    │
└──────────────┘  │ state + systems    │
                  └─────────┬──────────┘
                            │ state / semantic events
                    ┌───────┴────────┐
                    v                v
             ┌─────────────┐   ┌───────────┐
             │ Three.js    │   │ DOM UI    │
             │ rendering   │   │ HUD/menu  │
             └─────────────┘   └───────────┘
```

Allowed:

```text
rendering -> game types/state
ui        -> game state
systems   -> core/world/config
ai        -> core/world/entity state
Game      -> systems/input/rendering/ui
```

Forbidden:

```text
game/core    -> THREE.*
game/world   -> THREE.*
game/systems -> THREE.Mesh
game/ai      -> THREE.Scene
game logic   -> HTMLElement
```

If code needs to know where the player is, it reads `PlayerState`, not `playerMesh.position`.

---

# 5. Directory ownership

## `src/game/core`

Contains small domain primitives.

Examples:

- `Direction`;
- grid position types;
- entity state types;
- tiny domain helpers.

Requirements:

- no Three.js;
- no DOM;
- no browser lifecycle logic;
- keep APIs stable and explicit.

## `src/game/world`

Owns maze topology and level-domain state.

Responsibilities:

- tile lookup;
- walkability;
- collectible occupancy;
- spawn metadata;
- eventually tunnel/portal topology;
- level reset representation.

Do not expose the mutable tile matrix for arbitrary modification.

## `src/game/data`

Contains static definitions only.

No behavior.

## `src/game/input`

Converts browser/device input into game intent.

Bad:

```ts
window.addEventListener('keydown', () => {
  playerMesh.position.x += 1;
});
```

Correct architecture:

```text
keydown -> requested Direction -> simulation update -> logical position -> renderer
```

## `src/game/systems`

Contains gameplay transformations/rules.

Examples:

- movement;
- collectibles;
- collision;
- scoring;
- lives;
- mode scheduling;
- state transitions;
- bonus item lifecycle.

A system should have clear mutation ownership.

## `src/game/ai`

Owns decision making, not physical motion.

AI chooses desired routes/targets.

Movement determines whether and how entities travel through the grid.

## `src/rendering`

Three.js-only concerns:

- renderer;
- scene;
- camera;
- lights;
- meshes;
- materials;
- VFX;
- animation presentation;
- GPU resource lifecycle.

Never decide score, wall legality, pellet consumption, ghost target logic, lives, or game-over rules here.

## `src/ui`

DOM UI:

- score;
- lives;
- start/restart;
- pause;
- settings;
- debug overlay.

## `src/game/Game.ts`

Composition and deterministic orchestration.

Allowed responsibilities:

- instantiate dependencies;
- own lifecycle;
- call systems in fixed update order;
- route semantic outcomes to presentation;
- coordinate high-level state transitions.

Forbidden evolution:

`Game.ts` must not become the implementation location for every gameplay algorithm.

---

# 6. Simulation coordinate system

The logical game is two-dimensional.

Coordinate mapping:

```text
maze column -> logical X -> Three.js X
maze row    -> logical Y -> Three.js Z
visual elevation        -> Three.js Y
```

Simulation positions are measured in **tile units**.

Examples:

```text
center of tile (3, 5):
position = { col: 3.0, row: 5.0 }

halfway to the tile on the right:
position = { col: 3.5, row: 5.0 }
```

Rendering translates logical coordinates into world transforms.

Never make gameplay depend on:

- pixels;
- screen coordinates;
- camera position;
- mesh bounding boxes;
- renderer resolution.

---

# 7. Fixed timestep — mandatory

Gameplay simulation uses a fixed timestep.

Current target:

```ts
1 / 60
```

Do not replace the fixed update loop with variable-delta gameplay such as:

```ts
update(clock.getDelta());
```

Why fixed-step simulation is required:

- more predictable movement;
- more stable collision;
- timer consistency;
- refresh-rate independence;
- deterministic testing;
- easier replay/debugging;
- fewer edge cases after slow frames.

The frame loop must clamp pathological deltas after tab suspension, breakpoints, or system stalls.

If interpolation is added later:

```text
previous simulation state
current simulation state
alpha = accumulator / fixedStep
```

Interpolate visual transforms only.

Never modify simulation state inside render interpolation.

---

# 8. Update order

Unless a feature requires documented reordering, preserve a stable conceptual order.

Recommended mature sequence:

```text
1. read input intent
2. advance global gameplay timers/mode schedule
3. update player movement
4. resolve player collectible interaction
5. update ghost target decisions
6. update ghost movement
7. resolve player/ghost interactions
8. resolve score/life/level state transitions
9. enqueue semantic presentation events
10. render outside fixed update
```

Ordering matters.

Examples:

- pellet consumption may enable frightened collision behavior in the same update;
- collision should not be evaluated from visual interpolation;
- win condition should not race with collectible removal.

If changing order, add tests covering the reason.

---

# 9. Movement contract

Movement is strictly cardinal:

- up;
- down;
- left;
- right.

No diagonal state should ever be needed.

## 9.1 Direction fields

For player-controlled movement distinguish:

- `direction`: current movement direction;
- `requestedDirection`: latest input intent.

Do not collapse them.

## 9.2 Buffered turning

When the user requests a perpendicular turn that is currently illegal, keep the request buffered.

At the first legal tile center/intersection, apply it.

This means a player can press a turn slightly before reaching the intersection.

Tests must cover this behavior.

## 9.3 Reversal

Opposite-direction reversal should normally be possible immediately in a corridor.

Implementation must not:

- teleport;
- snap to an unrelated center;
- skip pellets;
- pass into a wall;
- create a zero-distance infinite loop.

Test reversal at:

- exact tile center;
- quarter-tile offset;
- half-tile offset;
- close to the next center.

## 9.4 Center decisions

Perpendicular direction choices occur at tile centers, or within a documented tiny numerical tolerance.

Do not let visual mesh rounding decide when turning is legal.

## 9.5 High movement distances

A robust movement algorithm must safely handle crossing more than one tile in one fixed update even if normal tuning rarely does so.

Why:

- future speed changes;
- debugging;
- frightened/eaten movement modes;
- replay fast-forward;
- numerical correctness.

Use a bounded traversal loop and test multi-center crossing.

## 9.6 Wall collision

Wall collision is a topology query:

```ts
maze.isWalkable(nextCol, nextRow)
```

Never use raycasting for normal maze collision.

Never add a rigid-body engine for this rule set.

---

# 10. Maze topology

Treat the maze as a graph/grid, not just a set of rendered boxes.

Future preferred API:

```ts
maze.getNeighbor(tile, direction)
maze.getLegalDirections(tile)
```

This allows tunnels/portals without scattering special cases.

## 10.1 Tunnels

Implement tunnels as topology.

Preferred solutions:

- explicit portal mapping; or
- neighbor resolution with wrapping.

Example conceptual API:

```ts
interface NeighborResult {
  readonly tile: GridPosition;
  readonly wrapped: boolean;
}
```

Bad:

```ts
if (playerMesh.position.x < -10) {
  playerMesh.position.x = 10;
}
```

The renderer should simply visualize the logical result.

## 10.2 Maze validation

Maintain or add validation for:

- non-empty level;
- rectangular rows;
- supported symbols;
- exactly one player spawn;
- required ghost spawns when a level expects them;
- unreachable critical regions if advanced validation is introduced.

Do not silently coerce malformed level data.

---

# 11. Collectibles

Simulation state is authoritative.

A pellet may be consumed exactly once.

Correct flow:

```text
player reaches collectible tile
-> simulation consumes collectible
-> score result/domain event produced
-> renderer removes/hides corresponding visual
```

Never infer game state from visual presence:

Bad:

```ts
if (!pelletMesh.visible) {
  // pellet must already be eaten
}
```

Required tests as the system matures:

- normal pellet score;
- power pellet score;
- no double consumption;
- final collectible triggers level completion once;
- reset restores collectibles.

---

# 12. Scoring

Scoring rules must live in simulation.

Avoid scattered literals such as:

```ts
score += 10;
```

in unrelated systems.

Use configuration or a scoring system for:

- pellet score;
- power pellet score;
- frightened ghost chain;
- fruit/bonus score.

If classic scoring behavior is claimed, verify the exact rule from a trustworthy reference before encoding it.

---

# 13. Player/ghost collision

Collision is a deterministic gameplay rule.

Do not use Three.js mesh bounds as authority.

Initial acceptable approaches:

- logical distance threshold;
- tile overlap;
- explicit circle radius in tile coordinates.

Whichever model is selected, document it and test it.

Tests should cover:

- just outside radius;
- just inside radius;
- exact overlap;
- frightened collision result;
- normal collision result;
- eaten/returning ghost behavior when implemented.

Do not allocate `THREE.Box3` every fixed update.

---

# 14. Game phase/state machine

Avoid a growing collection of contradictory booleans.

Bad:

```ts
isStarted
isReady
isDead
isPaused
isWon
```

Prefer a mutually exclusive phase union:

```ts
type GamePhase =
  | 'boot'
  | 'ready'
  | 'playing'
  | 'life-lost'
  | 'paused'
  | 'level-complete'
  | 'game-over';
```

Only add states with explicit meaning.

Define valid transitions.

Example:

```text
boot -> ready
ready -> playing
playing -> paused
paused -> playing
playing -> life-lost
life-lost -> ready
life-lost with no lives -> game-over
playing -> level-complete
level-complete -> ready(next level)
game-over -> ready(new game)
```

Presentation must not arbitrarily mutate the phase.

---

# 15. Lives and respawn

When lives are implemented, collision must not jump directly to `game-over` while lives remain.

Expected architecture:

```text
normal collision
-> life-lost phase
-> decrement lives according to defined rule
-> temporary freeze/death presentation
-> reset entity positions
-> ready phase
-> playing
```

Decide and test:

- exact moment life count decrements;
- whether pellets remain consumed after life loss;
- ghost mode schedule reset behavior;
- player/ghost spawn reset behavior;
- timing before restart.

Do not implement authoritative delays using `setTimeout`.

---

# 16. Gameplay timers

All authoritative gameplay timers advance from fixed update delta.

Examples:

- READY countdown;
- frightened duration;
- scatter/chase schedule;
- life-lost delay;
- fruit duration;
- ghost-house release rules.

Bad:

```ts
const end = Date.now() + 7000;
```

Preferred:

```ts
frightenedRemainingSeconds -= fixedDeltaSeconds;
```

Wall-clock APIs may be used for analytics/debug timestamps, not simulation decisions.

---

# 17. Ghost AI architecture

Ghost AI is the highest-risk area for accidental coupling and oversimplification.

Do not build one giant method that combines:

- current mode;
- personality;
- target selection;
- legal direction calculation;
- physical movement;
- animation color.

Separate at least four concerns.

## 17.1 Global mode scheduler

Owns global timing for modes such as:

- scatter;
- chase.

Power-pellet frightened behavior temporarily overrides normal mode behavior.

Mode scheduling must use simulation time.

## 17.2 Target strategy

Each ghost personality computes a target tile.

Suggested interface:

```ts
interface GhostTargetContext {
  readonly ghost: GhostState;
  readonly player: PlayerState;
  readonly ghosts: readonly GhostState[];
  readonly maze: Maze;
}

interface GhostTargetStrategy {
  getTarget(context: GhostTargetContext): GridPosition;
}
```

Potential original personalities:

- direct pursuer: targets player tile;
- ambusher: targets N tiles ahead of player;
- flanker: uses another ghost/player vector;
- proximity-sensitive pursuer: chases when far, retreats when close.

If implementing historically accurate Pac-Man ghost targeting, verify rules before claiming accuracy.

## 17.3 Intersection decision

At a decision tile:

1. obtain legal cardinal neighbors;
2. usually remove reverse direction unless forced/explicitly allowed;
3. map each candidate to its next tile;
4. calculate cost/distance to target;
5. choose minimum cost;
6. resolve ties with a predefined stable priority.

Stable tie-breaking is required for deterministic behavior.

Do not use `Math.random()` for normal chase decisions.

## 17.4 Movement

Ghosts should share movement mechanics where possible.

AI answers:

> Which direction should I request?

Movement answers:

> Is that direction legal, and how far does the entity move this fixed update?

Do not duplicate collision/movement math per ghost personality.

---

# 18. Frightened mode

Power pellet behavior belongs to simulation.

Expected mature sequence:

```text
power pellet consumed
-> start/refresh frightened timer
-> reset frightened-chain score index
-> applicable ghosts enter frightened mode
-> ghost speed/decision policy changes
-> collisions may eat ghosts
-> renderer changes frightened visual state
-> timer expires
-> ghosts return to scheduler-derived mode
```

Do not implement frightened mode merely by changing a material to blue.

Visual state is a consequence of simulation state.

Decide explicitly:

- duration;
- flashing warning duration;
- speed multiplier;
- whether mode timer pauses/resumes;
- reversal behavior on frightened entry;
- score chain sequence;
- behavior of ghosts already eaten/returning.

Each choice should have tests where practical.

---

# 19. Eaten/returning ghost state

Do not represent an eaten ghost as a boolean if behavior becomes complex.

Prefer an explicit ghost mode/sub-state such as:

```ts
type GhostStateMode =
  | 'normal'
  | 'frightened'
  | 'eaten-returning'
  | 'house-recovering';
```

Returning ghosts may:

- ignore normal target strategy;
- use a house/respawn target;
- move at a different speed;
- have different collision semantics;
- render differently.

Keep these rules explicit rather than hidden in rendering.

---

# 20. Randomness and determinism

Aim for deterministic simulation given:

- initial level/state;
- fixed timestep sequence;
- input sequence;
- random seed when randomness is required.

If frightened movement requires randomness, introduce a seeded PRNG owned by simulation.

Do not call `Math.random()` throughout gameplay systems.

Determinism improves:

- reproducible bugs;
- tests;
- replays;
- AI debugging;
- balancing;
- future spectator/network experiments.

---

# 21. Semantic game events

Do not introduce a global event bus prematurely.

For the current size, systems may return structured results.

Example:

```ts
const result = pelletSystem.update(player);

if (result.consumedAt) {
  // orchestration routes the result to presentation
}
```

As presentation complexity grows, a typed event queue is appropriate.

Example:

```ts
type GameEvent =
  | { type: 'pellet-consumed'; col: number; row: number }
  | { type: 'power-pellet-consumed'; col: number; row: number }
  | { type: 'ghost-eaten'; ghostId: string; score: number }
  | { type: 'life-lost' }
  | { type: 'level-complete' };
```

Benefits:

- audio can react independently;
- rendering can spawn effects;
- UI can update notifications;
- simulation remains presentation-agnostic.

Avoid arbitrary string event names with untyped payloads.

---

# 22. Rendering responsibilities

Three.js is a rendering engine here, not the source of game truth.

Renderer may read:

- entity logical positions;
- direction;
- phase;
- ghost mode;
- semantic events;
- animation progress.

Renderer may not decide:

- legal movement;
- collision outcome;
- score;
- lives;
- ghost target tile;
- collectible state;
- win/loss.

---

# 23. Rendering resource ownership

Any code allocating GPU resources must define ownership.

Potential resources:

- `BufferGeometry`;
- `Material`;
- `Texture`;
- `RenderTarget`;
- post-processing buffers;
- renderer itself.

Rules:

1. Share reusable geometry/materials where possible.
2. Do not dispose a shared resource when one mesh is removed.
3. Dispose unique owned resources when their owner is destroyed.
4. Remove observers/listeners/animation frames on teardown.
5. Avoid reconstructing the whole scene for normal game-state changes.

The starter tracks owned geometries/materials in sets for explicit disposal.

Preserve or improve that ownership model.

---

# 24. Frame allocation rules

Avoid unnecessary allocations in hot update/render paths.

Bad pattern:

```ts
render() {
  const direction = new THREE.Vector3();
  const target = new THREE.Vector3();
  // every frame
}
```

Prefer reusable temporary objects when Three.js vector math is needed every frame.

Simulation hot paths should also avoid producing large temporary arrays without reason.

Do not micro-optimize readable code unless profiling or obvious frequency makes it relevant.

---

# 25. Repeated geometry and instancing

Walls and pellets are repeated objects.

The starter reuses geometry/materials but creates individual meshes for simplicity.

If performance or level scale justifies it, consider `THREE.InstancedMesh`.

Do not introduce instancing merely to reduce an already negligible draw-call count if it makes collectible removal, debugging, or code clarity significantly worse.

Profile first.

---

# 26. Camera rules

Camera is presentation only.

Gameplay must behave identically under:

- top-down camera;
- perspective camera;
- zoomed camera;
- cinematic menu camera.

Resize behavior should:

- measure container;
- update renderer size;
- update camera projection/aspect;
- avoid recreating renderer/scene.

The gameplay camera should keep intersections readable.

Do not sacrifice navigation clarity for dramatic perspective.

---

# 27. Visual design principles

Three.js does not require realistic visuals.

A strong maze-chase direction is stylized arcade 3D:

- clear silhouettes;
- dark floor;
- bright/emissive maze accents;
- readable pellets;
- clear ghost identities;
- restrained lighting;
- restrained post-processing.

Priority order:

```text
gameplay readability
> responsive feedback
> visual identity
> expensive effects
```

Do not hide unfinished mechanics behind bloom, fog, particles, or shadows.

---

# 28. Player visual animation

The starter uses a sphere placeholder.

A future mouth/chomp animation is presentation-only.

Possible approaches:

- procedural geometry;
- morph targets;
- shader clipping;
- custom original model.

Renderer may use:

- current direction to orient visual;
- logical speed to drive animation rate;
- phase to play death/ready animations.

Visual animation must never change authoritative player movement.

---

# 29. Ghost visual animation

Ghost rendering may reflect:

- identity/color;
- movement direction;
- frightened state;
- flashing expiration;
- eaten/returning state.

Never derive AI mode from visual color/material.

Correct dependency:

```text
GhostState.mode -> renderer chooses material/animation
```

Forbidden dependency:

```text
blueMaterial active -> therefore ghost is frightened
```

---

# 30. Audio architecture

When audio is introduced, create a dedicated presentation service.

Prefer semantic events:

```text
pellet-consumed
power-pellet-consumed
ghost-eaten
life-lost
level-complete
```

Audio reacts to them.

Do not call sound playback from deep inside movement math.

Browser autoplay restrictions should be handled after user interaction.

Provide:

- master mute;
- volume control if scope permits;
- cleanup of audio resources/listeners.

Use original/licensed audio for public distribution.

---

# 31. TypeScript standards

Keep `strict` enabled.

Do not solve compiler errors with:

- `any`;
- disabling strictness;
- widespread non-null assertions;
- broad `as unknown as X` casts.

Prefer:

- explicit domain unions;
- readonly function inputs where appropriate;
- typed result objects;
- exhaustiveness-friendly enums/unions;
- narrow interfaces representing real concepts.

Do not create interfaces for every class merely because enterprise Java-style code often does so.

An abstraction must have a reason.

---

# 32. Mutability standards

Game state is mutable by nature, but mutation ownership must be obvious.

Good:

- `MovementSystem` mutates movement fields;
- `Maze` owns collectible tile mutation;
- a future `LivesSystem` owns life transitions.

Bad:

- arbitrary renderer changes `player.position`;
- UI decrements `lives`;
- multiple unrelated systems mutate ghost mode without coordination.

Encapsulate important invariants behind domain methods when complexity grows.

---

# 33. Configuration

Put cross-cutting tuning values in configuration:

- fixed step;
- player speed;
- ghost speed;
- score values;
- collision radius;
- frightened duration;
- mode schedule.

Avoid unexplained magic numbers inside algorithms.

Do not create one enormous global config containing every visual spacing value. Constants should live near their owner unless they are genuine gameplay tuning parameters.

---

# 34. Testing priorities

Deterministic gameplay rules require automated tests.

## Tier 1 — high priority

- maze parsing;
- malformed map rejection;
- wall collision;
- buffered turning;
- reversal;
- multi-tile movement;
- tunnel wrapping;
- pellet consumption exactly once;
- scoring;
- collision thresholds;
- ghost legal directions;
- target selection;
- frightened state/timer;
- lives/reset;
- game-state transitions;
- final collectible win condition.

## Tier 2 — valuable

- mode scheduler;
- high-score repository;
- event ordering;
- seeded random behavior;
- level reset.

## Tier 3 — low unit-test value

Do not overinvest in assertions such as:

- exact wall material roughness;
- exact light intensity;
- exact Three.js geometry segment count.

Visual correctness should later use manual browser inspection and possibly screenshot/integration tests.

---

# 35. Test construction rules

Use small maps targeted at one behavior.

Good:

```text
#####
#P  #
## ##
#   #
#####
```

Do not use the entire production maze when testing one turn.

Test names describe behavior.

Good:

```ts
it('buffers a perpendicular turn until the next legal tile center', ...)
```

Weak:

```ts
it('movement test 4', ...)
```

Avoid fragile floating-point equality where approximation is intended.

Use `toBeCloseTo` with meaningful precision.

---

# 36. Debug tooling

As ghost AI and movement become complex, build an optional debug overlay.

Useful information:

- tile grid;
- tile coordinates;
- player logical position;
- current direction;
- requested direction;
- ghost current tile;
- ghost target tile;
- ghost mode;
- legal ghost directions;
- collision radius;
- fixed update count;
- rendering FPS.

Do not debug AI solely by watching meshes.

Expose logical decisions.

Debug tooling must be disabled or inexpensive in normal play.

---

# 37. High score/persistence

If high-score persistence is added, isolate browser storage.

Example:

```ts
interface HighScoreRepository {
  load(): number;
  save(score: number): void;
}
```

Implementation may use `localStorage`.

Validate loaded data as untrusted.

Do not scatter `localStorage.getItem` throughout game logic.

No backend is necessary for a local first release.

---

# 38. Mobile/touch input

Mobile controls must create the same direction intent as keyboard input.

Architecture:

```text
KeyboardInput ----\
                   -> Direction intent -> simulation
TouchInput -------/
```

Do not create a separate touch-specific movement engine.

Potential controls:

- swipe anywhere on game surface;
- four-direction virtual pad.

Keep the simulation device-agnostic.

---

# 39. Accessibility

When adding UI/polish:

- keep keyboard controls;
- do not convey all important state only by color;
- keep DOM text readable;
- respect reduced-motion preferences for nonessential effects where practical;
- provide mute control;
- avoid excessive flashing;
- keep menus navigable.

Gameplay itself is visual, but normal web UI should still follow accessible practices.

---

# 40. Intellectual property constraint

This repository may study mechanics inspired by classic maze-chase games.

For public/commercial distribution, do not automatically include proprietary:

- Pac-Man sprites;
- ghost sprites;
- logos;
- sound effects;
- music;
- exact copyrighted maze artwork/layouts;
- extracted ROM assets.

Prefer:

- original game title;
- original maze layout;
- original character design;
- original sound;
- original branding.

Do not download copyrighted assets unless the repository owner explicitly supplies licensed material or instructs you to use assets they have rights to.

---

# 41. Anti-patterns — reject these implementations

## 41.1 God `Game` class

Reject gradual evolution into:

```text
Game.ts
  - keyboard handling
  - movement math
  - wall checks
  - pellet checks
  - score rules
  - ghost targeting
  - mesh animation
  - audio
  - localStorage
  - level loading
```

`Game.ts` coordinates; systems implement rules.

## 41.2 Scene graph as database

Reject:

```ts
scene.getObjectByName('player')!.position
```

for gameplay state.

## 41.3 Renderer-driven collision

Reject authoritative gameplay based on:

```ts
new THREE.Box3().setFromObject(mesh)
```

## 41.4 `setInterval` simulation

Reject it.

Use `requestAnimationFrame` + fixed-step accumulator.

## 41.5 `setTimeout` gameplay phases

Reject authoritative timer transitions based on browser timers.

## 41.6 Physics engine for normal maze movement

Reject unless the game design fundamentally changes away from grid-constrained movement.

## 41.7 Random ghost decisions everywhere

Reject nondeterministic chase logic.

## 41.8 Massive inheritance trees

Avoid designs such as:

```text
Entity
 -> Character
   -> MovingCharacter
     -> Enemy
       -> Ghost
         -> RedGhost
```

Prefer state + systems + strategy composition.

## 41.9 Premature ECS

Do not introduce ECS simply because game engines often use it.

Reconsider only when actual entity diversity/system interaction justifies it.

## 41.10 Premature post-processing

Do not spend the first implementation passes on bloom, SSAO, DOF, shaders, or cinematic cameras while movement/lives/ghost rules are incomplete.

---

# 42. Code-quality expectations

A completed change should normally have:

- domain-specific names;
- short focused methods;
- no unused code;
- no commented-out blocks;
- no unexplained magic gameplay constants;
- no console spam;
- no accidental global mutable state;
- no unnecessary new runtime dependencies;
- no unbounded event/listener growth;
- no casual `any`;
- tests for new deterministic rules.

Comments explain **why**, not obvious syntax.

Bad:

```ts
// add ten to score
score += 10;
```

Useful:

```ts
// Reset the frightened-chain multiplier whenever a new power pellet starts a chain.
ghostChainIndex = 0;
```

---

# 43. Performance budget mindset

This is a small browser game. Do not optimize blindly.

Preserve these rules:

- never rebuild static maze meshes every frame;
- no network requests in fixed update;
- no DOM layout queries in simulation update;
- no texture/model loads inside update;
- no repeated event listener registration;
- no unbounded arrays of old events;
- cap device pixel ratio;
- avoid scene traversal every frame when direct references are available.

Profile before complex optimization.

---

# 44. Feature implementation checklist — gameplay rule

When adding a gameplay rule:

1. Write the expected rule in plain language.
2. Identify authoritative state.
3. Identify owning system.
4. Decide fixed-update ordering.
5. Add/update domain types.
6. Implement without rendering dependency.
7. Add deterministic tests.
8. Integrate through `Game.ts` orchestration.
9. Expose semantic result/event if presentation needs it.
10. Add renderer/UI behavior separately.
11. Run typecheck/tests/build.
12. Review lifecycle/performance impact.

---

# 45. Feature implementation checklist — visual effect

When adding a visual effect:

1. Identify the simulation state/event that triggers it.
2. Verify gameplay behavior exists independently.
3. Implement effect in rendering only.
4. Reuse resources where possible.
5. Avoid hot-path allocation.
6. Define cleanup/disposal.
7. Preserve maze readability.
8. Check resize behavior.
9. Run typecheck/build/tests.
10. Manually inspect representative viewport sizes when possible.

---

# 46. Feature implementation checklist — ghost behavior

When adding/changing a ghost behavior:

1. Define target-tile rule.
2. Define which global modes use it.
3. Keep target computation pure where practical.
4. Keep topology/legal-neighbor logic separate.
5. Define reversal rules.
6. Define stable tie priority.
7. Write tiny-map tests.
8. Integrate into global scheduler.
9. Expose target tile in debug tooling.
10. Verify ghost never chooses a wall.
11. Verify behavior remains deterministic.

---

# 47. Recommended implementation roadmap

Unless a task explicitly requests a different priority, evolve in this order.

## Phase A — simulation correctness

1. strengthen maze validation;
2. buffered turn tests;
3. reversal tests;
4. movement across multiple centers;
5. tunnel topology;
6. collectible tests;
7. score system;
8. collision tests;
9. explicit state machine;
10. lives and respawn.

## Phase B — ghost rules

11. topology neighbor API;
12. intersection decision service;
13. deterministic tie priority;
14. per-ghost target strategies;
15. scatter targets;
16. chase/scatter scheduler;
17. frightened mode;
18. frightened ghost scoring chain;
19. eaten/returning ghost state;
20. ghost-house recovery/release if desired.

## Phase C — presentation

21. original player model;
22. original ghost models;
23. direction-aware movement animation;
24. frightened visuals;
25. death animation;
26. semantic event-driven VFX;
27. audio service.

## Phase D — product polish

28. start screen;
29. pause/restart;
30. high score;
31. multiple original levels;
32. responsive layout;
33. touch controls;
34. settings/mute;
35. accessibility pass;
36. performance profiling;
37. deployment configuration.

Do not reverse this roadmap and spend most project effort on shaders before gameplay is reliable.

---

# 48. High-value near-term refactors from the starter

The starter intentionally leaves room for evolution.

## 48.1 Add topology methods to `Maze`

Move repeated neighbor arithmetic toward:

```ts
maze.getNeighbor(tile, direction)
maze.getLegalDirections(tile)
```

This is the cleanest preparation for tunnels.

## 48.2 Strengthen `MovementSystem`

Add tests for:

- buffered 90-degree turns;
- reversal at arbitrary fractional positions;
- high-speed multi-tile crossing;
- dead-end stop;
- legal turn priority;
- numerical stability near centers.

Do this before increasing speed complexity.

## 48.3 Replace direct presentation call with events

The starter directly calls renderer collectible removal from `Game.update()`.

That is acceptable at this size, but once audio/VFX exists, create a typed semantic event queue.

## 48.4 Split ghost AI

Replace the starter `GhostBrain` heuristic with:

- `GhostTargetStrategy`;
- `GhostDecisionSystem`;
- `GhostModeScheduler`.

Keep movement shared.

## 48.5 Implement life-lost flow

Current starter collision ends the game immediately.

The first serious game-state improvement is:

```text
collision -> life-lost -> respawn/ready -> playing
```

until lives reach zero.

---

# 49. First serious MVP acceptance criteria

Do not call the game MVP-complete until all of the following are true.

## Gameplay

- player spawns on a valid walkable tile;
- movement is cardinal only;
- walls are never crossed;
- input buffering feels predictable;
- immediate reversal is correct;
- tunnels work if level uses them;
- pellets are consumed exactly once;
- normal/power pellet score is correct;
- final collectible completes the level once;
- player/ghost collision is deterministic;
- lives work;
- respawn works;
- game over works;
- restart works;
- chase/scatter modes work;
- power pellets trigger frightened mode;
- frightened collisions can eat ghosts;
- frightened score chains work;
- eaten ghosts recover according to defined rules.

## Engineering

- strict TypeScript passes;
- simulation has no Three.js dependency;
- fixed timestep remains authoritative;
- gameplay timers use simulation delta;
- ghost decisions are deterministic except explicitly seeded randomness;
- core gameplay systems have tests;
- `npm run typecheck` passes;
- `npm test` passes;
- `npm run build` passes;
- repeated restart/destroy does not multiply listeners;
- renderer resource lifecycle is explicit.

## Presentation

- full maze remains readable;
- player and ghosts are visually distinguishable;
- phase transitions are communicated;
- viewport resize is safe;
- controls are documented;
- no obvious GPU or DOM leak appears during restart;
- optional effects do not obscure gameplay.

---

# 50. Definition of done for any agent task

A task is complete only when:

1. the requested behavior exists;
2. authoritative state is in the correct layer;
3. architecture boundaries remain intact;
4. relevant edge cases are handled;
5. tests are added/updated when practical;
6. strict TypeScript remains intact;
7. no unrelated regression is knowingly introduced;
8. validation commands were run, or inability is clearly reported;
9. docs are updated when developer-facing behavior changes;
10. resource lifecycle is correct for any browser/Three.js additions.

"It looks right in the browser" is not enough.

---

# 51. Instructions for a less-capable coding model

If you are uncertain, use these simplification rules.

## Rule A — choose ownership before code location

Ask:

> Is this gameplay, rendering, UI, input, data, or orchestration?

Put it there.

Do not put a feature in the file that happens to be easiest to edit.

## Rule B — keep simulation state plain

Prefer plain numbers, enums, unions, and interfaces over Three.js classes for gameplay.

Good:

```ts
{ col: 4.25, row: 7 }
```

Do not use `THREE.Vector3` merely because the renderer uses it.

## Rule C — if a behavior changes score/lives/movement, it is not just visual

Such behavior belongs in simulation first.

## Rule D — test using tiny maps

If you cannot reason about a movement bug on the production map, make a 3x5 or 5x5 fixture that isolates it.

## Rule E — never fix a logic bug by visually snapping a mesh

Fix logical state.

Then renderer synchronization fixes the visual automatically.

## Rule F — preserve deterministic update order

Do not move collision, pellet collection, or AI calls around casually.

## Rule G — prefer explicit code over clever generic abstractions

A clear `GhostModeScheduler` is better than a generic reusable state machine framework if the framework does not simplify the current game.

## Rule H — do not guess classic behavior and claim it is authentic

If exact arcade behavior matters, verify it from authoritative/technical references first.

## Rule I — validate every task

Always attempt:

```bash
npm run typecheck
npm test
npm run build
```

## Rule J — stop feature creep

Implement the requested feature plus necessary correctness work. Do not redesign unrelated systems unless the current architecture blocks a correct solution.

---

# 52. Example reasoning: adding tunnel wrapping

Bad approach:

```ts
if (playerMesh.position.x < 0) {
  playerMesh.position.x = mazeWidth;
}
```

Why bad:

- renderer becomes authoritative;
- ghosts cannot reuse it cleanly;
- tests need WebGL/scene objects;
- AI path topology remains unaware of tunnel;
- collision and renderer disagree.

Correct reasoning:

1. A tunnel changes maze topology.
2. Therefore `Maze`/world neighbor resolution owns it.
3. Movement requests neighbor in the current direction.
4. Neighbor may return a portal destination.
5. Logical entity position transitions/wraps.
6. Renderer visualizes resulting position.
7. Ghost AI uses the same neighbor topology.
8. Add movement/topology unit tests.

---

# 53. Example reasoning: adding frightened visuals

Bad approach:

```ts
powerPelletMesh.onCollision = () => {
  ghostMaterial.color.set('blue');
  setTimeout(() => ghostMaterial.color.set('red'), 7000);
};
```

Why bad:

- no authoritative frightened state;
- collision rules cannot know ghost is edible;
- browser timing differs from simulation;
- pause does not pause timer;
- multiple pellets create timer races;
- visuals drive rules indirectly.

Correct reasoning:

1. Power pellet is consumed by simulation.
2. Simulation starts frightened timer.
3. Ghost state changes.
4. Collision system reads ghost state.
5. Renderer reads ghost state and renders frightened style.
6. Timer decreases in fixed updates.
7. Expiration changes simulation state.
8. Renderer automatically reflects it.

---

# 54. Example reasoning: adding a new ghost personality

Bad approach:

```ts
if (ghost.id === 'pink') {
  // duplicate movement loop with special turns
}
```

Correct reasoning:

1. Physical movement is unchanged.
2. Only target selection differs.
3. Implement a new `GhostTargetStrategy`.
4. Register strategy for that ghost identity.
5. Keep legal-direction selection shared.
6. Keep movement shared.
7. Add deterministic target tests.
8. Add intersection choice tests if target changes route decisions.

---

# 55. Example reasoning: adding a death animation

Correct ownership split:

```text
collision system
-> life-lost game phase
-> semantic life-lost event
-> renderer starts death animation
-> simulation timer controls when respawn may occur
```

The animation duration may be presentation-specific, but if gameplay waits for a delay, that delay must have a simulation-level definition rather than relying on an animation callback as the sole authority.

---

# 56. Final directive

When faced with a choice between:

- a fast visual hack; and
- a slightly more explicit simulation design,

choose the explicit simulation design.

When faced with a choice between:

- a speculative abstraction that might help later; and
- clear code that solves the current requirement,

choose the clear current solution.

When gameplay behavior is uncertain:

1. inspect current state and tests;
2. verify external facts if arcade accuracy is being claimed;
3. encode the rule explicitly;
4. add tests;
5. keep rendering downstream of the rule.

The final target is not merely a Pac-Man-looking scene.

It is a small, disciplined game implementation whose rules remain understandable and testable as features accumulate.
