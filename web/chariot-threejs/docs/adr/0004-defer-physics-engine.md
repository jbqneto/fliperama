# ADR-0004 — Defer physics-engine adoption

Status: Accepted

## Decision

Do not install a general-purpose physics engine in MVP 0.

Build vehicle feel with pure TypeScript simulation first.

## Why

The highest current risk is handling quality, not contact simulation.

## Planned evaluation

After handling stabilizes, run a Rapier spike for racer contact, walls, obstacles, projectiles, sensors and scene queries.

Likely direction:

```text
custom arcade controller = handling authority
physics adapter          = collision/contact/query support
```

## Revisit trigger

MVP 1 robust racer/track contact requirements.
