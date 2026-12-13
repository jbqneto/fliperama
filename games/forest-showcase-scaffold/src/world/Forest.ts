import * as THREE from 'three';
import {
  FOREST_ATMOSPHERE_SPEC,
  createAtmosphere,
  type CameraBookmark,
  type ForestAtmosphereSpec,
} from './Atmosphere.ts';
import { createLandmarks } from './Landmarks.ts';
import { createTerrainAndTrail } from './TerrainAndTrail.ts';
import { createForestTextures } from './Textures.ts';
import { createTrees } from './Trees.ts';
import { createVegetation } from './Vegetation.ts';

export type ForestQualityPreset = 'recommended' | 'high';

export interface ForestOptions {
  preset?: ForestQualityPreset;
}

export type { CameraBookmark, ForestAtmosphereSpec };
export { FOREST_ATMOSPHERE_SPEC };

/**
 * Real 3D forest root group with lifecycle hooks for Hydrogen's T-04 integration.
 * Extends THREE.Group directly so existing `scene.add(createForest())` works without modification.
 */
export interface ForestSceneHandle extends THREE.Group {
  readonly streamPosition: THREE.Vector3;
  readonly cottagePosition: THREE.Vector3;
  readonly lanternPostPosition: THREE.Vector3;
  applyQualityPreset(preset: ForestQualityPreset): void;
  setDetailScale(detailScale: number): void;
  update(dt: number, elapsed: number): void;
  getAtmosphereSpec(): ForestAtmosphereSpec;
  dispose(): void;
}

/**
 * Reconstructs the sunlit fantasy forest clearing from reference/01-forest-loop.png
 * in real 3D Three.js geometry with procedural PBR textures and GPU instancing.
 */
export function createForest(options?: ForestOptions): ForestSceneHandle {
  const world = new THREE.Group() as ForestSceneHandle;
  world.name = 'ForestWorld';

  const textures = createForestTextures();
  const sunDir = new THREE.Vector3(...FOREST_ATMOSPHERE_SPEC.sunPosition).normalize();

  const { group: terrainGroup, quality: trailQuality } = createTerrainAndTrail(textures);
  const trees = createTrees(textures, sunDir);
  const landmarks = createLandmarks(textures, sunDir);
  const vegetation = createVegetation(textures);
  const atmosphere = createAtmosphere(sunDir);

  world.add(terrainGroup, trees.group, landmarks.group, vegetation.group, atmosphere.group);

  let internalElapsed = 0;

  const applyQualityPreset = (preset: ForestQualityPreset): void => {
    trees.setQualityPreset(preset);
    vegetation.setQualityPreset(preset);
    atmosphere.setQualityPreset(preset);
    trailQuality.leavesMesh.count =
      preset === 'high'
        ? trailQuality.maxLeavesCount
        : Math.round(trailQuality.maxLeavesCount * 0.72);
  };

  world.setDetailScale = (detailScale: number): void => {
    trees.setDetailScale(detailScale);
    vegetation.setDetailScale(detailScale);
  };

  Object.defineProperties(world, {
    streamPosition: { value: landmarks.streamPosition.clone(), enumerable: true },
    cottagePosition: { value: landmarks.cottagePosition.clone(), enumerable: true },
    lanternPostPosition: { value: landmarks.lanternPostPosition.clone(), enumerable: true },
  });

  world.applyQualityPreset = applyQualityPreset;

  world.update = (dt: number, elapsed?: number): void => {
    if (typeof elapsed === 'number' && Number.isFinite(elapsed)) {
      internalElapsed = elapsed;
    } else {
      internalElapsed += Math.max(0, dt);
    }
    trees.update(internalElapsed);
    landmarks.update(internalElapsed);
    vegetation.update(internalElapsed);
    atmosphere.update(internalElapsed);
  };

  world.getAtmosphereSpec = (): ForestAtmosphereSpec => FOREST_ATMOSPHERE_SPEC;

  world.dispose = (): void => {
    textures.dispose();
  };

  applyQualityPreset(options?.preset ?? 'recommended');
  return world;
}
