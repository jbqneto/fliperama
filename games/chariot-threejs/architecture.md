# Project Chariot — Architecture and Engineering Guide

Status: **Authoritative technical document**

This file defines the architecture, engineering constraints, coding rules, runtime boundaries, performance expectations, asset conventions, test strategy, and change procedure for Project Chariot.

If implementation and this document disagree, either fix the implementation or update the architecture through an explicit decision. Do not silently diverge.

---

# 1. Architecture goals

Optimize for:

1. fun-first vehicle iteration;
2. deterministic/testable gameplay where practical;
3. strict simulation/presentation separation;
4. browser performance;
5. predictable asset lifecycle;
6. explicit small abstractions;
7. future AI/multiplayer feasibility without speculative infrastructure;
8. fast iteration by humans and coding agents.

Do not optimize for:

- maximal framework usage;
- theoretical engine generality;
- physical realism;
- premature multiplayer;
- premature ECS;
- visual polish before core gameplay.

---

# 2. High-level architecture

```text
                  Browser
          keyboard / gamepad / DOM
                      |
                      v
                InputSystem
                      |
                InputSnapshot
                      |
                      v
+--------------------------------------------------+
|                GAME SIMULATION                    |
|                                                   |
|  ChariotController -> Track/Race -> Powers -> AI |
|          |              |          |        |     |
|          +--------------+----------+--------+     |
|                         |                         |
|                    Game State                     |
+-------------------------+-------------------------+
                          |
                  read-only projection
                          |
            +-------------+-------------+
            |                           |
            v                           v
       Three.js rendering              DOM UI
       animation / VFX                 HUD/menu
            |
            v
      WebGLRenderer
```

Optional future physics:

```text
simulation
    |
PhysicsPort
    |
RapierAdapter (candidate)
```

If physics is adopted, gameplay code must not import Rapier directly outside the adapter boundary.

---

# 3. Simulation is authoritative

Authoritative state includes:

- vehicle position;
- vehicle velocity;
- heading;
- drift state;
- boost state;
- track legality;
- race progress;
- lap/checkpoint/ranking;
- power inventory;
- status effects;
- AI decisions.

Presentation state includes:

- mesh transforms;
- animation time;
- wheel rotation;
- horse gait phase;
- camera smoothing;
- particles/trails;
- material flashes;
- screen shake.

Bad:

```ts
const speed = horseMesh.position.distanceTo(previousPosition) / delta;
```

Good:

```ts
const speed = chariotState.speed;
horseAnimator.setNormalizedSpeed(speed / config.maxSpeed);
```

Bad:

```ts
if (shieldMesh.visible) {
  blockAttack();
}
```

Good:

```ts
if (chariot.status.has('aegis')) {
  blockAttack();
}
```

State drives rendering. Rendering never defines gameplay truth.

---

# 4. Directory boundaries

Recommended evolution:

```text
src/
├── app/
├── core/
├── game/
│   ├── config/
│   ├── input/
│   ├── vehicle/
│   ├── track/
│   ├── race/
│   ├── ai/
│   ├── powers/
│   └── physics/
├── rendering/
├── animation/
├── assets/
├── audio/
└── ui/
```

`app/`: composition/lifecycle only.  
`game/vehicle/`: authoritative vehicle dynamics; no Three.js.  
`game/track/`: track topology/queries; no visual truth.  
`game/race/`: phase/laps/checkpoints/ranking/results.  
`game/ai/`: driving intent and strategy.  
`game/powers/`: abilities/status/effects as gameplay.  
`game/physics/`: project-owned interfaces + external adapter if needed.  
`rendering/`: Three.js scene/camera/materials/meshes/VFX.  
`animation/`: AnimationMixer integration and state-to-animation mapping.  
`assets/`: loading/cache/clone/disposal.  
`audio/`: playback/mixing.  
`ui/`: DOM interface.

`GameApp` may orchestrate systems; it must not absorb all game rules.

---

# 5. Dependency direction

Allowed:

```text
app -> game
app -> rendering
app -> ui
rendering -> game state/types
ui -> game state/types
game subdomain -> core
```

Forbidden:

```text
game -> three
game -> DOM
game -> renderer
vehicle -> UI
race -> AnimationMixer
```

External engines must be wrapped at infrastructure boundaries.

---

# 6. Runtime lifecycle

Typical lifecycle:

```text
construct
  ↓
attach input
  ↓
start loop
  ↓
update/render
  ↓
stop loop
  ↓
detach listeners
  ↓
dispose GPU resources
  ↓
remove DOM
```

Any subsystem registering listeners, observers, timers or animation frames must define cleanup.

Avoid top-level module side effects.

---

# 7. Fixed timestep

Gameplay simulation uses:

```ts
fixedStepSeconds = 1 / 60;
maxFrameDeltaSeconds = 0.25;
```

Algorithm:

```text
requestAnimationFrame(timestamp)
         |
         v
frameDelta = clamp(timestamp - previous)
         |
         v
accumulator += frameDelta
         |
         v
while accumulator >= fixedStep
    simulate(fixedStep)
    accumulator -= fixedStep
         |
         v
render(accumulator / fixedStep)
```

Rules:

- gameplay timers use fixed delta;
- vehicle movement uses fixed delta;
- AI uses fixed delta;
- race state uses fixed delta;
- rendering may use interpolation alpha;
- wall-clock time does not own gameplay duration.

Avoid authoritative `setTimeout`/`setInterval`.

---

# 8. Coordinate system

Convention:

- X = right;
- Y = up;
- Z = forward/depth;
- 1 unit ≈ 1 meter.

Ground simulation can use X/Z 2D vectors.

Do not create per-system axis conventions.

---

# 9. Vehicle state

Keep state plain and serializable where practical.

Example:

```ts
interface ChariotState {
  position: Vec2;
  velocity: Vec2;
  headingRadians: number;
  driftCharge: number;
  boostSecondsRemaining: number;
}
```

Do not embed `Mesh`, `Object3D`, `AnimationMixer`, DOM elements or external-engine handles in core state.

If handles are needed later, adapters map entity IDs to handles.

---

# 10. Arcade vehicle dynamics

The vehicle controller owns:

- forward acceleration;
- brake/reverse;
- speed-aware steering;
- drag;
- lateral velocity;
- lateral grip;
- drift grip;
- drift steering multiplier;
- drift charge;
- boost.

Prefer tunable parameters over hard-coded condition webs.

Do not model two horses as two independent locomotion simulations.

---

# 11. Numerical safety

Protect invariants:

- coordinates finite;
- velocity finite;
- heading finite;
- divisors > 0;
- boost >= 0;
- drift charge in [0,1];
- normalized input in [-1,1].

Never allow NaN/Infinity to silently reach rendering.

For complex systems, add development assertions.

---

# 12. Input model

Input collects device intent.

```ts
interface ChariotInput {
  throttle: number; // -1..1
  steer: number; // -1..1
  drift: boolean;
  reset: boolean;
}
```

Keyboard/gamepad/touch should converge on this shape.

Do not encode browser key codes in the controller.

Input callbacks must not directly mutate position.

---

# 13. Track model

Prototype:

- closed centerline ribbon layouts with long straight sections and explicit
  lane width;
- the selected layout is gameplay topology and is also passed to rendering;
- a small set of deterministic layouts may be selected randomly at boot.

Production candidates:

- centerline spline + width;
- sectors;
- explicit collision volumes;
- physics colliders;
- checkpoint volumes.

Rendering mesh is not automatically gameplay topology.

Desired domain queries:

```ts
isDriveable(position);
resolveBoundary(state);
sampleProgress(position);
```

---

# 14. Track-edge handling

MVP boundary correction is intentionally simple.

Production boundary behavior may include:

- contact normal;
- impulse;
- scraping;
- surface slowdown;
- reset if irrecoverable.

Collision visuals never decide legality.

---

# 15. Race phase state machine

Prefer explicit phases:

```text
boot
 -> ready
 -> countdown
 -> racing
 -> finished
 -> results
```

Do not represent mutually exclusive phase with contradictory booleans.

Transitions belong to `race/`.

---

# 16. Race progress

Never rank by straight-line distance to finish.

Initial progress metric:

```text
lap
+ checkpoint index
+ segment progress
```

Later:

- spline arc-length / normalized track progress.

Progress representation should resist rank flicker near overlapping track geometry.

---

# 17. Checkpoints

Ordered checkpoints should:

- validate lap completion;
- reject finish-line shortcuts;
- support recovery;
- expose race progress.

Use trigger/query data, not decorative meshes.

The current racing prototype uses closed racing-line distance `0` as the
start/finish coordinate. `RaceProgressSystem` credits a lap only when distance
wraps forward by a meaningful amount, so reverse travel cannot fake a lap.
`RaceState` ranks racers by completed laps and distance and enters `finished`
when the configured lap count is reached.

---

# 18. AI architecture

Layer AI:

```text
race strategy
      |
target line/opponent/item
      |
local driving target
      |
ChariotInput
      |
same vehicle controller
```

AI should drive through normal inputs where practical.

Avoid separate AI physics.

The current racing AI expands this into independently testable layers:

```text
world snapshot -> opponent model -> maneuver planner
                -> local trajectory candidates -> line tracker
                -> speed planner -> drift planner -> ChariotInput
```

`RacingLine` is a closed, arc-length-parameterized data structure. Samples
contain position, tangent, normal, curvature and recommended speed. Projection
normally uses a local window around the previous sample; global search is only
the fallback for initialization/recovery. The prototype factory converts the
current procedural centerline into this representation, so generic AI code does
not assume an ellipse.

High-level planning runs at the AI profile's configured frequency while the
vehicle controller remains fixed-timestep. Local candidates are scored for
boundary validity, predicted contact risk, progress and line deviation. A
short commitment window prevents left/right oscillation during an overtake.

---

# 19. Initial AI scope

MVP 1 AI can be deterministic racing-line following.

Responsibilities:

- lookahead;
- steering;
- curvature speed;
- off-line recovery;
- simple obstacle avoidance.

Do not start with:

- ML;
- reinforcement learning;
- navmesh;
- heavyweight behavior trees.

---

# 20. AI difficulty

Prefer adjusting:

- lookahead quality;
- reaction delay;
- steering noise;
- target-speed accuracy;
- power strategy;
- risk tolerance.

Avoid hidden impossible top speed as the primary difficulty system.

The prototype has data-driven `novice`, `standard` and `expert` profiles plus a
separate small personality structure. Profiles adjust target-speed scale,
planning rate, steering/throttle precision, reaction delay, overtake tendency
and drift skill. All still use the same vehicle limits and controller.

If rubber-banding exists, keep it bounded and documented.

---

# 21. Collision philosophy

Desired contact:

- readable;
- impactful;
- recoverable;
- tactically useful;
- not chaotic.

Minor collision should not constantly flip racers.

Collision feel combines:

- gameplay response;
- camera;
- VFX;
- audio;
- driver animation.

Physics solver alone does not create game feel.

---

# 22. Physics boundary

Current decision: no engine in MVP 0.

If Rapier is adopted, project code should depend on a port such as:

```ts
interface PhysicsWorld {
  step(deltaSeconds: number): void;
  moveRacer(...args: unknown[]): CollisionResult;
  castRay(...args: unknown[]): Hit | null;
}
```

Rapier-specific `RigidBody`, `Collider`, handles and WASM details stay in the adapter.

---

# 23. Likely hybrid physics

Probable production direction:

```text
custom arcade dynamics = vehicle feel
physics adapter        = contact/query
Three.js               = visuals
```

This is not yet final.

Do not surrender handling authority to a solver unless playtesting proves that improves the game.

---

# 24. Divine Favor architecture

Do not implement powers as a giant switch.

Desired concepts:

```ts
type PowerId = 'mercury-boost' | 'minerva-aegis' | 'jupiter-thunder';

interface PowerDefinition {
  id: PowerId;
  category: 'mobility' | 'defense' | 'attack';
}
```

As the system grows, use registered handlers/strategies.

Gameplay owns activation/outcome. Rendering/audio react.

---

# 25. Power design constraints

Every power needs:

- decision;
- telegraph;
- counterplay or tradeoff;
- clear duration;
- readable state;
- theme;
- explicit interaction with shields/status/race state.

Avoid powers that only differ in numbers.

---

# 26. Gameplay events

Start with explicit return values/callbacks.

When volume justifies it, use typed events:

```ts
type GameEvent =
  | { type: 'drift-boost-started'; racerId: string; strength: number }
  | { type: 'collision'; a: string; b: string; impulse: number }
  | { type: 'power-activated'; racerId: string; powerId: PowerId };
```

Do not build a global untyped event bus.

---

# 27. Rendering ownership

`ThreeRenderer` owns:

- renderer;
- scene root;
- camera;
- resize;
- final render.

Feature views own their own object trees.

Store direct references to frequently updated objects.

Do not `scene.getObjectByName()` every frame.

---

# 28. Rendering backend

Current: `WebGLRenderer`.

Do not move to WebGPU because it is newer.

A migration needs evidence:

- required feature;
- performance gain;
- browser support;
- material/asset compatibility;
- acceptable complexity.

Rendering backend never changes gameplay semantics.

---

# 29. Pixel ratio

Cap pixel ratio, initially:

```ts
Math.min(devicePixelRatio, 2);
```

High-DPR rendering can multiply fragment cost dramatically.

Later expose quality tiers.

---

# 30. Resize behavior

On resize:

- update renderer size;
- update camera aspect;
- update projection matrix.

Do not recreate renderer.

---

# 31. Camera

Camera is presentation-only.

May depend on:

- position;
- heading;
- speed;
- boost;
- collision event.

It must not write authoritative vehicle transforms.

Use reusable vectors to avoid hot-path allocation.

---

# 32. Camera comfort

Later provide:

- reduced shake;
- FOV intensity;
- motion settings.

Do not let cinematic effects obscure steering information.

---

# 33. Animation

Imported GLB animation uses Three.js `AnimationMixer`.

Map logical state to visuals:

```text
speed 0       -> Idle
low speed     -> Walk/Trot
race speed    -> Gallop
boost         -> GallopFast or higher timeScale
collision     -> driver Hit overlay
```

Gameplay -> animation, never the reverse.

---

# 34. Animation blending

Production guidance:

- crossfade locomotion clips;
- do not restart same clip every frame;
- use hysteresis if thresholds flap;
- consider additive upper-body driver actions;
- never rely on clip length for authoritative gameplay timing.

---

# 35. Horse simulation rule

The two horses are visual components of one gameplay vehicle.

Do not:

- give each horse a rigid body controlling chariot direction;
- calculate speed from hoof phase;
- use bone position for collision.

Horse animation can lag/lead subtly for visual naturalism.

---

# 36. Wheels/reins

Wheel rotation may be procedural from traveled distance.

Reins should begin as visual curves or simple mesh animation.

Do not start with rope physics.

---

# 37. Asset runtime format

Default:

- GLB.

Source formats:

- Blender `.blend`;
- imported FBX/OBJ as temporary authoring inputs.

Runtime must not require source authoring files.

---

# 38. Asset loading

Centralize GLTF loading.

Desired future `AssetRegistry`:

```ts
interface AssetRegistry {
  loadChariot(id: string): Promise<LoadedChariotAsset>;
  loadArena(id: string): Promise<LoadedArenaAsset>;
  dispose(): void;
}
```

Do not scatter loaders across views/systems.

---

# 39. Asset path convention

```text
public/assets/
├── racers/
├── arenas/
├── props/
├── vfx/
└── audio/
```

Source art should live outside deployable folders, e.g. `art-source/`, potentially Git LFS/external storage later.

---

# 40. Asset manifest

Before asset volume grows, add metadata:

```json
{
  "id": "horse-stylized-a",
  "runtime": "/assets/racers/horse-stylized-a.glb",
  "source": "art-source/horse-stylized-a.blend",
  "license": "CC0-1.0",
  "author": "...",
  "sourceUrl": "..."
}
```

Licensing metadata is mandatory for third-party production assets.

---

# 41. GLB acceptance

Before production use:

- license/source recorded;
- scale verified;
- orientation verified;
- pivot verified;
- naming cleaned;
- unused objects removed;
- materials/textures reviewed;
- animation names verified;
- no unwanted cameras/lights;
- GLB loads in Three.js;
- disposal strategy known;
- performance impact understood.

---

# 42. Asset coordinate policy

Convention:

- 1 world unit ≈ 1 meter;
- Y up.

Normalize assets at authoring/loader boundary.

Do not sprinkle rotation/scale fixes throughout gameplay code.

---

# 43. PBR/material policy

Prefer glTF-compatible PBR materials.

At race camera distance:

- material count often matters more than microdetail;
- faction variation should reuse geometry/material strategies where possible.

Avoid separate full texture sets when only color changes.

---

# 44. Texture policy

Prototype:

- no unnecessary 4K textures.

Production:

- explicit budgets;
- preserve high-quality sources;
- optimize runtime derivatives;
- consider WebP/KTX2 when measured need exists.

Do not destructively compress source art.

---

# 45. Geometry/texture compression

Potential:

- Draco;
- Meshopt;
- KTX2/Basis.

Enable based on measurement:

- transfer size;
- decode time;
- CPU;
- GPU memory;
- compatibility.

Compression is not free.

---

# 46. Instancing

Strong candidates:

- crowd;
- columns;
- torches;
- banners;
- vegetation;
- repeated props.

Use `InstancedMesh` when shared geometry/material + per-instance transform is enough.

---

# 47. Crowd budget

Crowd can become dominant cost.

Prefer progression:

1. static/instanced low-poly;
2. simple variation;
3. billboard/impostor distance layers;
4. few hero spectators.

Do not create hundreds of independent skinned characters by default.

---

# 48. Skeleton cloning

Skinned racers require skeleton-aware cloning.

Do not assume plain `Object3D.clone()` yields safely independent animated skeletons.

Use supported SkeletonUtils/patterns and test several racers simultaneously.

---

# 49. GPU resource lifecycle

Removing an object from scene does not automatically free GPU resources.

Track:

- BufferGeometry;
- Material;
- Texture;
- RenderTarget;
- post-processing resources.

Do not dispose shared resources while another object uses them.

---

# 50. Rendering hot paths

Avoid per-frame:

- geometry creation;
- material creation;
- loader creation;
- large array creation;
- scene traversal;
- unnecessary DOM measurement.

Reuse vectors/quaternions/temporary objects.

Profile before complex optimization.

---

# 51. Lighting

MVP:

- hemisphere + directional.

Production:

- limited shadow casters;
- controlled lighting strategy;
- baked/static approaches where appropriate.

Lighting serves depth/readability, not benchmark spectacle.

---

# 52. Shadows

Prioritize grounding.

Potential:

- limited directional shadow;
- blob/contact approximation;
- baked arena shadow.

Do not let shadows dominate frame cost.

---

# 53. Dust/VFX

Dust is central to chariot feel but must preserve visibility.

Initial:

- low-count particles;
- speed/slip-dependent emission.

Later:

- pooling;
- GPU approaches if justified.

VFX never owns hit detection.

---

# 54. UI

Use DOM/CSS for:

- HUD;
- menus;
- settings;
- results;
- debug.

Benefits:

- accessibility;
- responsive text/layout;
- localization;
- simple styling.

Reserve 3D UI for world-space effects.

---

# 55. Audio

Create a dedicated audio subsystem.

Inputs:

- state;
- typed gameplay events.

Outputs:

- hoof/wheel loops;
- crowd;
- collision;
- drift;
- boost;
- powers.

Gameplay must not depend on successful audio playback.

Handle browser autoplay restrictions from user gesture.

---

# 56. TypeScript policy

Keep strict mode.

Do not solve errors with:

- casual `any`;
- blanket `@ts-ignore`;
- broad unsafe casts;
- disabled compiler checks.

Prefer:

- discriminated unions;
- explicit domain types;
- readonly inputs;
- small external-library interfaces.

Targeted casts require documented invariants.

---

# 57. Classes vs plain data

Use plain interfaces/types for state.

Use classes for behavior/lifecycle.

Good:

```ts
interface ChariotState { ... }
class ArcadeChariotController { ... }
class ThreeRenderer { dispose() }
```

Do not turn every noun into a class.

---

# 58. Mutability

Simulation may mutate state when ownership is explicit.

Avoid:

- hidden mutable globals;
- singleton game state;
- renderer mutating simulation;
- arbitrary cross-domain mutation.

---

# 59. Dependency policy

Every runtime dependency must justify:

- functionality;
- bundle cost;
- maintenance/security cost;
- why local implementation is not simpler.

Do not add a package for one trivial helper.

Core runtime dependency now: Three.js.

---

# 60. UI framework policy

No React/Vue/Svelte required for initial HUD.

Add a UI framework only when application UI complexity justifies it.

Game loop/render architecture must not depend on framework lifecycle.

---

# 61. ECS policy

No ECS now.

Revisit only for concrete problems:

- very high entity counts;
- component composition complexity;
- scheduling complexity;
- power/status explosion.

Do not add ECS because it is fashionable.

---

# 62. Testing priorities

Highest value:

1. vehicle dynamics;
2. drift;
3. boost;
4. track legality;
5. checkpoint/lap rules;
6. ranking;
7. powers;
8. AI.

Lower value:

- exact material colors;
- light intensity;
- trivial Three constructors.

---

# 63. Test style

Tests should:

- be deterministic;
- avoid WebGL when possible;
- use fixed delta;
- assert behavior/invariants;
- be small.

Good:
`grants a boost after releasing a sufficiently charged drift`

Bad:
`controller test 3`

---

# 64. Long-run invariant tests

Consider thousands of updates and assert:

- state finite;
- speed bounded;
- boost nonnegative;
- charge bounded;
- no impossible phase;
- no accumulation explosion.

Long-run tests catch numerical instability.

---

# 65. Browser integration tests

Later validate:

- app boots;
- GLBs load;
- race starts;
- resize safe;
- restart no duplicate listeners;
- unload/dispose stable.

Do not replace pure tests with end-to-end tests.

---

# 66. Debug HUD

Useful values:

- speed;
- longitudinal/lateral speed;
- heading;
- drift;
- drift charge;
- boost;
- track validity;
- FPS;
- fixed updates/frame;
- AI target;
- race progress.

Debug UI must be disableable/cheap in production.

---

# 67. Tuning workflow

Handling tuning:

1. name perceived problem;
2. identify likely parameter/system;
3. change small set;
4. playtest;
5. record result;
6. keep/revert.

Avoid changing ten constants at once.

---

# 68. Tuning configuration

Gameplay tuning belongs in config, not scattered magic numbers.

Split config by domain when it grows.

If externalized presets appear, add schema version.

---

# 69. Performance budgets

Set measured budgets during MVP 2/3.

Measure:

- initial download;
- JS bundle;
- GLB size;
- textures;
- GPU memory;
- draw calls;
- triangles;
- skinned meshes;
- average frame time;
- 1% lows.

Do not invent arbitrary "industry-standard" budgets before target hardware is defined.

---

# 70. Target hardware

Before vertical slice define:

- minimum integrated GPU;
- browsers;
- resolution;
- FPS target.

Until then, assume reasonable browser hardware, not high-end GPU.

---

# 71. Mobile

Not MVP scope.

Still keep input abstraction device-neutral.

Touch should later emit normal `ChariotInput`.

No separate mobile physics.

---

# 72. Accessibility

Plan for:

- remappable controls;
- gamepad;
- audio volume/mute;
- reduced camera shake;
- color-independent telegraphs;
- readable contrast;
- scalable HUD.

Faction identity must not depend only on red/green.

---

# 73. Persistence

No persistence now.

Later isolate:

```ts
interface SettingsRepository {
  load(): Settings;
  save(settings: Settings): void;
}
```

Do not scatter `localStorage`.

Validate stored data.

---

# 74. Determinism/replay readiness

Fixed tick + serializable input is useful for replay/debug/networking.

Do not implement replay yet.

If random gameplay arrives, prefer seeded RNG owned by simulation.

Avoid `Math.random()` spread across systems.

---

# 75. Multiplayer readiness without multiplayer code

Allowed:

- entity IDs;
- serializable input;
- fixed tick;
- deterministic pure rules;
- explicit events.

Not allowed during MVP 0:

- sockets;
- lobby backend;
- prediction;
- reconciliation;
- anti-cheat.

---

# 76. Web security

Do not:

- embed secrets in frontend;
- trust future multiplayer clients;
- eval arbitrary metadata;
- execute remote scripts from assets.

A future backend must validate client claims.

---

# 77. Error handling

Fail fast on developer invariants:

- missing root;
- invalid config;
- required asset nodes missing.

Recover gracefully from recoverable load/runtime errors.

Do not swallow asset-loading failures.

---

# 78. Logging

No per-frame console spam.

Development logs should be concise/actionable.

Production debug output should be minimized.

Any telemetry requires separate privacy/product decisions.

---

# 79. Naming

Prefer:

- `ChariotState`;
- `RaceProgress`;
- `DivineFavor`;
- `TrackBoundary`.

Avoid:

- `Manager2`;
- `Utils`;
- `Helper`;
- `Thing`;
- `DataObject`.

A generic `utils.ts` is a warning sign.

---

# 80. Function design

Prefer:

- explicit inputs;
- clear output;
- one conceptual responsibility;
- minimal hidden state.

Split by domain responsibility, not arbitrary line count.

---

# 81. Comments

Explain:

- why;
- invariants;
- design/historical intent;
- non-obvious math;
- library workaround.

Do not narrate syntax.

---

# 82. Abstraction rule

Abstract when:

- semantics are stable;
- multiple call sites share a real concept;
- tests benefit;
- external dependency needs containment.

Do not generalize after one occurrence simply to look "architected."

---

# 83. Historical research boundary

History informs:

- naming;
- visual language;
- architecture;
- factions;
- equipment;
- mythology.

It does not automatically constrain arcade mechanics.

Any explicit historical claim should be verified from credible sources.

---

# 84. Art-direction boundary

Marketplace availability must not define product identity.

Use at most two major third-party art families in the first vertical slice.

Adapt secondary assets in Blender to match:

- proportions;
- palette;
- roughness;
- detail density.

---

# 85. Source-art storage

Large `.blend` files may require Git LFS or external storage.

Do not commit huge binary history casually.

Decide LFS before art volume grows significantly.

---

# 86. Game-feel telemetry

During local playtests consider:

- lap time;
- average speed;
- drift duration;
- boost count;
- boundary contacts;
- reset count.

Use local developer telemetry first.

Do not collect user telemetry without explicit privacy decisions.

---

# 87. Git discipline

Prefer focused commits.

Do not combine:

- repo-wide formatting;
- dependency upgrade;
- handling retune;
- directory rename;
- new asset import

unless genuinely one atomic change.

---

# 88. Change/PR checklist

Before significant merge:

- requested behavior matches scope;
- architecture boundaries preserved;
- typecheck passes;
- tests pass;
- build passes;
- format passes;
- no obvious listener/resource leak;
- docs updated;
- dependency justified;
- asset license recorded.

---

# 89. Definition of done — gameplay

Done means:

1. explicit behavior;
2. simulation-authoritative state;
3. deterministic tests where practical;
4. presentation as consequence;
5. edge cases handled;
6. tuning documented;
7. quality checks run;
8. docs updated.

"Visible on screen" is not enough.

---

# 90. Definition of done — visual

Done means:

1. readable at gameplay camera distance;
2. reflects authoritative state;
3. resource owner is clear;
4. performance acceptable;
5. unload/disposal defined when dynamic;
6. no accidental gameplay dependency.

---

# 91. Definition of done — asset

Done means:

- license/source tracked;
- Blender cleanup complete;
- scale/orientation correct;
- naming clean;
- materials/textures reviewed;
- GLB validated;
- runtime load tested;
- animation mapping known;
- performance acceptable.

---

# 92. Dependency upgrades

For Three.js/Vite/TypeScript/Vitest:

1. read official release/migration notes;
2. focused upgrade;
3. clean install;
4. `npm run check`;
5. manual boot;
6. inspect GLB loading for Three upgrades;
7. inspect build output;
8. update research/ADR if contracts changed.

Do not use floating `latest` versions.

---

# 93. Architecture decisions

Create/update ADR for changes affecting:

- major dependency;
- simulation model;
- physics;
- networking;
- asset format;
- UI framework;
- rendering backend;
- state ownership;
- persistence.

ADR structure:

- Context
- Decision
- Consequences
- Rejected alternatives
- Revisit trigger

---

# 94. Current non-negotiables

Until revised:

- TypeScript;
- Three.js;
- Blender;
- GLB/glTF;
- fixed timestep;
- simulation authoritative;
- arcade chariot controller;
- no physics engine in MVP 0;
- no multiplayer before core validation;
- stylized Greco-Roman fantasy;
- two-horse first production vehicle.

---

# 95. Open decisions

Not fixed:

- final physics engine;
- final contact architecture;
- final race progress representation;
- final gamepad solution;
- audio stack;
- post-processing stack;
- multiplayer authority;
- backend;
- final asset sources;
- production budgets.

Do not treat open items as commitments.

---

# 96. Engineering rule of thumb

When choosing between:

- realism vs control -> control unless realism improves fun;
- visual hack vs explicit state -> explicit state;
- speculative abstraction vs simple domain code -> simple domain code;
- new dependency vs small local implementation -> require evidence;
- future multiplayer vs current gameplay validation -> validate gameplay first.

The objective is not to build a general engine.

The objective is to build **Project Chariot** well.
