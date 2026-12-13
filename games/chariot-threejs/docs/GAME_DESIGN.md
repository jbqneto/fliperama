# Game Design Document

Status: **Living draft**

## Core loop

```text
Choose line
   ↓
Accelerate
   ↓
Approach turn
   ↓
Brake / commit / drift
   ↓
Exit with or without boost
   ↓
Fight for track position
   ↓
Acquire Divine Favor
   ↓
Attack / defend / save
   ↓
Complete laps
   ↓
Finish race
```

## Vehicle fantasy

The player's gameplay object is a two-horse **biga-inspired chariot**.

Simulation treats the unit as one logical vehicle:

```text
Logical ChariotVehicle
├── position
├── heading
├── velocity
├── acceleration
├── grip
├── drift state
├── boost state
├── speed/control ratings
├── health/destruction state
├── race progress
└── status effects
```

Visual assembly:

```text
horse-left
horse-right
chariot
wheels
driver
reins
VFX
```

Horses are not independent simulated rigid bodies in the initial design.

## Why two horses first

Two horses:

- preserve historical plausibility;
- establish a strong silhouette;
- reduce animation complexity;
- reduce clipping;
- reduce visual width;
- are practical for browser rendering.

Quadrigae may become a later vehicle archetype.

## Controls — MVP 0

- W / Up — accelerate
- S / Down — brake/reverse
- A / Left — steer left
- D / Right — steer right
- Space — drift/rein-tension mode
- R — reset

Speed-rating extensions for the vehicle prototype:

- Up / W twice — whip the horses, increasing speed by 5% and reducing control by 5%;
- Down / S once — ease the speed rating by 5% and recover 5% of the control balance;
- the speed/control exchange is permanent until a speed-rating adjustment reverses it;
- either action also adds lateral instability.

## Handling model

Desired character:

- arcade first;
- momentum matters;
- steering authority grows with movement;
- no useful zero-speed tank rotation;
- high-speed direction change creates lateral slip;
- normal grip recovers slip;
- drift intentionally lowers lateral grip;
- good drift commitment rewards exit speed.

## Drift fantasy

"Drift" is design shorthand, not literal tire drifting.

In fiction, the player aggressively commits the chariot around the turn through rein control, body position, momentum and risk.

Prototype:

- hold drift after entering it above minimum speed; pulling the reins brakes the
  chariot while the button is held;
- lateral grip drops;
- steering authority increases;
- meaningful steering builds charge;
- releasing at 100% charge converts it into a short boost; releasing earlier
  discards the partial charge.

## Track design

MVP begins with a small set of oval-like centerline layouts to isolate
handling while providing long straights and varied corner entry. One layout is
selected randomly when the prototype starts.

Later tracks should contain:

- high-speed straights;
- risky tight turns;
- broad curves;
- passing zones;
- hazards;
- alternative lines;
- spectacle landmarks.

The central barrier/spina should be both visual anchor and racing risk.

The current prototype phases intentionally use readable oval variants: long
straight sections connected by two semicircular turns. Layouts vary in scale
and corner radius, but do not introduce chicanes or irregular direction
changes yet.

## Race rules — MVP 1 target

- 4 total racers;
- 1 human;
- 3 AI;
- 3 laps;
- ordered checkpoints;
- start/finish line;
- lap validation;
- ranking;
- recovery/reset.

The prototype defines the start/finish as distance `0` on the closed racing
line. A racer completes a lap only after a meaningful forward wrap across that
distance; moving backward across the line cannot increment a lap. The first
racer to complete the configured three laps wins and the HUD shows the current
leader and race phase.

## Race progress

Do not rank using Euclidean distance to finish.

Initial representation:

```text
lap
+ checkpoint index
+ normalized segment progress
```

A spline-distance model may replace this later.

## AI — racing prototype

Opponents use a closed, arc-length racing line generated from track data. The
line stores tangent, normal, curvature and a recommended speed profile with
acceleration/braking feasibility passes. AI derives a deterministic track map
from that line, classifying each local section as straight, approach-corner,
corner or exit-corner and recording turn direction and upcoming speed. AI
selects adaptive lookahead targets, tracks the line with pure-pursuit-style
heading/cross-track correction, brakes during corner approach, accelerates on
exits and selects outside-entry, inside-apex and outside-exit line variants.
Traffic can temporarily override the preferred variant for avoidance or an
overtake. Lateral changes between variants are rate-limited so the vehicle
does not snap across the track, and the normal drift/release mechanic is used
to earn boost.

Traffic is track-relative. The opponent model predicts short-horizon progress,
and a tactical state machine prioritizes recovery, collision avoidance,
committed overtakes and normal line following. Overtakes evaluate left/center/
right continuous lateral candidates for boundary validity and collision risk,
then commit briefly before returning to the line.

Difficulty is data-driven (`novice`, `standard`, `expert`) and changes decision
quality rather than physical maximum speed. Personality bias is separate so
racers do not behave as clones. No ML, RL, navmesh or heavyweight behavior tree
is used.

## Collision/contact

Desired collision feel:

- readable;
- impactful;
- recoverable;
- tactically useful;
- not physically chaotic.

Minor contact should not constantly flip the chariot.

## Divine Favors

Pickup language should use Greco-Roman fantasy objects such as altars, divine seals, laurel emblems, ritual flames or medallions rather than generic question-mark boxes.

### First three

#### Favor of Mercury

Category: mobility  
Effect: short acceleration/speed boost.

#### Aegis of Minerva

Category: defense  
Effect: blocks one hostile effect or provides a short defensive window.

#### Thunder of Jupiter

Category: attack  
Effect: targeted or forward-area lightning attack; exact targeting is deferred to playtest.

## Future candidates

- Mars — ramming power;
- Neptune — wave/displacement;
- Vulcan — fire hazard;
- Pluto/Hades — shadow/phase;
- Diana — aimed projectile;
- Apollo — precision/speed;
- Laurel — recovery;
- chains — control;
- oil amphora — slippery hazard.

Candidates are not commitments.

## Power design rules

Every power must answer:

1. What decision does the player make?
2. What counterplay exists?
3. What is the telegraph?
4. How long does it affect control?
5. Does it create a memorable situation?
6. Is it distinct at racing speed?
7. Is the theme recognizable without text?

Avoid powers that differ only by numbers/particle color.

## Camera

MVP camera:

- third-person chase;
- follows heading;
- smooths movement;
- looks ahead.

Later:

- FOV response;
- boost impulse;
- collision shake;
- victory/replay camera.

Camera effects must not reduce steering readability.

## HUD

MVP 0:

- speed;
- drift charge;
- boost timer;
- instructions.

MVP 1:

- lap;
- race position;
- countdown;
- finish.

MVP 4:

- current Favor;
- shield/status;
- incoming attack warning.

Use HTML/CSS for HUD unless a strong world-space reason exists.

## Audio direction

Future audio communicates:

- hoof rhythm;
- wheel/wood strain;
- crowd;
- drift tension;
- boost;
- collision;
- power telegraph;
- hit;
- lap/finish.

Audio reacts to gameplay; it does not own timing.

## Factions

Four-faction structure can draw from Roman racing colors:

- red;
- white;
- blue;
- green.

Create original names, symbols, characters and lore.

## Multiplayer

Intentionally excluded until the single-player core is stable.
