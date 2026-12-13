# Technical Research Notes

Research snapshot: 2026-08-10.

Re-check version-sensitive facts during upgrades.

## Three.js

Selected:

- `three` 0.185.1
- `@types/three` 0.185.1

Current official documentation provides `WebGLRenderer`, `GLTFLoader` for glTF 2.0 and `AnimationMixer`.

References:

- https://threejs.org/docs/
- https://threejs.org/docs/pages/WebGLRenderer.html
- https://threejs.org/docs/pages/GLTFLoader.html
- https://threejs.org/docs/pages/AnimationMixer.html

## Vite

Selected:

- `vite` 8.2.1

Vite 8 requires a modern Node.js runtime. This repository recommends Node 24 LTS.

References:

- https://vite.dev/guide/
- https://vite.dev/blog/announcing-vite8

## Node.js

At this snapshot:

- Node 24 is LTS;
- Node 26 is Current.

Reference:

- https://nodejs.org/en/about/previous-releases

## TypeScript

TypeScript 7.0.2 is current at this research snapshot, but this starter intentionally pins **TypeScript 6.0.3** for the first milestone. The current Three.js community type package publishes an explicit TS 6.0 compatibility track, and MVP 0 gains nothing important from being on the newest compiler major on day one.

Upgrade to TypeScript 7 should be a focused tooling change after the initial scaffold is installed and validated.

Selected:

- `typescript` 6.0.3

Reference:

- https://www.typescriptlang.org/

## Vitest

Selected:

- `vitest` 4.1.10

Reference:

- https://www.npmjs.com/package/vitest

## Blender and glTF

Blender's current manual documents glTF 2.0 import/export. Khronos defines glTF as a runtime asset delivery format intended to reduce transmission size and runtime processing.

References:

- https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html
- https://www.khronos.org/gltf/
- https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html

## Rapier

Rapier is a future collision/physics candidate. Its JavaScript package is WebAssembly-based and supports rigid bodies, colliders and scene queries.

It is deliberately not installed in MVP 0.

References:

- https://rapier.rs/docs/user_guides/javascript/getting_started_js/
- https://rapier.rs/docs/user_guides/javascript/rigid_bodies/
- https://rapier.rs/docs/user_guides/javascript/colliders/

## Arcade racing AI

The current implementation applies research-inspired principles that fit a
small deterministic game: geometric path tracking, adaptive lookahead,
curvature-limited reference speed, acceleration/braking feasibility passes,
short-horizon track-relative opponent prediction, local trajectory costs and
hierarchical maneuver states. It deliberately does not reproduce perception,
localization, MPC, reinforcement learning or a full autonomous-vehicle stack;
the game simulation already provides exact state and the arcade controller is
the handling authority.

Difficulty is expressed through bounded planning/control imperfections and
tactical risk, never through an AI-only speed cap or free boost.

The current “learning” mechanism is intentionally online, deterministic
adaptation rather than ML: each AI records boundary mistakes and completed lap
timings. Boundary mistakes reduce its future target speed within a small bound
and increase lookahead, creating a correction loop while preserving
replayability and the shared vehicle rules. A future offline tuner can replace
this memory with profile generation once telemetry exists.

## Upgrade policy

1. read official release/migration notes;
2. update one concern at a time;
3. run `npm run check`;
4. manually launch the game;
5. inspect GLB loading after Three.js upgrades;
6. record architecture-relevant changes in an ADR.
