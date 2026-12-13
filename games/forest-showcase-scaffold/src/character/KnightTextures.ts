import * as THREE from 'three';

function createRng(seed: number): () => number {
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

function toTexture(
  canvas: HTMLCanvasElement,
  isColor = true,
  clamp = true,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormal(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  clamp = true
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const [outCanvas, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number) => {
    const cx = clamp ? Math.max(0, Math.min(w - 1, x)) : ((x % w) + w) % w;
    const cy = clamp ? Math.max(0, Math.min(h - 1, y)) : ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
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
      const inv = 1 / Math.hypot(dx, dy, 1);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return toTexture(outCanvas, false, clamp);
}

/**
 * Draws an anatomically crisp, majestic heraldic rampant lion (matches refs 02–05)
 * centered around (cx, cy) with height ~scale.
 */
function drawHeraldicRampantLion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  fillStyle: string | CanvasGradient,
  strokeStyle: string,
  drawInternalDetails = true
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale / 220, scale / 220);
  ctx.fillStyle = fillStyle;
  ctx.strokeStyle = strokeStyle;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Main muscular arched torso, neck, hindquarters & striding legs
  ctx.beginPath();
  ctx.moveTo(-18, -32);
  ctx.bezierCurveTo(-28, -56, -24, -84, -8, -94);
  ctx.bezierCurveTo(-24, -98, -38, -94, -48, -84);
  ctx.lineTo(-42, -74);
  ctx.lineTo(-30, -73);
  ctx.lineTo(-42, -66);
  ctx.bezierCurveTo(-34, -58, -24, -60, -18, -64);
  ctx.moveTo(-8, -94);
  ctx.bezierCurveTo(6, -104, 22, -96, 26, -80);
  ctx.bezierCurveTo(36, -74, 34, -58, 22, -52);
  ctx.bezierCurveTo(32, -40, 26, -24, 14, -18);
  ctx.bezierCurveTo(18, 6, 28, 26, 36, 42);
  ctx.bezierCurveTo(44, 62, 40, 84, 52, 98);
  ctx.lineTo(36, 102);
  ctx.lineTo(28, 94);
  ctx.bezierCurveTo(22, 74, 18, 56, 10, 44);
  ctx.bezierCurveTo(-4, 48, -14, 64, -22, 86);
  ctx.lineTo(-40, 92);
  ctx.lineTo(-34, 80);
  ctx.bezierCurveTo(-24, 62, -20, 40, -12, 24);
  ctx.bezierCurveTo(-18, 6, -26, -12, -18, -32);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Head & roaring jaws
  ctx.beginPath();
  ctx.moveTo(-16, -62);
  ctx.bezierCurveTo(-28, -56, -40, -60, -45, -67);
  ctx.lineTo(-31, -72);
  ctx.lineTo(-47, -77);
  ctx.bezierCurveTo(-48, -88, -32, -98, -14, -96);
  ctx.bezierCurveTo(2, -106, 20, -98, 24, -78);
  ctx.bezierCurveTo(32, -66, 26, -46, 14, -34);
  ctx.bezierCurveTo(2, -28, -14, -38, -16, -62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Royal crown / mane crests
  ctx.beginPath();
  ctx.moveTo(-22, -96);
  ctx.lineTo(-26, -108);
  ctx.lineTo(-14, -101);
  ctx.lineTo(-6, -112);
  ctx.lineTo(2, -100);
  ctx.lineTo(14, -108);
  ctx.lineTo(10, -94);
  ctx.closePath();
  ctx.fill();

  // Upper raised foreleg with spread claws
  ctx.beginPath();
  ctx.moveTo(-16, -48);
  ctx.bezierCurveTo(-40, -54, -56, -66, -70, -82);
  ctx.lineTo(-82, -78);
  ctx.lineTo(-74, -68);
  ctx.lineTo(-84, -64);
  ctx.lineTo(-68, -56);
  ctx.bezierCurveTo(-50, -44, -34, -36, -18, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower thrusting foreleg
  ctx.beginPath();
  ctx.moveTo(-18, -28);
  ctx.bezierCurveTo(-42, -26, -60, -28, -76, -20);
  ctx.lineTo(-84, -10);
  ctx.lineTo(-72, -10);
  ctx.lineTo(-78, -2);
  ctx.lineTo(-62, -6);
  ctx.bezierCurveTo(-44, -12, -28, -10, -14, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ornate S-curved royal lion tail with flamboyant tuft
  ctx.beginPath();
  ctx.moveTo(26, 28);
  ctx.bezierCurveTo(64, 24, 78, -4, 58, -32);
  ctx.bezierCurveTo(44, -52, 58, -78, 76, -74);
  ctx.bezierCurveTo(68, -60, 74, -44, 86, -48);
  ctx.bezierCurveTo(78, -32, 62, -28, 66, -10);
  ctx.bezierCurveTo(72, 14, 56, 36, 28, 38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (drawInternalDetails) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(-26, -84, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = strokeStyle;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(2, -84);
    ctx.quadraticCurveTo(16, -76, 8, -62);
    ctx.moveTo(8, -68);
    ctx.quadraticCurveTo(22, -56, 10, -44);
    ctx.moveTo(-4, -52);
    ctx.quadraticCurveTo(8, -44, 0, -32);
    ctx.moveTo(14, 18);
    ctx.quadraticCurveTo(26, 26, 22, 42);
    ctx.stroke();
  }

  ctx.restore();
}

/** Draws delicate ornate baroque scroll border segment along a horizontal strip. */
function drawFiligreeStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  goldColor: string,
  darkLine: string,
  repeats: number
): void {
  ctx.save();
  ctx.fillStyle = goldColor;
  ctx.fillRect(x, y, width, height * 0.14);
  ctx.fillRect(x, y + height * 0.86, width, height * 0.14);

  ctx.strokeStyle = darkLine;
  ctx.lineWidth = Math.max(1.5, height * 0.04);
  ctx.beginPath();
  ctx.moveTo(x, y + height * 0.16);
  ctx.lineTo(x + width, y + height * 0.16);
  ctx.moveTo(x, y + height * 0.84);
  ctx.lineTo(x + width, y + height * 0.84);
  ctx.stroke();

  const step = width / repeats;
  const midY = y + height * 0.5;
  const amp = height * 0.25;
  ctx.strokeStyle = goldColor;
  ctx.lineWidth = Math.max(2, height * 0.088);
  for (let i = 0; i < repeats; i++) {
    const sx = x + i * step;
    ctx.beginPath();
    ctx.moveTo(sx, midY);
    ctx.bezierCurveTo(sx + step * 0.25, midY - amp, sx + step * 0.35, midY - amp, sx + step * 0.5, midY);
    ctx.bezierCurveTo(sx + step * 0.65, midY + amp, sx + step * 0.75, midY + amp, sx + step, midY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sx + step * 0.26, midY + amp * 0.45, height * 0.11, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx + step * 0.74, midY - amp * 0.45, height * 0.11, Math.PI, Math.PI * 2.5);
    ctx.stroke();
  }
  ctx.restore();
}

export interface KnightTextures {
  steelMap: THREE.CanvasTexture;
  steelNormal: THREE.CanvasTexture;
  steelRoughness: THREE.CanvasTexture;
  steelMetalness: THREE.CanvasTexture;
  cuirassMap: THREE.CanvasTexture;
  cuirassNormal: THREE.CanvasTexture;
  cuirassRoughness: THREE.CanvasTexture;
  cuirassMetalness: THREE.CanvasTexture;
  pauldronMap: THREE.CanvasTexture;
  pauldronNormal: THREE.CanvasTexture;
  pauldronRoughness: THREE.CanvasTexture;
  pauldronMetalness: THREE.CanvasTexture;
  faceMap: THREE.CanvasTexture;
  faceNormal: THREE.CanvasTexture;
  hairMap: THREE.CanvasTexture;
  hairNormal: THREE.CanvasTexture;
  capeMap: THREE.CanvasTexture;
  capeNormal: THREE.CanvasTexture;
  capeRoughness: THREE.CanvasTexture;
  capeMetalness: THREE.CanvasTexture;
  tabardMap: THREE.CanvasTexture;
  tabardRoughness: THREE.CanvasTexture;
  tabardMetalness: THREE.CanvasTexture;
  leatherMap: THREE.CanvasTexture;
  leatherNormal: THREE.CanvasTexture;
  bladeMap: THREE.CanvasTexture;
  bladeNormal: THREE.CanvasTexture;
  dispose(): void;
}

/**
 * Brushed forged silver steel PBR set with dedicated metalnessMap + roughnessMap
 * cleanly separating brushed steel (M~0.80, R~0.32), recessed dark grooves (M~0.28, R~0.68),
 * and burnished golden filigree borders (M~0.97, R~0.16).
 */
function createBrushedSteelTextures(): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  metalness: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = createRng(2101);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const [mCanvas, mCtx] = makeCanvas(size, size);

  // Neutral-warm forged silver steel with high specular/bevel contrast (zero bluish cast — matches ref 05!)
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#5f5b55');
  grad.addColorStop(0.24, '#a6a29a');
  grad.addColorStop(0.5, '#dcd8cf'); // gleaming forged central ridge highlight
  grad.addColorStop(0.76, '#9e9a92');
  grad.addColorStop(1, '#58544e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Contrasted roughness: glossy polished center ridge (~0.19) -> brushed satin flanks (~0.38)
  const rGrad = rCtx.createLinearGradient(0, 0, size, 0);
  rGrad.addColorStop(0, '#6a6a6a');
  rGrad.addColorStop(0.32, '#4a4a4a');
  rGrad.addColorStop(0.5, '#303030');
  rGrad.addColorStop(0.68, '#4a4a4a');
  rGrad.addColorStop(1, '#6a6a6a');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, size, size);

  mCtx.fillStyle = '#e0e0e0'; // ~0.88 forged silver steel metalness
  mCtx.fillRect(0, 0, size, size);

  // Fine directional brushed metal grain & micro-anisotropy streaks
  for (let i = 0; i < 1800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 18 + rng() * 92;
    const bright = rng() > 0.45;
    ctx.strokeStyle = bright ? 'rgba(250, 246, 238, 0.16)' : 'rgba(62, 58, 52, 0.17)';
    ctx.lineWidth = 0.8 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 3);
    ctx.stroke();

    const rv = bright ? 42 : 96;
    rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.25)`;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + len, y);
    rCtx.stroke();
  }

  // Subtle hammered micro-scratches
  for (let i = 0; i < 70; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const a = rng() * Math.PI * 2;
    const len = 8 + rng() * 32;
    ctx.strokeStyle = 'rgba(64, 68, 76, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();

    hCtx.strokeStyle = '#525252';
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    hCtx.stroke();

    rCtx.strokeStyle = '#a8a8a8';
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    rCtx.stroke();
  }

  // Burnished gilded filigree strips: high metalness (0.97), crisp low roughness (0.16), dark recessed border grooves
  drawFiligreeStrip(ctx, 0, 14, size, 36, '#e2b54d', '#443110', 6);
  drawFiligreeStrip(ctx, 0, size - 50, size, 36, '#e2b54d', '#443110', 6);
  drawFiligreeStrip(hCtx, 0, 14, size, 36, '#e2e2e2', '#383838', 6);
  drawFiligreeStrip(hCtx, 0, size - 50, size, 36, '#e2e2e2', '#383838', 6);
  drawFiligreeStrip(rCtx, 0, 14, size, 36, '#282828', '#b8b8b8', 6);
  drawFiligreeStrip(rCtx, 0, size - 50, size, 36, '#282828', '#b8b8b8', 6);
  drawFiligreeStrip(mCtx, 0, 14, size, 36, '#f8f8f8', '#484848', 6);
  drawFiligreeStrip(mCtx, 0, size - 50, size, 36, '#f8f8f8', '#484848', 6);

  return {
    map: toTexture(cCanvas, true, false, 1, 1),
    normal: heightToNormal(hCanvas, 1.5, false),
    roughness: toTexture(rCanvas, false, false, 1, 1),
    metalness: toTexture(mCanvas, false, false, 1, 1),
  };
}

/** Dedicated ornate breastplate/backplate PBR textures with separated steel vs burnished gold filigree maps. */
function createCuirassTextures(): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  metalness: THREE.CanvasTexture;
} {
  const size = 1024;
  const rng = createRng(2202);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const [mCanvas, mCtx] = makeCanvas(size, size);

  // Warm-neutral forged silver breastplate with dramatic metallic chest-ridge specular contrast (ref 05!)
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#8d8880');
  grad.addColorStop(0.3, '#cfc9bf');
  grad.addColorStop(0.58, '#9f9a91');
  grad.addColorStop(0.82, '#69645d');
  grad.addColorStop(1, '#4b4742');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Rich sculpted pectoral & central keel sheen + deep side rib AO
  const chestSheen = ctx.createRadialGradient(size * 0.5, size * 0.35, 18, size * 0.5, size * 0.38, 320);
  chestSheen.addColorStop(0, 'rgba(255, 251, 242, 0.46)');
  chestSheen.addColorStop(0.45, 'rgba(186, 180, 170, 0.14)');
  chestSheen.addColorStop(1, 'rgba(24, 21, 18, 0.42)');
  ctx.fillStyle = chestSheen;
  ctx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Polished glossy breastplate crown (~0.18 roughness) transitioning to brushed steel sides (~0.38)
  const rGrad = rCtx.createRadialGradient(size * 0.5, size * 0.36, 40, size * 0.5, size * 0.42, 420);
  rGrad.addColorStop(0, '#2e2e2e');
  rGrad.addColorStop(0.55, '#4c4c4c');
  rGrad.addColorStop(1, '#686868');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, size, size);

  mCtx.fillStyle = '#e2e2e2'; // ~0.88 polished forged silver steel
  mCtx.fillRect(0, 0, size, size);

  // Fine brushed steel grain
  for (let i = 0; i < 2800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const bright = rng() > 0.5;
    ctx.strokeStyle = bright ? 'rgba(252,248,240,0.14)' : 'rgba(54,50,45,0.15)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 28 + rng() * 68, y);
    ctx.stroke();

    const rv = bright ? 44 : 92;
    rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.22)`;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + 28 + rng() * 68, y);
    rCtx.stroke();
  }

  // Horizontal articulated waist fauld grooves (dark low-metalness shadow seam + gleaming gold trim band!)
  for (const fy of [676, 766, 856, 942]) {
    ctx.fillStyle = 'rgba(28, 32, 40, 0.62)';
    ctx.fillRect(0, fy, size, 9);
    ctx.fillStyle = '#e0b34c';
    ctx.fillRect(0, fy + 9, size, 14);

    hCtx.fillStyle = '#282828';
    hCtx.fillRect(0, fy, size, 9);
    hCtx.fillStyle = '#e4e4e4';
    hCtx.fillRect(0, fy + 9, size, 14);

    rCtx.fillStyle = '#b4b4b4';
    rCtx.fillRect(0, fy, size, 9);
    rCtx.fillStyle = '#262626'; // polished gold low roughness
    rCtx.fillRect(0, fy + 9, size, 14);

    mCtx.fillStyle = '#404040';
    mCtx.fillRect(0, fy, size, 9);
    mCtx.fillStyle = '#fafaf8'; // pure burnished gold metalness
    mCtx.fillRect(0, fy + 9, size, 14);
  }

  // Upper collar gilded filigree band
  drawFiligreeStrip(ctx, 0, 26, size, 52, '#e4b74d', '#46310e', 10);
  drawFiligreeStrip(hCtx, 0, 26, size, 52, '#e8e8e8', '#3c3c3c', 10);
  drawFiligreeStrip(rCtx, 0, 26, size, 52, '#242424', '#b8b8b8', 10);
  drawFiligreeStrip(mCtx, 0, 26, size, 52, '#fafafa', '#484848', 10);

  // Symmetrical gilded baroque chest scrollwork + subtle gold brass rivets
  const drawChestScrolls = (targetCtx: CanvasRenderingContext2D, stroke: string, lineW: number) => {
    targetCtx.save();
    targetCtx.strokeStyle = stroke;
    targetCtx.lineWidth = lineW;
    targetCtx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const cx = size * 0.5;
      targetCtx.beginPath();
      targetCtx.moveTo(cx + side * 44, 236);
      targetCtx.bezierCurveTo(cx + side * 148, 184, cx + side * 224, 286, cx + side * 144, 386);
      targetCtx.bezierCurveTo(cx + side * 90, 446, cx + side * 188, 516, cx + side * 96, 588);
      targetCtx.stroke();

      // Secondary inner acanthus curl + upper collarbone flourish
      targetCtx.beginPath();
      targetCtx.moveTo(cx + side * 62, 318);
      targetCtx.bezierCurveTo(cx + side * 134, 296, cx + side * 144, 366, cx + side * 96, 392);
      targetCtx.moveTo(cx + side * 124, 154);
      targetCtx.bezierCurveTo(cx + side * 194, 152, cx + side * 246, 206, cx + side * 228, 272);
      targetCtx.stroke();

      // Shoulder-blade backplate decorative filigree around u = 0.0 / 1.0
      const bx = side > 0 ? size * 0.96 : size * 0.04;
      targetCtx.beginPath();
      targetCtx.moveTo(bx, 220);
      targetCtx.bezierCurveTo(bx - side * 80, 260, bx - side * 65, 420, bx - side * 15, 510);
      targetCtx.stroke();
    }
    targetCtx.restore();
  };

  drawChestScrolls(ctx, '#473310', 13);
  drawChestScrolls(ctx, '#e6b84e', 8);
  drawChestScrolls(hCtx, '#383838', 13);
  drawChestScrolls(hCtx, '#eeeeee', 8);
  drawChestScrolls(rCtx, '#b2b2b2', 13);
  drawChestScrolls(rCtx, '#242424', 8);
  drawChestScrolls(mCtx, '#424242', 13);
  drawChestScrolls(mCtx, '#fafafa', 8);

  return {
    map: toTexture(cCanvas, true, false, 1, 1),
    normal: heightToNormal(hCanvas, 2.0, false),
    roughness: toTexture(rCanvas, false, false, 1, 1),
    metalness: toTexture(mCanvas, false, false, 1, 1),
  };
}

/** Ornate pauldron PBR set with embossed burnished gold rampant lion & brass rivets separated from brushed steel. */
function createPauldronTextures(): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  metalness: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = createRng(2303);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const [mCanvas, mCtx] = makeCanvas(size, size);

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.4, 20, size * 0.5, size * 0.5, size * 0.62);
  grad.addColorStop(0, '#dedad2');
  grad.addColorStop(0.55, '#9d988f');
  grad.addColorStop(1, '#55514b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  const rGrad = rCtx.createRadialGradient(size * 0.5, size * 0.42, 24, size * 0.5, size * 0.5, size * 0.62);
  rGrad.addColorStop(0, '#2e2e2e');
  rGrad.addColorStop(0.65, '#4e4e4e');
  rGrad.addColorStop(1, '#686868');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, size, size);

  mCtx.fillStyle = '#e0e0e0';
  mCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(250,246,238,0.16)' : 'rgba(56,52,46,0.16)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 24 + rng() * 48, y);
    ctx.stroke();
  }

  // Burnished gilded filigree top & bottom borders
  drawFiligreeStrip(ctx, 0, 18, size, 42, '#e4b64c', '#483210', 5);
  drawFiligreeStrip(ctx, 0, size - 68, size, 48, '#e4b64c', '#483210', 5);
  drawFiligreeStrip(hCtx, 0, 18, size, 42, '#e6e6e6', '#3c3c3c', 5);
  drawFiligreeStrip(hCtx, 0, size - 68, size, 48, '#e6e6e6', '#3c3c3c', 5);
  drawFiligreeStrip(rCtx, 0, 18, size, 42, '#242424', '#b4b4b4', 5);
  drawFiligreeStrip(rCtx, 0, size - 68, size, 48, '#242424', '#b4b4b4', 5);
  drawFiligreeStrip(mCtx, 0, 18, size, 42, '#fafafa', '#444444', 5);
  drawFiligreeStrip(mCtx, 0, size - 68, size, 48, '#fafafa', '#444444', 5);

  // Embossed golden rampant lion emblem gleaming on pauldron dome
  drawHeraldicRampantLion(ctx, size * 0.5, size * 0.48, 225, '#e4b64c', '#4f3610');
  drawHeraldicRampantLion(hCtx, size * 0.5, size * 0.48, 225, '#f0f0f0', '#444444');
  drawHeraldicRampantLion(rCtx, size * 0.5, size * 0.48, 225, '#262626', '#a8a8a8', false);
  drawHeraldicRampantLion(mCtx, size * 0.5, size * 0.48, 225, '#fafafa', '#444444', false);

  // Brass rivets along rim
  for (let i = 0; i < 9; i++) {
    const rx = ((i + 0.5) / 9) * size;
    ctx.fillStyle = '#f0c55e';
    ctx.beginPath();
    ctx.arc(rx, size - 12, 6, 0, Math.PI * 2);
    ctx.fill();
    hCtx.fillStyle = '#ffffff';
    hCtx.beginPath();
    hCtx.arc(rx, size - 12, 6, 0, Math.PI * 2);
    hCtx.fill();
    rCtx.fillStyle = '#222222';
    rCtx.beginPath();
    rCtx.arc(rx, size - 12, 6, 0, Math.PI * 2);
    rCtx.fill();
    mCtx.fillStyle = '#ffffff';
    mCtx.beginPath();
    mCtx.arc(rx, size - 12, 6, 0, Math.PI * 2);
    mCtx.fill();
  }

  return {
    map: toTexture(cCanvas, true, true),
    normal: heightToNormal(hCanvas, 2.2, true),
    roughness: toTexture(rCanvas, false, true),
    metalness: toTexture(mCanvas, false, true),
  };
}

/**
 * Painterly high-res UV face + trimmed beard + expressive eyes + subtle cheek scar texture (refs 03 & 05),
 * aligned pixel-for-pixel with the 3D sculpted eyelids, nose, lips & cheekbones of createSculptedHeadGeometry().
 */
function createFaceTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 1024;
  const rng = createRng(2404);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  const skinGrad = ctx.createLinearGradient(0, 0, 0, size);
  skinGrad.addColorStop(0, '#b37b5a');
  skinGrad.addColorStop(0.28, '#d49a74');
  skinGrad.addColorStop(0.54, '#dca17a');
  skinGrad.addColorStop(0.78, '#bd825e');
  skinGrad.addColorStop(1, '#986142');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Warm realistic skin tone zoning + deeper heroic orbital/brow shadow contrast (matches ref 05!)
  const blush = (x: number, y: number, rx: number, ry: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 4, x, y, Math.max(rx, ry));
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  blush(408, 550, 82, 58, 'rgba(186, 94, 72, 0.28)');
  blush(616, 550, 82, 58, 'rgba(186, 94, 72, 0.28)');
  blush(512, 540, 44, 50, 'rgba(208, 122, 92, 0.26)');
  // Deep masculine orbital eye-socket & brow-underhang shadow so eyes read crisply from mid-distance
  blush(430, 474, 74, 48, 'rgba(72, 38, 22, 0.56)');
  blush(594, 474, 74, 48, 'rgba(72, 38, 22, 0.56)');
  blush(512, 466, 32, 32, 'rgba(84, 46, 28, 0.34)');
  // Forehead temple depth shading
  blush(320, 380, 72, 95, 'rgba(104, 62, 40, 0.32)');
  blush(704, 380, 72, 95, 'rgba(104, 62, 40, 0.32)');

  // Subtle realistic skin pores & micro-warmth noise
  for (let i = 0; i < 1400; i++) {
    const px = 260 + rng() * 504;
    const py = 260 + rng() * 520;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,224,198,0.06)' : 'rgba(122,70,48,0.08)';
    ctx.fillRect(px, py, 3, 3);
  }

  // Sculpted nose bridge highlight & nostrils
  const noseG = ctx.createLinearGradient(488, 455, 536, 455);
  noseG.addColorStop(0, 'rgba(96, 54, 34, 0.48)');
  noseG.addColorStop(0.5, 'rgba(255, 226, 198, 0.44)');
  noseG.addColorStop(1, 'rgba(96, 54, 34, 0.48)');
  ctx.fillStyle = noseG;
  ctx.fillRect(488, 455, 48, 112);

  ctx.fillStyle = 'rgba(76, 38, 24, 0.68)';
  ctx.beginPath();
  ctx.ellipse(495, 570, 11, 6, 0.2, 0, Math.PI * 2);
  ctx.ellipse(529, 570, 11, 6, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Larger, more expressive shaded heroic eyes (aligned with 3D eyelids at v ~ 0.53 -> canvas y ~ 480)
  const drawEye = (ex: number, ey: number, flip: number) => {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(flip, 1);

    // Deep upper eyelid crease shadow
    ctx.strokeStyle = 'rgba(62, 30, 18, 0.85)';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(-46, -11);
    ctx.quadraticCurveTo(0, -32, 44, -8);
    ctx.stroke();

    // Softly shaded almond sclera (larger vertical & horizontal opening for clear hero readability)
    ctx.beginPath();
    ctx.moveTo(-42, 3);
    ctx.quadraticCurveTo(0, -23, 40, 0);
    ctx.quadraticCurveTo(0, 19, -42, 3);
    ctx.closePath();
    const scG = ctx.createLinearGradient(0, -22, 0, 18);
    scG.addColorStop(0, '#a8948a'); // realistic upper eyelid cast shadow onto sclera!
    scG.addColorStop(0.45, '#eae0d6');
    scG.addColorStop(1, '#ccb8ac');
    ctx.fillStyle = scG;
    ctx.fill();

    // Larger rich hazel-brown iris with dark limbal ring, warm amber ring & crisp catchlight
    ctx.save();
    ctx.clip();
    const irisG = ctx.createRadialGradient(0, -1, 3, 0, 0, 22);
    irisG.addColorStop(0, '#0f0805');
    irisG.addColorStop(0.38, '#6e4222');
    irisG.addColorStop(0.78, '#381e0f');
    irisG.addColorStop(1, '#140a05');
    ctx.fillStyle = irisG;
    ctx.beginPath();
    ctx.arc(0, -1, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(-6.5, -6.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bold dark upper lash line & defined lower lid shadow
    ctx.strokeStyle = '#1c0f08';
    ctx.lineWidth = 7.2;
    ctx.beginPath();
    ctx.moveTo(-42, 3);
    ctx.quadraticCurveTo(0, -23, 40, 0);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(72, 38, 24, 0.62)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-38, 6);
    ctx.quadraticCurveTo(0, 20, 36, 3);
    ctx.stroke();

    // Strong focused masculine dark-brown eyebrow set close above the orbital arch (ref 05!)
    ctx.strokeStyle = '#29170d';
    ctx.lineCap = 'round';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(-50, -20);
    ctx.quadraticCurveTo(-6, -39, 46, -24);
    ctx.stroke();
    ctx.strokeStyle = '#4e311d';
    ctx.lineWidth = 3.4;
    for (let s = -44; s <= 40; s += 5) {
      ctx.beginPath();
      ctx.moveTo(s, -24 - (1 - Math.abs(s) / 48) * 7);
      ctx.lineTo(s + 7, -34 - (1 - Math.abs(s) / 48) * 5);
      ctx.stroke();
    }

    ctx.restore();
  };
  drawEye(430, 480, 1);
  drawEye(594, 480, -1);

  // Signature heroic cheek scar (refs 03 & 05)
  ctx.strokeStyle = 'rgba(176, 94, 80, 0.78)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(576, 520);
  ctx.lineTo(634, 558);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(248, 210, 188, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(578, 517);
  ctx.lineTo(636, 555);
  ctx.stroke();

  // Natural sculpted lips (aligned with 3D lip contour at v ~ 0.39 -> canvas y ~ 624)
  const lipGrad = ctx.createLinearGradient(0, 608, 0, 646);
  lipGrad.addColorStop(0, '#965646');
  lipGrad.addColorStop(0.5, '#b87260');
  lipGrad.addColorStop(1, '#9e5c4c');
  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.moveTo(462, 623);
  ctx.quadraticCurveTo(494, 607, 512, 616);
  ctx.quadraticCurveTo(530, 607, 562, 623);
  ctx.quadraticCurveTo(512, 648, 462, 623);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(68, 30, 22, 0.78)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(464, 624);
  ctx.quadraticCurveTo(512, 629, 560, 624);
  ctx.stroke();

  // Rich trimmed dark-brown full beard & mustache (thousands of fine hairs + normal relief)
  const inBeardZone = (x: number, y: number): number => {
    const dx = (x - 512) / 168;
    const jawTop = 588 + Math.pow(Math.abs(dx), 1.6) * 42 - (Math.abs(dx) > 0.65 ? (Math.abs(dx) - 0.65) * 165 : 0);
    const jawBottom = 795 - Math.pow(Math.abs(dx), 1.8) * 95;
    const inMouth = Math.abs(x - 512) < 54 && y > 606 && y < 646;
    if (inMouth) return 0;
    const inStache = Math.abs(x - 512) < 68 && y > 584 && y < 615 && Math.hypot((x - 512) / 68, (y - 602) / 18) < 1;
    if (inStache) return 0.94;
    const inSideburn = Math.abs(x - 512) > 130 && Math.abs(x - 512) < 200 && y > 445 && y < 660;
    if (inSideburn) return 0.78;
    if (Math.abs(dx) < 1.15 && y > jawTop && y < jawBottom) {
      const edgeFade = Math.min(1, (y - jawTop) / 24) * Math.min(1, (jawBottom - y) / 34);
      return edgeFade * 0.96;
    }
    return 0;
  };

  for (let y = 450; y < 810; y += 6) {
    for (let x = 290; x < 735; x += 6) {
      const w = inBeardZone(x, y);
      if (w > 0.05) {
        ctx.fillStyle = `rgba(46, 28, 17, ${w * 0.45})`;
        ctx.fillRect(x, y, 7, 7);
      }
    }
  }

  for (let i = 0; i < 5200; i++) {
    const x = 290 + rng() * 444;
    const y = 450 + rng() * 355;
    const w = inBeardZone(x, y);
    if (w < 0.08 || rng() > w) continue;
    const len = 7 + rng() * 14;
    const angle = Math.PI * 0.5 + (x - 512) * 0.0014 + (rng() - 0.5) * 0.35;
    const shade = rng();
    ctx.strokeStyle =
      shade > 0.75
        ? 'rgba(104, 70, 44, 0.8)'
        : shade > 0.3
          ? 'rgba(52, 33, 21, 0.88)'
          : 'rgba(28, 17, 10, 0.92)';
    ctx.lineWidth = 1.4 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();

    hCtx.strokeStyle = shade > 0.5 ? '#b4b4b4' : '#525252';
    hCtx.lineWidth = 1.7;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    hCtx.stroke();
  }

  // Organic feathered dark-brown hairline (clean high forehead arch without hard dip)
  ctx.fillStyle = '#382315';
  ctx.fillRect(0, 0, size, 212);
  ctx.fillRect(0, 0, 235, 680);
  ctx.fillRect(size - 235, 0, 235, 680);
  for (let i = 0; i < 460; i++) {
    const hx = 220 + rng() * 584;
    const distCenter = Math.abs(hx - 512) / 292;
    const baseY = 232 - Math.pow(distCenter, 1.5) * 22 + Math.exp(-Math.pow((hx - 512) / 70, 2)) * 10;
    ctx.strokeStyle = rng() > 0.4 ? 'rgba(56, 35, 21, 0.8)' : 'rgba(88, 56, 34, 0.65)';
    ctx.lineWidth = 2 + rng() * 3;
    ctx.beginPath();
    ctx.moveTo(hx, baseY - 28);
    ctx.lineTo(hx + (hx > 512 ? 8 : -8), baseY + rng() * 20);
    ctx.stroke();
  }

  return {
    map: toTexture(cCanvas, true, true),
    normal: heightToNormal(hCanvas, 1.45, true),
  };
}

/** Rich wavy dark-chestnut hair strand texture with sunlit warm highlights. */
function createHairTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 512;
  const rng = createRng(2505);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#332014';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#707070';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1050; i++) {
    const x = rng() * size;
    const wave = (rng() - 0.5) * 28;
    const tone = rng();
    ctx.strokeStyle =
      tone > 0.78
        ? 'rgba(136, 92, 54, 0.75)'
        : tone > 0.35
          ? 'rgba(72, 46, 28, 0.84)'
          : 'rgba(26, 16, 9, 0.9)';
    ctx.lineWidth = 1.4 + rng() * 3.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + wave, size * 0.33, x - wave, size * 0.66, x, size);
    ctx.stroke();

    const hv = Math.round(64 + tone * 156);
    hCtx.strokeStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.lineWidth = 2.2;
    hCtx.beginPath();
    hCtx.moveTo(x, 0);
    hCtx.bezierCurveTo(x + wave, size * 0.33, x - wave, size * 0.66, x, size);
    hCtx.stroke();
  }

  return {
    map: toTexture(cCanvas, true, false, 1, 1),
    normal: heightToNormal(hCanvas, 2.0, false),
  };
}

/**
 * High-res 1024×1024 Royal Crimson Velvet Cape PBR set with dedicated metalnessMap + roughnessMap
 * separating soft matte velvet (M=0.0, R=0.88) from gleaming metallic gold embroidery (M=0.92, R=0.24)
 * on the double baroque border and heraldic rampant lion!
 */
function createCapeTextures(): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  metalness: THREE.CanvasTexture;
} {
  const size = 1024;
  const rng = createRng(2606);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const [mCanvas, mCtx] = makeCanvas(size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#720e18');
  grad.addColorStop(0.45, '#941822');
  grad.addColorStop(0.85, '#7e121c');
  grad.addColorStop(1, '#5f0b13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0'; // ~0.88 soft matte velvet
  rCtx.fillRect(0, 0, size, size);
  mCtx.fillStyle = '#000000'; // 0.0 non-metallic velvet cloth
  mCtx.fillRect(0, 0, size, size);

  // Subtle woven velvet micro-grain
  for (let i = 0; i < 3600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(186, 44, 54, 0.08)' : 'rgba(38, 4, 8, 0.1)';
    ctx.fillRect(x, y, 2 + rng() * 5, 16 + rng() * 48);
  }

  // Deep vertical velvet pleat shading matching the 3D sculpted cape folds
  const borderW = 76;
  for (let p = 0; p < 6; p++) {
    const px = ((p + 0.5) / 6) * size;
    const pGrad = ctx.createLinearGradient(px - 74, 0, px + 74, 0);
    pGrad.addColorStop(0, 'rgba(30, 2, 6, 0.28)');
    pGrad.addColorStop(0.5, 'rgba(212, 46, 56, 0.16)');
    pGrad.addColorStop(1, 'rgba(30, 2, 6, 0.28)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(px - 74, 0, 148, size - borderW - 14);
  }

  const goldGrad = ctx.createLinearGradient(0, 0, size, size);
  goldGrad.addColorStop(0, '#cc9c3a');
  goldGrad.addColorStop(0.5, '#f6d26a');
  goldGrad.addColorStop(1, '#bc8a2c');

  // Bottom hem metallic gold baroque filigree strip
  drawFiligreeStrip(ctx, 18, size - borderW - 14, size - 36, borderW, '#e8bc52', '#4c2c0e', 11);
  drawFiligreeStrip(hCtx, 18, size - borderW - 14, size - 36, borderW, '#eaeaea', '#3c3c3c', 11);
  drawFiligreeStrip(rCtx, 18, size - borderW - 14, size - 36, borderW, '#3c3c3c', '#d8d8d8', 11);
  drawFiligreeStrip(mCtx, 18, size - borderW - 14, size - 36, borderW, '#ebebeb', '#000000', 11);

  // Left & right vertical metallic gold borders
  for (const side of [0, 1]) {
    for (const [targetCtx, gCol, dCol] of [
      [ctx, '#e8bc52', '#4c2c0e'],
      [hCtx, '#eaeaea', '#3c3c3c'],
      [rCtx, '#3c3c3c', '#d8d8d8'],
      [mCtx, '#ebebeb', '#000000'],
    ] as const) {
      targetCtx.save();
      if (side === 0) {
        targetCtx.translate(14 + borderW * 0.72, 24);
        targetCtx.rotate(Math.PI / 2);
      } else {
        targetCtx.translate(size - 14, 24);
        targetCtx.rotate(Math.PI / 2);
      }
      drawFiligreeStrip(targetCtx, 0, 0, size - borderW - 42, borderW * 0.72, gCol, dCol, 11);
      targetCtx.restore();
    }
  }

  // Crisp gleaming embroidered metallic-gold rampant lion centered on lower rear cape panel!
  drawHeraldicRampantLion(ctx, size * 0.5, size * 0.66, 425, goldGrad, '#5a340e');
  drawHeraldicRampantLion(hCtx, size * 0.5, size * 0.66, 425, '#f2f2f2', '#404040');
  drawHeraldicRampantLion(rCtx, size * 0.5, size * 0.66, 425, '#3a3a3a', '#c8c8c8', false);
  drawHeraldicRampantLion(mCtx, size * 0.5, size * 0.66, 425, '#efefef', '#000000', false);

  return {
    map: toTexture(cCanvas, true, true),
    normal: heightToNormal(hCanvas, 1.65, true),
    roughness: toTexture(rCanvas, false, true),
    metalness: toTexture(mCanvas, false, true),
  };
}

/** Crimson tabard PBR set separating matte crimson velvet from metallic golden Tree & fringe. */
function createTabardTextures(): {
  map: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  metalness: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 1024;
  const [cCanvas, ctx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);
  const [mCanvas, mCtx] = makeCanvas(w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#78101a');
  grad.addColorStop(0.5, '#981a24');
  grad.addColorStop(1, '#6c0d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, w, h);
  mCtx.fillStyle = '#000000';
  mCtx.fillRect(0, 0, w, h);

  const drawGoldDetails = (tCtx: CanvasRenderingContext2D, goldCol: string, darkCol: string) => {
    tCtx.fillStyle = goldCol;
    tCtx.fillRect(22, 0, 14, h);
    tCtx.fillRect(w - 36, 0, 14, h);
    tCtx.fillStyle = darkCol;
    tCtx.fillRect(42, 0, 6, h);
    tCtx.fillRect(w - 48, 0, 6, h);

    drawFiligreeStrip(tCtx, 22, h - 110, w - 44, 62, goldCol, darkCol, 5);
    for (let x = 24; x < w - 24; x += 12) {
      tCtx.fillStyle = goldCol;
      tCtx.fillRect(x, h - 44, 6, 44);
    }

    tCtx.save();
    tCtx.translate(w * 0.5, h * 0.6);
    tCtx.strokeStyle = goldCol;
    tCtx.fillStyle = goldCol;
    tCtx.lineCap = 'round';
    tCtx.lineWidth = 18;
    tCtx.beginPath();
    tCtx.moveTo(0, 170);
    tCtx.lineTo(0, -140);
    tCtx.stroke();

    for (const s of [-1, 1]) {
      tCtx.lineWidth = 10;
      tCtx.beginPath();
      tCtx.moveTo(0, 155);
      tCtx.quadraticCurveTo(s * 34, 172, s * 74, 194);
      tCtx.moveTo(0, 165);
      tCtx.quadraticCurveTo(s * 20, 188, s * 36, 206);
      tCtx.stroke();

      const tiers: ReadonlyArray<[number, number, number]> = [
        [50, 128, -22],
        [-15, 138, -88],
        [-78, 118, -148],
        [-132, 74, -196],
      ];
      for (const [sy, reach, ey] of tiers) {
        tCtx.lineWidth = 8.5;
        tCtx.beginPath();
        tCtx.moveTo(0, sy);
        tCtx.quadraticCurveTo(s * reach * 0.6, sy - 10, s * reach, ey);
        tCtx.stroke();

        for (let b = 0.35; b <= 1.0; b += 0.22) {
          const lx = s * reach * b;
          const ly = sy + (ey - sy) * b;
          tCtx.beginPath();
          tCtx.ellipse(lx, ly - 10, 10, 5, s * -0.5, 0, Math.PI * 2);
          tCtx.fill();
        }
      }
    }
    tCtx.beginPath();
    tCtx.arc(0, -210, 14, 0, Math.PI * 2);
    tCtx.fill();
    tCtx.restore();
  };

  drawGoldDetails(ctx, '#eec45a', '#52320e');
  drawGoldDetails(rCtx, '#3a3a3a', '#d2d2d2');
  drawGoldDetails(mCtx, '#ebebeb', '#000000');

  return {
    map: toTexture(cCanvas, true, true),
    roughness: toTexture(rCanvas, false, true),
    metalness: toTexture(mCanvas, false, true),
  };
}

/** Quilted dark-brown leather gambeson & straps PBR textures. */
function createLeatherTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 256;
  const rng = createRng(2707);
  const [cCanvas, ctx] = makeCanvas(size, size);
  const [hCanvas, hCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#3d281b';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#929292';
  hCtx.fillRect(0, 0, size, size);

  const step = 32;
  ctx.strokeStyle = 'rgba(20, 12, 7, 0.55)';
  ctx.lineWidth = 2;
  hCtx.strokeStyle = '#383838';
  hCtx.lineWidth = 3;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i + size, size);
    hCtx.moveTo(i + size, 0);
    hCtx.lineTo(i, size);
    hCtx.stroke();
  }

  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(92, 62, 42, 0.16)' : 'rgba(24, 14, 8, 0.2)';
    ctx.fillRect(rng() * size, rng() * size, 3 + rng() * 6, 3 + rng() * 6);
  }

  return {
    map: toTexture(cCanvas, true, false, 2, 2),
    normal: heightToNormal(hCanvas, 1.4, false),
  };
}

/** Etched forged-steel sword blade with central fuller scrollwork filigree. */
function createBladeTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const w = 256;
  const h = 1024;
  const [cCanvas, ctx] = makeCanvas(w, h);
  const [hCanvas, hCtx] = makeCanvas(w, h);

  // Neutral-warm mirror-beveled forged steel sword blade (no blue tint!)
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#f4f1ea');
  grad.addColorStop(0.24, '#d1cdc5');
  grad.addColorStop(0.42, '#918d86');
  grad.addColorStop(0.5, '#76726b');
  grad.addColorStop(0.58, '#918d86');
  grad.addColorStop(0.76, '#d1cdc5');
  grad.addColorStop(1, '#f4f1ea');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#525252';
  hCtx.fillRect(w * 0.42, 40, w * 0.16, h * 0.72);

  ctx.strokeStyle = '#c8a24c';
  ctx.lineWidth = 3;
  hCtx.strokeStyle = '#d4d4d4';
  hCtx.lineWidth = 3;
  for (let y = 70; y < h * 0.7; y += 36) {
    ctx.beginPath();
    ctx.arc(w * 0.5, y, 10, 0, Math.PI * 2);
    ctx.stroke();
    hCtx.beginPath();
    hCtx.arc(w * 0.5, y, 10, 0, Math.PI * 2);
    hCtx.stroke();
  }

  return {
    map: toTexture(cCanvas, true, true),
    normal: heightToNormal(hCanvas, 1.5, true),
  };
}

export function createKnightTextures(): KnightTextures {
  const steel = createBrushedSteelTextures();
  const cuirass = createCuirassTextures();
  const pauldron = createPauldronTextures();
  const face = createFaceTextures();
  const hair = createHairTextures();
  const cape = createCapeTextures();
  const tabard = createTabardTextures();
  const leather = createLeatherTextures();
  const blade = createBladeTextures();

  const all = [
    steel.map,
    steel.normal,
    steel.roughness,
    steel.metalness,
    cuirass.map,
    cuirass.normal,
    cuirass.roughness,
    cuirass.metalness,
    pauldron.map,
    pauldron.normal,
    pauldron.roughness,
    pauldron.metalness,
    face.map,
    face.normal,
    hair.map,
    hair.normal,
    cape.map,
    cape.normal,
    cape.roughness,
    cape.metalness,
    tabard.map,
    tabard.roughness,
    tabard.metalness,
    leather.map,
    leather.normal,
    blade.map,
    blade.normal,
  ];

  return {
    steelMap: steel.map,
    steelNormal: steel.normal,
    steelRoughness: steel.roughness,
    steelMetalness: steel.metalness,
    cuirassMap: cuirass.map,
    cuirassNormal: cuirass.normal,
    cuirassRoughness: cuirass.roughness,
    cuirassMetalness: cuirass.metalness,
    pauldronMap: pauldron.map,
    pauldronNormal: pauldron.normal,
    pauldronRoughness: pauldron.roughness,
    pauldronMetalness: pauldron.metalness,
    faceMap: face.map,
    faceNormal: face.normal,
    hairMap: hair.map,
    hairNormal: hair.normal,
    capeMap: cape.map,
    capeNormal: cape.normal,
    capeRoughness: cape.roughness,
    capeMetalness: cape.metalness,
    tabardMap: tabard.map,
    tabardRoughness: tabard.roughness,
    tabardMetalness: tabard.metalness,
    leatherMap: leather.map,
    leatherNormal: leather.normal,
    bladeMap: blade.map,
    bladeNormal: blade.normal,
    dispose() {
      for (const t of all) t.dispose();
    },
  };
}
