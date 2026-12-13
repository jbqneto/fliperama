import { AssetKeys } from '../config/asset-keys';
import { GAME_HEIGHT } from '../config/game-dimensions';
import type { LevelDefinition } from './level.types';

const STONE_TERRAIN = AssetKeys.TerrainGothicStone;

export const levelTwo: LevelDefinition = {
  id: 'level-two',
  title: 'Fase 2 — Santuário Arruinado',
  width: 2400,
  physicsHeight: GAME_HEIGHT + 320,
  fallLimit: GAME_HEIGHT + 180,
  playerSpawn: {
    x: 170,
    y: 430,
  },
  backgroundLayers: [
    {
      kind: 'fill',
      color: 0x07131a,
      depth: -12,
    },
    {
      kind: 'image',
      assetKey: AssetKeys.LevelTwoBackground,
      x: 1200,
      y: GAME_HEIGHT / 2,
      width: 2400,
      height: GAME_HEIGHT,
      depth: -11,
    },
  ],
  solids: [
    {
      id: 'sanctuary-ground-west',
      kind: 'terrain',
      x: 310,
      y: 515,
      width: 620,
      height: 50,
      texture: STONE_TERRAIN,
    },
    {
      id: 'sanctuary-ground-center',
      kind: 'terrain',
      x: 1100,
      y: 515,
      width: 600,
      height: 50,
      texture: STONE_TERRAIN,
    },
    {
      id: 'sanctuary-ground-east',
      kind: 'terrain',
      x: 1990,
      y: 515,
      width: 820,
      height: 50,
      texture: STONE_TERRAIN,
    },
    {
      id: 'sanctuary-bridge-west',
      kind: 'platform',
      x: 670,
      y: 320,
      width: 280,
      height: 42,
      texture: STONE_TERRAIN,
    },
    {
      id: 'sanctuary-bridge-center',
      kind: 'platform',
      x: 1370,
      y: 270,
      width: 260,
      height: 42,
      texture: STONE_TERRAIN,
    },
    {
      id: 'sanctuary-bridge-east',
      kind: 'platform',
      x: 1730,
      y: 355,
      width: 250,
      height: 42,
      texture: STONE_TERRAIN,
    },
  ],
  enemySpawns: [
    {
      x: 440,
      y: 430,
      patrolDistance: 120,
    },
    {
      x: 1240,
      y: 430,
      patrolDistance: 140,
    },
    {
      x: 1830,
      y: 430,
      patrolDistance: 120,
    },
  ],
};
