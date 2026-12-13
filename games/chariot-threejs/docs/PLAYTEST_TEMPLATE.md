# MVP 0 Handling Playtest Template

Date:
Build/commit:
Tester:
Input device:
Browser/device:

## Configuration snapshot

Record only values changed from `GAME_CONFIG`.

```text
acceleration:
maxForwardSpeed:
steering:
normalLateralGrip:
driftLateralGrip:
driftSteerMultiplier:
driftMinSpeed:
minBoostCharge:
boostDuration:
```

## Questions

Rate 1–5 and add one sentence.

| Question                                       | Score | Note |
| ---------------------------------------------- | ----: | ---- |
| I understood how to steer quickly              |       |      |
| I could predict when the chariot would slide   |       |      |
| I could recover after a bad turn               |       |      |
| Normal turning felt useful                     |       |      |
| Drift felt meaningfully different              |       |      |
| Drift boost felt earned                        |       |      |
| Colliding with the boundary was understandable |       |      |
| I wanted to do another lap                     |       |      |

## Observed behavior

- Most common mistake:
- Most satisfying moment:
- Most frustrating moment:
- Did tester overuse drift?
- Did tester ignore drift?
- Did tester repeatedly hit inner or outer boundary?
- Did tester ask for more speed?
- Did tester ask for more control?

## Metrics, if recorded

- laps attempted:
- approximate lap time:
- boundary contacts:
- drift releases:
- boosts triggered:
- resets:

## Decision

Choose one:

- KEEP — this tuning is better.
- REVERT — worse than baseline.
- ITERATE — promising but one clear issue remains.

Next single hypothesis to test:
