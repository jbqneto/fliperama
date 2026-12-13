export type BackgroundLayerDefinition =
  | {
      kind: 'fill';
      color: number;
      depth: number;
    }
  | {
      kind: 'circle';
      x: number;
      y: number;
      radius: number;
      color: number;
      alpha?: number;
      depth: number;
      scrollFactor?: number;
    }
  | {
      kind: 'building-strip';
      startX: number;
      count: number;
      spacing: number;
      width: number;
      baseY: number;
      baseHeight: number;
      heightStep: number;
      heightVariants: number;
      color: number;
      depth: number;
      scrollFactor?: number;
    }
  | {
      kind: 'image';
      assetKey: string;
      x: number;
      y: number;
      depth: number;
      width?: number;
      height?: number;
      scrollFactor?: number;
    };

export interface SolidDefinition {
  id: string;
  kind: 'terrain' | 'platform' | 'object';
  x: number;
  y: number;
  width: number;
  height: number;
  color?: number;
  texture?: string;
  strokeColor?: number;
  depth?: number;
}

export interface LevelExitDefinition {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

export type LevelId = 'level-one' | 'level-two';

export interface EnemySpawnDefinition {
  x: number;
  y: number;
  patrolDistance: number;
}

export interface LevelDefinition {
  id: LevelId;
  title: string;
  width: number;
  physicsHeight: number;
  fallLimit: number;
  playerSpawn: {
    x: number;
    y: number;
  };
  backgroundLayers: BackgroundLayerDefinition[];
  solids: SolidDefinition[];
  enemySpawns: EnemySpawnDefinition[];
  exit?: LevelExitDefinition;
  nextLevelId?: LevelId;
}
