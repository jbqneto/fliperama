import type { Vec2 } from './types';

export class HeightmapTerrain {
  readonly width: number;
  readonly height: number;
  readonly surface: Float32Array;
  /** Authoritative occupancy: 1 is solid, 0 is empty. */
  readonly occupancy: Uint8Array;
  revision = 0;

  constructor(width: number, height: number, seed = 12345) {
    this.width = width;
    this.height = height;
    this.surface = new Float32Array(width);
    this.occupancy = new Uint8Array(width * height);
    this.generate(seed);
  }

  getHeightAt(x: number): number {
    const index = Math.max(0, Math.min(this.width - 1, Math.round(x)));
    return this.surface[index] ?? this.height;
  }

  getSlopeAngleAt(x: number): number {
    const left = this.getHeightAt(x - 4);
    const right = this.getHeightAt(x + 4);
    return Math.atan2(right - left, 8);
  }

  isSolid(point: Vec2): boolean {
    if (point.x < 0 || point.x >= this.width || point.y >= this.height) return true;
    if (point.y < 0) return false;
    return this.isSolidAt(Math.round(point.x), Math.floor(point.y));
  }

  carveCrater(cx: number, cy: number, radius: number): void {
    this.subtractCircle(cx, cy, radius);
  }

  subtractCircle(cx: number, cy: number, radius: number): void {
    const fromX = Math.max(0, Math.floor(cx - radius));
    const toX = Math.min(this.width - 1, Math.ceil(cx + radius));
    const fromY = Math.max(0, Math.floor(cy - radius));
    const toY = Math.min(this.height - 1, Math.ceil(cy + radius));
    const radiusSquared = radius * radius;

    for (let y = fromY; y <= toY; y += 1) {
      for (let x = fromX; x <= toX; x += 1) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= radiusSquared) this.setSolid(x, y, false, false);
      }
    }

    for (let x = fromX; x <= toX; x += 1) this.surface[x] = this.findSurface(x);
    this.revision += 1;
  }

  isSolidAt(x: number, y: number): boolean {
    if (x < 0 || x >= this.width || y >= this.height) return true;
    if (y < 0) return false;
    return this.occupancy[y * this.width + x] === 1;
  }

  setSolid(x: number, y: number, solid: boolean, bumpRevision = true): void {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    this.occupancy[y * this.width + x] = solid ? 1 : 0;
    if (bumpRevision) {
      this.surface[x] = this.findSurface(x);
      this.revision += 1;
    }
  }

  findSurface(x: number, startY = 0): number {
    const column = Math.max(0, Math.min(this.width - 1, Math.round(x)));
    for (let y = Math.max(0, startY); y < this.height; y += 1) {
      if (this.occupancy[y * this.width + column] === 1) return y;
    }
    return this.height;
  }

  snapshot(): Uint8Array {
    return this.occupancy.slice();
  }

  private generate(seed: number): void {
    const base = this.height * 0.68;
    const p1 = (seed % 97) * 0.03;
    const p2 = (seed % 53) * 0.05;

    for (let x = 0; x < this.width; x += 1) {
      const normalized = x / this.width;
      const hills = Math.sin(normalized * Math.PI * 3.2 + p1) * 46;
      const detail = Math.sin(normalized * Math.PI * 9.1 + p2) * 18;
      const valley = -70 * Math.exp(-Math.pow((normalized - 0.52) / 0.14, 2));
      const edgeLift = 22 * Math.abs(normalized - 0.5);
      this.surface[x] = Math.max(0, Math.min(this.height - 1, base - hills - detail - valley + edgeLift));
    }

    this.smoothRegion(0, this.width - 1, 4);
    for (let x = 0; x < this.width; x += 1) {
      const surfaceY = Math.floor(this.surface[x] ?? 0);
      for (let y = surfaceY; y < this.height; y += 1) this.occupancy[y * this.width + x] = 1;
    }
  }

  private smoothRegion(from: number, to: number, passes: number): void {
    const start = Math.max(1, Math.floor(from));
    const end = Math.min(this.width - 2, Math.ceil(to));

    for (let pass = 0; pass < passes; pass += 1) {
      const copy = this.surface.slice();
      for (let x = start; x <= end; x += 1) {
        const left = copy[x - 1] ?? copy[x] ?? 0;
        const mid = copy[x] ?? 0;
        const right = copy[x + 1] ?? copy[x] ?? 0;
        this.surface[x] = left * 0.2 + mid * 0.6 + right * 0.2;
      }
    }
  }
}
