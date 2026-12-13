# ADR-0001 — Three.js runtime, Blender authoring, GLB/glTF delivery

Status: Accepted

## Context

The game requires browser rendering, custom game logic, animated 3D assets and practical asset editing.

## Decision

- Three.js is the browser runtime renderer.
- TypeScript owns game code.
- Blender is the primary 3D authoring/adaptation tool.
- Runtime 3D assets use GLB/glTF by default.

## Consequences

Positive: browser-native deployment, explicit architecture, strong authoring workflow and runtime-friendly asset delivery.

Costs: we own engine-level systems, lifecycle/disposal and import conventions.

## Rejected alternatives

- Blender as runtime: authoring tool, not browser runtime.
- Raw FBX/OBJ as default runtime: weaker delivery boundary.
- Full game engine now: conflicts with Three.js/TypeScript direction and learning/control goals.
