import { describe, expect, it } from 'vitest';
import { HeightmapTerrain } from '../src/core/terrain';

describe('heightmap terrain', () => {
  it('carves a crater downward around the impact', () => {
    const terrain = new HeightmapTerrain(400, 300, 123);
    const x = 200;
    const before = terrain.getHeightAt(x);
    terrain.carveCrater(x, before, 35);
    const after = terrain.getHeightAt(x);
    expect(after).toBeGreaterThan(before);
  });

  it('uses occupancy as the collision source and supports arbitrary shapes', () => {
    const terrain = new HeightmapTerrain(80, 80, 123);
    terrain.setSolid(20, 10, true);
    expect(terrain.isSolidAt(20, 10)).toBe(true);
    terrain.setSolid(20, 10, false);
    expect(terrain.isSolidAt(20, 10)).toBe(false);
    expect(terrain.snapshot()).toHaveLength(80 * 80);
  });

  it('subtracts a circular crater from the occupancy mask', () => {
    const terrain = new HeightmapTerrain(120, 100, 123);
    const surface = terrain.getHeightAt(60);
    terrain.subtractCircle(60, surface, 12);
    expect(terrain.isSolidAt(60, surface)).toBe(false);
    expect(terrain.getHeightAt(60)).toBeGreaterThan(surface);
  });
});
