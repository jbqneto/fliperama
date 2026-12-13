import { addExterior } from './exterior.ts';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { character, type Action } from './character.ts';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RULES as R } from '../simulation/config.ts';
import { ENTRANCE, placementError, footprint, seats } from '../simulation/grid.ts';
import type { Cell } from '../simulation/grid.ts';
import type { State } from '../simulation/engine.ts';
export type Placement = { kind: 'buy' } | { kind: 'move'; id: number } | null;
interface Props {
  speed: number;
  state: State;
  placement: Placement;
  onCell: (c: Cell) => void;
}
const W = R.width,
  H = R.height;
const pos = (c: Cell) => [c.x + 0.5 - W / 2, c.z + 0.5 - H / 2] as const;
export function TavernScene({ state, placement, onCell, speed }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const refs = useRef({ state, placement, onCell, speed });
  refs.current = { state, placement, onCell, speed };
  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      el.textContent = 'WebGL indisponível neste navegador. Utilize o grid de construção.';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x252c24);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x252c24);
    const camera = new THREE.OrthographicCamera(-9, 9, 7, -7, 0.1, 80);
    // Elevated management view keeps the room plan legible while retaining the front facade.
    const lookAt = new THREE.Vector3(0, 0.82, 0.43);
    const elev = (54 * Math.PI) / 180;
    camera.position.set(0, lookAt.y + 20 * Math.sin(elev), lookAt.z + 20 * Math.cos(elev));
    camera.lookAt(lookAt);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(lookAt);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 3;
    controls.minPolarAngle = 0.25;
    controls.minZoom = 0.65;
    controls.maxZoom = 3;
    controls.enablePan = true;
    controls.update();
    const mats = new Map<number, THREE.MeshLambertMaterial>();
    const mat = (c: number) => {
      let m = mats.get(c);
      if (!m) {
        m = new THREE.MeshLambertMaterial({ color: c });
        mats.set(c, m);
      }
      return m;
    };
    const boxGeo = new THREE.BoxGeometry(1, 1, 1),
      sphereGeo = new THREE.SphereGeometry(0.5, 12, 8),
      cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
    function mesh(
      parent: THREE.Object3D,
      geom: THREE.BufferGeometry,
      col: number,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
    ) {
      const m = new THREE.Mesh(geom, mat(col));
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    const b = (
      p: THREE.Object3D,
      col: number,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
    ) => mesh(p, boxGeo, col, x, y, z, sx, sy, sz);
    scene.add(new THREE.HemisphereLight(0xffe6c8, 0x6c5a66, 1.15));
    const sun = new THREE.DirectionalLight(0xffe0b8, 1.6);
    sun.position.set(-6, 13, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -11;
    sun.shadow.camera.right = 11;
    sun.shadow.camera.top = 11;
    sun.shadow.camera.bottom = -11;
    sun.shadow.camera.far = 60;
    sun.shadow.normalBias = 0.04;
    scene.add(sun);
    const rock = new THREE.DodecahedronGeometry(0.5);
    const round = (p: THREE.Object3D, col: number, x: number, y: number, z: number, r: number, h: number) =>
      mesh(p, cylGeo, col, x, y, z, r, h, r);
    const timber = 0x542a1b,
      trim = 0x995128,
      brass = 0xe09b37,
      iron = 0x3e3332,
      wine = 0x982e27;
    const light = 0xffdb79;
    mat(light).emissive.setHex(0xff9b21).multiplyScalar(2);
    const stones = [0x8a7e74, 0x9b8e81, 0x7a6f68, 0xa89a8a, 0x6f655f, 0x93857a];
    const stoneAt = (k: number) => stones[((k % stones.length) + stones.length) % stones.length];
    const plaster = 0xd2b98f,
      cap = 0x6a443c,
      oak = 0xb06a34,
      mortar = 0x4b3d39;
    const flowers = [0xe0566b, 0xf2c14e, 0xf7f0e1, 0xd8789e, 0xff8f3a];
    const archGeos: THREE.BufferGeometry[] = [];
    const steamMats: THREE.Material[] = [];
    // Batch the repeated wood, masonry and foliage by geometry.
    // Fine speckle multiplied over every batched surface: stone, wood and plaster read as material, not flat colour.
    const grain = document.createElement('canvas');
    grain.width = grain.height = 64;
    const gx = grain.getContext('2d')!;
    gx.fillStyle = '#ececec';
    gx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 520; i++) {
      const v = 176 + ((i * 53) % 80);
      gx.fillStyle = `rgb(${v},${v},${v})`;
      gx.fillRect((i * 37) % 64, (i * 91) % 64, 1 + (i % 3), 1 + (i % 2));
    }
    const grainTex = new THREE.CanvasTexture(grain);
    grainTex.colorSpace = THREE.SRGBColorSpace;
    grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
    const surface = new THREE.MeshLambertMaterial({ map: grainTex });
    function batch(group: THREE.Group) {
      for (const geo of [boxGeo, cylGeo, rock, sphereGeo]) {
        const parts = group.children.filter(
          (m): m is THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> =>
            m instanceof THREE.Mesh && m.geometry === geo && m.material !== mat(light),
        );
        if (!parts.length) continue;
        const batch = new THREE.InstancedMesh(geo, surface, parts.length);
        parts.forEach((m, i) => {
          m.updateMatrix();
          batch.setMatrixAt(i, m.matrix);
          batch.setColorAt(i, m.material.color);
          group.remove(m);
        });
        batch.castShadow = batch.receiveShadow = true;
        group.add(batch);
      }
    }
    const fade = document.createElement('canvas');
    fade.width = fade.height = 96;
    const brush = fade.getContext('2d')!;
    const falloff = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
    falloff.addColorStop(0, '#fff');
    falloff.addColorStop(0.28, '#ffffff80');
    falloff.addColorStop(1, '#ffffff00');
    brush.fillStyle = falloff;
    brush.fillRect(0, 0, 96, 96);
    const soft = new THREE.CanvasTexture(fade);
    const amber = new THREE.SpriteMaterial({
      map: soft,
      color: 0xff9b24,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    function halo(parent: THREE.Object3D, x: number, y: number, z: number, size: number) {
      const sprite = new THREE.Sprite(amber);
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(size);
      parent.add(sprite);
    }
    const shade = new THREE.MeshBasicMaterial({
      map: soft,
      color: 0x240d09,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    });
    const disc = new THREE.PlaneGeometry(1, 1);
    function contact(parent: THREE.Object3D, x: number, z: number, size: number) {
      const shadow = new THREE.Mesh(disc, shade);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(x, 0.072, z);
      shadow.scale.setScalar(size);
      parent.add(shadow);
    }
    const fixed = new THREE.Group();
    scene.add(fixed);
    b(fixed, 0x35462e, 0, -0.52, 0, 90, 0.18, 90);
    b(fixed, 0x5c4333, 0, -0.22, 0, W + 0.5, 0.4, H + 0.5);
    const exterior = new THREE.Group();
    scene.add(exterior);
    const disposeExterior = addExterior(exterior);
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const [px, pz] = pos({ x, z });
        const h = (x * 13 + z * 17 + x * z) % 6;
        if (x >= 9 && z < 3) {
          // Darker slate in the kitchen, cut in four tiles per cell.
          for (const dx of [-0.25, 0.25])
            for (const dz of [-0.25, 0.25])
              b(fixed, dx * dz > 0 ? 0x7d716a : 0x8a7e76, px + dx, -0.015, pz + dz, 0.47, 0.08, 0.47);
          continue;
        }
        // Warm flagstones, four per cell, over a mortar bed; instanced later, so no extra draw calls.
        const warm = [0xc2a68b, 0xb59a82, 0xcdb396, 0xbba086, 0xd0b79c, 0xad927a];
        for (const dx of [-0.25, 0.25])
          for (const dz of [-0.25, 0.25]) {
            const k = (h + (dx > 0 ? 1 : 0) + (dz > 0 ? 3 : 0) + x * 7 + z * 5) % 6;
            b(fixed, warm[k], px + dx, -0.015, pz + dz, 0.465, 0.08, 0.465);
          }
        if (h % 2 === 0) b(fixed, 0xd6bea3, px + (h - 2) * 0.04, 0.03, pz - (h - 2) * 0.03, 0.32 + h * 0.03, 0.012, 0.26);
        else if (h === 3) b(fixed, 0x9c8068, px + 0.2, 0.03, pz + 0.18, 0.2, 0.012, 0.14);
      }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 20; j++) {
        const color = [0x675952, 0x857162, 0x776358][j % 3];
        b(fixed, color, side * 6.58, -0.3, j * 0.53 - 5, 0.87, 0.17, 0.51);
        b(fixed, color, j * 0.64 - 6.1, -0.3, side * 5.61, 0.62, 0.17, 0.89);
      }
    }
    const walls: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const wall = new THREE.Group(),
        len = i % 2 ? H : W;
      wall.rotation.y = (i * Math.PI) / 2;
      wall.position
        .set(0, 0, -(i % 2 ? W : H) / 2 - 0.13)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), wall.rotation.y);
      walls.push(wall);
      scene.add(wall);
      // `base` is the always-visible masonry sill; `wall` is the upper part that the camera cut hides.
      const base = new THREE.Group();
      base.position.copy(wall.position);
      base.rotation.copy(wall.rotation);
      scene.add(base);
      const courses = i % 2 ? 4 : 3;
      const capY = -0.43 + courses * 0.3 + 0.07;
      if (i !== 2) {
        // The front sill is the facade, built below in world coordinates.
        for (let j = 0; j <= len; j += 2) {
          const px = j - len / 2;
          b(base, timber, px, (capY - 0.23) / 2, 0, 0.3, capY + 0.63, 0.46);
          b(base, stoneAt(j + 2), px, capY + 0.25, 0, 0.38, 0.08, 0.54);
        }
      }
      for (let j = 0; j < len; j++) {
        const x = j - len / 2 + 0.5;
        if (i === 1 && j === 4) continue; // doorway aligned with the ENTRANCE cell (world z 0..1)
        if (i === 0 && j >= 4 && j <= 7) {
          b(wall, timber, x, 1.15, -0.85, 1, 2.3, 0.16);
          if (j === 4) b(wall, cap, 0, 2.31, 0, 4, 0.18, 0.46);
          continue;
        }
        if (i !== 2) {
          for (let c = 0; c < courses; c++) {
            const y = -0.28 + c * 0.3;
            if (c % 2) b(base, stoneAt(j * 3 + c * 5), x, y, 0, 0.97, 0.29, 0.4);
            else
              for (const d of [-0.25, 0.25])
                b(base, stoneAt(j * 7 + c * 3 + (d > 0 ? 2 : 0)), x + d, y, 0, 0.47, 0.29, 0.4);
          }
          b(base, cap, x, capY, 0, 1, 0.14, 0.5);
        }
        // Upper wall: masonry band, plaster panels between timber posts, top plate.
        b(wall, stoneAt(j * 5 + i), x, 0.8, 0, 1, 0.38, 0.3);
        b(wall, plaster, x, 1.62, 0, 1, 1.26, 0.22);
        b(wall, timber, x, 1.0, 0.04, 1, 0.1, 0.34);
        b(wall, cap, x, 2.31, 0, 1, 0.18, 0.46);
        if (j % 2 === 0) b(wall, timber, x - 0.5, 1.5, 0.08, 0.2, 1.8, 0.32);
        if (j % 4 === 0) b(wall, timber, x + 0.25, 1.62, 0.13, 0.07, 1.35, 0.07).rotation.z = 0.6;
        if (j % 4 === 2 && !(i === 0 && j === 10)) {
          b(wall, iron, x - 0.48, 1.39, 0.32, 0.1, 0.72, 0.44);
          b(wall, light, x - 0.48, 1.48, 0.57, 0.235, 0.39, 0.22);
          for (const y of [1.22, 1.73]) b(wall, iron, x - 0.48, y, 0.57, 0.35, 0.1, 0.35);
          halo(wall, x - 0.48, 1.64, 0.72, 1.65);
        }
        if (j % 4 === 1 && !(i === 0 && j >= 9)) {
          // Leaded diamond window, lit from outside the room.
          b(wall, timber, x, 1.58, 0.12, 0.82, 1.08, 0.16);
          b(wall, light, x, 1.58, 0.21, 0.5, 0.5, 0.06).rotation.z = Math.PI / 4;
          for (const angle of [-0.78, 0.78]) b(wall, timber, x, 1.58, 0.255, 0.035, 0.95, 0.04).rotation.z = angle;
          b(wall, timber, x, 1.58, 0.26, 0.035, 1.0, 0.04);
          b(wall, stoneAt(j), x, 1.0, 0.2, 1.0, 0.08, 0.34);
          b(wall, timber, x, 0.93, 0.3, 0.86, 0.14, 0.24);
          for (let k = 0; k < 6; k++)
            mesh(wall, sphereGeo, flowers[(j + k) % 5], x - 0.34 + k * 0.136, 1.03, 0.3 + (k % 2) * 0.03, 0.14, 0.12, 0.14);
          halo(wall, x, 1.58, 0.38, 1.6);
        } else if (j % 4 === 3) {
          b(wall, timber, x, 2.1, 0.18, 0.86, 0.06, 0.06);
          b(wall, wine, x, 1.58, 0.18, 0.72, 1.0, 0.05);
          b(wall, wine, x, 1.08, 0.18, 0.51, 0.51, 0.05).rotation.z = Math.PI / 4;
          b(wall, brass, x, 1.66, 0.23, 0.3, 0.3, 0.04).rotation.z = Math.PI / 4;
          b(wall, brass, x, 2.0, 0.22, 0.72, 0.06, 0.05);
          b(wall, 0xfff0cf, x, 1.66, 0.26, 0.12, 0.12, 0.03);
        }
      }
      batch(base);
      batch(wall);
    }
    // Pots and pans on the kitchen stretch of the back wall.
    {
      const back = new THREE.Group();
      walls[0].add(back);
      b(back, iron, 4.4, 2.05, 0.2, 2.2, 0.05, 0.05);
      for (let k = 0; k < 5; k++) {
        const x = 3.4 + k * 0.45;
        round(back, iron, x, 1.75, 0.22, 0.32, 0.06).rotation.x = Math.PI / 2;
        round(back, 0xa05a2a, x, 1.75, 0.255, 0.2, 0.02).rotation.x = Math.PI / 2;
        b(back, iron, x, 2.0, 0.22, 0.03, 0.12, 0.03);
        b(back, iron, x, 1.45, 0.22, 0.05, 0.3, 0.04);
      }
      batch(back);
    }
    // Front facade (+z): masonry and timber band, arched door, lit lattice windows, banners, planters.
    {
      const FZ = H / 2 + 0.13;
      for (let u = -6; u < 6; u++) {
        if (u === -1 || u === 0) continue; // door bay
        const cx = u + 0.5;
        b(fixed, stoneAt(u * 5 + 40), cx, -0.29, FZ + 0.03, 1, 0.28, 0.6);
        for (const d of [-0.25, 0.25])
          b(fixed, stoneAt(u * 3 + (d > 0 ? 1 : 0) + 30), cx + d, 0.01, FZ, 0.47, 0.3, 0.5);
        b(fixed, stoneAt(u * 7 + 31), cx, 0.35, FZ, 0.97, 0.36, 0.5);
        b(fixed, cap, cx, 0.6, FZ, 1, 0.14, 0.58);
        if (u % 2 === 0 && Math.abs(u) < 6) b(fixed, timber, u, 0.235, FZ + 0.02, 0.26, 1.33, 0.56);
      }
      // Arched door set back in a stone bay.
      for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++)
          b(fixed, stoneAt(k * 2 + (s > 0 ? 5 : 0) + 20), s * 0.78, -0.28 + k * 0.32, FZ + 0.03, 0.46, 0.31, 0.6);
        b(fixed, cap, s * 0.78, 0.9, FZ + 0.03, 0.5, 0.1, 0.64);
      }
      const archGeo = new THREE.TorusGeometry(0.6, 0.1, 6, 16, Math.PI);
      const arch = new THREE.Mesh(archGeo, mat(0xa89a8a));
      arch.position.set(0, 0.46, FZ + 0.3);
      arch.castShadow = arch.receiveShadow = true;
      fixed.add(arch);
      archGeos.push(archGeo);
      b(fixed, 0xc2b39f, 0, 1.06, FZ + 0.32, 0.22, 0.2, 0.2);
      const door = 0x6b3b1f;
      b(fixed, door, 0, 0.015, FZ + 0.2, 1, 0.89, 0.1);
      round(fixed, door, 0, 0.46, FZ + 0.2, 1, 0.1).rotation.x = Math.PI / 2;
      b(fixed, 0x1c110b, 0, 0.55, FZ + 0.13, 1.04, 1.15, 0.06);
      for (let k = -2; k <= 2; k++) b(fixed, 0x4b2814, k * 0.2, 0.05, FZ + 0.255, 0.02, 0.85, 0.02);
      for (const y of [-0.25, 0.15]) b(fixed, iron, 0, y, FZ + 0.265, 0.96, 0.06, 0.02);
      round(fixed, brass, 0.3, -0.05, FZ + 0.28, 0.1, 0.02).rotation.x = Math.PI / 2;
      b(fixed, 0x8d8176, 0, -0.17, FZ + 0.72, 1.5, 0.12, 0.42);
      // Central banner above the arch.
      b(fixed, timber, 0, 1.46, FZ + 0.5, 0.66, 0.05, 0.05);
      b(fixed, wine, 0, 1.15, FZ + 0.52, 0.5, 0.62, 0.03);
      b(fixed, wine, 0, 0.84, FZ + 0.52, 0.35, 0.35, 0.03).rotation.z = Math.PI / 4;
      b(fixed, brass, 0, 1.17, FZ + 0.55, 0.2, 0.2, 0.02).rotation.z = Math.PI / 4;
      b(fixed, 0xfff0cf, 0, 1.17, FZ + 0.57, 0.08, 0.08, 0.02);
      // Lantern posts beside the door.
      for (const s of [-1, 1]) {
        const lx = s * 1.3;
        b(fixed, timber, lx, 0.385, FZ + 0.62, 0.14, 1.63, 0.14);
        b(fixed, iron, lx, 1.12, FZ + 0.62, 0.3, 0.06, 0.3);
        b(fixed, light, lx, 1.27, FZ + 0.62, 0.2, 0.28, 0.2);
        b(fixed, iron, lx, 1.45, FZ + 0.62, 0.28, 0.07, 0.28);
        halo(fixed, lx, 1.3, FZ + 0.72, 1.7);
      }
      // Four lit lattice windows with flower boxes.
      for (const wx of [-5, -3, 3, 5]) {
        b(fixed, 0xa59785, wx, -0.02, FZ + 0.32, 1, 0.08, 0.22);
        b(fixed, timber, wx, 0.3, FZ + 0.28, 0.9, 0.52, 0.1);
        b(fixed, 0x2a1810, wx, 0.3, FZ + 0.33, 0.74, 0.44, 0.03);
        for (const dx of [-0.24, 0, 0.24]) b(fixed, light, wx + dx, 0.3, FZ + 0.35, 0.25, 0.25, 0.03).rotation.z = Math.PI / 4;
        for (const dx of [-0.12, 0.12]) b(fixed, timber, wx + dx, 0.3, FZ + 0.37, 0.025, 0.46, 0.02).rotation.z = 0.74 * (dx > 0 ? 1 : -1);
        b(fixed, timber, wx, 0.3, FZ + 0.375, 0.035, 0.48, 0.02);
        b(fixed, 0x6b4126, wx, -0.04, FZ + 0.44, 0.86, 0.17, 0.2);
        mesh(fixed, rock, 0x3f6b2c, wx, 0.07, FZ + 0.42, 0.8, 0.14, 0.18);
        for (let k = 0; k < 7; k++)
          mesh(fixed, sphereGeo, flowers[(k + wx + 8) % 5], wx - 0.36 + k * 0.12, 0.1 + (k % 2) * 0.04, FZ + 0.44 + ((k % 3) - 1) * 0.03, 0.12, 0.12, 0.12);
        halo(fixed, wx, 0.3, FZ + 0.55, 1.4);
      }
      // Corner pillars with banners.
      for (const s of [-1, 1]) {
        const cxp = s * 6.2;
        b(fixed, stoneAt(7 + s), cxp, -0.25, FZ, 0.52, 0.36, 0.52);
        b(fixed, timber, cxp, 0.5, FZ, 0.36, 1.86, 0.36);
        b(fixed, stoneAt(9 + s), cxp, 1.46, FZ, 0.46, 0.1, 0.46);
        b(fixed, timber, cxp, 1.28, FZ + 0.3, 0.38, 0.05, 0.05);
        b(fixed, wine, cxp, 0.94, FZ + 0.3, 0.32, 0.62, 0.03);
        b(fixed, wine, cxp, 0.63, FZ + 0.3, 0.22, 0.22, 0.03).rotation.z = Math.PI / 4;
        b(fixed, brass, cxp, 1.0, FZ + 0.33, 0.12, 0.12, 0.02).rotation.z = Math.PI / 4;
      }
      // Barrels, crate and shrub tub by the door.
      const barrel = (bx: number, bz: number) => {
        round(fixed, 0x8c4a26, bx, 0.075, bz, 0.58, 0.55);
        round(fixed, 0x9a5630, bx, 0.075, bz, 0.66, 0.3);
        for (const y of [-0.08, 0.23]) round(fixed, iron, bx, y, bz, 0.64, 0.04);
        round(fixed, 0xb9803f, bx, 0.36, bz, 0.54, 0.02);
      };
      barrel(-1.75, 5.9);
      barrel(-2.1, 6.25);
      b(fixed, 0xa8733a, 1.75, 0.0, 6.0, 0.55, 0.45, 0.5);
      b(fixed, 0x8a5a2b, 1.75, 0.24, 6.0, 0.58, 0.05, 0.53);
      round(fixed, 0x7a4a2a, 2.3, 0.0, 5.85, 0.5, 0.4);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.7;
        mesh(fixed, rock, [0x4d7a30, 0x6b9a3c][k % 2], 2.3 + 0.12 * Math.sin(a), 0.32 + k * 0.03, 5.85 + 0.12 * Math.cos(a), 0.3, 0.3, 0.3);
      }
      mesh(fixed, sphereGeo, 0xe0566b, 2.32, 0.55, 5.85, 0.14, 0.14, 0.14);
    }
    // Sideboard and casks against the back wall, clear of the service lane.
    const bar = new THREE.Group();
    walls[0].add(bar);
    bar.position.z = 4.46;
    for (let i = 0; i < 3; i++) {
      const x = -1.05 + i * 1.05;
      for (const [y, r] of [
        [0.9, 0.76],
        [1.21, 0.86],
        [1.51, 0.76],
      ])
        round(bar, trim, x, y, -4.73, r, 0.33);
      for (const y of [0.9, 1.51]) round(bar, iron, x, y, -4.73, 0.8, 0.09);
      b(bar, brass, x, 1.21, -4.29, 0.1, 0.13, 0.23);
      b(bar, brass, x, 1.0, -4.28, 0.05, 0.2, 0.05);
      round(bar, wine, x, 1.21, -4.29, 0.2, 0.03).rotation.x = Math.PI / 2;
    }
    // Counter: carved front panels between posts, overhanging top, brass rail.
    b(bar, timber, 0, 0.48, -4.05, 3.7, 0.92, 0.49);
    for (let i = -7; i <= 7; i++) b(bar, i % 2 ? trim : 0x8a4624, i * 0.25, 0.46, -3.79, 0.225, 0.7, 0.07);
    for (const x of [-1.85, -0.62, 0.62, 1.85]) b(bar, cap, x, 0.5, -3.76, 0.14, 0.9, 0.12);
    b(bar, cap, 0, 0.95, -3.76, 3.8, 0.1, 0.12);
    b(bar, oak, 0, 1.0, -4.02, 3.95, 0.14, 0.74);
    b(bar, 0xd9924d, 0, 1.085, -4.02, 3.85, 0.025, 0.66);
    b(bar, brass, 0, 0.16, -3.7, 3.7, 0.05, 0.05);
    for (const x of [-1.4, -1.1, 1.24]) {
      round(bar, 0x345937, x, 1.23, -4, 0.17, 0.32);
      round(bar, 0x345937, x, 1.45, -4, 0.08, 0.14);
    }
    for (const x of [-0.5, 0.2, 0.7, -1.75, 1.7]) {
      round(bar, 0xc88b3a, x, 1.19, -3.9, 0.13, 0.17);
      round(bar, 0xfff3d6, x, 1.29, -3.9, 0.13, 0.03);
      b(bar, 0xc88b3a, x + 0.085, 1.19, -3.9, 0.035, 0.1, 0.03);
    }
    b(bar, 0xe8d9b5, 0.0, 1.1, -4.15, 0.4, 0.015, 0.26);
    for (const y of [1.73, 2.2]) {
      b(bar, timber, 0, y, -5, 3.9, 0.1, 0.56);
      for (let j = 0; j < 13; j++) {
        const x = -1.72 + j * 0.28;
        const color = [0x47612c, 0x8e3b21, 0xc5781e][j % 3];
        round(bar, color, x, y + 0.16, -4.98, 0.14, 0.23);
        round(bar, color, x, y + 0.31, -4.98, 0.067, 0.12);
      }
    }
    for (const x of [-1.57, 1.57]) {
      round(bar, brass, x, 1.15, -3.87, 0.17, 0.09);
      round(bar, light, x, 1.32, -3.87, 0.079, 0.26);
      halo(bar, x, 1.49, -3.87, 1.25);
    }
    batch(bar);
    for (const x of [-5.62, 3.54]) {
      round(fixed, 0x903f23, x, 0.37, -4.59, 0.52, 0.68);
      round(fixed, brass, x, 0.66, -4.59, 0.61, 0.09);
      for (let j = 0; j < 8; j++) {
        const a = j * 2.4;
        mesh(
          fixed,
          rock,
          j % 2 ? 0x63833c : 0x96a83e,
          x + 0.19 * Math.sin(a),
          0.94 + j * 0.047,
          -4.59 + 0.19 * Math.cos(a),
          0.37,
          0.68,
          0.32,
        ).rotation.z = Math.sin(a) * 0.67;
      }
    }
    const [ex, ez] = pos(ENTRANCE);
    b(fixed, wine, ex + 1, 0.04, ez, 3, 0.02, 1.52);
    for (const z of [-0.65, 0.65]) b(fixed, brass, ex + 1, 0.054, ez + z, 2.95, 0.01, 0.04);
    for (let i = 0; i < 5; i++) {
      const x = ex - 0.15 + i * 0.58;
      b(fixed, brass, x, 0.055, ez, 0.37, 0.01, 0.37).rotation.y = Math.PI / 4;
      b(fixed, wine, x, 0.062, ez, 0.24, 0.01, 0.24).rotation.y = Math.PI / 4;
    }
    // Lantern posts flanking the side doorway (the ENTRANCE cell).
    for (const z of [-0.1, 1.1]) {
      b(fixed, stoneAt(z > 0 ? 3 : 1), -6, -0.2, z, 0.42, 0.45, 0.42);
      b(fixed, timber, -6, 0.76, z, 0.27, 1.74, 0.26);
      b(fixed, iron, -6, 1.5, z, 0.34, 0.07, 0.34);
      b(fixed, light, -6, 1.72, z, 0.22, 0.31, 0.22);
      halo(fixed, -6, 1.92, z, 1.52);
      b(fixed, iron, -6, 1.91, z, 0.35, 0.08, 0.35);
      b(fixed, brass, -6, 2.0, z, 0.12, 0.08, 0.12);
    }
    const [kx, kz] = pos({ x: 11, z: 1 });
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 5; j++)
        b(fixed, stoneAt(i * 5 + j * 2), kx, 0.12 + i * 0.24, kz + (j - 2) * 0.55, 0.94, 0.228, 0.53);
    b(fixed, iron, kx, 1, kz, 0.99, 0.1, 2.85);
    // Firebox mouth on the camera-facing end of the range.
    b(fixed, 0x1d1411, kx, 0.42, kz + 1.4, 0.62, 0.5, 0.05);
    b(fixed, light, kx, 0.33, kz + 1.43, 0.46, 0.26, 0.03);
    b(fixed, iron, kx, 0.7, kz + 1.4, 0.7, 0.07, 0.07);
    halo(fixed, kx, 0.4, kz + 1.65, 1.4);
    for (const z of [kz, kz + 1]) {
      halo(fixed, kx, 1.53, z, 1.65);
      round(fixed, 0xc64e18, kx, 1.1, z, 0.8, 0.12);
      for (let i = -1; i <= 1; i++)
        mesh(fixed, rock, light, kx + i * 0.21, 1.25, z, 0.23, 0.54 - Math.abs(i) * 0.23, 0.32);
    }
    // Cauldron with stew, ladle and steam; skillet on the second burner.
    round(fixed, iron, kx, 1.48, kz, 0.67, 0.42);
    round(fixed, iron, kx, 1.3, kz, 0.55, 0.16);
    round(fixed, brass, kx, 1.7, kz, 0.74, 0.07);
    round(fixed, 0xa33819, kx, 1.74, kz, 0.61, 0.03);
    for (let k = 0; k < 5; k++)
      mesh(fixed, sphereGeo, 0xe0762d, kx + 0.17 * Math.sin(k * 2.1), 1.77, kz + 0.17 * Math.cos(k * 2.1), 0.1, 0.06, 0.1);
    b(fixed, iron, kx - 0.1, 1.98, kz + 0.28, 0.035, 0.55, 0.035).rotation.z = 0.5;
    round(fixed, iron, kx - 0.33, 1.78, kz + 0.28, 0.14, 0.05);
    round(fixed, iron, kx, 1.15, kz + 1, 0.5, 0.05);
    b(fixed, iron, kx - 0.4, 1.16, kz + 1, 0.4, 0.04, 0.05);
    const steamMat = new THREE.SpriteMaterial({ map: soft, color: 0xffffff, opacity: 0.3, depthWrite: false });
    steamMats.push(steamMat);
    for (const [dy, sz] of [[2.25, 0.8], [2.65, 1.05], [3.05, 1.3]] as const) {
      const sprite = new THREE.Sprite(steamMat);
      sprite.position.set(kx - dy * 0.03, dy, kz);
      sprite.scale.setScalar(sz);
      fixed.add(sprite);
    }
    // Cook's worktop with board and produce, kept off the pickup cell.
    {
      const tx = 3.6,
        tz = -4.62;
      b(fixed, timber, tx, 0.72, tz, 1.2, 0.1, 0.62);
      b(fixed, oak, tx, 0.78, tz, 1.16, 0.04, 0.58);
      for (const dx of [-0.52, 0.52])
        for (const dz of [-0.24, 0.24]) b(fixed, timber, tx + dx, 0.34, tz + dz, 0.09, 0.7, 0.09);
      b(fixed, 0xe0c08a, tx - 0.2, 0.82, tz, 0.4, 0.03, 0.3);
      for (const [dx, dz, c] of [[0.2, -0.1, 0xc9382b], [0.38, 0.1, 0x7fa843], [0.05, 0.16, 0xe8832b]] as const)
        mesh(fixed, sphereGeo, c, tx + dx, 0.88, tz + dz, 0.16, 0.14, 0.16);
      b(fixed, iron, tx - 0.2, 0.85, tz - 0.05, 0.22, 0.015, 0.04);
      contact(fixed, tx, tz, 1.7);
    }
    for (const [x, z] of [
      [kx - 0.55, kz],
      [-4.5, -4],
      [0, -3.5],
      [-5, 0.5],
      [3.5, 3.9],
    ]) {
      const glow = new THREE.PointLight(0xff9c38, 9, 4, 1.6);
      glow.position.set(x, 1.8, z);
      scene.add(glow);
    }
    const doorGlow = new THREE.PointLight(0xffa850, 6, 4.5, 1.6);
    doorGlow.position.set(0, 1.5, 6.1);
    scene.add(doorGlow);
    batch(fixed);
    const lines = [];
    for (let x = -W / 2; x <= W / 2; x++) lines.push(x, 0, -H / 2, x, 0, H / 2);
    for (let z = -H / 2; z <= H / 2; z++) lines.push(-W / 2, 0, z, W / 2, 0, z);
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    const grid = new THREE.LineSegments(
      gridGeo,
      new THREE.LineBasicMaterial({ color: 0xffe6aa, transparent: true, opacity: 0.6 }),
    );
    grid.position.y = 0.08;
    grid.visible = false;
    scene.add(grid);
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = { x: 0, y: 0 };
    const marker = new THREE.Group();
    scene.add(marker);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xe9be6d,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const markerGeo = new THREE.BoxGeometry(0.92, 0.025, 0.92);
    for (let i = 0; i < 5; i++) marker.add(new THREE.Mesh(markerGeo, markerMat));
    marker.visible = false;
    function point(e: PointerEvent): Cell | null {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const out = new THREE.Vector3();
      if (!ray.ray.intersectPlane(floorPlane, out)) return null;
      const c = { x: Math.floor(out.x + W / 2), z: Math.floor(out.z + H / 2) };
      return c.x >= 0 && c.x < W && c.z >= 0 && c.z < H ? c : null;
    }
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (e.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const c = point(e);
      if (c && refs.current.placement) refs.current.onCell(c);
    };
    let dirty = true;
    controls.addEventListener('change', () => {
      stale = true;
      dirty = true;
    });
    const onMove = (e: PointerEvent) => {
      if (!refs.current.placement) return;
      dirty = true;
      const c = point(e);
      marker.visible = !!(c && refs.current.placement);
      const p = refs.current.placement;
      if (c && p) {
        const error = placementError(c, refs.current.state.tables, p.kind === 'move' ? p.id : undefined);
        markerMat.color.setHex(error ? 0xff3222 : 0x91ff45);
        renderer.domElement.style.cursor = error ? 'not-allowed' : 'crosshair';
      } else renderer.domElement.style.cursor = 'grab';
      if (c)
        footprint(c).forEach((a, i) => {
          const [x, z] = pos(a);
          marker.children[i].position.set(x, 0.065, z);
        });
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);
    const furniture = new THREE.Group();
    const people = new THREE.Group();
    scene.add(furniture, people);
    let tableKey = '';
    const actors = new Map<number, ReturnType<typeof person>>();
    function tableAt(c: Cell) {
      const [x, z] = pos(c);
      b(furniture, timber, x, 0.78, z, 1.14, 0.14, 1.14);
      for (let j = -2; j <= 2; j++)
        b(furniture, j % 2 ? 0xb5682f : 0xc9803c, x + j * 0.22, 0.88, z, 0.212, 0.08, 1.12);
      // Edge banding, stretchers, and a runner cloth.
      for (const d of [-0.57, 0.57]) {
        b(furniture, 0x8b4a22, x + d, 0.9, z, 0.05, 0.07, 1.18);
        b(furniture, 0x8b4a22, x, 0.9, z + d, 1.18, 0.07, 0.05);
      }
      for (const dx of [-0.4, 0.4])
        for (const dz of [-0.4, 0.4]) b(furniture, timber, x + dx, 0.37, z + dz, 0.13, 0.72, 0.13);
      for (const d of [-0.4, 0.4]) {
        b(furniture, timber, x + d, 0.2, z, 0.06, 0.06, 0.8);
        b(furniture, timber, x, 0.2, z + d, 0.8, 0.06, 0.06);
      }
      b(furniture, wine, x, 0.925, z, 0.34, 0.012, 1.0);
      b(furniture, brass, x, 0.93, z + 0.5, 0.34, 0.012, 0.03);
      b(furniture, brass, x, 0.93, z - 0.5, 0.34, 0.012, 0.03);
      contact(furniture, x, z, 2.52);
      halo(furniture, x, 1.31, z, 1.45);
      for (const d of [-1, 1]) {
        round(furniture, timber, x + 0.34 * d, 1.024, z + 0.34 * d, 0.163, 0.21);
        round(furniture, brass, x + 0.34 * d, 1.115, z + 0.34 * d, 0.169, 0.034);
        round(furniture, 0xffdb94, x + 0.34 * d, 1.14, z + 0.34 * d, 0.134, 0.025);
      }
      round(furniture, brass, x, 0.95, z, 0.24, 0.055);
      round(furniture, 0xffedbe, x, 1.06, z, 0.1, 0.2);
      mesh(furniture, rock, light, x, 1.22, z, 0.09, 0.19, 0.09);
      // Bread, jug and stew bowl at the centre.
      mesh(furniture, sphereGeo, 0xd49a4a, x - 0.13, 0.97, z + 0.2, 0.22, 0.1, 0.13);
      round(furniture, 0x6f8fa0, x - 0.22, 1.03, z - 0.17, 0.13, 0.2);
      round(furniture, 0x7a5236, x + 0.17, 0.97, z - 0.18, 0.22, 0.07);
      round(furniture, 0xc86a2c, x + 0.17, 1.0, z - 0.18, 0.17, 0.02);
      for (const seat of seats(c)) {
        const [a, d] = pos(seat),
          vx = seat.x - c.x,
          vz = seat.z - c.z;
        round(furniture, 0xffdfa1, x + vx * 0.39, 0.94, z + vz * 0.39, 0.28, 0.035);
        round(furniture, 0x965324, x + vx * 0.39, 0.97, z + vz * 0.39, 0.19, 0.035);
        // Tankard with foam, beside the plate.
        const mx = x + vx * 0.3 + vz * 0.2,
          mz = z + vz * 0.3 + vx * 0.2;
        round(furniture, 0xc88b3a, mx, 1.0, mz, 0.12, 0.15);
        round(furniture, 0xfff3d6, mx, 1.08, mz, 0.12, 0.03);
        contact(furniture, a, d, 1.22);
        b(furniture, trim, a, 0.44, d, 0.57, 0.13, 0.57);
        b(furniture, wine, a, 0.53, d, 0.47, 0.06, 0.47);
        for (const dx of [-0.21, 0.21])
          for (const dz of [-0.21, 0.21]) b(furniture, timber, a + dx, 0.23, d + dz, 0.08, 0.42, 0.08);
        b(furniture, timber, a, 0.16, d, 0.4, 0.04, 0.04);
        for (const h of [0.65, 0.89])
          b(furniture, trim, a + vx * 0.25, h, d + vz * 0.25, vx ? 0.1 : 0.58, 0.23, vz ? 0.1 : 0.58);
        b(furniture, timber, a + vx * 0.25, 1.04, d + vz * 0.25, vx ? 0.13 : 0.62, 0.09, vz ? 0.13 : 0.62);
      }
    }
    function person(id: number, role: string) {
      const actor = character(id, role);
      const tray = new THREE.Group();
      if (role === 'waiter') {
        round(tray, brass, 0, 0.9, 0.42, 0.59, 0.05);
        round(tray, 0xffedbe, 0, 0.955, 0.42, 0.39, 0.07);
        round(tray, 0xae5020, 0, 1.01, 0.42, 0.27, 0.07);
      }
      const alert = new THREE.Group();
      if (role === 'guest') {
        b(alert, light, 0, 1.99, 0, 0.1, 0.28, 0.1);
        b(alert, light, 0, 1.74, 0, 0.11, 0.11, 0.11);
      }
      contact(actor.root, 0, 0, 1.06);
      actor.root.add(tray, alert);
      actor.root.traverse((m) => (m.castShadow = false));
      people.add(actor.root);
      const entry = {
        ...actor,
        tray,
        alert,
        goal: new THREE.Vector2(),
        origin: new THREE.Vector2(),
        pass: false,
        progress: 1,
      };
      actors.set(id, entry);
      return entry;
    }
    // On slow devices, reuse static colour and depth while only characters move.
    const scenery = new THREE.Group();
    for (const obj of [...scene.children])
      if (obj !== people && !(obj instanceof THREE.Light)) scenery.add(obj);
    scene.add(scenery);
    const backdrop = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1) });
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { image: { value: backdrop.texture }, depth: { value: backdrop.depthTexture } },
        vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `varying vec2 v;
        uniform sampler2D image,depth;
        void main(){
          gl_FragDepth=texture2D(depth,v).x;
          gl_FragColor=texture2D(image,v);
          #include <colorspace_fragment>
        }`,
      }),
    );
    quad.frustumCulled = false;
    quad.renderOrder = -1;
    quad.visible = false;
    scene.add(quad);
    let stale = true;
    function draw(useCache: boolean) {
      if (useCache && stale) {
        const { width, height } = renderer.domElement;
        backdrop.setSize(width, height);
        quad.visible = people.visible = false;
        scenery.visible = true;
        renderer.setRenderTarget(backdrop);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        people.visible = true;
        stale = false;
      }
      scenery.visible = !useCache;
      quad.visible = useCache;
      renderer.render(scene, camera);
    }
    // Reduce only the canvas resolution after sustained slow service frames.
    const lowResolution = 0.6;
    let slowFrames = 0;
    let wasPaused = false;
    let previous = performance.now(),
      lastState: State | undefined,
      lastPlacement: Placement = null;
    const hideMarker = () => {
      marker.visible = false;
      dirty = true;
    };
    renderer.domElement.addEventListener('pointerleave', hideMarker);
    function disposeBatches(group: THREE.Object3D) {
      group.traverse((m) => {
        if (m instanceof THREE.InstancedMesh) m.dispose();
      });
    }
    let raf = 0;
    function frame() {
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      if (lastState?.phase === 'open' && now - previous > 65) {
        if (++slowFrames === 6 && renderer.getPixelRatio() > lowResolution) {
          renderer.setPixelRatio(lowResolution);
          stale = true;
          dirty = true;
        }
      } else slowFrames = 0;
      const dt = Math.min(0.1, (now - previous) / 1000);
      previous = now;
      const { state: s, placement: p, speed } = refs.current;
      const paused = s.phase === 'open' && speed === 0;
      controls.update();
      if (lastState?.phase === 'open' && s.phase === 'planning')
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      if (paused !== wasPaused) {
        wasPaused = paused;
        dirty = true;
      }
      if (!dirty && s === lastState && p === lastPlacement) return;
      dirty = false;
      lastState = s;
      if (p !== lastPlacement) {
        hideMarker();
        renderer.domElement.style.cursor = p ? 'crosshair' : 'grab';
        lastPlacement = p;
      }
      grid.visible = !!p;
      const k = JSON.stringify(s.tables);
      if (k !== tableKey) {
        stale = true;
        tableKey = k;
        renderer.shadowMap.needsUpdate = true;
        disposeBatches(furniture);
        furniture.clear();
        s.tables.forEach((t) => tableAt(t.center));
        batch(furniture);
      }
      const entries = [
        ...s.customers.map((c) => ({
          id: c.id,
          position: c.position,
          role: 'guest',
          target: c.stage === 'walking' ? undefined : s.tables.find((t) => t.id === c.tableId)?.center,
        })),
        ...(s.departures ?? []).map((d) => ({
          id: d.id,
          position: d.position,
          role: 'guest',
          target: undefined,
        })),
        ...s.employees.map((e) => {
          const peers = s.employees.filter(
            (a) => a.position.x === e.position.x && a.position.z === e.position.z,
          );
          const i = peers.indexOf(e);
          const position = { ...e.position };
          if (e.role === 'cook') {
            position.x -= 0.55 + i * 0.52;
            position.z += 0.12;
          } else if (peers.length > 1) {
            position.x -= (i % 3) * 0.51;
            position.z += Math.floor(i / 3) * 0.51;
          }
          return { id: e.id, position, role: e.role, target: undefined };
        }),
      ];
      const active = new Set(entries.map((e) => e.id));
      for (const [id, g] of actors)
        if (!active.has(id)) {
          people.remove(g.root);
          g.dispose();
          actors.delete(id);
        }
      const origins = new Map(entries.map(({ id }) => [id, actors.get(id)?.goal.clone()]));
      for (const e of entries) {
        let actor = actors.get(e.id);
        const [x, z] = pos(e.position);
        if (!actor) {
          actor = person(e.id, e.role);
          actor.root.position.set(x, 0, z);
          actor.goal.set(x, z);
        }
        const g = actor.root;
        const guest = s.customers.find((c) => c.id === e.id);
        const staff = s.employees.find((a) => a.id === e.id);
        if (actor.goal.x !== x || actor.goal.y !== z) {
          // Use the previous goals, so both sides see the same exchange even at low FPS.
          actor.pass = entries.some((other) => {
            if (other.id === e.id) return false;
            const [ox, oz] = pos(other.position);
            const from = origins.get(other.id);
            return from?.x === x && from.y === z && ox === actor.goal.x && oz === actor.goal.y;
          });
          actor.origin.set(g.position.x, g.position.z);
          actor.goal.set(x, z);
          actor.progress = 0;
        }
        const dx = x - actor.origin.x,
          dz = z - actor.origin.y;
        if (!paused && actor.progress < 1) {
          actor.progress = Math.min(1, actor.progress + (dt * Math.max(1, speed)) / 0.35);
          const t = actor.progress;
          const side = actor.pass ? 0.34 * Math.sin(Math.PI * t) : 0;
          g.position.x = actor.origin.x + dx * t - dz * side;
          g.position.z = actor.origin.y + dz * t + dx * side;
        }
        const moving = actor.progress < 1;
        if (e.target && !moving)
          g.rotation.y = Math.atan2(e.target.x - e.position.x, e.target.z - e.position.z);
        else if (moving || (actor.progress === 1 && actor.pass)) g.rotation.y = Math.atan2(dx, dz);
        else if (e.role === 'cook') g.rotation.y = 0.62;
        const action: Action =
          e.target && !moving
            ? guest?.stage === 'eating'
              ? 'eating'
              : 'seated'
            : staff?.job != null
              ? e.role === 'cook'
                ? 'cooking'
                : 'carrying'
              : 'idle';
        if (!paused && (moving || action === 'cooking' || action === 'eating')) dirty = true;
        actor.pose(action, moving, paused ? 0 : dt * Math.min(2, Math.max(1, speed)));
        actor.tray.visible = action === 'carrying';
        actor.alert.visible =
          !!guest && guest.stage !== 'eating' && s.tick - guest.arrived > R.maxWait * 0.75;
      }
      const direction = camera.getWorldDirection(new THREE.Vector3());
      walls.forEach((w) => {
        const visible = direction.dot(w.position) > 0.35;
        if (w.visible !== visible) renderer.shadowMap.needsUpdate = true;
        w.visible = visible;
      });
      draw(s.phase === 'open' && renderer.getPixelRatio() <= lowResolution);
    }
    function resize() {
      stale = true;
      dirty = true;
      const w = Math.max(1, el.clientWidth),
        h = Math.max(1, el.clientHeight);
      const aspect = w / h;
      const half = Math.max(6.2, 7.4 / aspect);
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    frame();
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerleave', hideMarker);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointermove', onMove);
      for (const m of mats.values()) m.dispose();
      grainTex.dispose();
      archGeos.forEach((g) => g.dispose());
      steamMats.forEach((m) => m.dispose());
      actors.forEach((a) => a.dispose());
      disposeBatches(scene);
      disposeExterior();
      surface.dispose();
      [boxGeo, sphereGeo, cylGeo, markerGeo, rock].forEach((g) => g.dispose());
      markerMat.dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      disc.dispose();
      shade.dispose();
      soft.dispose();
      amber.dispose();
      backdrop.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  return <div ref={host} className="scene" aria-label="Maquete 3D da taverna" />;
}
