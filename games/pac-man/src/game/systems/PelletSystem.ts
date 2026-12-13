import { GAME_CONFIG } from '../config/gameConfig';
import type { Maze } from '../world/Maze';
import { Tile } from '../world/Tile';

export interface PelletConsumptionResult {
  readonly scoreDelta: number;
  readonly powerPelletConsumed: boolean;
  readonly consumedAt: { readonly col: number; readonly row: number } | null;
}

const NOTHING_CONSUMED: PelletConsumptionResult = {
  scoreDelta: 0,
  powerPelletConsumed: false,
  consumedAt: null,
};

export class PelletSystem {
  constructor(private readonly maze: Maze) {}

  /**
   * Called once per tile center the player actually stands on, so a fast player
   * crossing several tiles in one fixed step still eats every pellet on the way.
   */
  consumeAt(col: number, row: number): PelletConsumptionResult {
    const consumed = this.maze.consumeCollectible(col, row);

    if (consumed === Tile.Pellet) {
      return {
        scoreDelta: GAME_CONFIG.pelletScore,
        powerPelletConsumed: false,
        consumedAt: { col, row },
      };
    }

    if (consumed === Tile.PowerPellet) {
      return {
        scoreDelta: GAME_CONFIG.powerPelletScore,
        powerPelletConsumed: true,
        consumedAt: { col, row },
      };
    }

    return NOTHING_CONSUMED;
  }
}
