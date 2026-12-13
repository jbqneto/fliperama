# Initial Backlog

Priority:

- P0 — current milestone
- P1 — next milestone
- P2 — later
- SPIKE — investigate first

## MVP 0

### P0-01 Fixed-timestep loop

Acceptance:

- configured fixed step;
- frame delta clamp;
- rAF rendering;
- stop cancels frame.
  Status: scaffolded.

### P0-02 Input abstraction

Acceptance:

- keyboard -> input snapshot;
- no direct mesh movement;
- detachable listeners.
  Status: scaffolded.

### P0-03 Arcade acceleration

Acceptance:

- forward acceleration;
- speed cap;
- drag;
- braking.
  Status: scaffolded.

### P0-04 Steering

Acceptance:

- no useful zero-speed spin;
- speed-aware authority;
- heading/velocity divergence;
- fixed-step stability.
  Status: scaffolded.

### P0-05 Lateral grip

Acceptance:

- normal damping;
- recoverable slip;
- centralized tuning.
  Status: scaffolded.

### P0-06 Drift

Acceptance:

- minimum speed;
- lower grip;
- more steering;
- meaningful charge;
- release boost.
  Status: scaffolded.

### P0-07 Boost

Acceptance:

- finite duration;
- bounded max speed;
- HUD visibility;
- tests.
  Status: scaffolded.

### P0-08 Prototype track boundary

Acceptance:

- segmented oval-like layouts with long straights;
- center/outside invalid;
- correction + speed penalty;
- correction pushes the vehicle back toward the lane;
- collision damage and visual flash signal;
- simulation-side collision.
  Status: scaffolded.

### P0-09 Follow camera

Acceptance:

- smooth follow;
- look-ahead;
- simulation-independent;
- resize-safe.
  Status: scaffolded.

### P0-10 Handling playtest loop

Acceptance:

- tuning notes;
- at least three handling iterations;
- decisions recorded.
  Status: complete — three iterations recorded in `docs/PLAYTEST_NOTES.md`; automated handling scenarios cover the exit criteria.

### P0-11 Vehicle feedback and risk

Acceptance:

- drift slightly reduces speed;
- drift has wheel dust feedback;
- double-tap speed-up and single-tap slow-down change a bounded rating;
- speed adjustment temporarily reduces control and adds instability;
- high speed visibly reduces steering authority;
- health decreases on boundary impact and destruction stops the vehicle;
- HUD exposes speed, control and health ratings.

Status: implemented; rival collision damage remains an MVP 1 dependency.

### P0-12 Track-aware AI strategy

Acceptance:

- AI derives straight, approach, corner and exit phases from the racing line;
- corner approach lowers the strategic speed target before the turn;
- corner exits restore acceleration targets;
- drift decisions use the mapped phase and full-charge release rule;
- selected track phase is visible in the debug HUD.

Status: implemented; authored multi-lane racing lines remain a future tuning
opportunity.

## MVP 1

- P1-01 race state machine
- P1-02 checkpoints — implemented as ordered racing-line checkpoint queries;
  world-space checkpoint visuals remain a follow-up
- P1-03 lap validation — implemented: forward-only wrap and configured lap cap
- P1-04 race progress — implemented: arc distance and total race distance
- P1-05 ranking — implemented: lap then distance ordering
- P1-06 countdown
- P1-07 finish/results
- P1-08 racing line — implemented: closed arc-length samples, projection,
  tangent/normal, curvature and feasible speed profile
- P1-09 AI controller — implemented: shared vehicle controller, profiles,
  adaptive tracking, speed and drift planning
- P1-10 AI recovery — implemented: explicit recover maneuver and bounded line
  return; hard reset remains a later race-state concern
- P1-11 racer contact — implemented: deterministic minimal overlap separation
- P1-12 opponent model/prediction — initial track-relative observation and
  short-horizon prediction infrastructure
- P1-13 local trajectory/overtake — initial left/center/right candidate scoring,
  side selection and commitment hysteresis
- P1-14 curve line variants — implemented: outside-entry, inside-apex and
  outside-exit strategy selected from track phase; traffic can override it;
  line changes are smoothed and all variants are visible in debug rendering

## MVP 2 / asset pipeline

- P1-20 asset manifest
- P1-21 GLTFLoader service
- P1-22 Blender scale/orientation template
- P1-23 horse animation mapping
- P1-24 chariot visual assembly
- P1-25 driver animation
- P1-26 asset lifecycle
- P1-27 asset budgets

## Spikes

### SPIKE-01 Physics engine

Evaluate Rapier after handling stabilizes.

Questions:

- dynamic vs kinematic collider;
- contact impulse usefulness;
- manual movement + correction;
- fixed-timestep behavior;
- WASM loading;
- performance.

### SPIKE-02 Racing line

Compare waypoint chain, Catmull-Rom spline, Blender-authored curve and metadata format.

### SPIKE-03 Reins

Compare simple visual curves, skinned mesh or omission. Do not physically simulate ropes in MVP.

### SPIKE-04 Crowd

Compare instancing, billboards, low-bone animation and baked approaches.

## Later

- Divine Favor framework;
- Mercury;
- Minerva;
- Jupiter;
- gamepad;
- audio event system;
- settings;
- accessibility;
- replay;
- multiple archetypes;
- multiplayer spike.
