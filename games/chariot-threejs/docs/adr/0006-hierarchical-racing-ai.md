# ADR-0006 — Hierarchical deterministic racing AI

Status: Accepted

## Context

MVP 1 needs opponents that understand curvature, speed, local traffic and
recovery without introducing a physics engine, ML or a second vehicle model.

## Decision

AI is split into a pure simulation pipeline: sampled closed racing line, arc
length/projection, curvature speed profile, adaptive path tracking, speed and
drift planners, opponent observations/prediction, local trajectory candidates,
tactical maneuver state and recovery. The final result is `ChariotInput` and
is applied through `ArcadeChariotController`, the same controller used by the
player.

The prototype line is generated from track centerline data. The generic AI
does not assume an ellipse and can later consume authored line metadata.
Difficulty changes planning/control quality and bounded imperfections; it does
not grant a higher physical speed cap.

## Consequences

Pure planning code is deterministic and testable without WebGL. Debug rendering
can visualize decisions without becoming authoritative. The current local
trajectory planner uses three continuous lateral candidates and short-horizon
track-relative safety costs; it is intentionally replaceable by a richer
planner later.

## Rejected alternatives

- Waypoint-only steering: insufficient curvature and traffic context.
- AI-only velocity/rotation: violates shared handling and creates hidden cheats.
- Behavior-tree/ECS/ML/physics dependency: unnecessary for four racers and the
  current arcade scope.

## Revisit trigger

Revisit when authored tracks need sectors/checkpoints, Divine Favors become
available to AI, or contact complexity demonstrates a measured need for a
physics adapter.
