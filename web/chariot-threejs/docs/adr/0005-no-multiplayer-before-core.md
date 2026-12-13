# ADR-0005 — No multiplayer before the single-player core

Status: Accepted

## Decision

Multiplayer is excluded from MVP 0–5 unless roadmap is deliberately revised.

## Why

Networking forces early decisions about authority, prediction, reconciliation, collision, cheats and infrastructure while gameplay is still unstable.

## Preparation allowed

- stable entity IDs;
- serializable input;
- fixed timestep;
- deterministic pure rules where practical.

Do not build speculative sockets/lobbies/prediction.
