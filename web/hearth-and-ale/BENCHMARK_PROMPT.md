# Task for the coding model — Hearth & Ale

You are the lead game developer responsible for delivering a playable browser-first medieval tavern Tycoon. This benchmark evaluates your ability to build and refine a small complete game, including visual quality, simulation correctness, autonomy, and engineering discipline. Do not simply write a plan: implement, run, test, and report actual evidence.

## Read first

Read `AGENTS.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/TOOLS.md`, `docs/VALIDATION.md`, and `references.md`. Inspect every PNG in `references/` and the asset images in `assets/`. Understand the intended user experience and the starting code before editing.

## Your assignment

The package includes an earlier working core simulation and an unverified Three.js scaffold. The default benchmark is **baseline improvement**: preserve essential rules, establish a runnable 3D baseline, then deliver a polished first playable that follows the visual references. You may refactor where justified. The previous offline 2D preview is not an acceptable final 3D deliverable. The reference images are minimum direction, not a requirement to replicate their simplified geometry literally. A beautiful screenshot without working simulation is not success.

If the evaluator explicitly chooses a clean-room benchmark, use the Markdown and images only in a new empty workspace, with identical constraints and acceptance criteria; do not inspect or copy the baseline implementation. Record which mode was used. Do not compare results from different modes as equivalent.

## Required scope

- Browser desktop, TypeScript, Vite, Three.js rendering and an HTML/CSS HUD (React in the provided baseline); no required server, paid APIs, account, multiplayer, or external runtime dependencies on remote assets. WebGL2 baseline.
- Single-floor tavern with fixed kitchen, entry, 12 × 10 logical grid and two four-seat tables initially. Each table uses five cardinal cells, no overlap, no inaccessible seats, no blocked route to kitchen. World-unit scale independent of pixels. Crowding has meaningful operational consequences; start with existing approximation and improve only if warranted.
- 500 starting coins; one apprentice cook and waiter. Three skill tiers per role, wages as defined in GDD. Player can hire/fire, buy/move/sell tables in preparation. No arbitrary changes to core balancing without documentation and evidence.
- Autonomous arrivals, seating, ordering, cooking, delivery, consumption, payment or abandonment. Quality and actual waiting time influence satisfaction; comfort matters. Track revenue, ingredients, wages, cash, operational profit, reputation, progression milestone.
- Time controls, daily report, persistent 3D save, readable HUD with actual values. Unlock marker only; no implementation of future systems.
- Visual: warm, cohesive, low-poly medieval tavern with cutaway walls, camera orbit/zoom, shadows, recognizable furniture/characters and observable service activity. Improve placeholder art and movement; no combat or unrelated mechanics. Avoid excessive UI obstruction. Use provided asset images or free verified local GLB assets. No purchase or paid generation. If assets are unavailable, build coherent geometry locally.

## Process and constraints

1. Inspect baseline and identify gaps. Establish an actual local run. Use the existing package scripts; repair install/build errors, commit a lockfile if installing dependencies. Record tools and versions.
2. Implement in small increments; preserve deterministic simulation isolated from render/FPS. Use a single state source, explicit rules and error handling. Test essential invariants, not superficial coverage.
3. Evaluate the provided references and available tools from `docs/TOOLS.md`. Use only the needed skills/MCPs already installed or approved. Don't silently install global plugins or execute unreviewed scripts. External access failures are not grounds for fake evidence. Local procedural geometry is an approved fallback.
4. Verify actual playability in a browser. Use screenshots at 1600 × 900 or comparable desktop resolution, test camera, hire/fire, valid and invalid table placement, complete at least one full day, save/reload; demonstrate two contrasting strategies and ideally seven virtual days. Check console, failed assets and measured frame performance (30 FPS minimum target, 60 desired, report device/browser). If possible capture a separate 20 NPC load test; don't falsify gameplay capacity to pass it.
5. Produce runnable code and `BENCHMARK_REPORT.md` with commands, outcomes, screenshots in `evidence/`, changes, unresolved issues, costs and sources. Distinguish observed, inferred and untested. Do not claim production quality or complete functionality without evidence. Do not send code to external services without approval.

## Evaluation priorities (100 points)

- 30: visual quality and fidelity to visual direction (scene, readability, assets, lighting, animation, HUD).
- 30: real playable core loop and economic correctness (decisions affect profit/satisfaction; no double pay, invalid placement or blocked paths).
- 20: browser execution, save/reload, responsiveness, no critical errors and measured performance.
- 15: maintainable architecture, incremental implementation and essential tests.
- 5: evidence quality, transparent limitations, asset-license and scope discipline.

Hard gate: if the game cannot run in the browser in 3D, it does not pass, regardless of screenshots or unit tests. Do not self-award a verified score; provide evidence for the evaluator. Avoid unrelated scope and cosmetic overengineering. A small, enjoyable, complete game is the goal.

## Deliverables

Updated project, clear README run commands, benchmark report, actual screenshots if browser works, asset manifest updated if assets are imported. Keep existing Markdown and reference files. No `node_modules`, secrets, or purchased assets in final archive. The benchmark ends with a usable build and reproducible evidence, not a promise of future work.
