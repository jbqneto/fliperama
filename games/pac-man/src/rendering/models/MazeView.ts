import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { tileKey } from '../../game/core/GridPosition';
import type { Maze } from '../../game/world/Maze';
import { Tile } from '../../game/world/Tile';
import { PALETTE } from '../palette';
import type { ResourceBin } from '../ResourceBin';

const WALL_HEIGHT = 0.62;
const PELLET_Y = 0.16;

/**
 * Static level geometry. Walls and pellets are instanced: the level has a few
 * hundred of each, and one draw call per kind keeps the frame budget free for
 * the characters, which matters on phones.
 */
export class MazeView {
  readonly object = new THREE.Group();

  private readonly pelletMesh: THREE.InstancedMesh;
  private readonly pelletIndexByKey = new Map<string, number>();
  private readonly pelletMatrix = new THREE.Matrix4();
  private readonly hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly powerPellets = new Map<string, THREE.Mesh>();
  private readonly collectibleTiles: { col: number; row: number }[] = [];
  private readonly tunnelGates: { index: number; col: number; row: number }[] = [];
  private wallMesh!: THREE.InstancedMesh;
  private pulseSeconds = 0;

  constructor(bin: ResourceBin, private readonly maze: Maze) {
    for (let row = 0; row < maze.height; row += 1) {
      for (let col = 0; col < maze.width; col += 1) {
        const tile = maze.getTile(col, row);
        if (tile === Tile.Pellet || tile === Tile.PowerPellet) {
          this.collectibleTiles.push({ col, row });
        }
      }
    }

    this.object.add(this.createFloor(bin));
    this.wallMesh = this.createWalls(bin);
    this.object.add(this.wallMesh);

    const { mesh, index } = this.createPellets(bin);
    this.pelletMesh = mesh;
    this.pelletIndexByKey = index;
    this.object.add(mesh);

    this.createPowerPellets(bin);
    this.syncWithMaze();
  }

  private createFloor(bin: ResourceBin): THREE.Mesh {
    const floor = new THREE.Mesh(
      bin.geometry(new THREE.PlaneGeometry(this.maze.width + 2, this.maze.height + 2)),
      bin.material(new THREE.MeshStandardMaterial({
        color: PALETTE.floor,
        roughness: 0.82,
        metalness: 0.15,
      })),
    );

    floor.rotation.x = -Math.PI / 2;
    floor.position.set((this.maze.width - 1) / 2, -0.31, (this.maze.height - 1) / 2);
    floor.receiveShadow = true;

    return floor;
  }

  private createWalls(bin: ResourceBin): THREE.InstancedMesh {
    const positions: { col: number; row: number }[] = [];

    for (let row = 0; row < this.maze.height; row += 1) {
      for (let col = 0; col < this.maze.width; col += 1) {
        const tile = this.maze.getTile(col, row);
        if (tile !== Tile.Wall && tile !== Tile.Tunnel) continue;

        if (tile === Tile.Tunnel) {
          this.tunnelGates.push({ index: positions.length, col, row });
        }
        positions.push({ col, row });
      }
    }

    const mesh = new THREE.InstancedMesh(
      bin.geometry(new RoundedBoxGeometry(0.98, WALL_HEIGHT, 0.98, 3, 0.14)),
      bin.material(new THREE.MeshStandardMaterial({
        color: PALETTE.wall,
        emissive: PALETTE.wallEmissive,
        emissiveIntensity: 0.9,
        roughness: 0.34,
        metalness: 0.28,
      })),
      positions.length,
    );

    const matrix = new THREE.Matrix4();
    positions.forEach(({ col, row }, index) => {
      mesh.setMatrixAt(index, matrix.makeTranslation(col, WALL_HEIGHT / 2 - 0.3, row));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }

  private createPellets(bin: ResourceBin): {
    mesh: THREE.InstancedMesh;
    index: Map<string, number>;
  } {
    // Every collectible tile gets a small-pellet slot, including the ones that
    // currently hold a power pellet: per-level tuning can downgrade a power
    // pellet to an ordinary one, and the view has to be able to show that.
    const tiles = this.collectibleTiles;

    const mesh = new THREE.InstancedMesh(
      bin.geometry(new THREE.SphereGeometry(0.085, 12, 10)),
      bin.material(new THREE.MeshStandardMaterial({
        color: PALETTE.pellet,
        emissive: PALETTE.pelletEmissive,
        emissiveIntensity: 1.1,
        roughness: 0.5,
      })),
      Math.max(1, tiles.length),
    );

    const index = new Map<string, number>();
    const matrix = new THREE.Matrix4();

    tiles.forEach((tile, i) => {
      mesh.setMatrixAt(i, matrix.makeTranslation(tile.col, PELLET_Y, tile.row));
      index.set(tileKey(tile), i);
    });
    mesh.instanceMatrix.needsUpdate = true;

    return { mesh, index };
  }

  private createPowerPellets(bin: ResourceBin): void {
    const geometry = bin.geometry(new THREE.SphereGeometry(0.2, 20, 16));
    const material = bin.material(new THREE.MeshStandardMaterial({
      color: PALETTE.powerPellet,
      emissive: PALETTE.pelletEmissive,
      emissiveIntensity: 1.6,
      roughness: 0.28,
    }));

    for (let row = 0; row < this.maze.height; row += 1) {
      for (let col = 0; col < this.maze.width; col += 1) {
        if (this.maze.getTile(col, row) !== Tile.PowerPellet) continue;

        const pellet = new THREE.Mesh(geometry, material);
        pellet.position.set(col, PELLET_Y + 0.06, row);
        this.powerPellets.set(tileKey({ col, row }), pellet);
        this.object.add(pellet);
      }
    }
  }

  /** Power pellets pulse so they stand out from the ordinary dots. */
  update(deltaSeconds: number): void {
    this.pulseSeconds += deltaSeconds;
    const scale = 1 + Math.sin(this.pulseSeconds * 5.2) * 0.16;

    for (const pellet of this.powerPellets.values()) {
      if (pellet.visible) pellet.scale.setScalar(scale);
    }
  }

  remove(col: number, row: number): void {
    this.refreshTile(col, row);
    this.pelletMesh.instanceMatrix.needsUpdate = true;
  }

  setTunnelGatesOpen(open: boolean): void {
    const matrix = new THREE.Matrix4();

    for (const gate of this.tunnelGates) {
      this.wallMesh.setMatrixAt(
        gate.index,
        open
          ? this.hiddenMatrix
          : matrix.makeTranslation(gate.col, WALL_HEIGHT / 2 - 0.3, gate.row),
      );
    }
    this.wallMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Rebuilds every collectible's appearance from the simulation, which is the
   * only authority on what each tile currently holds. Used after a reset and
   * whenever per-level rules change a tile's kind.
   */
  syncWithMaze(): void {
    for (const tile of this.collectibleTiles) this.refreshTile(tile.col, tile.row);
    this.pelletMesh.instanceMatrix.needsUpdate = true;
  }

  private refreshTile(col: number, row: number): void {
    const key = tileKey({ col, row });
    const tile = this.maze.getTile(col, row);

    const powerPellet = this.powerPellets.get(key);
    if (powerPellet) {
      powerPellet.visible = tile === Tile.PowerPellet;
      powerPellet.scale.setScalar(1);
    }

    const index = this.pelletIndexByKey.get(key);
    if (index === undefined) return;

    this.pelletMesh.setMatrixAt(
      index,
      tile === Tile.Pellet
        ? this.pelletMatrix.makeTranslation(col, PELLET_Y, row)
        : this.hiddenMatrix,
    );
  }

  dispose(): void {
    this.pelletMesh.dispose();
  }
}
