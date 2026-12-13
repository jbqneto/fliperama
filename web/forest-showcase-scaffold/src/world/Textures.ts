import * as THREE from 'three';

/** Fast deterministic PRNG (Mulberry32) so procedural textures and placement are 100% reproducible. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Converts a grayscale height canvas into a tangent-space normal map texture. */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [outCanvas, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return configureTexture(outCanvas, repeatX, repeatY, false);
}

export interface ForestTextures {
  oakBarkMap: THREE.CanvasTexture;
  oakBarkNormal: THREE.CanvasTexture;
  oakLeafMap: THREE.CanvasTexture;
  meadowMap: THREE.CanvasTexture;
  meadowNormal: THREE.CanvasTexture;
  trailDirtMap: THREE.CanvasTexture;
  flagstoneMap: THREE.CanvasTexture;
  flagstoneNormal: THREE.CanvasTexture;
  blueSlateMap: THREE.CanvasTexture;
  blueSlateNormal: THREE.CanvasTexture;
  cottageWallMap: THREE.CanvasTexture;
  cottageWallNormal: THREE.CanvasTexture;
  cottageWindowMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  mossyRockMap: THREE.CanvasTexture;
  mossyRockNormal: THREE.CanvasTexture;
  fernMap: THREE.CanvasTexture;
  grassClumpMap: THREE.CanvasTexture;
  lupineMap: THREE.CanvasTexture;
  roseBushMap: THREE.CanvasTexture;
  fallenLeafMap: THREE.CanvasTexture;
  lanternGlassMap: THREE.CanvasTexture;
  toadstoolMap: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  dispose(): void;
}

function createOakBarkTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 512;
  const rng = createRng(101);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#534538';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Soft layered bark plates and weathered ridges (cohesive oak tone without harsh zebra striping)
  for (let i = 0; i < 210; i++) {
    const x = rng() * size;
    const width = 5 + rng() * 16;
    const isRidge = rng() > 0.44;
    const wave = (rng() - 0.5) * 22;

    if (isRidge) {
      const r = 82 + Math.floor(rng() * 24);
      const g = 69 + Math.floor(rng() * 20);
      const b = 55 + Math.floor(rng() * 16);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.46)`;
      const hv = 148 + Math.floor(rng() * 48);
      hCtx.strokeStyle = `rgba(${hv}, ${hv}, ${hv}, 0.48)`;
    } else {
      const r = 42 + Math.floor(rng() * 18);
      const g = 34 + Math.floor(rng() * 15);
      const b = 27 + Math.floor(rng() * 12);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.52)`;
      const hv = 44 + Math.floor(rng() * 42);
      hCtx.strokeStyle = `rgba(${hv}, ${hv}, ${hv}, 0.55)`;
    }
    ctx.lineWidth = width;
    hCtx.lineWidth = width * 0.9;

    for (const offset of [-size, 0, size]) {
      ctx.beginPath();
      hCtx.beginPath();
      ctx.moveTo(x + offset, 0);
      hCtx.moveTo(x + offset, 0);
      ctx.bezierCurveTo(
        x + offset + wave,
        size * 0.33,
        x + offset - wave * 0.8,
        size * 0.66,
        x + offset,
        size
      );
      hCtx.bezierCurveTo(
        x + offset + wave,
        size * 0.33,
        x + offset - wave * 0.8,
        size * 0.66,
        x + offset,
        size
      );
      ctx.stroke();
      hCtx.stroke();
    }
  }

  // Fine organic bark grain, subtle fissures, and warm weathered oak patina (moss applied by height in shader)
  for (let i = 0; i < 480; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 5 + rng() * 16;
    const h = 1.4 + rng() * 2.8;
    ctx.fillStyle = rng() > 0.6 ? 'rgba(34,26,20,0.34)' : 'rgba(116,101,82,0.22)';
    ctx.fillRect(x, y, w, h);
    hCtx.fillStyle = 'rgba(36,36,36,0.32)';
    hCtx.fillRect(x, y, w, h);
  }

  // Subtle grey-tan oak lichen flecks (very understated, keeps upper trunks natural)
  for (let i = 0; i < 70; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 4 + rng() * 11;
    const ry = 6 + rng() * 16;
    ctx.fillStyle = 'rgba(128, 122, 108, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTexture(cCanvas, 1, 1, true),
    normal: heightCanvasToNormalTexture(hCanvas, 1.55, 1, 1),
  };
}

function createOakLeafClusterTexture(): THREE.CanvasTexture {
  const size = 512;
  const rng = createRng(202);
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Subtle dark woody twigs radiating from center
  ctx.strokeStyle = '#3c2c1b';
  ctx.lineCap = 'round';
  for (let b = 0; b < 5; b++) {
    const a = -Math.PI * 0.5 + (b - 2) * 0.52 + (rng() - 0.5) * 0.2;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.62);
    ctx.quadraticCurveTo(
      size * 0.5 + Math.cos(a) * 90,
      size * 0.55 + Math.sin(a) * 90,
      size * 0.5 + Math.cos(a) * 185,
      size * 0.5 + Math.sin(a) * 185
    );
    ctx.stroke();
  }

  // Paint ~78 richly lobed oak leaves with sunlit chartreuse to deep shadow emerald variation
  const drawOakLeaf = (cx: number, cy: number, angle: number, scale: number, shade: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Leaf gradient: rich warm forest green to golden backlit tip
    const r0 = Math.round(34 + shade * 68);
    const g0 = Math.round(72 + shade * 92);
    const b0 = Math.round(20 + shade * 22);
    const r1 = Math.round(62 + shade * 112);
    const g1 = Math.round(108 + shade * 102);
    const b1 = Math.round(22 + shade * 30);

    const grad = ctx.createLinearGradient(0, 26, 0, -48);
    grad.addColorStop(0, `rgb(${r0},${g0},${b0})`);
    grad.addColorStop(1, `rgb(${r1},${g1},${b1})`);
    ctx.fillStyle = grad;

    // Lobed oak leaf silhouette
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.bezierCurveTo(-10, 22, -20, 14, -14, 4);
    ctx.bezierCurveTo(-28, 0, -26, -15, -14, -18);
    ctx.bezierCurveTo(-22, -28, -14, -40, -5, -38);
    ctx.bezierCurveTo(-3, -50, 3, -50, 5, -38);
    ctx.bezierCurveTo(14, -40, 22, -28, 14, -18);
    ctx.bezierCurveTo(26, -15, 28, 0, 14, 4);
    ctx.bezierCurveTo(20, 14, 10, 22, 0, 28);
    ctx.closePath();
    ctx.fill();

    // Subtle midrib vein
    ctx.strokeStyle = `rgba(${Math.min(255, r1 + 28)}, ${Math.min(255, g1 + 26)}, ${b1 + 12}, 0.55)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(0, -38);
    ctx.stroke();

    ctx.restore();
  };

  // Back shadow layer -> mid layer -> bright sunlit outer leaves
  for (let layer = 0; layer < 3; layer++) {
    const count = layer === 0 ? 34 : layer === 1 ? 30 : 24;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const dist = (layer === 0 ? 0.15 + rng() * 0.55 : 0.22 + rng() * 0.68) * (size * 0.38);
      const lx = size * 0.5 + Math.cos(a) * dist;
      const ly = size * 0.5 + Math.sin(a) * dist;
      const leafAngle = a + Math.PI * 0.5 + (rng() - 0.5) * 0.8;
      const scale = 0.72 + rng() * 0.58;
      const shade = Math.min(1, layer * 0.34 + rng() * 0.32);
      drawOakLeaf(lx, ly, leafAngle, scale, shade);
    }
  }

  const tex = configureTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createMeadowTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 512;
  const rng = createRng(303);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#4e6f2b';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Soft mossy patches & sun-dappled tonal variation
  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 18 + rng() * 48;
    const warm = rng();
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const col =
      warm > 0.65
        ? `rgba(${96 + Math.floor(rng() * 28)}, ${128 + Math.floor(rng() * 28)}, ${38 + Math.floor(rng() * 16)}, 0.35)`
        : warm > 0.25
          ? `rgba(${56 + Math.floor(rng() * 22)}, ${88 + Math.floor(rng() * 24)}, ${30 + Math.floor(rng() * 14)}, 0.4)`
          : `rgba(${68 + Math.floor(rng() * 22)}, ${56 + Math.floor(rng() * 18)}, ${34 + Math.floor(rng() * 14)}, 0.35)`;
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox > -r && x + ox < size + r && y + oy > -r && y + oy < size + r) {
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Thousands of fine grass blades and tiny clover flecks
  for (let i = 0; i < 3600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 4 + rng() * 11;
    const ang = -Math.PI * 0.5 + (rng() - 0.5) * 1.6;
    const bright = rng();
    ctx.strokeStyle =
      bright > 0.7
        ? `rgba(${116 + Math.floor(rng() * 38)}, ${150 + Math.floor(rng() * 38)}, ${42 + Math.floor(rng() * 18)}, 0.72)`
        : `rgba(${44 + Math.floor(rng() * 32)}, ${78 + Math.floor(rng() * 36)}, ${24 + Math.floor(rng() * 16)}, 0.75)`;
    ctx.lineWidth = 1.1 + rng() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    const hVal = Math.floor(95 + bright * 120);
    hCtx.strokeStyle = `rgb(${hVal},${hVal},${hVal})`;
    hCtx.lineWidth = 1.4;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    hCtx.stroke();
  }

  return {
    map: configureTexture(cCanvas, 18, 18, true),
    normal: heightCanvasToNormalTexture(hCanvas, 1.3, 18, 18),
  };
}

function createTrailDirtTexture(): THREE.CanvasTexture {
  const size = 512;
  const rng = createRng(404);
  const [canvas, ctx] = makeCanvas(size, size);

  ctx.fillStyle = '#5c4631';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 6 + rng() * 24;
    ctx.fillStyle =
      rng() > 0.5
        ? `rgba(${104 + Math.floor(rng() * 24)}, ${82 + Math.floor(rng() * 20)}, ${54 + Math.floor(rng() * 16)}, 0.3)`
        : `rgba(${48 + Math.floor(rng() * 20)}, ${36 + Math.floor(rng() * 16)}, ${24 + Math.floor(rng() * 12)}, 0.38)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moss seams & tiny dry leaf specks between cobblestones
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 4 + rng() * 12;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(72,96,36,0.34)' : 'rgba(162,108,46,0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(canvas, 14, 2, true);
}

function createFlagstoneTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 256;
  const rng = createRng(505);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#8b8377';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Subtle mineral mottling and weathered pits
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 3 + rng() * 18;
    const v = Math.floor(110 + rng() * 60);
    ctx.fillStyle = `rgba(${v + 8}, ${v + 2}, ${v - 8}, 0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const hv = Math.floor(70 + rng() * 120);
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.3)`;
    hCtx.beginPath();
    hCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Fine hairline fractures & warm sunlit mineral flecks
  for (let i = 0; i < 60; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.strokeStyle = 'rgba(52,48,42,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 32, y + (rng() - 0.5) * 32);
    ctx.stroke();
  }

  return {
    map: configureTexture(cCanvas, 1, 1, true),
    normal: heightCanvasToNormalTexture(hCanvas, 1.4, 1, 1),
  };
}

function createBlueSlateRoofTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 512;
  const rng = createRng(606);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#1d3250';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#303030';
  hCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 10;
  const tileH = size / rows;
  const tileW = size / cols;

  for (let r = 0; r < rows; r++) {
    const xOffset = (r % 2) * (tileW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const tx = c * tileW + xOffset;
      const ty = r * tileH;
      // Rich medieval cobalt-slate variations matching ref 01 & 02
      const tone = rng();
      const red = Math.round(42 + tone * 34);
      const green = Math.round(78 + tone * 48);
      const blue = Math.round(128 + tone * 64);

      const grad = ctx.createLinearGradient(tx, ty, tx, ty + tileH);
      grad.addColorStop(0, `rgb(${Math.max(18, red - 16)}, ${Math.max(30, green - 18)}, ${Math.max(54, blue - 24)})`);
      grad.addColorStop(0.75, `rgb(${red}, ${green}, ${blue})`);
      grad.addColorStop(1, `rgb(${Math.min(255, red + 26)}, ${Math.min(255, green + 30)}, ${Math.min(255, blue + 30)})`);

      ctx.fillStyle = grad;
      ctx.fillRect(tx + 1.5, ty + 1, tileW - 3, tileH - 2.5);

      // Subtle weathered highlight & shadow under lower shingle lip
      ctx.fillStyle = 'rgba(12, 20, 34, 0.62)';
      ctx.fillRect(tx, ty + tileH - 3, tileW, 3);

      // Height gradient for strong crisp shingle lip normal map
      const hGrad = hCtx.createLinearGradient(tx, ty, tx, ty + tileH);
      hGrad.addColorStop(0, '#555555');
      hGrad.addColorStop(0.86, '#dcdcdc');
      hGrad.addColorStop(1, '#1a1a1a');
      hCtx.fillStyle = hGrad;
      hCtx.fillRect(tx + 1.5, ty + 1, tileW - 3, tileH - 1.5);
    }
  }

  // Occasional sunlit moss touch on eaves
  for (let i = 0; i < 24; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = 'rgba(84, 118, 44, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, 4 + rng() * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTexture(cCanvas, 2, 2, true),
    normal: heightCanvasToNormalTexture(hCanvas, 2.4, 2, 2),
  };
}

function createCottageWallTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 512;
  const rng = createRng(707);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#cfc2a6';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);

  // Subtle irregular medieval stonework peeking through lime plaster
  const rows = 9;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = -(rng() * 30);
    while (x < size) {
      const w = 52 + rng() * 58;
      const y = r * rowH;
      const v = Math.floor(178 + rng() * 38);
      ctx.fillStyle = `rgb(${v + 12}, ${v + 4}, ${v - 18})`;
      ctx.fillRect(x + 3, y + 3, w - 6, rowH - 6);

      ctx.strokeStyle = 'rgba(116, 102, 82, 0.48)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, y + 2, w - 4, rowH - 4);

      hCtx.fillStyle = `rgb(${150 + Math.floor(rng() * 50)},${150 + Math.floor(rng() * 50)},${150 + Math.floor(rng() * 50)})`;
      hCtx.fillRect(x + 4, y + 4, w - 8, rowH - 8);
      hCtx.strokeStyle = '#383838';
      hCtx.lineWidth = 4;
      hCtx.strokeRect(x + 2, y + 2, w - 4, rowH - 4);
      x += w;
    }
  }

  // Warm weathering speckles
  for (let i = 0; i < 600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(94,82,62,0.14)' : 'rgba(244,236,214,0.16)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + rng() * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTexture(cCanvas, 1.5, 1.2, true),
    normal: heightCanvasToNormalTexture(hCanvas, 1.6, 1.5, 1.2),
  };
}

function createCottageWindowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);

  // Warm cozy hearth-fire radial glow
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.52, 12, size * 0.5, size * 0.5, size * 0.65);
  grad.addColorStop(0, '#fff7d4');
  grad.addColorStop(0.45, '#ffcb6b');
  grad.addColorStop(0.85, '#df8a2e');
  grad.addColorStop(1, '#964b16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Leaded lattice mullions
  ctx.strokeStyle = '#342316';
  ctx.lineWidth = 6;
  for (let i = 1; i <= 3; i++) {
    const p = (i * size) / 4;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Outer timber frame border
  ctx.strokeStyle = '#2d1e12';
  ctx.lineWidth = 16;
  ctx.strokeRect(0, 0, size, size);

  const tex = configureTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createWeatheredWoodTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 256;
  const rng = createRng(808);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#9c7852';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const w = 1.5 + rng() * 4.5;
    const dark = rng() > 0.48;
    ctx.fillStyle = dark ? 'rgba(92,64,38,0.44)' : 'rgba(196,158,112,0.38)';
    ctx.fillRect(x, 0, w, size);
    hCtx.fillStyle = dark ? 'rgba(40,40,40,0.4)' : 'rgba(200,200,200,0.35)';
    hCtx.fillRect(x, 0, w, size);
  }

  return {
    map: configureTexture(cCanvas, 1, 2, true),
    normal: heightCanvasToNormalTexture(hCanvas, 1.4, 1, 2),
  };
}

function createMossyRockTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 512;
  const rng = createRng(909);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  // Tileable multi-octave FBM granite grain (replaces scribbled fracture lines with smooth natural stone)
  const makeGrid = (res: number): Float32Array => {
    const g = new Float32Array(res * res);
    for (let i = 0; i < g.length; i++) g[i] = rng();
    return g;
  };
  const g1 = makeGrid(8);
  const g2 = makeGrid(16);
  const g3 = makeGrid(32);
  const g4 = makeGrid(64);
  const g5 = makeGrid(128);

  const sampleGrid = (grid: Float32Array, res: number, u: number, v: number): number => {
    const gx = u * res;
    const gy = v * res;
    const x0 = Math.floor(gx) & (res - 1);
    const y0 = Math.floor(gy) & (res - 1);
    const x1 = (x0 + 1) & (res - 1);
    const y1 = (y0 + 1) & (res - 1);
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = grid[y0 * res + x0];
    const b = grid[y0 * res + x1];
    const c = grid[y1 * res + x0];
    const d = grid[y1 * res + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };

  const cImg = ctx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const cd = cImg.data;
  const hd = hImg.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Domain-warped smooth FBM for organic granite stratification & weathered mineral pockets
      const warpU = (u + (sampleGrid(g1, 8, u, v) - 0.5) * 0.08 + 1) % 1;
      const warpV = (v + (sampleGrid(g1, 8, (u + 0.37) % 1, (v + 0.61) % 1) - 0.5) * 0.08 + 1) % 1;

      const f1 = sampleGrid(g1, 8, warpU, warpV);
      const f2 = sampleGrid(g2, 16, warpU, warpV);
      const f3 = sampleGrid(g3, 32, warpU, warpV);
      const f4 = sampleGrid(g4, 64, u, v);
      const f5 = sampleGrid(g5, 128, u, v);

      const fbm = f1 * 0.36 + f2 * 0.27 + f3 * 0.19 + f4 * 0.11 + f5 * 0.07;
      // Soft pillowed ridge contour (never jagged ink strokes)
      const smoothCrease = 1 - Math.abs(f2 * 2 - 1);
      const hVal = Math.max(0, Math.min(1, fbm * 0.78 + smoothCrease * 0.22));

      // Warm weathered woodland granite palette with subtle feldspar mineral flecking
      const warmth = (f1 - 0.5) * 14;
      const speckle = (f5 - 0.5) * 18;
      const base = 118 + hVal * 62 + speckle;
      const r = Math.max(0, Math.min(255, Math.round(base + 5 + warmth * 0.5)));
      const g = Math.max(0, Math.min(255, Math.round(base + 3 + warmth * 0.35)));
      const b = Math.max(0, Math.min(255, Math.round(base - 4 - warmth * 0.25)));

      const idx = (y * size + x) * 4;
      cd[idx] = r;
      cd[idx + 1] = g;
      cd[idx + 2] = b;
      cd[idx + 3] = 255;

      const hv = Math.max(0, Math.min(255, Math.round(hVal * 255)));
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;
      hd[idx + 3] = 255;
    }
  }

  ctx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  return {
    map: configureTexture(cCanvas, 2, 2, true),
    normal: heightCanvasToNormalTexture(hCanvas, 1.55, 2, 2),
  };
}

function createLupineSpireTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const rng = createRng(1177);
  const [canvas, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;

  // Palmate basal lupine leaves fanning near the base
  const leafAngles = [-1.18, -0.82, -0.46, -0.14, 0.22, 0.56, 0.92, 1.24];
  for (const ang of leafAngles) {
    const len = 76 + rng() * 34;
    const lw = 11 + rng() * 6;
    ctx.save();
    ctx.translate(cx + Math.sin(ang) * 10, h - 18);
    ctx.rotate(ang);
    const lGrad = ctx.createLinearGradient(0, 0, 0, -len);
    lGrad.addColorStop(0, '#2a4d16');
    lGrad.addColorStop(0.55, '#477822');
    lGrad.addColorStop(1, '#79a834');
    ctx.fillStyle = lGrad;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(-lw, -len * 0.48, 0, -len);
    ctx.quadraticCurveTo(lw, -len * 0.48, 0, 4);
    ctx.closePath();
    ctx.fill();

    // Central leaf midrib
    ctx.strokeStyle = 'rgba(150, 194, 72, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -len * 0.84);
    ctx.stroke();
    ctx.restore();
  }

  // Central green herbaceous stalk
  const stemGrad = ctx.createLinearGradient(0, h - 10, 0, 36);
  stemGrad.addColorStop(0, '#2c5218');
  stemGrad.addColorStop(0.6, '#487a24');
  stemGrad.addColorStop(1, '#74a135');
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, h - 10);
  ctx.quadraticCurveTo(cx + 3, h * 0.55, cx, 34);
  ctx.stroke();

  // Dense conical flower raceme: layered pea-like florets from deep royal violet base to sunlit lavender tip
  const rows = 28;
  for (let row = 0; row < rows; row++) {
    const t = row / (rows - 1); // 0 = bottom of raceme, 1 = spire tip
    const y = h * 0.72 - t * (h * 0.65);
    // Natural conical lupine silhouette: fuller in lower third, tapering cleanly to pointed tip
    const taper = Math.pow(1 - t, 0.78) * (0.72 + Math.sin(Math.min(1, t * 2.8) * Math.PI * 0.5) * 0.34);
    const halfSpan = Math.max(8, taper * 58);
    const floretsInRow = Math.max(2, Math.round(3 + taper * 4.5));

    for (let f = 0; f < floretsInRow; f++) {
      const frac = floretsInRow === 1 ? 0 : (f / (floretsInRow - 1)) * 2 - 1;
      const fx = cx + frac * halfSpan + (rng() - 0.5) * 10;
      const fy = y + (rng() - 0.5) * 9;
      const sideBias = frac;
      const fw = (11 + taper * 12) * (0.82 + rng() * 0.32);
      const fh = (8 + taper * 8) * (0.85 + rng() * 0.3);

      // Rich botanical purple gradient: deep shaded interior -> luminous sunlit violet/lavender
      const shadeJitter = (rng() - 0.5) * 18;
      const r = Math.min(245, Math.round(74 + t * 92 + (1 - Math.abs(sideBias)) * 20 + shadeJitter));
      const g = Math.min(228, Math.round(36 + t * 96 + (1 - Math.abs(sideBias)) * 12 + shadeJitter * 0.7));
      const b = Math.min(255, Math.round(138 + t * 94 + shadeJitter * 0.6));

      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(sideBias * 0.42 + (rng() - 0.5) * 0.25);

      // Calyx shadow petal underneath
      ctx.fillStyle = `rgb(${Math.max(28, r - 34)}, ${Math.max(16, g - 22)}, ${Math.max(58, b - 42)})`;
      ctx.beginPath();
      ctx.ellipse(0, fh * 0.22, fw * 0.72, fh * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main upper banner petal (pea-blossom hood)
      const pGrad = ctx.createRadialGradient(-fw * 0.15, -fh * 0.25, 1, 0, 0, fw);
      pGrad.addColorStop(0, `rgb(${Math.min(252, r + 42)}, ${Math.min(244, g + 44)}, ${Math.min(255, b + 28)})`);
      pGrad.addColorStop(0.58, `rgb(${r}, ${g}, ${b})`);
      pGrad.addColorStop(1, `rgb(${Math.max(32, r - 28)}, ${Math.max(16, g - 20)}, ${Math.max(64, b - 34)})`);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.ellipse(0, -fh * 0.1, fw * 0.82, fh * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp pale lavender-white keel highlight on sunlit florets
      if (rng() > 0.35) {
        ctx.fillStyle = `rgba(240, 232, 255, ${0.28 + t * 0.32})`;
        ctx.beginPath();
        ctx.ellipse(sideBias * fw * 0.12, -fh * 0.22, fw * 0.34, fh * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Tight pale-violet / greenish unopened bud crown at apex
  for (let b = 0; b < 5; b++) {
    const bx = cx + (rng() - 0.5) * 8;
    const by = 22 + b * 5;
    ctx.fillStyle = b < 2 ? '#c7d2a8' : '#d2bdf8';
    ctx.beginPath();
    ctx.ellipse(bx, by, 5.5 - b * 0.5, 7, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = configureTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createFernFrondTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const [canvas, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Central arching rachis stem
  const stemGrad = ctx.createLinearGradient(0, h, 0, 20);
  stemGrad.addColorStop(0, '#3a5d1c');
  stemGrad.addColorStop(1, '#84b830');
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h - 12);
  ctx.lineTo(w * 0.5, 22);
  ctx.stroke();

  // 22 pairs of serrated pinnae tapering cleanly from base to tip
  const pairs = 22;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = h - 42 - t * (h - 74);
    const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.12);
    const pinnaLen = (18 + envelope * 94) * (1 - t * 0.12);
    const pinnaW = 9 + envelope * 10;

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(w * 0.5, y);
      ctx.rotate(side * (-0.28 - t * 0.25));

      const pGrad = ctx.createLinearGradient(0, 0, side * pinnaLen, 0);
      pGrad.addColorStop(0, `rgb(${Math.round(52 + t * 34)}, ${Math.round(102 + t * 44)}, 22)`);
      pGrad.addColorStop(1, `rgb(${Math.round(108 + t * 56)}, ${Math.round(156 + t * 44)}, 34)`);
      ctx.fillStyle = pGrad;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * pinnaLen * 0.45, -pinnaW, side * pinnaLen, -2);
      ctx.quadraticCurveTo(side * pinnaLen * 0.45, pinnaW * 0.78, 0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = configureTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createGrassClumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const rng = createRng(1111);
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // 26 natural curved meadow grass blades with grounded dark AO base and bright sunlit tips
  for (let i = 0; i < 28; i++) {
    const baseX = size * (0.14 + rng() * 0.72);
    const height = size * (0.42 + rng() * 0.52);
    const bend = (rng() - 0.5) * 95;
    const width = 5 + rng() * 7;

    const grad = ctx.createLinearGradient(baseX, size, baseX + bend, size - height);
    grad.addColorStop(0, '#3e6820');
    grad.addColorStop(0.42, '#62942c');
    grad.addColorStop(0.82, '#9bc93e');
    grad.addColorStop(1, '#c8e45c');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(baseX - width * 0.5, size);
    ctx.quadraticCurveTo(baseX + bend * 0.35 - width * 0.2, size - height * 0.55, baseX + bend, size - height);
    ctx.quadraticCurveTo(baseX + bend * 0.35 + width * 0.3, size - height * 0.55, baseX + width * 0.5, size);
    ctx.closePath();
    ctx.fill();
  }

  const tex = configureTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createRoseBushTexture(): THREE.CanvasTexture {
  const size = 512;
  const rng = createRng(1313);
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Dense lush vibrant garden rose foliage leaves
  for (let i = 0; i < 95; i++) {
    const a = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * size * 0.38;
    const x = size * 0.5 + Math.cos(a) * dist;
    const y = size * 0.5 + Math.sin(a) * dist;
    const sc = 0.68 + rng() * 0.72;
    const shade = rng();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + (rng() - 0.5) * 1.4);
    ctx.scale(sc, sc);
    ctx.fillStyle = `rgb(${Math.round(52 + shade * 56)}, ${Math.round(104 + shade * 74)}, ${Math.round(28 + shade * 24)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Luminous painterly garden roses (soft blush, rose-pink, and coral-pink blossoms)
  for (let r = 0; r < 28; r++) {
    const a = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * size * 0.34;
    const cx = size * 0.5 + Math.cos(a) * dist;
    const cy = size * 0.5 + Math.sin(a) * dist;
    const rad = 16 + rng() * 15;
    const hueShift = rng();

    // Outer rich rose petals
    for (let p = 0; p < 6; p++) {
      const pa = (p / 6) * Math.PI * 2 + rng() * 0.3;
      ctx.fillStyle = hueShift > 0.5 ? '#eb6696' : '#f278a4';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(pa) * rad * 0.45, cy + Math.sin(pa) * rad * 0.45, rad * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mid luminous pink petals
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + 0.4;
      ctx.fillStyle = hueShift > 0.5 ? '#ff9ec2' : '#ffb4d0';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(pa) * rad * 0.24, cy + Math.sin(pa) * rad * 0.24, rad * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    // Warm sunlit cream-blush center
    ctx.fillStyle = '#ffe6ef';
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = configureTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createLanternGlassTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);

  // Rich warm candle-amber gradient (saturated orange-gold rim -> luminous honey-gold core)
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.58, 10, size * 0.5, size * 0.52, size * 0.62);
  grad.addColorStop(0, '#fff3b8');
  grad.addColorStop(0.32, '#ffbe44');
  grad.addColorStop(0.68, '#e87c18');
  grad.addColorStop(1, '#9a3e08');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical warm iron mullion accents
  ctx.strokeStyle = 'rgba(42, 24, 12, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const tex = configureTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createFallenLeafTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size * 0.5, size * 0.54);
  const grad = ctx.createLinearGradient(0, 44, 0, -52);
  grad.addColorStop(0, '#8f471d');
  grad.addColorStop(0.55, '#c97428');
  grad.addColorStop(1, '#e6a23c');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, 46);
  ctx.bezierCurveTo(-16, 34, -32, 20, -22, 6);
  ctx.bezierCurveTo(-42, -2, -38, -24, -20, -28);
  ctx.bezierCurveTo(-30, -40, -16, -54, 0, -56);
  ctx.bezierCurveTo(16, -54, 30, -40, 20, -28);
  ctx.bezierCurveTo(38, -24, 42, -2, 22, 6);
  ctx.bezierCurveTo(32, 20, 16, 34, 0, 46);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(92, 42, 16, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 44);
  ctx.lineTo(0, -44);
  ctx.stroke();
  ctx.restore();

  const tex = configureTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createToadstoolCapTexture(): THREE.CanvasTexture {
  const size = 256;
  const rng = createRng(1212);
  const [canvas, ctx] = makeCanvas(size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#a81c18');
  grad.addColorStop(0.5, '#d42c22');
  grad.addColorStop(1, '#b82218');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Classic cream-white Amanita muscaria spots
  for (let i = 0; i < 38; i++) {
    const x = rng() * size;
    const y = size * (0.12 + rng() * 0.72);
    const rx = 5 + rng() * 11;
    const ry = rx * (0.75 + rng() * 0.35);
    ctx.fillStyle = '#f6eedb';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(canvas, 1, 1, true);
}

function createWaterNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const [hCanvas, hCtx] = makeCanvas(size, size);
  const img = hCtx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const wave =
        Math.sin(u * 3 + Math.cos(v * 2) * 0.8) * 0.35 +
        Math.cos(v * 5 - Math.sin(u * 3) * 0.6) * 0.28 +
        Math.sin((u + v) * 6) * 0.2 +
        Math.cos((u * 4 - v * 7)) * 0.17;
      const val = Math.max(0, Math.min(255, Math.round((wave * 0.5 + 0.5) * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  hCtx.putImageData(img, 0, 0);
  return heightCanvasToNormalTexture(hCanvas, 2.5, 4, 4);
}

export function createForestTextures(): ForestTextures {
  const oakBark = createOakBarkTextures();
  const oakLeafMap = createOakLeafClusterTexture();
  const meadow = createMeadowTextures();
  const trailDirtMap = createTrailDirtTexture();
  const flagstone = createFlagstoneTextures();
  const blueSlate = createBlueSlateRoofTextures();
  const cottageWall = createCottageWallTextures();
  const cottageWindowMap = createCottageWindowTexture();
  const wood = createWeatheredWoodTextures();
  const mossyRock = createMossyRockTextures();
  const fernMap = createFernFrondTexture();
  const grassClumpMap = createGrassClumpTexture();
  const lupineMap = createLupineSpireTexture();
  const roseBushMap = createRoseBushTexture();
  const fallenLeafMap = createFallenLeafTexture();
  const lanternGlassMap = createLanternGlassTexture();
  const toadstoolMap = createToadstoolCapTexture();
  const waterNormal = createWaterNormalTexture();

  const all = [
    oakBark.map,
    oakBark.normal,
    oakLeafMap,
    meadow.map,
    meadow.normal,
    trailDirtMap,
    flagstone.map,
    flagstone.normal,
    blueSlate.map,
    blueSlate.normal,
    cottageWall.map,
    cottageWall.normal,
    cottageWindowMap,
    wood.map,
    wood.normal,
    mossyRock.map,
    mossyRock.normal,
    fernMap,
    grassClumpMap,
    lupineMap,
    roseBushMap,
    fallenLeafMap,
    lanternGlassMap,
    toadstoolMap,
    waterNormal,
  ];

  return {
    oakBarkMap: oakBark.map,
    oakBarkNormal: oakBark.normal,
    oakLeafMap,
    meadowMap: meadow.map,
    meadowNormal: meadow.normal,
    trailDirtMap,
    flagstoneMap: flagstone.map,
    flagstoneNormal: flagstone.normal,
    blueSlateMap: blueSlate.map,
    blueSlateNormal: blueSlate.normal,
    cottageWallMap: cottageWall.map,
    cottageWallNormal: cottageWall.normal,
    cottageWindowMap,
    woodMap: wood.map,
    woodNormal: wood.normal,
    mossyRockMap: mossyRock.map,
    mossyRockNormal: mossyRock.normal,
    fernMap,
    grassClumpMap,
    lupineMap,
    roseBushMap,
    fallenLeafMap,
    lanternGlassMap,
    toadstoolMap,
    waterNormal,
    dispose() {
      for (const t of all) t.dispose();
    },
  };
}
