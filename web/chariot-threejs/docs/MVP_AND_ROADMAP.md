# MVP and Roadmap

The roadmap is risk-driven.

## MVP 0 — Vehicle Prototype

### Product question

**Is controlling the chariot fun?**

### Scope

- primitive Three.js track;
- primitive chariot;
- acceleration;
- braking/reverse;
- steering;
- lateral grip;
- drift;
- drift charge;
- boost on release;
- track-boundary penalty;
- chase camera;
- fixed timestep;
- debug HUD;
- tuning constants;
- unit tests.

### Excluded

- real horse/chariot assets;
- driver;
- race AI;
- laps;
- powers;
- final VFX/audio;
- physics engine;
- multiplayer.

### Exit criteria

- stable 60 Hz fixed update;
- no NaN/Infinity;
- reset works;
- cornering has a learnable rhythm;
- drift changes line choice;
- good drift exit feels rewarding;
- normal vs drift handling is obvious;
- handling is tunable from one config area;
- simulation does not depend on Three.js.

### Playtest questions

- Would you voluntarily do another lap?
- Can you predict the slide?
- Can you recover after overcommitting?
- Is drift useful without being mandatory everywhere?
- Does boost feel earned?

---

## MVP 1 — Racing Prototype

Question: **Is it fun as a race before combat?**

Scope:

- 3 AI opponents;
- hierarchical racing AI with arc-length racing line, curvature speed profile,
  adaptive tracking, drift planning and recovery;
- checkpoints;
- 3 laps;
- ranking;
- countdown;
- finish;
- overtaking;
- simple contact;
- recovery.

The first implementation keeps gameplay deterministic and uses a lightweight
logical contact system. Debug HUD/rendering expose selected AI target speed,
lookahead, progress, lateral offset, drift phase, maneuver and overtake target.
The start/finish is racing-line distance zero and the current race definition
requires three valid forward laps. AI keeps a bounded deterministic learning
memory: boundary mistakes make future planning more conservative, without
changing vehicle physics or granting hidden speed.

Exit:

- complete race;
- stable ranking;
- reliable AI;
- overtaking exists;
- line choice matters;
- race is interesting without powers.

---

## MVP 2 — Chariot Assembly

Question: **Does the visual vehicle preserve handling clarity?**

Scope:

- 2 animated horses;
- chariot model;
- driver;
- Blender pipeline;
- GLB export;
- animation mapping;
- wheel rotation;
- LOD/optimization.

Exit:

- readable silhouette;
- no major clipping;
- gait matches speed;
- GLB loads reliably;
- animation never drives gameplay;
- acceptable performance with 4 racers.

---

## MVP 3 — Greco-Roman Arena

Question: **Does the game have recognizable identity?**

Scope:

- one arena;
- spina;
- columns/statues;
- faction banners;
- stands/crowd prototype;
- dust/VFX;
- art/lighting pass;
- asset budgets.

---

## MVP 4 — Divine Favors

Question: **Does combat deepen racing instead of replacing skill?**

Scope:

- pickup system;
- inventory slot;
- Mercury;
- Minerva;
- Jupiter;
- telegraphs;
- statuses;
- AI awareness;
- VFX/audio hooks.

---

## MVP 5 — Vertical Slice

Question: **Is this worth showing publicly and expanding?**

Scope:

- one polished race;
- 4 racers;
- 3 laps;
- polished-ish vehicle;
- polished-ish arena;
- 3 powers;
- UI/audio/VFX;
- start/results;
- performance/browser pass.

---

## Phase 6 — Content

After validation:

- more arenas;
- racers;
- powers;
- difficulty;
- gamepad;
- settings;
- progression experiments.

## Phase 7 — Multiplayer feasibility

Begins as a spike, not a promise.

Resolve:

- authority model;
- networking stack;
- tick rate;
- prediction;
- reconciliation;
- collision ownership;
- item event ownership;
- match size.

## Milestone discipline

Build for present value with future awareness.

Bad:

> Add networking inventory in MVP 0 because it may be useful later.

Good:

> Use explicit serializable input now because it improves tests and may also help replay/networking later.
