import * as THREE from 'three';
import { ART_DIRECTION } from '../core/ArtDirection';

export class StylizedMaterialPolicy {
  heroPlaceholder(color: number = ART_DIRECTION.palette.factionWhite): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({ color });
  }

  gameplay(color: number, options: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({ color, ...options });
  }

  scenic(
    color: number = ART_DIRECTION.palette.limestone,
    options: THREE.MeshToonMaterialParameters = {},
  ): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({ color, ...options });
  }

  cloth(factionColor: number): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({ color: factionColor });
  }

  dust(): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({
      color: ART_DIRECTION.palette.terracotta,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
  }
}
