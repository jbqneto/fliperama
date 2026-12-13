# Hearth & Ale — coding model benchmark kit

Start with `BENCHMARK_PROMPT.md`: copy it to your coding agent, with this folder as its working directory. This is a **baseline improvement benchmark**, not a blank starter. If comparing from scratch, explicitly select clean-room mode (copy only instructions and imagery into a new workspace). Keep mode, tool access, budget and time comparable across models.

## Contents

- `AGENTS.md` — permanent agent instructions.
- `BENCHMARK_PROMPT.md` — full task, constraints, deliverables and scoring criteria.
- `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` — game rules, architecture and incremental milestones.
- `docs/TOOLS.md`, `docs/HERMES_PROMPT.md` — catalog resources and optional multi-agent workflow. Hermes is not required for a single-model benchmark.
- `references.md` — local visual index and external asset download candidates.
- `references/` — four original visual references (PNG + SVG).
- `assets/` — eight original transparent 2D asset images (PNG + SVG); not 3D models.
- `src/`, `tests/`, `preview/`, `public/assets/` — original V0.1 baseline and runtime asset registry.

## Run baseline

Open `preview/index.html` for a 2D demo, or serve this directory with `python3 -m http.server 8080` and visit `/preview/`. For the intended Three.js build use Node 22.13+ and `npm install && npm run dev`. Previous 3D build verification was blocked by npm DNS; do not treat it as already validated. Read `docs/VALIDATION.md` for scope of previous tests.

Visual concepts were produced programmatically as a fallback after the image generation service failed. They are original design references, not final artwork or evidence of game execution. No external models or new dependencies were downloaded. Budget for purchased assets is €0.
