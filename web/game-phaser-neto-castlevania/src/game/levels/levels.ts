import { levelOne } from './level-one';
import { levelTwo } from './level-two';
import type { LevelDefinition, LevelId } from './level.types';

const levelDefinitions: Record<LevelId, LevelDefinition> = {
  'level-one': levelOne,
  'level-two': levelTwo,
};

export function getLevelDefinition(levelId: LevelId): LevelDefinition {
  return levelDefinitions[levelId];
}
