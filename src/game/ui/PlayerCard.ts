import type { PoolGame } from '../PoolGame';
import { level, colors, ranks, threshold } from '../career/Growth';
import { ratings } from '../career/Ability';

export function radar(c: CanvasRenderingContext2D, data: ReturnType<typeof ratings>, r: number) {
  const point = (i: number, q: number) =>
    [Math.sin((i * Math.PI) / 3) * r * q, -Math.cos((i * Math.PI) / 3) * r * q] as const;
  function polygon(q: number) {
    c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(...point(i, q));
    c.closePath();
  }
  c.save();
  c.lineWidth = r * 0.012;
  for (let i = 5; i > 0; i--) {
    polygon(i * 0.2);
    c.fillStyle = i % 2 ? '#3971c51a' : '#14395a30';
    c.strokeStyle = '#6294be57';
    c.fill();
    c.stroke();
  }
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(...point(i, 1));
    c.stroke();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (data.every((a) => a.score !== null)) {
    c.beginPath();
    data.forEach(({ score }, i) => c.lineTo(...point(i, score! / 100)));
    c.closePath();
    const grad = c.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#43e9dccc');
    grad.addColorStop(1, '#317aff80');
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = '#62ffe7';
    c.lineWidth = 2;
    c.stroke();
  } else if (data.every((a) => a.score === null)) {
    c.fillStyle = '#96b5d3';
    c.font = 'bold ' + r * 0.17 + 'px system-ui';
    c.fillText('样本不足', 0, 0);
  }
  data.forEach(({ name, score }, i) => {
    const [x, y] = point(i, i % 3 === 0 ? 1.24 : 1.43);
    c.fillStyle = '#c9e0f6';
    c.font = 'bold ' + r * 0.19 + 'px system-ui';
    c.fillText(name, x, y - r * 0.09);
    c.fillStyle = score === null ? '#698cae' : '#6ff4e1';
    c.fillText(score === null ? '—' : String(score), x, y + r * 0.14);
    if (score !== null) {
      const [u, v] = point(i, score / 100);
      c.beginPath();
      c.arc(u, v, 0.049 * r, 0, Math.PI * 2);
      c.fill();
    }
  });
  c.restore();
}
export function card(g: PoolGame, back: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 660;
  canvas.height = 936;
  const c = canvas.getContext('2d')!,
    d = g.life.data,
    l = level(d.xp),
    tier = Math.floor(l / 10),
    color = colors[tier];
  const grad = c.createLinearGradient(50, 0, 530, 940);
  for (const [t, h] of [
    [0, '#182541'],
    [0.36, '#224369'],
    [0.7, '#09172f'],
    [1, '#0e172a'],
  ] as const)
    grad.addColorStop(t, h);
  c.fillStyle = grad;
  c.fillRect(0, 0, 660, 936);
  const glow = c.createRadialGradient(330, 330, 12, 330, 330, 405);
  glow.addColorStop(0, color + '96');
  glow.addColorStop(1, '#10244500');
  c.fillStyle = glow;
  c.fillRect(0, 0, 660, 850);
  c.save();
  c.translate(330, 342);
  for (let i = 0; i < 36; i++) {
    c.rotate(Math.PI / 18);
    c.fillStyle = '#efffff09';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-11, 675);
    c.lineTo(38, 655);
    c.fill();
  }
  c.restore();
  const foil = c.createLinearGradient(0, 0, 620, 936);
  ['#fffbee', color, '#567094', '#f8f3e5', color].forEach((h, i) => foil.addColorStop(i / 4, h));
  c.strokeStyle = foil;
  for (const m of [12, 25]) {
    c.lineWidth = m === 12 ? 7 : 2;
    c.beginPath();
    c.roundRect(m, m, 660 - 2 * m, 936 - 2 * m, 34);
    c.stroke();
  }
  c.textAlign = 'center';
  const text = (s: string, y: number, size: number, col: string | CanvasGradient = '#f8fcff', w = 540) => {
    c.fillStyle = col;
    c.font = '900 ' + size + 'px system-ui';
    c.fillText(s, 330, y, w);
  };
  text('P R O   3 D    /    B I L L I A R D S', 83, 24, foil);
  if (back) {
    c.save();
    c.translate(330, 432);
    radar(c, ratings(d.aggregate), 170);
    c.restore();
    text('生涯六维   /   ' + d.played + ' 场', 758, 37);
    text(
      '累计进球  ' + g.careerStats.totalPottedBalls + '     最高连进  ' + g.careerStats.bestStreak,
      838,
      28,
      color,
    );
  } else {
    for (let i = 0; i < 110; i++) {
      c.fillStyle = i % 3 === 0 ? color : '#effaff88';
      c.beginPath();
      c.arc(50 + ((i * 71) % 560), 105 + ((i * 133) % 510), 1 + (i % 4), 0, Math.PI * 2);
      c.fill();
    }
    c.lineWidth = 3;
    c.beginPath();
    c.arc(330, 353, 217, 0, Math.PI * 2);
    c.stroke();
    const layer = document.createElement('canvas');
    layer.width = 1280;
    layer.height = 720;
    try {
      g.scene.matchStage.photograph(g.scene.renderer, [g.avatarEmoji], 1, layer.getContext('2d')!);
      c.drawImage(layer, 455, 185, 370, 370, 21, 32, 618, 618);
    } catch {
      text('⑧', 421, 170);
    }
    c.beginPath();
    c.moveTo(174, 510);
    c.lineTo(486, 510);
    c.lineTo(456, 586);
    c.lineTo(330, 611);
    c.lineTo(204, 586);
    c.closePath();
    c.fillStyle = '#0a1831';
    c.fill();
    c.stroke();
    for (const side of [-1, 1])
      for (let n = 0; n < Math.min(4, tier + 1); n++) {
        c.fillStyle = foil;
        c.beginPath();
        c.moveTo(330 + side * 139, 523 + n * 17);
        c.lineTo(330 + side * (239 - n * 24), 492 + n * 25);
        c.lineTo(330 + side * (222 - n * 24), 517 + n * 22);
        c.lineTo(330 + side * 140, 532 + n * 17);
        c.fill();
      }
    text('Lv. ' + l, 573, 59, foil);
    text(g.playerNickname, 693, 65);
    text(g.life.badge.title ? '「' + g.life.badge.title + '」' : ranks[tier], 760, 35, color);
    c.fillStyle = '#43556e';
    c.fillRect(77, 812, 506, 10);
    c.fillStyle = foil;
    c.fillRect(
      77,
      812,
      l === 100 ? 506 : (506 * (d.xp - threshold(l))) / (threshold(l + 1) - threshold(l)),
      10,
    );
    text(
      l === 100
        ? 'MAX    /    ' + d.xp + ' XP'
        : d.xp - threshold(l) + '  /  ' + (threshold(l + 1) - threshold(l)) + ' XP',
      867,
      29,
    );
  }
  return canvas;
}
