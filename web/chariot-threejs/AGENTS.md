# Coding Agent Instructions

Read before non-trivial changes:

1. `architecture.md`
2. `docs/PRODUCT_VISION.md`
3. `docs/GAME_DESIGN.md`
4. relevant ADRs
5. `docs/MVP_AND_ROADMAP.md`

## Current priority

**MVP 0 — Vehicle Prototype**

Do not implement final assets, race AI, Divine Favors, multiplayer, backend or general physics engine unless explicitly requested.

## Mandatory rules

- simulation is authoritative;
- `src/game/**` must not depend on Three.js;
- fixed timestep for gameplay;
- input produces intent;
- rendering reads simulation state;
- no casual `any`;
- justify dependencies;
- test deterministic rules;
- run `npm run check` when environment permits;
- never claim a validation command passed if it did not;
- update docs when decisions/contracts change.

## Work procedure

1. define behavior;
2. identify authoritative state;
3. identify owning system;
4. inspect tests;
5. make smallest coherent change;
6. test;
7. integrate presentation;
8. run checks;
9. inspect lifecycle/performance;
10. update docs.

## Reject

- game rules in mesh classes;
- scene graph as database;
- setTimeout gameplay timers;
- giant GameManager;
- giant Divine Favor switch;
- per-frame geometry/material allocation;
- leaked listeners;
- speculative networking;
- premature ECS;
- physics realism that destroys control.
