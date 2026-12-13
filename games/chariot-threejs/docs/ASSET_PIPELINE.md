# Asset Pipeline — Blender to Three.js

## Goal

Blender is the source authoring/adaptation environment. GLB/glTF is the runtime delivery boundary.

Runtime should not depend on `.blend`, `.fbx`, or `.obj`.

## Pipeline

```text
Source Asset
                |
                v
             Blender
                |
        Scale normalization
                |
        Topology cleanup
                |
        Silhouette normalization
                |
        Material normalization
                |
        Palette normalization
                |
        Detail-density normalization
                |
                v
            GLB export
                |
        validate + inspect
                |
                v
          AssetRegistry
                |
                v
             Three.js
```

Two assets from different external sources must not enter production unchanged
when their visual languages conflict. Blender is the adaptation boundary where
scale, silhouette, palette, roughness and detail density are brought into the
same Project Chariot language.

## Blender responsibilities

- source cleanup;
- modeling;
- retopology;
- UV;
- materials;
- rigging;
- animation;
- pivots;
- hierarchy;
- scale;
- LOD;
- final export.

## Three.js responsibilities

- loading;
- scene placement;
- animation playback;
- runtime material variation;
- camera/lights;
- VFX;
- visibility/LOD;
- lifecycle/disposal.

## Units

Convention:

- 1 world unit ≈ 1 meter.

Verify scale, orientation, origin and ground contact before export.

## Coordinate convention

- X = right
- Y = up
- Z = forward/depth

Normalize orientation at the asset or loader boundary, not ad hoc in many call sites.

## Naming

Good:

```text
Chariot_Player_A
├── Horse_L
├── Horse_R
├── Chariot
│   ├── Wheel_L
│   └── Wheel_R
└── Driver
```

Clips:

```text
Idle
Walk
Trot
Gallop
GallopFast
TurnLeft
TurnRight
Hit
Victory
```

Avoid `Cube.001`, `Action.003`, etc.

## Composition

Possible:

```text
horse.glb
chariot.glb
driver.glb
```

or one racer-set GLB.

Choose based on reuse, customization, animation and draw-call cost.

## Horses

- two horse instances;
- animation speed derives from logical vehicle speed;
- small phase offsets may improve natural motion;
- bones never drive vehicle physics.

## Wheels

Wheel rotation can be procedural and visual-only.

## Driver

Responds visually to steering, drift, hit, power use and victory.

## Materials

Prefer glTF-compatible PBR.

Keep material count low and use faction variation via parameters/material variants where practical.

## Textures

Prototype:

- avoid unnecessary 4K.

Production:

- define budgets;
- consider WebP/KTX2;
- keep high-quality source assets;
- optimize runtime derivatives.

## Compression

GLTFLoader can participate in Draco/Meshopt/KTX2 workflows with corresponding decoders.

Do not enable compression blindly. Measure download size, decode time and memory.

## Instancing candidates

- crowd;
- columns;
- torches;
- banners;
- vegetation;
- repeated props.

## Runtime loading

Centralize:

```ts
enum AssetPriority {
  Critical,
  Deferred,
}

interface AssetRegistry {
  load(request: { id: string; url: string; priority: AssetPriority }): Promise<LoadedAsset>;
  clear(): void;
}
```

Critical assets are track gameplay assets, the player racer and opponent racers.
Deferred assets are crowd detail, distant architecture, decorative props and
optional scenic elements. The prototype registry is intentionally a small
ownership/cache boundary, not a streaming engine.

Do not scatter `new GLTFLoader()` across gameplay files.

## Ownership/disposal

Track ownership of:

- geometry;
- material;
- texture;
- mixer;
- shared resources.

Do not dispose shared resources while another racer uses them.

## Licensing

Every third-party production asset must record:

- author;
- source;
- URL;
- license;
- commercial-use allowance;
- attribution requirement;
- modification allowance;
- acquisition date.

## Visual consistency

Use at most two major third-party art families in the first vertical slice.

Adapt everything else in Blender to match proportion, palette, roughness and detail density.

## Asset acceptance checklist

- license recorded;
- scale/orientation/pivot verified;
- naming cleaned;
- unused objects removed;
- materials/textures reviewed;
- animations named;
- no unwanted cameras/lights;
- GLB loads;
- disposal path exists;
- performance impact understood.
