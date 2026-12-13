# ADR-0002 — Fixed-timestep gameplay simulation

Status: Accepted

## Decision

Gameplay simulation runs at `1 / 60` second. Rendering remains requestAnimationFrame-driven. Giant frame deltas are clamped.

## Why

Handling, collision, timers and tests must not materially change with monitor refresh rate.

## Rule

Do not use raw rAF delta as authoritative gameplay delta.

## Future

Presentation interpolation may be added without mutating simulation state.
