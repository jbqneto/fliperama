import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Action = 'idle' | 'seated' | 'eating' | 'carrying' | 'cooking';
export function character(id: number, role: string) {
  const guest = role === 'guest',
    cook = role === 'cook';
  const skin = [0xf1ba86, 0xb8764e, 0xe29b68][id % 3];
  const hair = [0x4c271b, 0x923c1a, 0xe6a24b, 0x39211d][id % 4];
  const coat = guest
    ? [0x62833c, 0xa53825, 0x834773, 0xd19328, 0x267d74][id % 5]
    : cook
      ? 0xffebc3
      : 0x275885;
  const leather = 0x42241b,
    linen = 0xffdea6,
    gold = 0xf2b544;
  const bones: T.Bone[] = [],
    parts: T.BufferGeometry[] = [];
  function joint(parent: T.Bone | null, x: number, y: number, z: number) {
    const j = new T.Bone();
    j.position.set(x, y, z);
    parent?.add(j);
    bones.push(j);
    return j;
  }
  // One rigid weight per vertex keeps seams crisp on the carved low-poly figures.
  function part(
    j: T.Bone,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    shape = 'round',
  ) {
    const geo =
      shape === 'box'
        ? new T.BoxGeometry(1, 1, 1)
        : shape === 'orb'
          ? new T.SphereGeometry(0.5, 8, 5)
          : new T.CylinderGeometry(0.43, 0.5, 1, 7);
    const origin = j.getWorldPosition(new T.Vector3());
    geo.scale(w, h, d).translate(origin.x + x, origin.y + y, origin.z + z);
    const n = geo.attributes.position.count;
    const colors = new T.Float32BufferAttribute(new Float32Array(3 * n), 3);
    const indices = new T.Uint16BufferAttribute(new Uint16Array(4 * n), 4);
    const weights = new T.Float32BufferAttribute(new Float32Array(4 * n), 4);
    const c = new T.Color(color);
    for (let i = 0; i < n; i++) {
      colors.setXYZ(i, c.r, c.g, c.b);
      indices.setX(i, bones.indexOf(j));
      weights.setX(i, 1);
    }
    geo.setAttribute('color', colors);
    geo.setAttribute('skinIndex', indices);
    geo.setAttribute('skinWeight', weights);
    parts.push(geo);
  }
  const hips = joint(null, 0, 0.59, 0),
    chest = joint(hips, 0, 0.03, 0),
    head = joint(chest, 0, 0.49, 0);
  part(chest, coat, 0, 0.2, 0, 0.54, 0.56, 0.4);
  part(chest, leather, 0, 0.06, 0, 0.55, 0.09, 0.414);
  part(chest, gold, 0, 0.06, 0.21, 0.115, 0.08, 0.03, 'box');
  part(chest, guest ? leather : linen, 0, 0.46, 0, 0.42, 0.1, 0.38);
  if (!guest) part(chest, linen, 0, 0.06, 0.2, 0.34, 0.49, 0.038, 'box');
  part(head, skin, 0, 0.15, 0, 0.49, 0.52, 0.45, 'orb');
  part(head, hair, 0, 0.27, -0.036, 0.55, 0.36, 0.52, 'orb');
  part(head, hair, 0, 0.14, -0.132, 0.47, 0.32, 0.26, 'orb');
  part(head, skin, 0, 0.11, 0.21, 0.085, 0.085, 0.08, 'box');
  if (guest && id % 2) part(head, hair, 0, -0.008, 0.111, 0.39, 0.2, 0.27, 'orb');
  if (cook) {
    part(head, linen, 0, 0.4, 0, 0.54, 0.23, 0.49);
    for (const x of [-0.14, 0, 0.14]) part(head, 0xfff4df, x, 0.53, 0, 0.36, 0.31, 0.52, 'orb');
  } else if (!guest || id % 3 === 0) {
    part(head, coat, 0, 0.37, 0, 0.61, 0.22, 0.59, 'orb');
    part(head, gold, 0, 0.31, 0, 0.55, 0.048, 0.52);
  }
  const limbs = [-1, 1].map((side) => {
    part(head, 0x281813, side * 0.1, 0.158, 0.205, 0.048, 0.059, 0.03, 'box');
    part(head, skin, side * 0.232, 0.115, 0, 0.095, 0.15, 0.1, 'orb');
    const thigh = joint(hips, side * 0.109, 0, 0),
      knee = joint(thigh, 0, -0.26, 0);
    part(thigh, 0x48322a, 0, -0.13, 0, 0.19, 0.3, 0.2);
    part(knee, leather, 0, -0.14, 0, 0.17, 0.27, 0.19);
    part(knee, 0x39231d, 0, -0.26, 0.05, 0.19, 0.13, 0.29, 'box');
    const arm = joint(chest, side * 0.287, 0.37, 0),
      elbow = joint(arm, 0, -0.24, 0);
    part(arm, coat, 0, -0.09, 0, 0.2, 0.32, 0.21, 'orb');
    part(arm, linen, 0, -0.22, 0, 0.18, 0.082, 0.18);
    part(elbow, skin, 0, -0.1, 0, 0.135, 0.22, 0.14);
    part(elbow, skin, 0, -0.21, 0, 0.157, 0.16, 0.15, 'orb');
    return { arm, elbow, thigh, knee, side };
  });
  const body = new T.SkinnedMesh(
    mergeGeometries(parts),
    new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  body.add(hips);
  body.bind(new T.Skeleton(bones));
  body.frustumCulled = false;
  const root = new T.Group();
  root.add(body);
  let phase = 0;
  function pose(action: Action, moving: boolean, dt: number) {
    phase += dt * (moving ? 14 : 5);
    const wave = Math.sin(phase),
      stride = moving ? wave : 0;
    const seated = action === 'seated' || action === 'eating';
    hips.position.y = seated ? 0.65 : 0.59 + 0.045 * Math.abs(stride);
    chest.rotation.x = seated ? 0.13 : action === 'cooking' ? 0.12 : 0;
    head.rotation.x = action === 'eating' ? 0.15 + 0.12 * wave : action === 'cooking' ? 0.26 : 0;
    for (const { side, arm, elbow, thigh, knee } of limbs) {
      thigh.rotation.x = seated ? -1.52 : side * stride * 0.61;
      knee.rotation.x = seated ? 1.57 : Math.max(0, side * stride) * 0.6;
      arm.rotation.x = seated ? -0.75 : -side * stride * 0.47;
      arm.rotation.z = side * 0.09;
      elbow.rotation.x = seated ? -0.68 : -0.22;
      if (action === 'carrying') {
        arm.rotation.x = -0.48;
        elbow.rotation.x = -1.09;
      }
      if (action === 'cooking') {
        arm.rotation.x = -1.15 + 0.16 * wave;
        arm.rotation.z = side * 0.12 + wave * 0.27;
        elbow.rotation.x = -0.56;
      }
      if (action === 'eating' && side === 1) {
        arm.rotation.x = -1.05 - 0.33 * wave;
        elbow.rotation.x = -1.32 - 0.72 * wave;
        arm.rotation.z = -0.42;
      }
    }
  }
  function dispose() {
    body.geometry.dispose();
    body.material.dispose();
    body.skeleton.dispose();
  }
  return { root, pose, dispose };
}
