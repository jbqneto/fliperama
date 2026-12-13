# ADR-0003 — Arcade-authoritative chariot controller

Status: Accepted

## Context

A realistic multi-body horse/chariot simulation would create implementation cost and unpredictable gameplay.

## Decision

The chariot is one logical gameplay vehicle owning acceleration, braking, velocity, heading, grip, drift and boost.

Horses, wheels, driver and reins are visuals driven from vehicle state.

## Consequences

Positive: tunable fun, deterministic core, easier AI/testing/networking.

Cost: motion must be art-directed to look plausible.
