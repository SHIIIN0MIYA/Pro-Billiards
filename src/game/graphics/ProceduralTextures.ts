import { drawCollectionCue, drawCollectionFelt } from './CollectionArtwork';
import * as THREE from 'three';
import {
  AvatarEmoji,
  AvatarMood,
  BALL_SPECS,
  CuePatternKind,
  FELT_THEMES,
  FeltPatternKind,
  FeltTheme,
  MatchFormat,
  SNOOKER,
  SNOOKER_BALLS,
  TABLE,
} from '../constants';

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

const snookerBallTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates authentic pure glossy un-numbered Aramith Tournament Snooker ball textures
 * (ivory cue ball, 15 crimson reds, and pure Yellow/Green/Brown/Blue/Pink/Black colors).
 */
export function createSnookerBallTexture(id: number): THREE.CanvasTexture {
  const info = SNOOKER_BALLS[id] ?? SNOOKER_BALLS[1];
  const cacheKey = id === 0 ? 'cue' : info.isRed ? 'red' : `c_${id}`;
  const cached = snookerBallTexCache.get(cacheKey);
  if (cached) return cached;

  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = info.color;
  ctx.fillRect(0, 0, width, height);

  // Subtle phenolic depth gradient so spinning solid balls look lustrous under studio lamps
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (id === 0) {
    grad.addColorStop(0, 'rgba(255,252,244,0.22)');
    grad.addColorStop(0.5, 'rgba(240,234,218,0)');
    grad.addColorStop(1, 'rgba(210,200,180,0.18)');
  } else {
    grad.addColorStop(0, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.24)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (id === 0) {
    // Subtle authentic tournament cue-ball micro-dots for visible spin rotation
    ctx.fillStyle = 'rgba(185, 28, 28, 0.72)';
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      ctx.arc(u * width, height * 0.5, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  snookerBallTexCache.set(cacheKey, tex);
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
export function createFeltTextures(theme: FeltTheme, isSnooker = false): {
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

  // Bespoke high-contrast tournament artwork for the Premium Shop Felt Themes!
  if (palette.pattern) {
    drawPremiumFeltArtwork(ctx, width, height, palette.pattern, isSnooker);
  } else {
    // Classic subtle tournament watermark emblem at center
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
    ctx.fillText(isSnooker ? 'WORLD SNOOKER' : 'CHAMPIONSHIP', 0, -14);
    ctx.font = '500 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText(isSnooker ? 'CRUCIBLE TOURNAMENT SERIES' : 'PRO TOURNAMENT SERIES', 0, 18);
    ctx.restore();
  }

  if (isSnooker) {
    // Official Snooker Baulk Line, D-Zone Semicircle & 6 Colored Spots!
    const toPxX = (wx: number) => ((wx + TABLE.HALF_LENGTH) / TABLE.LENGTH) * width;
    const toPxY = (wz: number) => ((wz + TABLE.HALF_WIDTH) / TABLE.WIDTH) * height;
    const baulkPx = toPxX(SNOOKER.BAULK_X);
    const dRadPx = (SNOOKER.D_RADIUS / TABLE.WIDTH) * height;

    // Baulk line
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(baulkPx, 16);
    ctx.lineTo(baulkPx, height - 16);
    ctx.stroke();

    // Subtle D-zone fill & crisp white semicircle opening toward baulk cushion
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.beginPath();
    ctx.arc(baulkPx, height * 0.5, dRadPx, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(baulkPx, height * 0.5, dRadPx, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();

    // 6 Snooker Color Spot markers (Yellow, Green, Brown, Blue, Pink, Black)
    const spots = [
      SNOOKER.YELLOW_SPOT,
      SNOOKER.GREEN_SPOT,
      SNOOKER.BROWN_SPOT,
      SNOOKER.BLUE_SPOT,
      SNOOKER.PINK_SPOT,
      SNOOKER.BLACK_SPOT,
    ];
    for (const sp of spots) {
      const sx = toPxX(sp.x);
      const sy = toPxY(sp.z);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy);
      ctx.lineTo(sx + 9, sy);
      ctx.moveTo(sx, sy - 9);
      ctx.lineTo(sx, sy + 9);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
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
  }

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
  matchFormat?: MatchFormat;
  matchScores?: [number, number];
  rackNumber?: number;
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
      ctx.fillText('PRO BILLIARDS', w * 0.5, 112);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 22px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.fillText(`${d.p0Name} · 自由练习中 · 剩余 ${d.p0Remaining} 颗目标球`, w * 0.5, 156);
    } else {
      drawPlayerPanel(44, 'left', d.p0Name, d.p0GroupLabel, d.p0Remaining, d.activePlayer === 0);
      drawPlayerPanel(w - 44, 'right', d.p1Name, d.p1GroupLabel, d.p1Remaining, d.activePlayer === 1);

      ctx.textAlign = 'center';
      if (d.matchFormat && d.matchFormat > 1 && d.matchScores) {
        ctx.fillStyle = '#facc15';
        ctx.font = '900 48px "Segoe UI", Arial, sans-serif';
        ctx.fillText(`${d.matchScores[0]}  :  ${d.matchScores[1]}`, w * 0.5, 108);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.9)';
        ctx.font = '700 18px "Segoe UI", "Microsoft YaHei", sans-serif';
        ctx.fillText(`BO${d.matchFormat} · 第 ${d.rackNumber || 1} 局`, w * 0.5, 148);
      } else {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
        ctx.font = '900 36px "Segoe UI", Arial, sans-serif';
        ctx.fillText('VS', w * 0.5, 116);
      }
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


const avatarFaceTextureCache = new Map<string, THREE.CanvasTexture>();

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
): void {
  let rot = -Math.PI / 2;
  const step = Math.PI / spikes;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(rot) * r;
    const y = cy + Math.sin(rot) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    rot += step;
  }
  ctx.closePath();
}

/**
 * Returns a cached high-res equirectangular 3D avatar face texture for any base avatar or dynamic match mood!
 * Face is centered at u = 0.5 (which faces local +X on SphereGeometry).
 */
export function getAvatarFaceTexture(
  baseEmoji: AvatarEmoji = 'smile',
  mood: AvatarMood = 'base'
): THREE.CanvasTexture {
  const key = mood === 'base' ? `base:${baseEmoji}` : `mood:${mood}`;
  const cached = avatarFaceTextureCache.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const cx = w * 0.5;
  const cy = h * 0.5;

  const fillBaseGrad = (top: string, mid: string, bot: string) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, top);
    grad.addColorStop(0.55, mid);
    grad.addColorStop(1, bot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  };

  if (mood === 'charge') {
    // 😤 Intense Power-Charging Face: flushed orange-gold, furrowed brows, clenched eyes & steam puffs!
    fillBaseGrad('#fdba74', '#fb923c', '#ea580c');
    // Furrowed angry/determined brows
    ctx.strokeStyle = '#3b1006';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 38);
    ctx.lineTo(cx - 14, cy - 22);
    ctx.moveTo(cx + 56, cy - 38);
    ctx.lineTo(cx + 14, cy - 22);
    ctx.stroke();

    // Clenched > < focus eyes
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy - 16);
    ctx.lineTo(cx - 22, cy - 6);
    ctx.lineTo(cx - 46, cy + 4);
    ctx.moveTo(cx + 46, cy - 16);
    ctx.lineTo(cx + 22, cy - 6);
    ctx.lineTo(cx + 46, cy + 4);
    ctx.stroke();

    // Determined gritting frown
    ctx.beginPath();
    ctx.arc(cx, cy + 36, 26, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Twin white steam puffs blasting outward from nose/cheeks!
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + sx * 36, cy + 28, 13, 0, Math.PI * 2);
      ctx.arc(cx + sx * 54, cy + 38, 17, 0, Math.PI * 2);
      ctx.arc(cx + sx * 72, cy + 46, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mood === 'happy') {
    // 🤩 Star-Struck Potted Ball Celebration: radiant gold, glowing 5-point star eyes & ecstatic grin!
    fillBaseGrad('#fef08a', '#facc15', '#eab308');
    ctx.fillStyle = 'rgba(249, 115, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx - 58, cy + 16, 18, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 58, cy + 16, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const sx of [-1, 1]) {
      drawStar(ctx, cx + sx * 34, cy - 20, 5, 24, 11);
      ctx.fillStyle = '#ec4899';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      drawStar(ctx, cx + sx * 34, cy - 20, 5, 12, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
    }

    // Wide ecstatic grin
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 52, cy + 10);
    ctx.quadraticCurveTo(cx, cy + 16, cx + 52, cy + 10);
    ctx.quadraticCurveTo(cx + 48, cy + 66, cx, cy + 66);
    ctx.quadraticCurveTo(cx - 48, cy + 66, cx - 52, cy + 10);
    ctx.closePath();
    ctx.fillStyle = '#4a170c';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 54, cy + 8, 108, 15);
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 60, 32, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (mood === 'shock') {
    // 😱 Foul / Scratch Shocked Face: classic blue forehead fade, giant startled eyes & O-mouth!
    fillBaseGrad('#38bdf8', '#93c5fd', '#facc15');
    // Big startled white sclera eyes with tiny pupils
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + sx * 32, cy - 20, 17, 23, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + sx * 32, cy - 18, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
    }
    // Tall shocked O-mouth
    ctx.beginPath();
    ctx.ellipse(cx, cy + 34, 21, 30, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1e1b4b';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Blue forehead sweat drop
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(cx + 62, cy - 48);
    ctx.quadraticCurveTo(cx + 74, cy - 28, cx + 62, cy - 22);
    ctx.quadraticCurveTo(cx + 50, cy - 28, cx + 62, cy - 48);
    ctx.fill();
  } else if (mood === 'win') {
    // 🥳 Victory Party Face: festive top party stripe, confetti dots, happy ^ ^ eyes & celebration horn!
    fillBaseGrad('#fde047', '#facc15', '#eab308');
    // Colorful festive top party-hat band
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#ec4899';
    for (let px = 0; px < w; px += 48) {
      ctx.fillRect(px, 0, 22, 46);
    }
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 44, w, 6);

    // Floating confetti dots around face
    const confetti = [
      [cx - 72, cy - 30, '#38bdf8'],
      [cx + 76, cy - 26, '#ec4899'],
      [cx - 82, cy + 28, '#4ade80'],
      [cx + 84, cy + 32, '#a855f7'],
      [cx - 64, cy + 56, '#f43f5e'],
      [cx + 66, cy + 54, '#38bdf8'],
    ] as const;
    for (const [px, py, col] of confetti) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Happy laughing ^ ^ arc eyes
    ctx.strokeStyle = '#291709';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + sx * 32, cy - 12, 16, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    // Cheerful party smile + little party blower!
    ctx.beginPath();
    ctx.arc(cx - 4, cy + 22, 24, 0.1 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.roundRect(cx + 8, cy + 26, 48, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx + 58, cy + 32, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (baseEmoji === 'cool') {
    // 😎 Cool Sunglasses Boss
    fillBaseGrad('#fde047', '#facc15', '#eab308');
    // Glossy black aviator shades
    ctx.fillStyle = '#090d16';
    ctx.fillRect(cx - 86, cy - 30, 172, 9); // temple bridge bar
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(cx + (sx < 0 ? -68 : 8), cy - 34, 60, 36, [8, 8, 18, 18]);
      ctx.fill();
      // Diagonal cyan-white lens specular sheen
      ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.beginPath();
      ctx.moveTo(cx + (sx < 0 ? -56 : 20), cy - 30);
      ctx.lineTo(cx + (sx < 0 ? -42 : 34), cy - 30);
      ctx.lineTo(cx + (sx < 0 ? -54 : 22), cy - 2);
      ctx.lineTo(cx + (sx < 0 ? -64 : 12), cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#090d16';
    }
    // Confident crooked smirk
    ctx.strokeStyle = '#2a1808';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy + 32);
    ctx.quadraticCurveTo(cx + 6, cy + 44, cx + 38, cy + 22);
    ctx.stroke();
  } else if (baseEmoji === 'devil') {
    // 😈 Cheeky Purple Imp
    fillBaseGrad('#c084fc', '#9333ea', '#581c87');
    // Twin dark-violet devil horns near crown
    ctx.fillStyle = '#3b0764';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * 24, cy - 64);
      ctx.quadraticCurveTo(cx + sx * 56, cy - 104, cx + sx * 44, cy - 52);
      ctx.closePath();
      ctx.fill();
    }
    // Slanted mischievous brows + glowing yellow-white eyes
    ctx.strokeStyle = '#1e0633';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 52, cy - 34);
    ctx.lineTo(cx - 14, cy - 18);
    ctx.moveTo(cx + 52, cy - 34);
    ctx.lineTo(cx + 14, cy - 18);
    ctx.stroke();

    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(cx + sx * 30, cy - 12, 12, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e0633';
      ctx.beginPath();
      ctx.arc(cx + sx * 30, cy - 11, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cheeky fanged grin
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy + 18);
    ctx.quadraticCurveTo(cx, cy + 52, cx + 42, cy + 18);
    ctx.strokeStyle = '#1e0633';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * 24, cy + 28);
      ctx.lineTo(cx + sx * 16, cy + 42);
      ctx.lineTo(cx + sx * 10, cy + 30);
      ctx.closePath();
      ctx.fill();
    }
  } else if (baseEmoji === 'cowboy') {
    // 🤠 Cowboy Hat Player
    fillBaseGrad('#fde047', '#facc15', '#eab308');
    // Leather cowboy hat crown & stitched band around top
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 0, w, 64);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(0, 52, w, 14);
    // Gold sheriff buckle centered on hat band
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - 14, 53, 28, 12);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(cx - 8, 56, 16, 6);

    // Friendly joyful eyes
    ctx.fillStyle = '#1f160c';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + sx * 30, cy - 10, 10, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + sx * 30 - 3, cy - 15, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f160c';
    }
    // Wide warm grin
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 44, cy + 16);
    ctx.quadraticCurveTo(cx, cy + 22, cx + 44, cy + 16);
    ctx.quadraticCurveTo(cx + 40, cy + 62, cx, cy + 62);
    ctx.quadraticCurveTo(cx - 40, cy + 62, cx - 44, cy + 16);
    ctx.closePath();
    ctx.fillStyle = '#4a170c';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 46, cy + 14, 92, 14);
    ctx.restore();
  } else if (baseEmoji === 'robot') {
    // 🤖 Cyber Mecha AI Bot
    fillBaseGrad('#e2e8f0', '#94a3b8', '#475569');
    // Metallic panel seam lines & crown core
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 42, w, 172);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 0, w, 24);

    // Dark glass visor housing
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(cx - 70, cy - 38, 140, 44, 14);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Twin glowing cyan digital eyes inside visor
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(cx + sx * 32, cy - 16, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(cx + sx * 32 - 3, cy - 19, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Segmented LED grille mouth
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(cx - 46, cy + 20, 92, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    for (let gx = -34; gx <= 34; gx += 17) {
      ctx.fillRect(cx + gx - 4, cy + 25, 8, 14);
    }
  } else if (baseEmoji === 'cat') {
    // 🐱 Cute Orange Tabby Cat
    fillBaseGrad('#fde68a', '#fbbf24', '#f59e0b');
    // Forehead orange tabby tiger stripes
    ctx.fillStyle = '#d97706';
    ctx.fillRect(cx - 6, 44, 12, 34);
    ctx.fillRect(cx - 26, 48, 10, 26);
    ctx.fillRect(cx + 16, 48, 10, 26);

    // Cute bright cat eyes
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#1f160c';
      ctx.beginPath();
      ctx.ellipse(cx + sx * 32, cy - 16, 11, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + sx * 32 - 3, cy - 22, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pink triangle nose
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 6);
    ctx.lineTo(cx + 10, cy + 6);
    ctx.lineTo(cx, cy + 17);
    ctx.closePath();
    ctx.fill();

    // Cute :3 cat mouth
    ctx.strokeStyle = '#3b1c08';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx - 13, cy + 24, 13, 0, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 13, cy + 24, 13, Math.PI * 0.15, Math.PI);
    ctx.stroke();

    // 3 sleek whiskers on each cheek
    ctx.lineWidth = 4;
    for (const sx of [-1, 1]) {
      for (const wy of [-2, 12, 26]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * 48, cy + wy);
        ctx.lineTo(cx + sx * 86, cy + wy + (wy - 12) * 0.25);
        ctx.stroke();
      }
    }
  } else {
    // 😃 Classic Joyful Smiley (Default)
    fillBaseGrad('#fde047', '#facc15', '#eab308');
    ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - 54, cy + 12, 18, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 54, cy + 12, 18, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1f160c';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + sx * 30, cy - 22, 11, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + sx * 30 - 3, cy - 28, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f160c';
    }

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
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 50, cy + 6, 100, 15);
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 56, 30, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  avatarFaceTextureCache.set(key, tex);
  return tex;
}

/**
 * Generates a crisp high-res equirectangular 😃 smiling face texture (default alias).
 */
export function createSmileyFaceTexture(): THREE.CanvasTexture {
  return getAvatarFaceTexture('smile', 'base');
}

/**
 * Generates a crisp floating glassmorphic name badge sprite texture for a player or spectator avatar.
 */
export function createSpectatorNameTagTexture(
  name: string,
  role: 'spectator' | 'player0' | 'player1' = 'spectator',
  customHaloHex?: string
): THREE.CanvasTexture {
  const w = 320;
  const h = 72;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const strokeColor =
    customHaloHex ||
    (role === 'player0'
      ? 'rgba(250, 204, 21, 0.92)'
      : role === 'player1'
        ? 'rgba(74, 222, 128, 0.92)'
        : 'rgba(56, 189, 248, 0.85)');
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

/**
 * Deterministic seeded PRNG for consistent procedural felt & cue artwork.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawPremiumFeltArtwork(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pattern: FeltPatternKind,
  isSnooker: boolean
): void {
  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.save();

  if (pattern === 'sakura-zen') {
    // Soft golden Japanese double frame + corner lattice
    ctx.strokeStyle = 'rgba(253, 224, 171, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(58, 52, w - 116, h - 104);
    ctx.strokeStyle = 'rgba(251, 207, 232, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(72, 66, w - 144, h - 132);

    // Subtle flowing gold-silk wind ribbons across table
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.12)';
    ctx.lineWidth = 4;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(80, cy + k * 210);
      ctx.bezierCurveTo(w * 0.34, cy + k * 140 - 95, w * 0.66, cy + k * 140 + 95, w - 80, cy + k * 210);
      ctx.stroke();
    }

    // Center 5-petal sakura crest medallion
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(253, 224, 171, 0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 152, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 134, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p * Math.PI * 2) / 5 - Math.PI / 2);
      ctx.fillStyle = 'rgba(249, 168, 212, 0.18)';
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(38, -42, 46, -104, 8, -118);
      ctx.lineTo(0, -102);
      ctx.lineTo(-8, -118);
      ctx.bezierCurveTo(-46, -104, -38, -42, 0, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Scattered drifting sakura petals near outer rails & corners (never distracting center aim!)
    const rand = mulberry32(202604);
    for (let i = 0; i < 42; i++) {
      const px = 85 + rand() * (w - 170);
      const py = 75 + rand() * (h - 150);
      if (Math.hypot(px - cx, py - cy) < 230) continue;
      const rot = rand() * Math.PI * 2;
      const sc = 0.7 + rand() * 0.9;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 215, 170, 0.18)' : 'rgba(251, 207, 232, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(10, -10, 18, -6, 15, 4);
      ctx.bezierCurveTo(10, 10, 3, 8, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  } else if (pattern === 'ocean-wave') {
    // Seigaiha (青海波) scalloped wave frieze along top & bottom cushion margins
    const drawWaveBand = (bandY: number, dir: number) => {
      const r = 46;
      for (let row = 0; row < 2; row++) {
        const y = bandY + dir * row * 24;
        const offsetX = row % 2 === 0 ? 0 : r;
        for (let x = -r; x <= w + r; x += r * 2) {
          for (let ring = 1; ring <= 3; ring++) {
            ctx.strokeStyle =
              ring === 3 ? 'rgba(125, 211, 252, 0.22)' : 'rgba(165, 243, 252, 0.13)';
            ctx.lineWidth = ring === 3 ? 2.2 : 1.3;
            ctx.beginPath();
            ctx.arc(x + offsetX, y, (r * ring) / 3, dir > 0 ? 0 : Math.PI, dir > 0 ? Math.PI : Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    };
    drawWaveBand(42, 1);
    drawWaveBand(h - 42, -1);

    // Sleek cyan-gold double inlay border
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(56, 56, w - 112, h - 112);

    // Ornate 8-point Gilded Nautical Compass Rose at center!
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 165, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 146, 0, Math.PI * 2);
    ctx.stroke();

    // Degree tick marks
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      const inner = deg % 45 === 0 ? 128 : 138;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = deg % 45 === 0 ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
      ctx.lineTo(Math.cos(rad) * 146, Math.sin(rad) * 146);
      ctx.stroke();
    }

    // 8 compass spikes
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      const len = i % 2 === 0 ? 132 : 88;
      const halfW = i % 2 === 0 ? 18 : 12;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.22)' : 'rgba(103, 232, 249, 0.18)';
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(halfW, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.12)';
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(-halfW, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  } else if (pattern === 'starlight-cosmos') {
    // Deep galaxy nebula soft radial clouds
    const neb1 = ctx.createRadialGradient(w * 0.28, h * 0.32, 20, w * 0.28, h * 0.32, 420);
    neb1.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
    neb1.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, w, h);

    const neb2 = ctx.createRadialGradient(w * 0.74, h * 0.68, 20, w * 0.74, h * 0.68, 440);
    neb2.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
    neb2.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, w, h);

    // Fine gilded celestial frame
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(56, 52, w - 112, h - 104);

    // Seeded starfield + crisp constellation geometry
    const rand = mulberry32(990817);
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 140; i++) {
      const sx = 72 + rand() * (w - 144);
      const sy = 68 + rand() * (h - 136);
      const r = 1 + rand() * 2.5;
      ctx.fillStyle =
        i % 5 === 0
          ? 'rgba(254, 240, 138, 0.48)'
          : i % 3 === 0
            ? 'rgba(186, 230, 253, 0.42)'
            : 'rgba(255, 255, 255, 0.32)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      if (i < 26) pts.push({ x: sx, y: sy });
    }
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.14)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = Math.hypot(pts[i].x - pts[i + 1].x, pts[i].y - pts[i + 1].y);
      if (d < 340) {
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
        ctx.stroke();
      }
    }

    // Golden Celestial Astrolabe & Elliptical Orbits at Center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.26)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 162, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.22)';
    for (let a = 0; a < 3; a++) {
      ctx.save();
      ctx.rotate((a * Math.PI) / 3);
      ctx.beginPath();
      ctx.ellipse(0, 0, 235, 86, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // 12 Zodiac radial spokes
    for (let k = 0; k < 12; k++) {
      const ang = (k * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 128, Math.sin(ang) * 128);
      ctx.lineTo(Math.cos(ang) * 162, Math.sin(ang) * 162);
      ctx.stroke();
    }
    ctx.restore();
  } else if (pattern === 'obsidian-dragon') {
    // Luxurious Imperial Black & Gold Championship Table!
    // Subtle dark-gold diagonal silk diamond lattice across entire cloth
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.055)';
    ctx.lineWidth = 1.2;
    const step = 96;
    for (let x = -h; x < w + h; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + h, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Ornate double gilded championship frame + corner filigree brackets
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
    ctx.lineWidth = 4;
    ctx.strokeRect(52, 48, w - 104, h - 96);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.20)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(68, 64, w - 136, h - 128);

    // Corner imperial L-ornaments
    const corners: Array<[number, number, number, number]> = [
      [82, 78, 1, 1],
      [w - 82, 78, -1, 1],
      [82, h - 78, 1, -1],
      [w - 82, h - 78, -1, -1],
    ];
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
    ctx.lineWidth = 3.5;
    for (const [bx, by, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(bx, by + sy * 62);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + sx * 62, by);
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(bx + (sx > 0 ? 10 : -26), by + (sy > 0 ? 10 : -26), 16, 16);
      ctx.stroke();
    }

    // Center Imperial Gold Dragon Sunburst Medallion
    ctx.save();
    ctx.translate(cx, cy);
    // Radiant gold halo rays
    for (let i = 0; i < 24; i++) {
      const ang = (i * Math.PI) / 12;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.22)' : 'rgba(250, 204, 21, 0.11)';
      ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 136, Math.sin(ang) * 136);
      ctx.lineTo(Math.cos(ang) * (i % 2 === 0 ? 186 : 164), Math.sin(ang) * (i % 2 === 0 ? 186 : 164));
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 134, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();

    // Stylized Twin Gold Dragon S-curves cradling the center emblem
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(16, -92);
      ctx.bezierCurveTo(96, -84, 108, -8, 62, 48);
      ctx.bezierCurveTo(32, 84, 78, 102, 102, 74);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.26)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(22, -78);
      ctx.bezierCurveTo(82, -68, 92, -10, 52, 38);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
    ctx.font = '900 30px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isSnooker ? 'IMPERIAL SNOOKER' : 'IMPERIAL DRAGON', 0, -10);
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('BLACK GOLD EDITION', 0, 22);
    ctx.restore();
  } else {
    drawCollectionFelt(ctx, pattern, w, h);
  }

  ctx.restore();
}

const cuePatternTexCache = new Map<CuePatternKind, THREE.CanvasTexture>();

/**
 * Generates bespoke high-detail procedural wraparound textures for the Premium Shop Cue Skins!
 */
export function createCuePatternTexture(pattern: CuePatternKind): THREE.CanvasTexture {
  const cached = cuePatternTexCache.get(pattern);
  if (cached) return cached;

  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  let repeats = 2;
  if (pattern === 'frost-dragon') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#072f4a');
    grad.addColorStop(0.5, '#0ea5e9');
    grad.addColorStop(1, '#083344');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Layered crystalline ice-dragon scales + frost veins
    const r = 34;
    for (let row = 0; row <= h / 24 + 2; row++) {
      const y = row * 24;
      const ox = row % 2 === 0 ? 0 : r;
      for (let x = -r; x <= w + r; x += r * 2) {
        const g = ctx.createRadialGradient(x + ox, y - 6, 4, x + ox, y, r);
        g.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
        g.addColorStop(0.55, 'rgba(56, 189, 248, 0.38)');
        g.addColorStop(1, 'rgba(7, 89, 133, 0.78)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + ox, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  } else if (pattern === 'magma-ember') {
    ctx.fillStyle = '#140908';
    ctx.fillRect(0, 0, w, h);

    // Cracked obsidian rock slabs with blazing glowing magma fissures!
    const rand = mulberry32(440911);
    for (let i = 0; i < 36; i++) {
      const x1 = rand() * w;
      const y1 = rand() * h;
      const len = 80 + rand() * 180;
      const ang = rand() * Math.PI * 2;
      const mx = x1 + Math.cos(ang + 0.35) * len * 0.5;
      const my = y1 + Math.sin(ang + 0.35) * len * 0.5;
      const x2 = x1 + Math.cos(ang) * len;
      const y2 = y1 + Math.sin(ang) * len;

      // Outer crimson heat halo
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.58)';
      ctx.lineWidth = 10 + rand() * 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.stroke();

      // Inner molten bright orange-yellow lava core
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.stroke();
    }
    // Glowing ember sparks
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#fb923c' : '#fef08a';
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 1.5 + rand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'nebula-aurora') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0f0728');
    grad.addColorStop(0.32, '#4c1d95');
    grad.addColorStop(0.65, '#0e7490');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sweeping aurora ribbons
    const colors = ['rgba(232, 121, 249, 0.52)', 'rgba(56, 189, 248, 0.55)', 'rgba(52, 211, 153, 0.45)'];
    for (let r = 0; r < 9; r++) {
      ctx.strokeStyle = colors[r % colors.length];
      ctx.lineWidth = 22 + (r % 3) * 14;
      ctx.beginPath();
      const baseY = (r / 9) * h;
      ctx.moveTo(0, baseY);
      ctx.bezierCurveTo(w * 0.33, baseY - 90, w * 0.66, baseY + 90, w, baseY);
      ctx.stroke();
    }

    // Sparkling stardust
    const rand = mulberry32(771204);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 4 === 0 ? '#fef08a' : '#ffffff';
      ctx.globalAlpha = 0.45 + rand() * 0.55;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 0.8 + rand() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'imperial-jade') {
    // 'imperial-jade': translucent emerald-jade marble veining + 24K gold filigree bands!
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#043927');
    grad.addColorStop(0.45, '#059669');
    grad.addColorStop(0.75, '#10b981');
    grad.addColorStop(1, '#064e3b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Jade mineral veining
    const rand = mulberry32(886622);
    for (let i = 0; i < 28; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(167, 243, 208, 0.34)' : 'rgba(6, 78, 59, 0.45)';
      ctx.lineWidth = 5 + rand() * 12;
      ctx.beginPath();
      const y = rand() * h;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + (rand() - 0.5) * 120, w * 0.7, y + (rand() - 0.5) * 120, w, y + (rand() - 0.5) * 60);
      ctx.stroke();
    }
    // 24K Gold filigree inlay bands & imperial diamond medallions
    for (let y = 64; y < h; y += 128) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.88)';
      ctx.fillRect(0, y - 4, w, 8);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.7)';
      ctx.fillRect(0, y - 1, w, 2);
      for (let x = 32; x < w; x += 64) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(x, y - 18);
        ctx.lineTo(x + 14, y);
        ctx.lineTo(x, y + 18);
        ctx.lineTo(x - 14, y);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else {
    drawCollectionCue(ctx, pattern);
    repeats = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeats, repeats);
  tex.needsUpdate = true;
  cuePatternTexCache.set(pattern, tex);
  return tex;
}
