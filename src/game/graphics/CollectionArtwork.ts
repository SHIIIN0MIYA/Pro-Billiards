// Artwork coordinates are independent of the texture and the website preview resolutions.
type Canvas = CanvasRenderingContext2D;

function corners(ctx: Canvas, draw: () => void): void {
  for (const x of [0, 1024]) {
    for (const y of [0, 512]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(x ? -1 : 1, y ? -1 : 1);
      draw();
      ctx.restore();
    }
  }
}

function bambooSprig(ctx: Canvas, x: number, y: number, angle: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.lineWidth = 1.3;
  ctx.stroke(new Path2D('M0 0 Q38 -13 87 -8 M27 -6 Q42 1 53 14 M46 -9 L65 -22'));
  const leaf = new Path2D('M0 0 Q12 -9 42 3 Q17 1 0 0');
  for (const [lx, ly, tilt] of [[15, -4, -0.72], [27, -6, 0.8], [52, 13, 0.5], [52, 13, 1.1],
    [64, -22, -0.66], [64, -22, -0.15], [68, -9, 0.53], [82, -8, 0.12]]) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(tilt);
    ctx.fill(leaf);
    ctx.restore();
  }
  ctx.restore();
}

function mistBamboo(ctx: Canvas): void {
  // Pale distant ridges above successive dark washes of ink.
  for (let layer = 0; layer < 4; layer++) {
    const base = 401 + layer * 28;
    const wash = ctx.createLinearGradient(0, base - 60, 0, base + 25);
    wash.addColorStop(0, layer < 2 ? '#d0ffdd3d' : '#002f2bc0');
    wash.addColorStop(1, '#7bc0a100');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.moveTo(0, 512);
    for (let x = 0; x <= 1024; x += 3) {
      const phase = x + 97 * layer;
      const ridge = 24 * Math.sin(phase / 55) + 13 * Math.cos(phase / 19) + 4 * Math.sin(phase / 5);
      ctx.lineTo(x, base + ridge + 2 * Math.cos(x * 2.5));
    }
    ctx.lineTo(1024, 512);
    ctx.fill();
  }
  ctx.fillStyle = '#f0de9c59';
  ctx.beginPath();
  ctx.arc(746, 343, 22, 0, Math.PI * 2);
  ctx.fill();
  corners(ctx, () => {
    ctx.rotate(-0.36);
    for (const [x, y, size] of [[-15, 0, 1], [29, -18, 0.66]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size, size);
      for (let joint = 0; joint < 4; joint++) {
        const top = joint * 68;
        ctx.fillStyle = '#032d29aa';
        ctx.fillRect(0, top, 9, 66);
        ctx.fillStyle = '#b2f8c55c';
        ctx.fillRect(1, top, 1.4, 65);
        ctx.fillRect(-1, top + 64, 11, 2);
        ctx.fillStyle = ctx.strokeStyle = joint % 2 ? '#c0f7b881' : '#022d2bd9';
        bambooSprig(ctx, 5, top + 64, -0.22 + joint * 0.22, 1.1 - joint * 0.16);
      }
      ctx.restore();
    }
  });
}

function checks(ctx: Canvas, x: number, y: number, columns: number, rows: number, side: number): void {
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#121822' : '#f7faff';
      ctx.fillRect(x + col * side, y + row * side, side, side);
    }
  }
}

function apexCircuit(ctx: Canvas): void {
  corners(ctx, () => {
    ctx.fillStyle = '#f12d3acc';
    ctx.fill(new Path2D('M8 180 V54 L54 8 H448 L428 27 H64 L27 64 V161 Z'));
    ctx.strokeStyle = '#fafafa9e';
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D('M33 196 V69 L69 33 H422'));
    ctx.transform(1, 0, -0.55, 1, 0, 0);
    ctx.globalAlpha = 0.8;
    checks(ctx, 101, 9, 13, 2, 9);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = '#f7f7f7';
      ctx.fillRect(265 + i * 28, 9, 12, 18);
    }
  });
  ctx.translate(512, 256);
  for (let i = 0; i <= 60; i++) {
    ctx.save();
    ctx.rotate((i / 60 - 0.5) * Math.PI * 1.45);
    ctx.fillStyle = i > 47 ? '#ff4b5b66' : '#eff6ff30';
    ctx.fillRect(-1.4, -102, 2.8, i % 5 === 0 ? 17 : 6);
    ctx.restore();
  }
  ctx.fillStyle = '#ffffff18';
  ctx.fill(new Path2D('M-58 18 L-32 -18 H-8 L-34 18 Z M-26 18 L0 -18 H59 L33 18 Z'));
}

function butterfly(ctx: Canvas, x: number, y: number, size: number, tilt: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(tilt);
  const wing = new Path2D('M0 0 C9 -22 35 -34 42 -32 Q47 -7 22 3 C45 21 14 43 2 13 Z');
  const veins = new Path2D('M1 6 Q15 -8 42 -32 M2 6 Q16 -1 29 -1 M6 8 Q21 9 26 19 M6 9 L15 29');
  const glaze = ctx.createLinearGradient(0, -31, 0, 30);
  glaze.addColorStop(0, '#60faff');
  glaze.addColorStop(0.45, '#655cf5');
  glaze.addColorStop(1, '#f199ff');
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = glaze;
    ctx.fill(wing);
    ctx.strokeStyle = '#edceff';
    ctx.lineWidth = 1.3;
    ctx.stroke(wing);
    ctx.strokeStyle = '#251563a6';
    ctx.stroke(veins);
    ctx.stroke(new Path2D('M0 3 Q2 -14 12 -19'));
    ctx.fillStyle = '#fff8fa';
    for (const [px, py] of [[36, -22], [34, -15], [31, -10], [21, 21], [16, 24]]) {
      ctx.beginPath();
      ctx.arc(px, py, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle = '#24114b';
  ctx.beginPath();
  ctx.ellipse(0, 6, 2, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function lunarButterfly(ctx: Canvas): void {
  const dusk = ctx.createLinearGradient(0, 0, 1024, 512);
  dusk.addColorStop(0, '#006dc966');
  dusk.addColorStop(0.55, '#544af208');
  dusk.addColorStop(1, '#b029c654');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, 1024, 512);
  corners(ctx, () => {
    ctx.strokeStyle = '#dc9aff7a';
    ctx.lineWidth = 1.6;
    ctx.stroke(new Path2D('M25 245 C4 126 83 174 43 78 Q151 28 184 59 T369 14 M23 211 Q87 142 54 105 M98 55 Q186 19 244 48'));
    ctx.fillStyle = '#dcb3ff66';
    for (let i = 0; i < 44; i++) {
      ctx.beginPath();
      ctx.arc(26 + (i * 67) % 294, 17 + (i * 47) % 69, i % 4 ? 1 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.82;
    ctx.shadowColor = '#c762ff';
    ctx.shadowBlur = 13;
    butterfly(ctx, 102, 84, 0.98, -0.38);
    butterfly(ctx, 218, 37, 0.43, 0.48);
    butterfly(ctx, 43, 161, 0.39, -0.63);
  });
}

function feather(ctx: Canvas, length: number, width: number): void {
  ctx.save();
  ctx.scale(length / 100, width / 30);
  ctx.fillStyle = '#fff9dfbf';
  ctx.strokeStyle = '#efba55';
  ctx.lineWidth = 1.3;
  const plume = new Path2D('M0 0 Q26 -26 100 -14 Q80 3 50 6 L56 1 L43 7 Q12 12 0 0 Z');
  ctx.fill(plume);
  ctx.stroke(plume);
  ctx.stroke(new Path2D('M-5 1 Q53 -3 96 -13 M35 -3 L48 -14 M58 -6 L70 1'));
  ctx.restore();
}

function skyChapel(ctx: Canvas): void {
  corners(ctx, () => {
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#ffe09a';
    ctx.lineWidth = 2.5;
    ctx.stroke(new Path2D('M14 223 V95 L95 14 H458 M21 211 V105 L105 21 H424'));
    ctx.translate(62, 61);
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(0.11 + i * 0.175);
      feather(ctx, 195 - i * 15, 31 - i);
      ctx.restore();
    }
  });
  ctx.translate(512, 256);
  ctx.strokeStyle = '#ffe1a745';
  ctx.fillStyle = '#d7edff0d';
  ctx.lineWidth = 1.7;
  for (const r of [35, 102, 110]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const pane = new Path2D('M0 -12 Q-37 -61 0 -102 Q37 -61 0 -12 M-6 -109 L0 -122 L6 -109');
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fill(pane);
    ctx.stroke(pane);
  }
}

function oval(ctx: Canvas, x: number, y: number, rx: number, ry: number, color: string, angle = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function pawPrint(ctx: Canvas, x: number, y: number, angle: number, scale: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  oval(ctx, 0, 3, 7, 5.5, color);
  for (const side of [-1, 1]) {
    oval(ctx, 3.5 * side, -5.8, 2.6, 3.8, color, side * 0.15);
    oval(ctx, 9 * side, -1.5, 2.3, 3.2, color, side * 0.55);
  }
  ctx.restore();
}

function pandaFace(ctx: Canvas, mood: number): void {
  const black = '#152d32';
  for (const side of [-1, 1]) oval(ctx, side * 30, -22, 13, 13, black);
  oval(ctx, 0, 0, 42, 34, '#fffae5');
  for (const side of [-1, 1]) {
    const x = side * 18;
    oval(ctx, x, -1, 10, 13, black, side * -0.64);
    oval(ctx, x * 1.48, 11, 6, 3, '#f6ad9d');
    if (mood === 1 || (mood === 2 && side === 1)) {
      ctx.strokeStyle = '#fffcea';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, 2, 5, Math.PI, Math.PI * 2);
      ctx.stroke();
    } else {
      oval(ctx, x - 2, -4, 3.4, 3.4, 'white');
      oval(ctx, x + 2, 0, 1.2, 1.2, 'white');
    }
  }
  oval(ctx, 0, 7, 4.6, 3, black);
  if (mood === 3) {
    oval(ctx, 0, 16, 3.5, 4, black);
  } else {
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = black;
    ctx.stroke(new Path2D('M-8 13 Q-4 18 0 12 Q4 18 8 13 M0 8 V12'));
  }
}

function pandaCourt(ctx: Canvas): void {
  corners(ctx, () => {
    ctx.fillStyle = ctx.strokeStyle = '#c3ffb978';
    bambooSprig(ctx, 20, 64, 1.32, 1.06);
    bambooSprig(ctx, 227, 8, 0.25, 0.7);
    for (let step = 0; step < 4; step++) {
      pawPrint(ctx, 305 + step * 39, 37 + (step % 2) * 15, 1.45, 0.81, '#143f3d70');
    }
    ctx.translate(70, 60);
    ctx.rotate(0.3);
    ctx.fillStyle = '#eed38a';
    ctx.fill(new Path2D('M0 -25 Q29 16 0 15 Q-28 15 0 -25'));
    ctx.fillStyle = '#78c77c';
    ctx.fill(new Path2D('M-16 -9 Q-13 20 11 13 Z M15 -5 Q18 18 -9 14 Z'));
  });
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(i % 2 ? 876 : 148, i < 2 ? 19 : 493);
    ctx.rotate((i < 2 ? Math.PI : 0) + (i % 2 ? -0.19 : 0.19));
    ctx.globalAlpha = 0.83;
    pandaFace(ctx, i);
    for (const side of [-1, 1]) oval(ctx, side * 39, 14, 11, 10, '#132e30');
    ctx.restore();
  }
}

function mapleLeaf(ctx: Canvas, x: number, y: number, angle: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.fill(new Path2D('M0 -26 L5 -14 L10 -17 L7 -4 L21 -13 L19 -6 L27 -6 L15 5 L22 9 L8 11 L11 17 L0 13 L-11 17 L-8 11 L-22 9 L-15 5 L-27 -6 L-19 -6 L-21 -13 L-7 -4 L-10 -17 L-5 -14 Z'));
  ctx.strokeStyle = '#60291c88';
  ctx.lineWidth = 1.3;
  ctx.stroke(new Path2D('M0 14 V-18 M-17 -7 L0 7 L17 -7 M-13 8 L0 10 L13 8'));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D('M0 12 Q0 22 -4 28'));
  ctx.restore();
}

function mapleGarden(ctx: Canvas): void {
  ctx.strokeStyle = '#ffcd798a';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(22, 22, 980, 468);
  ctx.strokeStyle = '#f8c57549';
  ctx.stroke(new Path2D('M0 402 L114 336 L178 363 L263 319 L336 363 L397 340 L540 417 L677 371 L716 391 L856 303 L920 340 L1024 307 M0 436 L190 373 L285 413 L342 390 L415 430 L528 391 L618 427 L746 360 L771 367 L844 337 L1024 408'));
  oval(ctx, 709, 325, 26, 26, '#ffd28233');
  corners(ctx, () => {
    ctx.strokeStyle = '#421529';
    ctx.lineWidth = 6;
    ctx.stroke(new Path2D('M0 121 Q63 60 138 58 L225 10 M70 78 L49 166 M132 59 L177 94'));
    const colors = ['#f6b647', '#ff7132', '#cb262c', '#ff9941'];
    for (const [i, [x, y]] of [[48, 73], [84, 53], [61, 116], [98, 94], [128, 47], [171, 82],
      [181, 40], [225, 28], [47, 169], [273, 85], [340, 39], [111, 160]].entries()) {
      const scale = i < 7 ? 0.93 : 0.58;
      mapleLeaf(ctx, x, y, i * 1.18, scale, colors[i % 4]);
    }
  });
}

function hazardBand(ctx: Canvas, width: number, height: number): void {
  ctx.save();
  ctx.fillStyle = '#192329';
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  ctx.fillStyle = '#f2bf34';
  ctx.transform(1, 0, -0.65, 1, 0, 0);
  for (let x = 0; x < width + height; x += height * 1.6) ctx.fillRect(x, 0, height * 0.8, height);
  ctx.restore();
}

function zoneZero(ctx: Canvas): void {
  corners(ctx, () => {
    ctx.save();
    ctx.translate(98, 13);
    hazardBand(ctx, 248, 16);
    ctx.restore();
    ctx.save();
    ctx.translate(29, 84);
    ctx.rotate(Math.PI / 2);
    hazardBand(ctx, 96, 16);
    ctx.restore();
    ctx.strokeStyle = '#a1b5a692';
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D('M14 204 L14 223 L26 236 M39 151 V68 L68 39 H202 L222 54 H330 L349 35 H437'));
    ctx.fillStyle = '#aeff58';
    ctx.fillRect(222, 46, 99, 3);
    for (let x = 77; x < 430; x += 89) {
      oval(ctx, x, 20, 5, 5, '#1a2428');
      oval(ctx, x, 19, 3, 3, '#92a293');
    }
    ctx.fillStyle = '#13221a98';
    for (let i = 0; i < 95; i++) {
      ctx.fillRect(96 + (i * 71) % 250, 13 + (i * 47) % 16, 2 + i % 7, 1.3);
    }
  });
  ctx.translate(512, 256);
  ctx.fillStyle = '#d1f5aa26';
  ctx.font = '900 128px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('00', 0, 43);
  ctx.strokeStyle = '#a7ff484f';
  ctx.lineWidth = 4;
  ctx.stroke(new Path2D('M-60 -71 H-102 V-30 M60 -71 H102 V-30 M-60 71 H-102 V30 M60 71 H102 V30'));
}

function pharaohTemple(ctx: Canvas): void {
  const gold = '#f9cd69';
  const glyphs = [
    new Path2D('M0 9 V-3 M-6 -2 H6 M0 -3 C-13 -13 13 -13 0 -3'),
    new Path2D('M-8 6 Q0 -10 8 6 Z M0 5 V-8'),
    new Path2D('M-7 -6 L0 -2 L7 -6 M-7 0 L0 4 L7 0 M-7 6 L0 10 L7 6'),
    new Path2D('M-7 6 L-2 -6 H5 L9 -2 H4 L1 5 L5 9 M-9 7 H2'),
  ];
  corners(ctx, () => {
    ctx.strokeStyle = '#f9cd69bd';
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D('M15 226 V76 L76 15 H455 M45 226 V90 L90 45 H455'));
    for (let i = 0; i < 18; i++) {
      ctx.save();
      if (i < 13) ctx.translate(104 + 27 * i, 30);
      else ctx.translate(30, 106 + (i - 13) * 26);
      ctx.stroke(glyphs[i % glyphs.length]);
      ctx.restore();
    }
    ctx.fillStyle = gold;
    ctx.fill(new Path2D('M41 63 L63 41 L81 59 L59 81 Z'));
    ctx.fillStyle = '#28c5bd';
    ctx.fill(new Path2D('M49 63 L63 49 L73 59 L59 73 Z'));
  });
  ctx.translate(512, 256);
  ctx.globalAlpha = 0.32;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.stroke(new Path2D('M77 -9 Q168 -30 246 -84 Q212 27 83 30 Z'));
    for (let i = 0; i < 12; i++) {
      const x = 83 + i * 9;
      const y = -6 - i * 2.9;
      ctx.fillStyle = i % 2 ? gold : '#64f4ef';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 7, y - 2);
      ctx.lineTo(x + 33, 24 - i * i * 0.49);
      ctx.lineTo(x + 24, 26 - i * i * 0.49);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.lineWidth = 5;
  ctx.stroke(new Path2D('M-69 -22 Q-13 -56 62 -29 M-64 4 Q-19 -34 60 0 Q9 41 -64 4 M-21 20 L-17 57 L-10 22 M4 20 C55 27 55 71 31 55 Q23 48 35 45'));
  oval(ctx, 0, 3, 16, 16, gold);
  oval(ctx, 0, 3, 8, 8, '#102a68');
}

const feltPatterns = {
  'panda-court': pandaCourt,
  'maple-garden': mapleGarden,
  'zone-zero': zoneZero,
  'pharaoh-temple': pharaohTemple,
  'mist-bamboo': mistBamboo,
  'apex-circuit': apexCircuit,
  'lunar-butterfly': lunarButterfly,
  'sky-chapel': skyChapel,
};

export function drawCollectionFelt(ctx: Canvas, pattern: keyof typeof feltPatterns, width: number, height: number): void {
  ctx.save();
  ctx.scale(width / 1024, height / 512);
  feltPatterns[pattern](ctx);
  ctx.restore();
}

// Unroll the cylinder to a 1:4 strip, with the shaft joint at the top.
export function drawCollectionCue(
  ctx: Canvas,
  pattern: 'jade-bamboo' | 'redline-engine' | 'opal-butterfly' | 'seraph-plume'
    | 'panda-dumpling' | 'maple-lacquer' | 'reactor-core' | 'solar-scepter'
): void {
  ctx.save();
  ctx.scale(ctx.canvas.width / 512, ctx.canvas.height / 2048);
  const bands = (y: number, metal: string) => {
    ctx.fillStyle = '#171923';
    ctx.fillRect(0, y - 22, 512, 44);
    ctx.fillStyle = metal;
    ctx.fillRect(0, y - 13, 512, 26);
    ctx.fillRect(0, y - 36, 512, 5);
    ctx.fillRect(0, y + 31, 512, 5);
  };
  const body = (dark: string, light: string) => {
    const gradient = ctx.createLinearGradient(0, 0, 512, 0);
    gradient.addColorStop(0, dark);
    gradient.addColorStop(0.25, light);
    gradient.addColorStop(0.5, dark);
    gradient.addColorStop(0.75, light);
    gradient.addColorStop(1, dark);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 2048);
  };

  if (pattern === 'jade-bamboo') {
    body('#064337', '#76c774');
    for (let x = 0; x < 512; x += 4) {
      ctx.fillStyle = x % 12 ? '#fcffc22b' : '#193d3455';
      ctx.fillRect(x, 0, 1.6, 2048);
    }
    for (const y of [236, 812, 1388, 1964]) {
      ctx.fillStyle = ctx.strokeStyle = '#073a2f';
      bambooSprig(ctx, 30, y, -1.05, 1.95);
      bambooSprig(ctx, 280, y, -1.05, 1.95);
      bands(y, '#c3ffcc');
    }
  } else if (pattern === 'redline-engine') {
    body('#80091a', '#ff253c');
    for (const x of [0, 256]) {
      ctx.fillStyle = '#151823';
      ctx.fillRect(x + 4, 0, 60, 2048);
      ctx.fillStyle = '#f0f6fb';
      ctx.fillRect(x + 14, 0, 10, 2048);
      ctx.fillRect(x + 70, 0, 8, 2048);
      for (let y = 280; y < 1550; y += 450) {
        ctx.save();
        ctx.translate(x + 164, y);
        ctx.rotate(-Math.PI / 2);
        ctx.font = 'italic 900 133px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('08', 0, 0);
        ctx.restore();
      }
    }
    checks(ctx, 0, 1696, 16, 6, 32);
    bands(100, '#e1e7f0');
    bands(1920, '#e1e7f0');
  } else if (pattern === 'opal-butterfly') {
    body('#361878', '#8663ed');
    for (let y = 0; y < 2048; y += 512) {
      ctx.strokeStyle = '#ffc5cb';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, y + 256);
      ctx.bezierCurveTo(175, y - 210, 337, y + 722, 512, y + 256);
      ctx.stroke();
      butterfly(ctx, 128, y + 300, 2.7, -0.35);
      butterfly(ctx, 384, y + 192, 2.7, 0.35);
    }
    bands(64, '#ffc1b5');
    bands(1984, '#ffc1b5');
  } else if (pattern === 'panda-dumpling') {
    body('#d7d7b8', '#fffcdf');
    for (let y = 290; y < 1900; y += 720) {
      for (const x of [128, 384]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(2.4, 2.4);
        pandaFace(ctx, 2);
        ctx.restore();
        pawPrint(ctx, x - 54, y + 218, -0.35, 5, '#182726');
        pawPrint(ctx, x + 44, y + 396, 0.25, 6, '#296454');
      }
    }
    bands(86, '#6bdf9d');
    bands(814, '#6bdf9d');
    bands(1962, '#6bdf9d');
  } else if (pattern === 'maple-lacquer') {
    body('#670e18', '#d3351a');
    for (let x = 0; x < 512; x += 6) {
      ctx.strokeStyle = x % 4 ? '#580e1770' : '#ff965347';
      ctx.lineWidth = 2 + x % 5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 42, 712, x - 45, 1200, x, 2048);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      for (const x of [124, 380]) {
        mapleLeaf(ctx, x, 270 + i * 300, i * 1.7, i % 2 ? 2.5 : 4, i % 2 ? '#ff9735' : '#ffd878');
      }
    }
    bands(83, '#ffcb60');
    bands(1965, '#ffcb60');
  } else if (pattern === 'reactor-core') {
    body('#263034', '#859298');
    for (let y = 0; y < 2048; y += 7) {
      ctx.fillStyle = '#d3ebf224';
      ctx.fillRect((y * 17) % 330, y, 165, 2);
    }
    for (const x of [128, 384]) {
      ctx.fillStyle = '#121d21';
      ctx.fillRect(x - 70, 324, 140, 1400);
      ctx.fillStyle = '#91ff1b';
      ctx.shadowColor = '#80ff21';
      ctx.shadowBlur = 14;
      for (let i = 0; i < 10; i++) ctx.fillRect(x - 44, 361 + i * 136, 88, 101);
      ctx.shadowBlur = 0;
      for (const dx of [-98, 98]) {
        for (const y of [360, 1024, 1688]) {
          oval(ctx, x + dx, y, 18, 18, '#151f22');
          oval(ctx, x + dx, y - 4, 13, 13, '#ced6d3');
        }
      }
    }
    for (const y of [78, 1874]) {
      ctx.save();
      ctx.translate(0, y);
      hazardBand(ctx, 512, 96);
      ctx.restore();
    }
  } else if (pattern === 'solar-scepter') {
    body('#051543', '#1355ae');
    for (let i = 0; i < 370; i++) {
      ctx.fillStyle = i % 3 ? '#4db9ff68' : '#ffcb61ab';
      ctx.fillRect((i * 163) % 512, (i * 61) % 2048, 3 + i % 8, 4 + i % 9);
    }
    for (const x of [128, 384]) {
      for (const y of [526, 1450]) {
        ctx.save();
        ctx.translate(x, y);
        oval(ctx, 0, -176, 74, 74, '#ffca52');
        oval(ctx, 0, -176, 51, 51, '#eb8026');
        ctx.strokeStyle = '#ffcf55';
        ctx.lineWidth = 12;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.scale(side, 1);
          ctx.stroke(new Path2D('M27 -30 Q116 -62 78 -179 M28 37 L111 -15 M35 82 L112 144 M38 103 L88 210 L14 269'));
          ctx.restore();
        }
        oval(ctx, 0, -48, 49, 42, '#ffd367');
        oval(ctx, 0, 42, 81, 104, '#ffc14c');
        oval(ctx, 0, 48, 66, 83, '#10a69e');
        ctx.stroke(new Path2D('M0 -27 V133 M-58 6 H58'));
        ctx.restore();
      }
    }
    for (const y of [85, 975, 1065, 1963]) bands(y, '#ffcf62');
  } else {
    body('#b5c3d6', '#fffbea');
    for (let i = 0; i < 37; i++) {
      const y = i * 57;
      ctx.strokeStyle = i % 3 ? '#7991a442' : '#ffffffb0';
      ctx.lineWidth = 4 + i % 9;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(165, y - 180, 366, y + 140, 512, y);
      ctx.stroke();
    }
    for (let y = 540; y < 2048; y += 460) {
      for (const x of [62, 318]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-1.18);
        feather(ctx, 414, 148);
        ctx.restore();
      }
    }
    bands(76, '#ffd36e');
    bands(1972, '#ffd36e');
  }
  ctx.restore();
}
