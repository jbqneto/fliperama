# Blender source-art workspace

This directory is reserved for original or adapted authoring files such as `.blend`.

Do not put source art under `public/`; everything under `public/` is potentially deployable.

Before source art grows:

- decide Git LFS vs external art storage;
- record third-party licenses;
- keep runtime `.glb` derivatives separate from authoring sources.

Project convention:

- approximately 1 Blender meter = 1 Three.js world unit;
- Y-up at runtime;
- semantic node/clip names;
- runtime export target: GLB.

See `docs/ASSET_PIPELINE.md`.
