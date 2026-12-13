# Project Chariot

**Project Chariot** is the working title for a stylized Greco-Roman fantasy arcade racing game.

Players control two-horse chariots in dangerous arena races, mastering speed, aggressive cornering, drift-like rein control, collisions, and eventually mythological abilities called **Divine Favors**.

The project is built for the browser with **TypeScript** and **Three.js**. **Blender** is the content-authoring tool, and runtime 3D assets are standardized on **GLB/glTF**.

> Product principle: **historically inspired, not historically simulated.**

The Roman circus, chariots, factions, architecture, visual language, and mythology provide the setting. The combat abilities are explicit fantasy rather than claims of historical accuracy.

## Current milestone

The repository now contains the first **MVP 1 racing prototype slice** on top
of the MVP 0 vehicle foundation: one player, three deterministic AI racers,
curvature-aware racing lines, drift planning, local overtaking candidates,
minimal contact and AI debug telemetry.

The only question MVP 0 must answer is:

> Is driving the chariot fun before we add final art, opponents, power-ups, or multiplayer?

The prototype renders a procedural oval-like arena and placeholder chariots
composed from Three.js geometry. It includes an arcade vehicle controller,
drift/boost prototype, camera follow, track boundaries, four racers,
curvature-aware AI, debug HUD, fixed-timestep loop, and unit tests for the pure
simulation code.

## Technology

- TypeScript
- Three.js
- Vite
- Vitest
- Prettier
- Blender for asset creation/adaptation
- GLB/glTF as the runtime asset format

A physics engine is **intentionally not installed yet**. See `architecture.md` and ADR-0004.

## Requirements

Node.js 24 LTS is the recommended development runtime.

## Run locally

```bash
npm install
npm run dev
```

Controls:

| Action          | Keyboard        |
| --------------- | --------------- |
| Accelerate      | W / Arrow Up    |
| Brake / reverse | S / Arrow Down  |
| Steer left      | A / Arrow Left  |
| Steer right     | D / Arrow Right |
| Drift           | Space           |
| Reset chariot   | R               |

## Quality commands

```bash
npm run typecheck
npm test
npm run format:check
npm run build
npm run check
```

`npm run check` is the local quality gate.

## Repository map

```text
project-chariot/
├── README.md
├── AGENTS.md
├── architecture.md
├── package.json
├── docs/
│   ├── PRODUCT_VISION.md
│   ├── GAME_DESIGN.md
│   ├── MVP_AND_ROADMAP.md
│   ├── BACKLOG.md
│   ├── ASSET_PIPELINE.md
│   ├── RESEARCH_NOTES.md
│   └── adr/
├── public/assets/
└── src/
    ├── app/
    ├── game/
    ├── rendering/
    └── ui/
```

## Documentation order

For humans:

1. `docs/PRODUCT_VISION.md`
2. `docs/GAME_DESIGN.md`
3. `docs/MVP_AND_ROADMAP.md`
4. `architecture.md`
5. `docs/ASSET_PIPELINE.md`
6. `docs/BACKLOG.md`

For coding agents:

1. `AGENTS.md`
2. `architecture.md`
3. the relevant ADRs
4. the relevant product/game-design document

## Deliberately absent from the first prototype

- final horse models;
- final chariot model;
- driver model;
- race AI;
- race ranking;
- Divine Favors;
- audio;
- production VFX;
- networking/multiplayer;
- general-purpose physics engine;
- backend;
- account system.

These are sequenced later because they do not answer the MVP 0 product risk.

## Product risks in order

1. Chariot handling is not fun.
2. Chariot silhouette/animation does not read clearly at racing speed.
3. Opponent AI does not create satisfying racing pressure.
4. Divine Favors become a generic kart-racer reskin instead of a distinctive system.
5. Browser performance becomes poor after final art/VFX.
6. Multiplayer complexity is introduced before gameplay stabilizes.

## Intellectual-property direction

The game can learn from arcade racing conventions, but public/commercial production must use original names, characters, layouts, powers, UI and audio, plus properly licensed assets.

## Source-of-truth precedence

When documents disagree:

1. accepted ADRs;
2. `architecture.md`;
3. `docs/GAME_DESIGN.md`;
4. `docs/PRODUCT_VISION.md`;
5. `docs/MVP_AND_ROADMAP.md`;
6. README summaries.
