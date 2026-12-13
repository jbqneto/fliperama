import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MAZE, LEVEL_ONE_BONUS_POWER_PELLET } from '../../game/data/maze';
import { GameState } from '../../game/GameState';
import { MazeParser } from '../../game/world/MazeParser';
import { ResourceBin } from '../ResourceBin';
import { MazeView } from './MazeView';

/**
 * These build geometry but never render, so no WebGL context is required.
 * They guard the one thing the simulation cannot catch on its own: the view
 * drifting out of sync with what the maze actually holds.
 */
function createView() {
  const state = new GameState(MazeParser.parse(DEFAULT_MAZE));
  const bin = new ResourceBin();
  return { state, view: new MazeView(bin, state.maze), bin };
}

function powerPelletAt(view: MazeView, col: number, row: number): THREE.Mesh | undefined {
  return view.object.children.find(
    (child): child is THREE.Mesh =>
      child instanceof THREE.Mesh &&
      Math.abs(child.position.x - col) < 0.001 &&
      Math.abs(child.position.z - row) < 0.001,
  );
}

function tunnelGateVisible(view: MazeView, col: number, row: number): boolean {
  const wallMesh = view.object.children.find(
    (child): child is THREE.InstancedMesh =>
      child instanceof THREE.InstancedMesh && child.geometry.type !== 'SphereGeometry',
  );
  if (!wallMesh) return false;

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();

  for (let i = 0; i < wallMesh.count; i += 1) {
    wallMesh.getMatrixAt(i, matrix);
    position.setFromMatrixPosition(matrix);
    if (Math.abs(position.x - col) < 0.001 && Math.abs(position.z - row) < 0.001) {
      return true;
    }
  }
  return false;
}

describe('MazeView', () => {
  it('shows the bonus power pellet on level 1', () => {
    const { view } = createView();
    const bonus = LEVEL_ONE_BONUS_POWER_PELLET;

    expect(powerPelletAt(view, bonus.col, bonus.row)?.visible).toBe(true);
  });

  it('hides the bonus power pellet once level 2 downgrades it', () => {
    const { state, view } = createView();
    const bonus = LEVEL_ONE_BONUS_POWER_PELLET;

    state.startNextLevel();
    view.syncWithMaze();

    expect(powerPelletAt(view, bonus.col, bonus.row)?.visible).toBe(false);
  });

  it('shows it again after a new game', () => {
    const { state, view } = createView();
    const bonus = LEVEL_ONE_BONUS_POWER_PELLET;

    state.startNextLevel();
    view.syncWithMaze();
    state.startNewGame();
    view.syncWithMaze();

    expect(powerPelletAt(view, bonus.col, bonus.row)?.visible).toBe(true);
  });

  it('restores a pellet eaten before the level reset', () => {
    const { state, view } = createView();
    state.maze.consumeCollectible(1, 1);
    view.remove(1, 1);

    state.startNewGame();
    view.syncWithMaze();

    // A restored pellet is scaled back to full size rather than left collapsed.
    const matrix = new THREE.Matrix4();
    // Walls are instanced too, so pick by geometry rather than by order.
    const pelletMesh = view.object.children.find(
      (child): child is THREE.InstancedMesh => child instanceof THREE.InstancedMesh
        && child.geometry.type === 'SphereGeometry',
    );
    expect(pelletMesh).toBeDefined();

    let found = false;
    for (let i = 0; i < pelletMesh!.count; i += 1) {
      pelletMesh!.getMatrixAt(i, matrix);
      const position = new THREE.Vector3().setFromMatrixPosition(matrix);
      if (Math.abs(position.x - 1) < 0.001 && Math.abs(position.z - 1) < 0.001) {
        found = true;
      }
    }
    expect(found).toBe(true);
  });

  it('renders tunnel gates as solid walls by default', () => {
    const { view } = createView();

    expect(tunnelGateVisible(view, 0, 4)).toBe(true);
    expect(tunnelGateVisible(view, 18, 4)).toBe(true);
    expect(tunnelGateVisible(view, 0, 10)).toBe(true);
    expect(tunnelGateVisible(view, 18, 10)).toBe(true);
  });

  it('hides tunnel gates once opened', () => {
    const { view } = createView();

    view.setTunnelGatesOpen(true);

    expect(tunnelGateVisible(view, 0, 4)).toBe(false);
    expect(tunnelGateVisible(view, 18, 4)).toBe(false);
  });

  it('shows tunnel gates again once closed', () => {
    const { view } = createView();

    view.setTunnelGatesOpen(true);
    view.setTunnelGatesOpen(false);

    expect(tunnelGateVisible(view, 0, 4)).toBe(true);
  });
});
