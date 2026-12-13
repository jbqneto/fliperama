import { describe, expect, it } from 'vitest';

import { AssetKeys } from '../config/asset-keys';
import { levelOne } from './level-one';
import { levelTwo } from './level-two';
import { getLevelDefinition } from './levels';
import type { LevelId } from './level.types';
import { validateLevelDefinition } from './level-validation';

const levelIds: LevelId[] = ['level-one', 'level-two'];

describe('definições das fases', () => {
  it.each(levelIds)('resolve a definição de %s', (levelId) => {
    expect(getLevelDefinition(levelId).id).toBe(levelId);
  });

  it('mantém as fases válidas para construção', () => {
    expect(validateLevelDefinition(levelOne, levelIds)).toEqual([]);
    expect(validateLevelDefinition(levelTwo, levelIds)).toEqual([]);
  });

  it('liga a saída da primeira fase à segunda', () => {
    expect(levelOne.exit).toBeDefined();
    expect(levelOne.nextLevelId).toBe('level-two');
    expect(getLevelDefinition(levelOne.nextLevelId ?? 'level-one')).toBe(levelTwo);
  });

  it('usa os assets novos na segunda fase', () => {
    const backgroundLayer = levelTwo.backgroundLayers.find(
      (layer) => layer.kind === 'image',
    );

    expect(backgroundLayer).toMatchObject({
      assetKey: AssetKeys.LevelTwoBackground,
    });
    expect(levelTwo.solids.every(
      (solid) => solid.texture === AssetKeys.TerrainGothicStone,
    )).toBe(true);
  });

  it('detecta ids de sólido duplicados antes de montar a fase', () => {
    const duplicateSolid = {
      ...levelOne.solids[0],
      x: levelOne.solids[0].x + 80,
    };
    const invalidLevel = {
      ...levelOne,
      solids: [...levelOne.solids, duplicateSolid],
    };

    expect(validateLevelDefinition(invalidLevel, levelIds)).toContain(
      `Id de sólido duplicado: ${duplicateSolid.id}.`,
    );
  });
});
