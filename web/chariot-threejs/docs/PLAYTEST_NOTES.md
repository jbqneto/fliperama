# MVP 0 — Handling playtest notes

## Iteration 1 — Browser smoke test

Date: 2026-08-10

The prototype starts in the browser with the oval track, primitive chariot,
chase camera and debug HUD visible. The keyboard contract is readable and the
vehicle can be driven from the spawn line.

Confirmed from the current implementation:

- acceleration and braking are responsive at the default tuning;
- steering is unavailable at rest and becomes available with speed;
- drift is gated by minimum speed and exposes charge in the HUD;
- releasing a charged drift produces a finite boost timer;
- the boundary is resolved by the simulation rather than by the mesh;
- reset returns the chariot to the spawn position and snaps the camera.

## Next handling questions

- Is the default oval wide enough to learn the drift rhythm without scraping?
- Does the lower drift grip create a predictable slide at full speed?
- Is the minimum boost charge low enough to reward short, intentional drifts?
- Does the boost duration feel like a reward without making the next corner trivial?

No tuning values are changed from this observation. The next iteration should
be based on a short manual comparison rather than speculative physics changes.

## Track scale iteration

The prototype oval was expanded to 3× its previous dimensions so a full lap
has substantially more straight-line driving and room to learn corner entry.
The keyboard mapping also now reports right/left steering in the expected
direction before the intent reaches the vehicle controller.

## Iteration 2 — Drift readability

The first tuning pass showed that the original drift setup was too loose for a
new player to predict consistently. The drift grip was increased from `2.25` to
`3`, and the steering multiplier was reduced from `1.35` to `1.25`. This keeps
drift distinct from normal grip while reducing sudden line changes.

## Iteration 3 — Reward timing and recovery

The drift charge window was reduced from `1.35 s` to `1.1 s`, so a committed
corner reaches a reward sooner. Boost duration was reduced from `1.4 s` to
`1.2 s` to keep the reward meaningful without erasing the following corner.
Automated scenarios now cover acceleration into a turn, braking, charged drift
release and recovery from both track boundaries.

Result: the MVP 0 handling loop is ready for subjective human playtest. The
remaining question is preference-level tuning, not an unverified gameplay
contract.

## Vehicle feedback extension

The prototype now includes a small speed/control/health HUD at the top of the
screen. Double-tapping Up/W exchanges 5% of control for 5% speed; a single
Down/S press makes the inverse exchange. The balance is permanent until a
speed-rating adjustment reverses it, and each action also applies a lateral
impulse. Steering authority now decreases progressively at high speed, making
the speed/control tradeoff readable during cornering. Holding drift now brakes
the chariot, and a boost is awarded only after a full charge before releasing
the button. Drift also emits a procedural dust plume from the rear wheels.

Boundary impacts reduce health once per collision cooldown. At zero health the
chariot is marked destroyed and stops; `R` resets the prototype. Rival impact
damage remains deferred until MVP 1 has simulated rival vehicles.

The track prototype now has three long-straight layouts (`stadium`, `sweep`
and `grand-oval`), with one selected randomly at boot. Low control also reduces
braking effectiveness. Boundary impact projects the chariot deeper into the
lane, applies damage and flashes the vehicle between 75% and 100% opacity for
the collision cooldown.

## AI race readability pass

- Replaced irregular prototype layouts with three simple oval variants.
- Preserved random stage selection while keeping two clear straights and two
  rounded ends.
- Added ordered checkpoints and a visible three-lap result state.
