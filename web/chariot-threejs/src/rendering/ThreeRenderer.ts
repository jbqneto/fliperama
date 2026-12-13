import * as THREE from 'three';
import { GAME_CONFIG } from '../game/config/GameConfig';
import { ART_DIRECTION, createFog } from './core/ArtDirection';

export interface RenderingDebugMetrics {
  drawCalls: number;
  triangles: number;
  visibleCrowdInstances: number;
  pixelRatio: number;
}

export class ThreeRenderer {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly resizeObserver: ResizeObserver;

  constructor(private readonly container: HTMLElement) {
    this.scene.background = new THREE.Color(ART_DIRECTION.palette.sky);
    this.scene.fog = createFog();

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);

    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 180);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, GAME_CONFIG.rendering.maxPixelRatio),
    );
    this.renderer.domElement.className = 'game-canvas';
    this.container.appendChild(this.renderer.domElement);

    this.scene.add(
      new THREE.HemisphereLight(
        ART_DIRECTION.lighting.fillSky,
        ART_DIRECTION.lighting.fillGround,
        2.2,
      ),
    );

    const sun = new THREE.DirectionalLight(ART_DIRECTION.lighting.sun, 3.2);
    sun.position.set(-18, 28, -10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -80;
    sun.shadow.camera.right = 80;
    sun.shadow.camera.top = 80;
    sun.shadow.camera.bottom = -80;
    this.scene.add(sun);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  getDebugMetrics(visibleCrowdInstances: number): RenderingDebugMetrics {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      visibleCrowdInstances,
      pixelRatio: this.renderer.getPixelRatio(),
    };
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }
}
