import * as THREE from 'three';
import { paintPlayerFace } from './PlayerSkins3D';
import { isPlayerSkin, type PlayerSkin } from '../shop/PlayerSkins';
import type { AvatarEmoji, AvatarMood } from '../constants';

// Spend most of the horizontal texels on the face. The back of the head only
// needs a smooth colour gradient. Local +X looks forward, +Y is up.
export function createAvatarHead(radius: number): THREE.SphereGeometry {
  const head = new THREE.SphereGeometry(radius, 48, 32);
  const uv = head.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const lon = (uv.getX(i) - 0.5) * 2 * Math.PI;
    const a = Math.abs(lon);
    const u = a < 1.2 ? a / 3 : 0.4 + 0.1 * (a - 1.2) / (Math.PI - 1.2);
    uv.setX(i, 0.5 + Math.sign(lon) * u);
  }
  return head;
}

const palette: Record<Exclude<AvatarEmoji, PlayerSkin>, [string,string,string,string]> = {
  smile: ['#fff18b', '#ffbc24', '#ee6822', '#512303'],
  cool: ['#ffe879', '#ffb322', '#e06415', '#3a1a13'],
  eclipse: ['#765bba', '#261e55', '#100d25', '#06051a'],
  devil: ['#e6a1ff', '#a04de5', '#52209a', '#240e46'],
  cat: ['#ffcb61', '#ff9a32', '#ef592a', '#64251a'],
  cowboy: ['#ffdc77', '#f8a640', '#c55523', '#542218'],
  robot: ['#fbffff', '#a0c4df', '#536685', '#162338'],
};
const faces = new Map<string, THREE.CanvasTexture>();

export function getAvatarFaceTexture(kind: AvatarEmoji, mood: AvatarMood): THREE.CanvasTexture {
  const key = kind + '/' + mood;
  const cached = faces.get(key);
  if (cached) return cached;
  if (isPlayerSkin(kind)) {
    const texture = paintPlayerFace(kind, mood);
    faces.set(key,texture);
    return texture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const c = canvas.getContext('2d')!;
  c.translate(256, 192);
  c.scale(512 / 300, 384 / (100 * Math.PI));
  c.lineJoin = c.lineCap = 'round';
  const [top, mid, bottom, ink] = palette[kind];
  type Paint = string | CanvasGradient;
  const grad = (y1: number, y2: number, ...colors: string[]) => {
    const g = c.createLinearGradient(0, y1, 0, y2);
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
    return g;
  };
  const oval = (x: number, y: number, w: number, h: number, color: Paint) => {
    c.beginPath();
    c.ellipse(x,y,w,h,0,0,Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  };
  const fill = (d: string, color: Paint) => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  const stroke = (d: string, width: number, color: Paint) => {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(new Path2D(d));
  };
  const star = (x: number,y: number,r: number,color: Paint) => {
    c.beginPath();
    for (let i=0; i<10; i++) {
      const a = Math.PI * (i / 5 - 0.5);
      const len = i % 2 ? r * 0.5 : r;
      c.lineTo(x + len * Math.cos(a), y + len * Math.sin(a));
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  const pair = (draw: (side: number) => void) => {
    for (const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      draw(side);
      c.restore();
    }
  };
  const cat = kind === 'cat', imp = kind === 'devil', bot = kind === 'robot';
  const happy = mood === 'happy', win = mood === 'win', focus = mood === 'charge', shock = mood === 'shock';
  c.fillStyle = grad(-115,120,top,mid,bottom);
  c.fillRect(-151,-160,302,320);
  if (kind === 'eclipse') {
    // Inlaid gold mask and a starfield that wraps around the back of the sphere.
    pair(() => {
      for (let i = 0; i < 48; i++) oval(70+(i*31)%80,(i*53)%194-97,i%3*.47+.3,1,'#dfccffab');
      fill('M8 -103 Q18 -46 91 -65 Q31 -44 0 -32 L0 -83',grad(-82,-32,'#fff8bb','#ffb74a'));
      fill('M100 -44 Q76 14 44 30 L72 23 L38 57 Q96 27 100 -44',grad(-33,50,'#ffc85b','#ffefaa','#c87827'));
      fill('M73 37 L61 57 L56 53 Z','#af86ff');
      stroke('M5 86 Q58 78 110 12',2,'#f6b859');
    });
    fill('M0 -78 L13 -60 L0 -39 L-13 -60Z','#cfabff');
    fill('M0 -75 L8 -60 L0 -45Z','#824aff');
  }
  if (kind === 'cowboy') {
    c.fillStyle = grad(-65,-25,'#6f290bd9','#8c370e00');
    c.fillRect(-150,-105,300,80);
  }
  if (cat) {
    fill('M-13 -110 Q0 -4 13 -110 M19 -109 Q24 -28 48 -102 M-19 -109 Q-24 -28 -48 -102','#cd5025');
    pair(() => {
      fill('M110 -4 Q51 4 113 12 M114 19 Q61 19 116 38','#d24b21');
      oval(18,32,26,22,'#ffefcf');
    });
  }
  if (bot) {
    const visor = 'M-58 -42 Q0 -48 58 -42 Q86 -40 80 0 Q77 22 58 22 Q0 19 -58 22 Q-77 22 -80 0 Q-86 -40 -58 -42Z';
    stroke(visor,9,'#e6f4ff');
    stroke(visor,5,'#425579');
    fill(visor,grad(-42,22,'#183556','#030e21','#0b1d3e'));
    fill('M-63 -38 Q-12 -46 53 -39 Q-17 -36 -76 -12 Q-76 -31 -63 -38','#bbcfff26');
  } else {
    pair(() => {
      const blush = c.createRadialGradient(54,15,0,54,15,29);
      blush.addColorStop(0,focus ? '#ee3526dd' : imp ? '#ff74bfaa' : '#ff584caa');
      blush.addColorStop(1,'#ff433c00');
      oval(54,15,30,28,blush);
      if (cat || kind === 'cowboy') {
        for (const [x,y] of [[44,18],[52,23],[55,14]]) oval(x,y,2,2,'#952310a6');
      }
    });
  }

  pair(side => {
    if (kind === 'eclipse') {
      const flame = focus ? '#ff784b' : '#ffd457';
      c.shadowBlur = 9;
      c.shadowColor = flame;
      if (win) stroke('M15 -3 Q31 -34 49 -4',7,flame);
      else if (happy) star(32,-10,18,flame);
      else if (shock) {
        oval(32,-9,18,22,flame);
        oval(31,-10,10,15,ink);
        oval(27,-16,4,5,'#fffcda');
      } else {
        fill('M10 -8 Q27 -13 58 -30 Q48 9 27 5 Q17 3 10 -8',grad(-22,7,'#ffffda',flame,'#ff792f'));
        oval(31,-6,4,9,ink);
        oval(28,-10,2,2,'#fffbe2');
        stroke('M12 -19 Q33 -24 58 -41',focus ? 7 : 4,flame);
      }
      return;
    }
    if (bot) {
      const led = focus ? '#ff8252' : '#55f5ff';
      c.shadowColor=led;
      c.shadowBlur=10;
      if (happy) star(32,-11,16,led);
      else if (win) stroke('M16 -3 Q31 -34 48 -3',7,led);
      else if (focus) stroke('M16 -5 L50 -21',9,led);
      else oval(32,-11,shock ? 15 : 9,16,led);
      oval(56,6,7,2.5,'#fc72a2');
      return;
    }
    if (kind === 'cool' && !shock && !win) return; // 3D sunglasses
    const brow = focus || (imp && !shock && !win) ? 'M11 -27 Q28 -32 49 -52'
      : shock ? 'M16 -43 Q32 -62 51 -45' : 'M19 -39 Q33 -51 49 -40';
    stroke(brow,focus ? 7 : 4.5,ink);
    if (win) {
      stroke('M15 -3 Q31 -33 49 -4',7,ink);
      return;
    }
    if (focus) {
      fill('M12 -13 L51 -27 Q47 11 27 2 Q17 0 12 -13',ink);
      fill('M18 -12 L45 -21 Q40 0 30 -2 Q23 -3 18 -12','#fffaf0');
      oval(29,-10,6,7,ink);
      return;
    }
    const x=32,y=-12;
    const iris = imp ? '#ff8434' : cat ? '#0db4a0' : '#b56628';
    oval(x,y,shock ? 24 : 21,shock ? 26 : 24,ink);
    oval(x,y+1,shock ? 21 : 18,shock ? 23 : 21,grad(-32,9,'#c6b4be','#ffffff','#ffefd5'));
    const r=shock ? 9 : 15;
    oval(30,y+1,r,r*1.21,grad(-20,6,'#120f23','#2a1231',iris));
    oval(30,y-1,r*.73,r*.88,'#100d23');
    if (happy) star(30,y,14,'#ffe34a');
    else {
      oval(30-side*5,y-6,4.5,5,'white');
      oval(30+side*5,y+6,2,2,'#fffacc');
    }
  });

  if (shock) {
    oval(0,39,17,23,ink);
    oval(0,41,13,18,'#49162b');
    oval(0,51,10,6,'#ff7781');
    fill('M69 -52 Q43 -22 69 -17 Q93 -21 69 -52',grad(-50,-17,'#cbfbff','#3dccff','#217cdd'));
    oval(64,-29,3,5,'white');
  } else if (focus) {
    const teeth='M-24 36 Q0 10 24 36 Q32 49 19 46 Q0 40 -19 46 Q-32 49 -24 36Z';
    stroke(teeth,6,ink);
    fill(teeth,'#fff6e6');
    stroke('M-23 39 Q0 30 23 39',2.5,'#a95244');
  } else if (kind === 'eclipse' && mood === 'base') {
    stroke('M-23 29 Q-4 44 27 21',4.5,'#ffde83');
    fill('M-7 56 L0 67 L7 56 L0 48Z','#ffc550');
  } else if (cat && mood === 'base') {
    stroke('M-21 31 Q-9 45 0 25 Q9 45 21 31',4.5,ink);
    fill('M-10 17 Q0 11 10 17 Q0 34 -10 17','#702335');
    oval(-2,18,4,2,'#ff91a1');
  } else if (bot && mood === 'base') {
    stroke('M-18 35 Q0 50 18 35',6,ink);
    pair(() => stroke('M42 36 L51 32 M45 43 L54 39',3,'#485978'));
  } else if ((kind === 'cool' || kind === 'cowboy') && mood === 'base') {
    stroke('M-29 27 Q-4 54 34 16',7,ink);
    stroke('M29 15 L38 18',4,ink);
  } else {
    const smile = happy || win ? 'M-44 14 Q0 27 44 14 Q37 73 0 71 Q-37 73 -44 14Z'
      : 'M-36 19 Q0 30 36 19 Q30 59 0 59 Q-30 59 -36 19Z';
    stroke(smile,6,ink);
    fill(smile,grad(18,67,'#290e23','#8d2040'));
    c.save();
    c.clip(new Path2D(smile));
    oval(0,4,53,30,grad(17,34,'#ffd9c4','#ffffff'));
    if (imp) fill('M-31 24 L-21 43 L-14 24 M31 24 L21 43 L14 24','#fffef4');
    const ty = happy || win ? 69 : 58;
    oval(0,ty,27,17,'#ff6579');
    oval(-6,ty-10,10,4,'#ff98a0');
    c.restore();
  }
  if (win || happy) pair(() => {
    star(66,-42,11,'#fff493');
    star(79,-24,6,'white');
    if (win) {
      stroke('M69 19 L79 30',6,'#10e4e1');
      stroke('M45 55 L56 47',6,'#fe447d');
      star(76,51,9,'#fff495');
    }
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  faces.set(key,texture);
  return texture;
}
