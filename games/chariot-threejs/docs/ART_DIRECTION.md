# Project Chariot — Art Direction

## Visual statement

Project Chariot is a stylized cinematic Greco-Roman arcade racer. The scene is designed for motion: the player racer and nearby rivals carry the strongest contrast and detail, while the arena becomes a composed field of readable silhouettes, controlled color blocks and Mediterranean atmosphere.

Simplification is intentional. Hero, gameplay and scenic assets share palette, shape language, edge language, material response and daylight direction. Their difference is detail density, not artistic style.

## Visual tiers

| Tier     | Purpose                                                                   | Prototype policy                                                                                                |
| -------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Hero     | Player driver, horses, chariot, nearby rivals and important Favor effects | Prepared for normalized GLB assets, animation and richer response; primitive placeholder is acceptable in MVP 0 |
| Gameplay | Track, spina, barriers, gates, columns, statues and near temples          | Strong silhouette and racing readability with inexpensive shared geometry                                       |
| Scenic   | Stands, crowds, distant architecture, hills, vegetation and skyline       | Instancing, broad masses, low geometry, reduced contrast and atmospheric recession                              |

Rendering owns this policy through `VisualTier`; gameplay state never depends on it.

## Greco-Roman references

Use circus/spina composition, limestone and marble massing, terracotta earth, bronze accents, faction cloth, obelisks, columns, banners and Mediterranean sunlight. The setting is historically inspired fantasy, not a historical simulation.

## Stylization rules

- Favor large shapes and readable silhouettes over micro-detail.
- Use a small material vocabulary and coherent roughness/value relationships.
- Keep edges intentional: broad planar breaks for scenic forms, clearer bevels and silhouettes near racers.
- Reserve high contrast for the racing line, player, rivals and hazards.
- Use controlled faction color blocks rather than random decoration.
- Evaluate every major decision from the actual racing camera, including start grid, high speed and tight corners.

## Palette

The canonical prototype palette lives in `src/rendering/core/ArtDirection.ts`: limestone, terracotta, bronze, vegetation, sky, faction red/blue/green/white, and atmospheric haze. Rendering code must use that configuration rather than scattering hexadecimal colors.

## Materials and lighting

The prototype uses a small centralized policy based on `MeshToonMaterial` for stylized scenic/gameplay assets, with `MeshBasicMaterial` reserved for soft dust and overlays. Hero placeholders receive stronger local response and future GLB materials may be richer without changing the scene contract.

Daylight is one warm Mediterranean directional sun with soft hemisphere fill. Shadows are controlled and limited; many dynamic lights and photorealistic materials are out of scope.

## Silhouette, crowd and architecture

Gameplay architecture is sparse but legible: spina, rails, columns, obelisks and temple masses establish the arena. The prototype arena uses stepped side stands, repeated arched openings, a simple upper colonnade and faction banners so the background reads as a continuous circus rather than isolated props. Scenic architecture is built for the camera, not inspection. Crowds use a few simplified archetypes in `InstancedMesh`, with faction color variation and a representation boundary that can later accept movement without hundreds of skeletons.

## Atmospheric perspective

Fog/haze lowers contrast and saturation with distance while preserving the track surface and boundaries. The player must not blend into the crowd. Fog is a hierarchy tool, not a substitute for composition.

## Asset normalization requirements

External or original assets must pass the Blender normalization pipeline in `docs/ASSET_PIPELINE.md` before entering the runtime AssetRegistry. Scale, silhouette, palette, material response and detail density are production contracts.

## Anti-targets

- photorealistic Rome;
- generic medieval fantasy;
- asset-store collage;
- uniform detail everywhere;
- generic low-poly appearance;
- visually noisy racing backgrounds.

Final character, horse, arena, crowd shaders, complex post-processing, simulated cloth/reins, hundreds of animated skeletons, ray tracing and multiplayer are not part of this presentation pass.
