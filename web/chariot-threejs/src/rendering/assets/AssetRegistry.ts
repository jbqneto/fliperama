import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export enum AssetPriority {
  Critical = 'critical',
  Deferred = 'deferred',
}

export interface AssetRequest {
  id: string;
  url: string;
  priority: AssetPriority;
}

/** Single future GLB ownership boundary. Prototype geometry does not use it yet. */
export class AssetRegistry {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, Promise<GLTF>>();

  load(request: AssetRequest): Promise<GLTF> {
    const existing = this.cache.get(request.id);
    if (existing) return existing;
    const asset = this.loader.loadAsync(request.url);
    this.cache.set(request.id, asset);
    return asset;
  }

  clear(): void {
    this.cache.clear();
  }
}
