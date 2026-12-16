import * as T from 'three';
import { cards as catalog } from './Rules';
export function makeStage(canvas, flash) {
  const pi = Math.PI,
    TAU = pi * 2;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 16 / 9, 0.01, 100);
  camera.position.z = 9;
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.setSize(1024, 576, false);
  let seed = 992;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const palette = (k) => catalog[k]?.[3] || '#78b6fa';
  function texture(k) {
    const i = ['eye', 'power', 'shield', 'back'].indexOf(k);
    const detail = catalog[k];
    const cv = document.createElement('canvas');
    cv.width = 600;
    cv.height = 856;
    const c = cv.getContext('2d'),
      t = palette(k),
      cx = 300,
      cy = 387;
    const gold = c.createLinearGradient(10, 0, 540, 860);
    [t, '#fffde7', t, '#a38155', '#fffbda', t].forEach((s, k) => gold.addColorStop(k / 5, s));
    function path(d, fill, stroke, w = 3) {
      let p = new Path2D(d);
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      if (stroke) {
        c.lineWidth = w;
        c.strokeStyle = stroke;
        c.stroke(p);
      }
    }
    function circle(x, y, r, a, w = 2, fill = false) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      if (fill) {
        c.fillStyle = a;
        c.fill();
      } else {
        c.lineWidth = w;
        c.strokeStyle = a;
        c.stroke();
      }
    }
    function txt(y, s, size, col = gold) {
      c.fillStyle = col;
      c.font = '900 ' + size + 'px "Segoe UI", "Microsoft YaHei", sans-serif';
      c.textAlign = 'center';
      c.fillText(s, 300, y);
    }
    c.beginPath();
    c.roundRect(5, 5, 590, 846, 36);
    c.clip();
    c.fillStyle = gold;
    c.fillRect(0, 0, 600, 856);
    const bg = c.createRadialGradient(cx, cy, 4, cx, cy, 472);
    bg.addColorStop(0, t);
    bg.addColorStop(0.33, ['#0b6c7d', '#ae4b1c', '#652999', '#153761'][i] || '#244072');
    bg.addColorStop(0.72, '#0d1731');
    bg.addColorStop(1, '#030919');
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect(14, 14, 572, 828, 30);
    c.fill();
    c.save();
    c.translate(cx, cy);
    for (let k = 0; k < 96; k++) {
      c.rotate(TAU / 96);
      path('M0 0L-9 -465L7 -465Z', '#ffffff0b');
    }
    for (let k = 0; k < 36; k++) {
      c.rotate(TAU / 36);
      path('M0 -252 Q110 -138 0 -28 Q-110 -138 0 -252', null, t + '44', 1.2);
    }
    for (let k = 0; k < 120; k++) {
      c.rotate(TAU / 120);
      path('M0 -209v' + (k % 5 ? 8 : 19), null, t, k % 5 ? 1 : 4);
    }
    c.restore();
    for (const r of [164, 178, 217, 226]) circle(cx, cy, r, gold, r === 217 ? 4 : 1);
    for (let j = 0; j < 85; j++) circle(55 + rand() * 490, 103 + rand() * 519, rand() * 2.7, t + 'b8', 1, true);
    for (const sx of [1, -1])
      for (const sy of [1, -1]) {
        c.save();
        c.translate(300, 428);
        c.scale(sx, sy);
        path(
          'M0 -395 H198 L268 -323 V0 M139 -383 L206 -378 L252 -326 L256 -250 M230 -395 H265V-357Z',
          null,
          gold,
          3,
        );
        path('M40 -393L140 -400L131 -391Z M264 -281L272 -169L264 -176Z', gold);
        c.restore();
      }
    c.shadowColor = t;
    c.shadowBlur = 30;
    if (i === 0) {
      path('M96 389Q300 157 504 389Q300 596 96 389Z', '#0c233c', gold, 11);
      circle(300, 389, 78, t, 12);
      circle(300, 389, 48, '#45ecf8', 3, true);
      circle(300, 389, 32, '#071c39', 2, true);
      circle(277, 364, 14, 'white', 1, true);
    }
    if (i === 1) {
      for (let x of [-1, 1]) {
        c.save();
        c.translate(300, 390);
        c.scale(x, 1);
        for (let n = 0; n < 3; n++) {
          c.translate(0, 35);
          path('M72 0L191 -55L162 -12L76 13Z', gold);
        }
        c.restore();
      }
      path('M357 178L170 415L283 407L225 593L437 330L316 343Z', '#fff2ae', gold, 10);
      path('M357 178L239 382L316 343L437 330L225 593L300 406L170 415Z', '#ffb039');
    }
    if (i === 2) {
      path('M300 210 L437 276Q453 487 300 566Q147 487 163 276Z', '#321665', gold, 13);
      path('M300 249L404 299Q420 450 300 523Z', t);
      path('M300 295L351 383L300 464L249 383Z', '#fff6da', gold, 4);
    }
    if (i === 3) {
      circle(300, 387, 129, '#050b1e', 1, true);
      circle(300, 387, 121, gold, 7);
      circle(300, 387, 82, '#fdf2d7', 1, true);
      txt(436, '8', 139, '#0c203c');
    }
    if (i < 0) {
      c.shadowBlur = 6;
      circle(300, 387, 145, '#081534', 1, true);
      circle(300, 387, 133, gold, 5);
      txt(448, detail[2], 176, '#fff1cc');
    }
    c.shadowBlur = 0;
    txt(
      97,
      ['I    /    S I G H T', 'II    /    P O W E R', 'III    /    A E G I S', 'P R O    •    3 D'][i] ||
        k.toUpperCase(),
      25,
    );
    txt(697, i === 3 ? 'BILLIARDS' : detail[0], i === 3 ? 50 : 56, '#fff7df');
    txt(755, detail?.[1] || '◆    ◆    ◆', 27, t);
    txt(811, '✦     ◆     ✦', 20);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  const cache = new Map();
  function mapFor(k) {
    if (!cache.has(k)) cache.set(k, texture(k));
    return cache.get(k);
  }
  const maps = Array(4).fill(mapFor('back')),
    W = 1.82,
    H = 2.6,
    plane = new T.PlaneGeometry(W, H);
  const basic = (opts) => new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.08, ...opts });
  const cards = maps.slice(0, 3).map((map, i) => {
    const obj = new T.Group();
    scene.add(obj);
    const front = new T.Mesh(plane, basic({ map })),
      back = new T.Mesh(plane, basic({ map: maps[3] }));
    back.rotation.y = pi;
    back.position.z = -0.028;
    obj.add(front, back);
    const rim = new T.Mesh(new T.BoxGeometry(W * 0.968, H * 0.98, 0.025), basic({ color: palette('back') }));
    rim.position.z = -0.014;
    obj.add(rim);
    const gleam = new T.Mesh(
      plane,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { s: { value: 0 } },
        vertexShader:
          'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v;uniform float s;void main(){float d=abs(v.x+.4*v.y-s);gl_FragColor=vec4(1.,.96,.77,.38*exp(-d*d*75.));}',
      }),
    );
    gleam.position.z = 0.004;
    obj.add(gleam);
    return { obj, gleam };
  });
  // Every shard retains the corresponding triangular section of the illustrated face.
  const pieces = [],
    group = new T.Group();
  scene.add(group);
  const pts = Array.from({ length: 8 }, (_, j) =>
    Array.from({ length: 6 }, (_, k) => [
      k === 0 ? 0 : k === 5 ? 1 : (k + rand() * 0.75 - 0.375) / 5,
      j === 0 ? 0 : j === 7 ? 1 : (j + rand() * 0.75 - 0.375) / 7,
    ]),
  );
  for (let j = 0; j < 7; j++)
    for (let k = 0; k < 5; k++) {
      let a = pts[j][k],
        b = pts[j][k + 1],
        c = pts[j + 1][k + 1],
        d = pts[j + 1][k];
      for (let q of rand() > 0.5
        ? [
            [a, b, c],
            [c, d, a],
          ]
        : [
            [a, b, d],
            [b, c, d],
          ]) {
        let x = (q[0][0] + q[1][0] + q[2][0]) / 3,
          y = (q[0][1] + q[1][1] + q[2][1]) / 3;
        const geo = new T.BufferGeometry();
        geo.setAttribute(
          'position',
          new T.Float32BufferAttribute(
            q.flatMap(([u, v]) => [(u - x) * W, (v - y) * H, 0]),
            3,
          ),
        );
        geo.setAttribute('uv', new T.Float32BufferAttribute(q.flat(), 2));
        let obj = new T.Mesh(geo, basic({ map: maps[1], side: T.DoubleSide }));
        group.add(obj);
        pieces.push({
          obj,
          x: (x - 0.5) * W,
          y: (y - 0.5) * H,
          z: rand() * 2 - 1,
          angle: rand() * TAU,
          vel: 1 + rand() * 3,
        });
      }
    }
  const sparks = new T.BufferGeometry(),
    verts = new Float32Array(360 * 3);
  sparks.setAttribute('position', new T.BufferAttribute(verts, 3));
  const stars = new T.Points(
    sparks,
    new T.PointsMaterial({ size: 0.026, color: 0xffdd89, transparent: true, depthWrite: false }),
  );
  scene.add(stars);
  const dust = Array.from({ length: 360 }, () => [rand() * TAU, rand(), rand()]);
  const clamp = (x) => Math.min(1, Math.max(0, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    mix = (a, b, t) => a + (b - a) * t;

  function render(t) {
    const fly = 0.92,
      extra = 0.175;
    const a = t - 2.85,
      u = clamp(a / fly),
      r = a - fly,
      blast = r - 0.5,
      b = clamp(blast / 0.46);
    const effect = blast >= 0.46;
    const tx = 0.34;
    const ease = 1 - (1 - u) ** 2.45;
    for (let i = 0; i < 3; i++) {
      const { obj, gleam } = cards[i],
        n = i - 1;
      let s = t - 0.08 * i,
        up = clamp(s / 0.63),
        v = 1 - (1 - up) ** 3,
        turn = smooth((s - 0.83) / 0.54),
        home = smooth((t - 2.14) / 0.47);
      const settle = Math.sin(pi * up) * up * 0.19;
      obj.position.set(
        n * mix(2.32, 0.98, home) * v,
        mix(-5.2, 0.02, v) + settle - 0.19 * Math.abs(n) - home * 2.07,
        mix(-1.2, 0.2, v),
      );
      obj.rotation.set((1 - v) * 0.62, (1 - turn) * pi, n * (-0.105 - 0.24 * (1 - v)), 'YXZ');
      obj.scale.setScalar(1 - home * 0.6);
      obj.visible = t > 0 && blast < 0;
      if (i !== 1 && a >= 0) obj.visible = false;
      gleam.material.uniforms.s.value = (s - 1.24) * 2.5 - 0.22;
      if (!n && a >= 0) {
        const k = clamp(r / 0.31),
          steer = (1 - k) ** 3 * Math.cos(k * 4.6);
        const coast = r < 0 ? 1 : steer;
        const angle = (TAU + extra) * (0.34 * ease + 0.66 * smooth(u)) - (1 - coast) * extra;
        obj.position.set(
          -tx * Math.sin(pi * u) + 0.06 * coast * u,
          mix(-2.05, 0.07, ease) + 0.12 * Math.sin(pi * u) + 0.09 * coast * u,
          mix(0.2, 3.53, smooth(u)) + 0.24 * coast * u,
        );
        obj.scale.setScalar(0.4 + 0.6 * ease);
        obj.rotation.set(
          0.27 * Math.sin(u * pi * 1.42) + 0.26 * u - 0.03 * u + 0.03 * (1 - coast) * u,
          angle,
          0.32 * Math.sin(u * pi * 1.7) + 0.25 * u + 0.016 * u * (1 - coast),
          'YXZ',
        );
        if (r >= 0) {
          obj.rotation.x *= coast;
          obj.rotation.z *= coast;
        }
        gleam.material.uniforms.s.value = r * 3.4 + 0.22;
        group.position.copy(obj.position);
      }
    }
    group.visible = blast >= 0 && !effect;
    if (group.visible)
      for (const { obj, x, y, z, angle, vel } of pieces) {
        let q = (1 - (1 - b) ** 2) * vel;
        obj.position.set(
          x * (1 + q) + Math.cos(angle) * q * 0.28,
          y * (1 + q) + Math.sin(angle) * q * 0.35,
          q * z,
        );
        obj.rotation.set(q * z * 3, q * 2, angle * b);
        obj.scale.setScalar(1 - 0.98 * smooth(b));
        obj.material.opacity = 1 - smooth((b - 0.38) / 0.62);
      }
    const burst = clamp(blast / 0.91);
    dust.forEach(([theta, d, z], i) => {
      let rad = i < 100 ? 1.52 + d * 5 : 0.2 + burst * (1 + d * 5);
      verts[i * 3] = rad * Math.cos(theta) + 0.15 * Math.sin(t + d);
      verts[i * 3 + 1] = rad * Math.sin(theta) + 0.18 * Math.cos(t + z);
      verts[i * 3 + 2] = i < 100 ? z * 3 : blast < 0 ? -200 : 3.5 + burst * (z - 0.5) * 5;
    });
    sparks.attributes.position.needsUpdate = true;
    stars.frustumCulled = false;
    stars.material.opacity = 0.58 * (1 - smooth(burst));
    flash.style.opacity = String(0.8 * Math.exp(-Math.abs(blast) * 19));

    gl.render(scene, camera);
  }
  let key = '';
  return (ids, t) => {
    const next = ids.join(',');
    if (next !== key) {
      key = next;
      cards.forEach(({ obj }, i) => {
        const face = ids[i] || 'back';
        obj.children[0].material.map = mapFor(face);
        obj.children[2].material.color.set(palette(face));
        if (i === 1) for (const part of pieces) part.obj.material.map = mapFor(face);
      });
    }
    render(t);
  };
}
