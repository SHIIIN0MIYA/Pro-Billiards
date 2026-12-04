import * as THREE from 'three';
import { BALL_SPECS, FELT_THEMES, FeltTheme } from '../constants';

/**
 * Generates high-resolution equirectangular Aramith-style billiard ball textures.
 */
export function createBallTexture(id: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const spec = BALL_SPECS[id];
  const ivory = '#f6f2e7';

  if (id === 0) {
    // Aramith Pro-Cup Cue Ball: warm ivory with 6 red measurement dots so 3D spin is unmistakably visible!
    ctx.fillStyle = ivory;
    ctx.fillRect(0, 0, width, height);

    // Subtle warm phenolic surface gradient
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, 'rgba(255,250,240,0.18)');
    grad.addColorStop(0.5, 'rgba(240,234,218,0.0)');
    grad.addColorStop(1, 'rgba(220,210,192,0.16)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // 4 equatorial red dots at 0°, 90°, 180°, 270°
    ctx.fillStyle = '#cf222e';
    const dotR = 23;
    const eqUs = [0.0, 0.25, 0.5, 0.75, 1.0];
    for (const u of eqUs) {
      ctx.beginPath();
      ctx.arc(u * width, height * 0.5, dotR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2 polar red caps (top and bottom poles in equirectangular projection span full width!)
    // Angular radius ~ 0.09 rad -> v band ~ (0.09 / pi) * height ≈ 15px
    const poleBand = 20;
    ctx.fillRect(0, 0, width, poleBand);
    ctx.fillRect(0, height - poleBand, width, poleBand);
  } else if (spec.group === 'stripe') {
    // Striped ball (9-15): ivory base with rich equatorial colored band
    ctx.fillStyle = ivory;
    ctx.fillRect(0, 0, width, height);

    const bandTop = height * 0.23;
    const bandHeight = height * 0.54;
    ctx.fillStyle = spec.color;
    ctx.fillRect(0, bandTop, width, bandHeight);

    // Subtle glossy shading inside the color band
    const bandGrad = ctx.createLinearGradient(0, bandTop, 0, bandTop + bandHeight);
    bandGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
    bandGrad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    bandGrad.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, bandTop, width, bandHeight);

    // Crisp hairline borders on stripe
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, bandTop - 2, width, 3);
    ctx.fillRect(0, bandTop + bandHeight - 1, width, 3);

    drawNumberMedallions(ctx, width, height, String(id), id === 9);
  } else {
    // Solid ball (1-7) & 8-ball
    ctx.fillStyle = spec.color;
    ctx.fillRect(0, 0, width, height);

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, 'rgba(255,255,255,0.14)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    drawNumberMedallions(ctx, width, height, String(id), id === 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function drawNumberMedallions(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  numStr: string,
  underline: boolean
): void {
  const radius = 64;
  const centers = [width * 0.25, width * 0.75];
  const cy = height * 0.5;

  for (const cx of centers) {
    // Subtle drop border
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();

    // Ivory circle medallion
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#faf7ef';
    ctx.fill();

    // Fine inner ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(20,20,25,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Number text
    ctx.fillStyle = '#141519';
    ctx.font = numStr.length > 1 ? '800 60px "Segoe UI", Arial, sans-serif' : '800 68px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, cx, cy + (underline ? -2 : 2));

    if (underline) {
      ctx.fillStyle = '#141519';
      ctx.fillRect(cx - 20, cy + 33, 40, 6);
    }
  }
}

/**
 * Generates high-resolution worsted tournament felt diffuse + bump textures.
 */
export function createFeltTextures(theme: FeltTheme): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const palette = FELT_THEMES[theme];
  const width = 2048;
  const height = 1024;

  // Diffuse canvas
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Base gradient (overhead tournament light spotlight glow in center, deeper at cushions)
  const radGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    height * 0.12,
    width * 0.5,
    height * 0.5,
    width * 0.62
  );
  radGrad.addColorStop(0, palette.base);
  radGrad.addColorStop(0.72, palette.railCloth);
  radGrad.addColorStop(1, palette.edge);
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient shadow framing along cushion edges
  const edgeGradT = ctx.createLinearGradient(0, 0, 0, 60);
  edgeGradT.addColorStop(0, 'rgba(0,0,0,0.34)');
  edgeGradT.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = edgeGradT;
  ctx.fillRect(0, 0, width, 60);

  const edgeGradB = ctx.createLinearGradient(0, height - 60, 0, height);
  edgeGradB.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGradB.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = edgeGradB;
  ctx.fillRect(0, height - 60, width, 60);

  const edgeGradL = ctx.createLinearGradient(0, 0, 60, 0);
  edgeGradL.addColorStop(0, 'rgba(0,0,0,0.34)');
  edgeGradL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = edgeGradL;
  ctx.fillRect(0, 0, 60, height);

  const edgeGradR = ctx.createLinearGradient(width - 60, 0, width, 0);
  edgeGradR.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGradR.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = edgeGradR;
  ctx.fillRect(width - 60, 0, 60, height);

  // Fine worsted cloth fiber weave pattern
  const weaveCanvas = document.createElement('canvas');
  weaveCanvas.width = 64;
  weaveCanvas.height = 64;
  const wctx = weaveCanvas.getContext('2d')!;
  const imgData = wctx.createImageData(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const idx = (y * 64 + x) * 4;
      const diag = ((x + y) % 4 === 0 ? 14 : 0) + ((x - y + 64) % 4 === 0 ? -10 : 0);
      const noise = (Math.random() - 0.5) * 26;
      const v = Math.max(0, Math.min(255, 128 + diag + noise));
      imgData.data[idx] = v;
      imgData.data[idx + 1] = v;
      imgData.data[idx + 2] = v;
      imgData.data[idx + 3] = 28;
    }
  }
  wctx.putImageData(imgData, 0, 0);
  const pattern = ctx.createPattern(weaveCanvas, 'repeat');
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle tournament watermark emblem at center
  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 114, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.font = '700 28px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHAMPIONSHIP', 0, -14);
  ctx.font = '500 18px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PRO TOURNAMENT SERIES', 0, 18);
  ctx.restore();

  // Official Head String (开球线) at x = 25% of width
  const headX = width * 0.25;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(headX, 18);
  ctx.lineTo(headX, height - 18);
  ctx.stroke();

  // Head spot dot
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.arc(headX, height * 0.5, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Center spot
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.5, 4, 0, Math.PI * 2);
  ctx.fill();

  // Foot spot (置球点) at x = 75% of width
  const footX = width * 0.75;
  ctx.fillStyle = 'rgba(20,20,24,0.68)';
  ctx.beginPath();
  ctx.arc(footX, height * 0.5, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(footX, height * 0.5, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rack triangle outline around foot spot
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(footX - 18, height * 0.5);
  ctx.lineTo(footX + 215, height * 0.5 - 135);
  ctx.lineTo(footX + 215, height * 0.5 + 135);
  ctx.closePath();
  ctx.stroke();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  // Tileable bump map for felt weave
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  const bImg = bctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const idx = (y * 256 + x) * 4;
      const w = ((x + y) % 3 === 0 ? 18 : 0) + (Math.random() - 0.5) * 42;
      const val = Math.max(0, Math.min(255, 128 + w));
      bImg.data[idx] = val;
      bImg.data[idx + 1] = val;
      bImg.data[idx + 2] = val;
      bImg.data[idx + 3] = 255;
    }
  }
  bctx.putImageData(bImg, 0, 0);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 8);

  return { map, bumpMap };
}

/**
 * Generates rich dark walnut/mahogany hardwood grain textures for the table rails.
 */
export function createWoodTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = bumpCanvas.getContext('2d')!;

  // Rich tournament walnut base
  ctx.fillStyle = '#3b2114';
  ctx.fillRect(0, 0, width, height);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, width, height);

  // Layered flowing wood fibers
  for (let i = 0; i < 240; i++) {
    const yBase = Math.random() * height;
    const amp = 2 + Math.random() * 10;
    const freq = 0.004 + Math.random() * 0.009;
    const phase = Math.random() * Math.PI * 2;
    const dark = Math.random() > 0.35;

    ctx.strokeStyle = dark
      ? `rgba(24, 11, 5, ${0.15 + Math.random() * 0.35})`
      : `rgba(116, 68, 38, ${0.12 + Math.random() * 0.25})`;
    ctx.lineWidth = 0.8 + Math.random() * 2.6;

    bctx.strokeStyle = dark ? 'rgba(60,60,60,0.35)' : 'rgba(185,185,185,0.28)';
    bctx.lineWidth = ctx.lineWidth;

    ctx.beginPath();
    bctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const y = yBase + Math.sin(x * freq + phase) * amp;
      if (x === 0) {
        ctx.moveTo(x, y);
        bctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
        bctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Generates a dual-stage radial ambient occlusion contact shadow decal placed beneath each ball
 * (tight dark contact core + soft wide penumbra so balls sit firmly planted on the felt).
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
  grad.addColorStop(0.24, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.52, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subtle woven carbon-fiber texture for the Carbon Pro cue shaft.
 */
export function createCarbonTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#151921';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#232936' : '#11151d';
      ctx.fillRect(x, y, 7, 7);
      ctx.fillStyle = alt ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y, 7, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 3);
  return tex;
}

export interface ScoreboardRenderData {
  p0Name: string;
  p1Name: string;
  p0GroupLabel: string;
  p1GroupLabel: string;
  p0Remaining: number;
  p1Remaining: number;
  statusText: string;
  modeText: string;
  activePlayer: number;
  isPractice: boolean;
}

/**
 * Creates a live-updatable 3D Tournament Arena LED Scoreboard texture controller.
 */
export function createDynamicArenaScoreboard(): {
  texture: THREE.CanvasTexture;
  update: (data: ScoreboardRenderData) => void;
} {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const update = (d: ScoreboardRenderData) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#070e1c');
    bg.addColorStop(0.5, '#0e1d36');
    bg.addColorStop(1, '#070e1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle LED scanlines
    ctx.fillStyle = 'rgba(56, 189, 248, 0.045)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }

    // Top & bottom glowing neon trim bars
    const accent = ctx.createLinearGradient(0, 0, w, 0);
    accent.addColorStop(0, 'rgba(56,189,248,0)');
    accent.addColorStop(0.2, '#38bdf8');
    accent.addColorStop(0.5, '#818cf8');
    accent.addColorStop(0.8, '#38bdf8');
    accent.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 5);
    ctx.fillRect(0, h - 5, w, 5);

    // Center title & live match status
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
    ctx.font = '700 20px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillText(d.modeText.toUpperCase(), w * 0.5, 42);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 28px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillText(d.statusText, w * 0.5, 198);

    // Left Player Box
    const drawPlayerPanel = (
      x: number,
      align: 'left' | 'right',
      name: string,
      groupLabel: string,
      rem: number,
      active: boolean
    ) => {
      const boxW = 340;
      const boxX = align === 'left' ? x : x - boxW;
      ctx.fillStyle = active ? 'rgba(56, 189, 248, 0.16)' : 'rgba(255, 255, 255, 0.04)';
      ctx.strokeStyle = active ? 'rgba(56, 189, 248, 0.85)' : 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, 58, boxW, 114, 14);
      ctx.fill();
      ctx.stroke();

      const textX = align === 'left' ? boxX + 24 : boxX + boxW - 24;
      ctx.textAlign = align;
      ctx.fillStyle = active ? '#ffffff' : '#cbd5e1';
      ctx.font = '800 34px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.fillText(name.slice(0, 10), textX, 96);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 20px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.fillText(groupLabel, textX, 142);

      // Remaining ball counter badge on inner edge
      const numX = align === 'left' ? boxX + boxW - 44 : boxX + 44;
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? '#4ade80' : '#f8fafc';
      ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
      ctx.fillText(String(rem), numX, 116);
    };

    if (d.isPractice) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 44px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.fillText('PRO 3D BILLIARDS', w * 0.5, 112);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 22px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.fillText(`${d.p0Name} · 自由练习中 · 剩余 ${d.p0Remaining} 颗目标球`, w * 0.5, 156);
    } else {
      drawPlayerPanel(44, 'left', d.p0Name, d.p0GroupLabel, d.p0Remaining, d.activePlayer === 0);
      drawPlayerPanel(w - 44, 'right', d.p1Name, d.p1GroupLabel, d.p1Remaining, d.activePlayer === 1);

      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
      ctx.font = '900 36px "Segoe UI", Arial, sans-serif';
      ctx.fillText('VS', w * 0.5, 116);
    }

    texture.needsUpdate = true;
  };

  update({
    p0Name: '球手',
    p1Name: 'AI 对手',
    p0GroupLabel: '开放球局',
    p1GroupLabel: '开放球局',
    p0Remaining: 7,
    p1Remaining: 7,
    statusText: 'WORLD TOURNAMENT ARENA',
    modeText: 'PRO 3D BILLIARDS · 8-BALL',
    activePlayer: 0,
    isPractice: false,
  });

  return { texture, update };
}

/**
 * Generates dark architectural wood-plank flooring texture for the surrounding arena.
 */
export function createArenaWoodFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12151e';
  ctx.fillRect(0, 0, size, size);

  const plankH = 64;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const shade = 16 + ((row * 7 + col * 13 + 32) % 10);
      ctx.fillStyle = `rgb(${shade + 5}, ${shade + 2}, ${shade + 7})`;
      ctx.fillRect(x + 1, y + 1, 254, plankH - 2);

      // Subtle wood grain streaks
      ctx.fillStyle = 'rgba(255,255,255,0.022)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(x + 4, y + 6 + g * 9, 246, 2);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 256, plankH);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

/**
 * Generates a fine woven dark-navy tournament stage carpet texture under the table.
 */
export function createCarpetTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111b2d';
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const weave = ((x ^ y) & 3) === 0 ? 7 : -3;
      const n = (Math.random() - 0.5) * 10;
      img.data[i] = Math.max(0, Math.min(255, 17 + weave + n));
      img.data[i + 1] = Math.max(0, Math.min(255, 27 + weave + n));
      img.data[i + 2] = Math.max(0, Math.min(255, 45 + weave + n));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

/**
 * Generates a ribbed dark industrial conveyor-belt texture for the under-table motorized ball return.
 */
export function createConveyorBeltTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#151922';
  ctx.fillRect(0, 0, w, h);

  // Raised rubber cleat ribs
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = '#252c3b';
    ctx.fillRect(x, 4, 6, h - 8);
    ctx.fillStyle = '#0c0f15';
    ctx.fillRect(x + 6, 4, 3, h - 8);
  }
  // Side wear stripes
  ctx.fillStyle = '#38bdf8';
  ctx.globalAlpha = 0.28;
  ctx.fillRect(0, 2, w, 3);
  ctx.fillRect(0, h - 5, w, 3);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 1);
  return tex;
}

/**
 * Builds a high-dynamic-range studio/tournament arena environment map using PMREMGenerator.
 * This creates the signature crisp overhead light-bar reflections on every glossy billiard ball!
 */
export function createArenaEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090e17');

  // Dark arena walls enclosing the room
  const roomGeo = new THREE.BoxGeometry(22, 10, 18);
  const roomMat = new THREE.MeshBasicMaterial({ color: '#0d1522', side: THREE.BackSide });
  envScene.add(new THREE.Mesh(roomGeo, roomMat));

  // Dual overhead tournament LED softbox light panels (crisp reflections on glossy phenolic balls!)
  const softboxMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 4.45, 4.3) });
  const panelGeo = new THREE.PlaneGeometry(4.4, 1.35);

  const panel1 = new THREE.Mesh(panelGeo, softboxMat);
  panel1.position.set(0, 4.2, -0.75);
  panel1.rotation.x = Math.PI / 2;
  envScene.add(panel1);

  const panel2 = new THREE.Mesh(panelGeo, softboxMat);
  panel2.position.set(0, 4.2, 0.75);
  panel2.rotation.x = Math.PI / 2;
  envScene.add(panel2);

  // Warm tungsten club rim strips on far walls for richer metallic & clearcoat depth
  const warmStripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.95, 0.55) });
  const coolStripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.85, 1.45) });

  const wallStrip1 = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.45), warmStripMat);
  wallStrip1.position.set(0, 2.2, -8.5);
  envScene.add(wallStrip1);

  const wallStrip2 = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.45), coolStripMat);
  wallStrip2.position.set(0, 2.2, 8.5);
  wallStrip2.rotation.y = Math.PI;
  envScene.add(wallStrip2);

  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return envRT.texture;
}


/**
 * Generates a crisp high-res equirectangular 😃 smiling face texture for 3D floating spectator avatars.
 * Face is centered at u = 0.5 (which faces +X / or rotated cleanly to face forward).
 */
export function createSmileyFaceTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vibrant golden-yellow emoji base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#fde047');
  grad.addColorStop(0.55, '#facc15');
  grad.addColorStop(1, '#eab308');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Face centered at (cx = w * 0.5, cy = h * 0.5)
  const cx = w * 0.5;
  const cy = h * 0.5;

  // Soft rosy cheeks
  ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - 54, cy + 12, 18, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 54, cy + 12, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright expressive eyes (😃 big joyful oval eyes with white sparkle!)
  ctx.fillStyle = '#1f160c';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sx * 30, cy - 22, 11, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eye catchlight sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + sx * 30 - 3, cy - 28, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f160c';
  }

  // Wide open happy smile (😃 D-shaped grinning mouth with white upper teeth & pink tongue)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - 48, cy + 8);
  ctx.quadraticCurveTo(cx, cy + 14, cx + 48, cy + 8);
  ctx.quadraticCurveTo(cx + 46, cy + 62, cx, cy + 62);
  ctx.quadraticCurveTo(cx - 46, cy + 62, cx - 48, cy + 8);
  ctx.closePath();
  ctx.fillStyle = '#4a170c';
  ctx.fill();
  ctx.clip();

  // Crisp upper white teeth row
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 50, cy + 6, 100, 15);

  // Warm pink tongue at bottom
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 56, 30, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp floating glassmorphic name badge sprite texture for a player or spectator avatar.
 */
export function createSpectatorNameTagTexture(
  name: string,
  role: 'spectator' | 'player0' | 'player1' = 'spectator'
): THREE.CanvasTexture {
  const w = 320;
  const h = 72;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const strokeColor =
    role === 'player0'
      ? 'rgba(250, 204, 21, 0.92)'
      : role === 'player1'
        ? 'rgba(74, 222, 128, 0.92)'
        : 'rgba(56, 189, 248, 0.85)';
  const prefix = role === 'spectator' ? '观战 · ' : '选手 · ';

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(11, 18, 32, 0.84)';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(8, 10, w - 16, h - 20, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 26px "Segoe UI", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${prefix}${name.slice(0, 8)}`, w * 0.5, h * 0.5 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
