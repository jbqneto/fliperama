import type { LevelDefinition, LevelId } from './level.types';

export function validateLevelDefinition(
  level: LevelDefinition,
  availableLevelIds: readonly LevelId[],
): string[] {
  const errors: string[] = [];
  const solidIds = new Set<string>();

  if (level.width <= 0) {
    errors.push('A largura do mundo deve ser positiva.');
  }

  if (level.physicsHeight <= level.fallLimit) {
    errors.push('A altura física deve ultrapassar o limite de queda.');
  }

  if (level.playerSpawn.x < 0 || level.playerSpawn.x > level.width) {
    errors.push('O spawn do jogador deve estar dentro da largura do mundo.');
  }

  for (const solid of level.solids) {
    if (solidIds.has(solid.id)) {
      errors.push(`Id de sólido duplicado: ${solid.id}.`);
    }

    solidIds.add(solid.id);

    if (solid.width <= 0 || solid.height <= 0) {
      errors.push(`Sólido com dimensão inválida: ${solid.id}.`);
    }

    if (solid.x - solid.width / 2 < 0 || solid.x + solid.width / 2 > level.width) {
      errors.push(`Sólido fora do mundo: ${solid.id}.`);
    }

    if (solid.color === undefined && solid.texture === undefined) {
      errors.push(`Sólido sem cor ou textura: ${solid.id}.`);
    }
  }

  for (const spawn of level.enemySpawns) {
    if (spawn.x < 0 || spawn.x > level.width) {
      errors.push('Spawn de inimigo fora da largura do mundo.');
    }

    if (spawn.patrolDistance <= 0) {
      errors.push('A patrulha de um inimigo deve ser positiva.');
    }
  }

  if (level.nextLevelId !== undefined) {
    if (!level.exit) {
      errors.push('Uma fase com próxima fase precisa de uma saída.');
    }

    if (!availableLevelIds.includes(level.nextLevelId)) {
      errors.push(`Próxima fase não encontrada: ${level.nextLevelId}.`);
    }
  }

  if (level.exit && (level.exit.x < 0 || level.exit.x > level.width)) {
    errors.push('A saída deve estar dentro da largura do mundo.');
  }

  return errors;
}
