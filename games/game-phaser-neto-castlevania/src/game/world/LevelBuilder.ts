import Phaser from 'phaser';

import type {
  BackgroundLayerDefinition,
  SolidDefinition,
} from '../levels/level.types';

export class LevelBuilder {
  public constructor(private readonly scene: Phaser.Scene) {}

  public createBackground(
    worldWidth: number,
    worldHeight: number,
    layers: BackgroundLayerDefinition[],
  ): void {
    for (const layer of layers) {
      switch (layer.kind) {
        case 'fill':
          this.scene.add
            .rectangle(worldWidth / 2, worldHeight / 2, worldWidth, worldHeight, layer.color)
            .setDepth(layer.depth);
          break;
        case 'circle':
          this.scene.add
            .circle(layer.x, layer.y, layer.radius, layer.color, layer.alpha)
            .setScrollFactor(layer.scrollFactor ?? 1)
            .setDepth(layer.depth);
          break;
        case 'building-strip':
          this.createBuildingStrip(layer);
          break;
        case 'image':
          this.createImageLayer(layer);
          break;
      }
    }
  }

  public createSolids(definitions: SolidDefinition[]): Phaser.GameObjects.Group {
    const solids = this.scene.add.group();

    for (const definition of definitions) {
      const solid = definition.texture === undefined
        ? this.scene.add
          .rectangle(
            definition.x,
            definition.y,
            definition.width,
            definition.height,
            definition.color ?? 0x263d32,
          )
          .setDepth(definition.depth ?? 1)
        : this.createTexturedSolid(definition);

      if (
        definition.texture === undefined
        && definition.strokeColor !== undefined
      ) {
        (solid as Phaser.GameObjects.Rectangle)
          .setStrokeStyle(2, definition.strokeColor);
      }

      this.scene.physics.add.existing(solid, true);
      solid.setName(definition.id);
      solid.setData('kind', definition.kind);
      solids.add(solid);
    }

    return solids;
  }

  private createTexturedSolid(
    definition: SolidDefinition,
  ): Phaser.GameObjects.Image {
    if (!definition.texture || !this.scene.textures.exists(definition.texture)) {
      throw new Error(`Terrain asset não carregado: ${definition.texture}`);
    }

    return this.scene.add
      .image(definition.x, definition.y, definition.texture)
      .setDisplaySize(definition.width, definition.height)
      .setDepth(definition.depth ?? 1);
  }

  private createBuildingStrip(
    layer: Extract<BackgroundLayerDefinition, { kind: 'building-strip' }>,
  ): void {
    for (let index = 0; index < layer.count; index += 1) {
      const height = layer.baseHeight + (index % layer.heightVariants) * layer.heightStep;

      this.scene.add
        .rectangle(
          layer.startX + index * layer.spacing,
          layer.baseY,
          layer.width,
          height,
          layer.color,
        )
        .setOrigin(0.5, 1)
        .setScrollFactor(layer.scrollFactor ?? 1)
        .setDepth(layer.depth);
    }
  }

  private createImageLayer(
    layer: Extract<BackgroundLayerDefinition, { kind: 'image' }>,
  ): void {
    if (!this.scene.textures.exists(layer.assetKey)) {
      throw new Error(`Background asset não carregado: ${layer.assetKey}`);
    }

    const image = this.scene.add
      .image(layer.x, layer.y, layer.assetKey)
      .setScrollFactor(layer.scrollFactor ?? 1)
      .setDepth(layer.depth);

    if (layer.width !== undefined && layer.height !== undefined) {
      image.setDisplaySize(layer.width, layer.height);
    }
  }
}
