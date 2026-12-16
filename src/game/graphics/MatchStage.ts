import * as T from 'three';
import { createAvatarHead, getAvatarFaceTexture } from './AvatarArt';
import { AVATAR_EMOJIS, type AvatarEmoji, type AvatarMood } from '../constants';
import { PLAYER_SKINS, isPlayerSkin } from '../shop/PlayerSkins';
import type { Act, PlayerMotion } from './PlayerSkins3D';

type Dress = (group: T.Group, kind: AvatarEmoji, radius: number) => PlayerMotion | undefined;
const ease = T.MathUtils.smoothstep;
const pi = Math.PI;
const arc = (x: number) => Math.sin(pi * T.MathUtils.clamp(x, 0, 1));
function heart() {
  const shape = new T.Shape();
  shape.moveTo(0, -1);
  shape.bezierCurveTo(-2, 0.45, -0.72, 1.55, 0, 0.68);
  shape.bezierCurveTo(0.72, 1.55, 2, 0.45, 0, -1);
  return new T.ExtrudeGeometry(shape, { depth: 0.12, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
}

// Models for the two seats are kept separate from live aiming, walking and judge poses.
class Actor {
  root = new T.Group();
  body = new T.Group();
  trim = new T.Group();
  face = new T.MeshStandardMaterial({ roughness: 0.55 });
  motion?: PlayerMotion;
  sparks = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 24);
  halo = new T.Mesh(
    new T.TorusGeometry(1.32, 0.022, 6, 72),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  );
  love = new T.Mesh(heart(), new T.MeshStandardMaterial({ color: 0xff4479, emissive: 0x991132 }));
  pose = new T.Object3D();
  constructor(
    public kind: AvatarEmoji,
    dress: Dress,
  ) {
    this.root.add(this.body, this.sparks, this.halo, this.love);
    this.body.add(new T.Mesh(createAvatarHead(1), this.face), this.trim);
    this.trim.userData.stage = true;
    this.motion = dress(this.trim, kind, 1);
    this.sparks.frustumCulled = false;
    this.halo.position.z = -1.2;
  }
  draw(act: Act, t: number, side: number, low: boolean) {
    const k = this.kind,
      enter = act === 'enter',
      win = act === 'win',
      lost = act === 'lose';
    const mood: AvatarMood = lost
      ? 'shock'
      : win
        ? 'win'
        : k === 'eclipse' && t < 2.65
          ? 'charge'
          : t > 2.45
            ? 'happy'
            : 'base';
    this.face.map = getAvatarFaceTexture(k, mood);
    this.motion?.(t, mood, act, low);
    const settle = ease(t, 0.1, 1.1),
      slump = lost ? ease(t, 0.36, 1.35) : 0;
    const bounce = arc(t / 0.53) + 0.62 * arc((t - 0.53) / 0.47);
    let y = enter ? -0.95 * (1 - settle) : win ? 0.36 * bounce : -0.26 * slump;
    let squash = 0.022 * Math.sin(t * 5) - 0.07 * slump;
    let roll = side * (enter ? 0.3 * (1 - settle) : win ? 0.12 * Math.sin(7 * t) : -0.22 * slump);
    let yaw = -side * (enter ? 0.68 * (1 - settle) + 0.1 : 0.1);
    let color = isPlayerSkin(k) ? PLAYER_SKINS[k].accentColor : '#ffe595';
    this.trim.position.set(0, 0, 0);
    this.trim.rotation.set(0, 0, 0);
    this.love.visible = k === 'panda' && win && t > 1;
    this.love.position.set(0, -0.54 + 0.06 * Math.sin(t * 5), 1.32);
    this.love.scale.setScalar(ease(t, 1, 1.42) * (0.24 + 0.03 * Math.sin(t * 11)));
    switch (k) {
      case 'seal':
        if (enter) {
          y += 1.1 * arc(t / 1.35);
          roll += side * 0.41 * arc(t / 1.4);
        }
        break;
      case 'capybara':
        if (enter) {
          y = -1.24 * (1 - ease(t, 0, 2));
          yaw += 0.24 * Math.sin(3 * t);
        }
        break;
      case 'pudding':
        if (enter)
          y = 1.8 * (1 - ease(t, 0, 0.75)) + 0.81 * arc((t - 0.75) / 0.61) + 0.38 * arc((t - 1.36) / 0.42);
        squash += lost
          ? -0.61 * slump + 0.11 * arc((t - 1.3) / 0.48)
          : -0.28 * arc((t - 0.64) / 0.27) - 0.15 * arc((t - 1.24) / 0.24);
        y -= 0.46 * slump;
        break;
      case 'beats':
        roll = 0.17 * Math.sin(9 * t) * (1 - slump);
        y += 0.18 * Math.abs(Math.sin(5 * t));
        if (enter) yaw += side * 0.65 * (1 - ease(t, 0, 1.2)) * Math.sin(12 * t);
        break;
      case 'diver':
        if (enter) {
          y = -0.77 + ease(t, 0, 1.71);
          roll = 0.19 * Math.cos(4 * t);
        }
        break;
      case 'fox':
        if (enter) yaw += side * 2 * pi * ease(t, 0.06, 1.49);
        break;
      case 'wizard':
        if (enter) y += 0.89 * arc(t / 2.45);
        this.trim.position.y = -0.61 * slump;
        this.trim.rotation.z = -0.18 * slump;
        break;
      case 'dragon':
        if (enter) y += 1.06 * arc(t / 0.96);
        if (win) color = '#ffc849';
        if (lost) color = '#afb4be';
        break;
      case 'jellyfish':
        y += 0.3 * Math.sin(3 * t) - 0.39 * slump;
        if (win) this.halo.material.color.setHSL((t * 0.52) % 1, 0.95, 0.69);
        break;
      case 'bunny':
        if (enter) y += 0.79 * arc(t / 0.94) + 0.54 * arc((t - 0.94) / 0.72);
        if (win) y += 0.46 * Math.abs(Math.sin(t * 5));
        break;
      case 'angel':
        if (enter) y = 1.11 * (1 - ease(t, 0, 1.79));
        break;
    }
    if (k === 'panda') {
      if (enter) {
        y = -1.08 + 1.08 * ease(t, 0.3, 1.27) + 0.64 * arc((t - 1.2) / 0.88);
        roll = -side * 0.39 * arc((t - 0.23) / 1.2);
        squash += 0.14 * arc((t - 1.3) / 0.57) - 0.19 * arc((t - 2) / 0.32);
      }
      if (win) {
        color = '#ff7296';
        y = 0.49 * bounce;
      }
      if (lost) roll = 0.09 * Math.sin(14 * t) * slump;
    } else if (k === 'eclipse') {
      const dial = this.trim.children[0];
      const crown = enter ? ease(t, 2, 2.84) : 1;
      const crack = lost ? ease(t, 0.86, 1.42) : 0;
      dial.rotation.x = t * (win ? 2.2 : 0.58);
      dial.scale.setScalar((enter ? ease(t, 0.13, 1.22) : 1) * (1 + 0.12 * arc(t / 2)) * (1 - 0.55 * crack));
      for (let j = 1; j < this.trim.children.length; j++) {
        const part = this.trim.children[j];
        part.position.y = (1 - crown) * 1.24 - 0.32 * crack * j;
        part.position.z = crack * (j - 2) * 0.79;
        part.rotation.x = crack * (j - 2) * 1.24;
        part.scale.setScalar((1 - crack) * (enter ? ease(t, 1.68, 2.13) : 1));
      }
      y = enter ? 0.76 * (1 - ease(t, 1, 2.33)) : win ? 0.28 * ease(t, 0.2, 1.2) : -0.42 * slump;
      roll = 0;
      yaw = -side * (0.08 + 0.25 * (1 - settle));
      color = lost ? '#b794ff' : '#ffcf66';
    }
    this.face.emissiveMap = this.face.map;
    this.face.emissive.set(0xffffff);
    this.face.emissiveIntensity = k === 'eclipse' && win ? 0.45 : 0.12;
    this.body.position.y = y + 0.046 * Math.sin(3 * t);
    this.body.rotation.set(0, -pi / 2 + yaw, -0.26 * slump, 'YXZ');
    this.root.rotation.z = roll;
    this.body.scale.set(1 - 0.4 * squash, 1 + squash, 1 - 0.4 * squash);
    if (k !== 'jellyfish' || !win) this.halo.material.color.set(color);
    const pulse = enter ? arc((t - (k === 'eclipse' ? 2.65 : 1.15)) / 1.28) : arc(t / 2.5);
    this.halo.scale.setScalar(1 + 0.34 * pulse);
    this.halo.rotation.x = k === 'wizard' && enter ? 1.27 : 0;
    this.halo.position.y = k === 'wizard' && enter ? -1 : 0;
    this.halo.material.opacity = low
      ? 0
      : k === 'diver' && enter
        ? 0.91 * (1 - ease(t, 1.3, 1.82))
        : pulse * 0.84;
    this.halo.visible = !low;
    this.sparks.material.color.copy(this.halo.material.color);
    this.sparks.count = low ? 4 : 24;
    const o = this.pose;
    for (let i = 0; i < this.sparks.count; i++) {
      const a = i * 2.4,
        u = (t * 0.66 + i * 0.317) % 1,
        d = 1.08 + 0.64 * u;
      o.position.set(d * Math.cos(a), d * Math.sin(a) + 0.24 * u, 0.34 * Math.sin(a * 3));
      o.rotation.set(a, t * 3, a + t);
      o.scale.set(0.056, 0.12, 0.043);
      if (k === 'seal' && enter) o.position.set(1.9 * u * Math.sin(a), -1 + 1.32 * arc(u), 0.55 * Math.cos(a));
      if (k === 'capybara' && enter)
        o.position.set(1.12 * Math.cos(a) + 0.22 * Math.sin(t + a), -0.65 + 2.32 * u, 0.52);
      if (k === 'beats') o.position.set(1.47 * Math.sign(Math.sin(a)), ((i % 12) - 5.5) * 0.21, 0);
      if (k === 'diver' && win) {
        const b = ((i % 10) * pi) / 5 + t * 0.4,
          r = i % 2 ? 1.14 : 1.78;
        o.position.set(r * Math.cos(b), r * Math.sin(b), 0.47);
        o.scale.setScalar(0.093);
      }
      if (k === 'fox' && enter) o.position.multiplyScalar(2.11 - 1.32 * ease(t, 0, 1.37));
      if (k === 'dragon') {
        if (lost) o.position.set(0.22 * Math.sin(5 * u + a), 0.92 + u, 0.6);
        else if (win) o.position.set(1.55 * u * Math.sin(a), -0.26 - u * 0.9, 1.22);
        else o.position.set(1.52 * Math.cos(a), -1.22 + 2.75 * u, -0.4);
      }
      if (k === 'jellyfish' && enter) o.position.set(1.7 * Math.cos(a), 1.67 - 3.4 * u, -0.3);
      if (k === 'angel' && enter && t > 0.73 && t < 1.42) o.rotation.y = 0;
      if (k === 'panda' && enter) {
        o.position.set(1.62 * Math.cos(a) + 0.13 * Math.sin(t * 4 + a), 1.86 - 3.55 * u, 0.46 * Math.cos(a));
        o.scale.set(0.065, 0.19, 0.038);
      }
      if (k === 'eclipse' && lost) {
        o.position.set(Math.cos(a) * u * 2, 1.16 + Math.sin(a) * u - 2.65 * u * u, 0.84);
        o.scale.multiplyScalar(t < 0.85 ? 0 : 1.55);
      }
      o.scale.multiplyScalar(Math.sin(pi * u));
      o.updateMatrix();
      this.sparks.setMatrixAt(i, o.matrix);
    }
    this.sparks.instanceMatrix.needsUpdate = true;
  }
}

export class MatchStage {
  private scene = new T.Scene();
  private camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 40);
  private seats: Actor[] = [];
  private trophy?: T.Group;
  private cup() {
    if (this.trophy) return this.trophy;
    const g = new T.Group(),
      gold = new T.MeshStandardMaterial({
        color: 0xffba32,
        metalness: 0.42,
        roughness: 0.24,
        emissive: 0x482100,
      });
    const shape = [
      [0, -1],
      [0.48, -1],
      [0.48, -0.83],
      [0.27, -0.76],
      [0.12, -0.65],
      [0.09, -0.38],
      [0.39, -0.25],
      [0.62, 0],
      [0.77, 0.82],
      [0.81, 0.89],
      [0.8, 0.97],
      [0.72, 0.97],
      [0.68, 0.8],
      [0.5, 0.08],
      [0, -0.19],
    ].map(([x, y]) => new T.Vector2(x, y));
    g.add(new T.Mesh(new T.LatheGeometry(shape, 36), gold));
    for (const side of [-1, 1]) {
      const handle = new T.Mesh(new T.TorusGeometry(0.38, 0.062, 8, 28), gold);
      handle.position.set(side * 0.69, 0.39, 0);
      handle.scale.y = 1.22;
      g.add(handle);
    }
    const base = new T.Mesh(
      new T.CylinderGeometry(0.55, 0.66, 0.29, 24),
      new T.MeshStandardMaterial({ color: 0x182440 }),
    );
    base.position.y = -1.1;
    g.add(base);
    const star = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.14 : 0.32;
      if (i) star.lineTo(Math.sin(a) * r, Math.cos(a) * r);
      else star.moveTo(0, r);
    }
    const gem = new T.Mesh(
      new T.ShapeGeometry(star),
      new T.MeshBasicMaterial({ color: 0xfffee2, side: T.DoubleSide }),
    );
    gem.position.set(0, 0.37, 0.75);
    gem.rotation.x = 0.19;
    g.add(gem);
    this.scene.add(g);
    this.trophy = g;
    return g;
  }
  photograph(renderer: T.WebGLRenderer, kinds: AvatarEmoji[], pose: number, ctx: CanvasRenderingContext2D) {
    const target = new T.WebGLRenderTarget(1280, 720);
    target.texture.colorSpace = T.SRGBColorSpace;
    const cam = new T.OrthographicCamera(-640, 640, 360, -360, 0.1, 2000);
    cam.position.z = 800;
    const old = renderer.getRenderTarget(),
      color = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha();
    const labels: number[][] = [],
      n = kinds.length;
    try {
      for (const extra of this.seats.slice(n)) extra.root.visible = false;
      const order = Array.from({ length: n }, (_, i) => i);
      const rows = n >= 6;
      if (pose !== 1) order.splice(Math.floor(((rows ? Math.floor(n / 2) : n) - 1) / 2), 0, order.shift()!);
      const r = rows ? 61 : Math.min(110, 490 / n);
      kinds.forEach((kind, i) => {
        const front = rows ? Math.floor(n / 2) : n;
        const back = rows && i >= front;
        const count = back ? n - front : front;
        const lineup = order.filter((j) => (back ? j >= front : j < front));
        const slot = lineup.indexOf(i),
          u = slot - (count - 1) / 2;
        const x = u * Math.min(rows ? 238 : 310, 1120 / count);
        const y = rows
          ? (back ? 98 : -108) + (pose === 3 ? Math.sin(slot * 3.6) * 14 : pose === 0 ? -Math.abs(u) * 7 : 0)
          : pose === 0
            ? 30 - Math.abs(u) * 23
            : pose === 1
              ? -15
              : pose === 2
                ? i
                  ? -68
                  : 36
                : Math.sin(slot * 4) * 52;
        const actor = this.seat(i, kind),
          scale = r * (i === 0 && pose === 2 ? (rows ? 1.12 : 1.05) : pose === 2 ? 0.76 : 0.91);
        actor.draw(
          pose === 3 && i % 2 ? 'lose' : pose === 1 ? 'enter' : i === 0 || pose === 3 ? 'win' : 'enter',
          pose === 3 ? 1.7 + i * 0.22 : 2.95,
          x < 0 ? -1 : 1,
          false,
        );
        actor.root.position.set(x, y, 0);
        actor.root.scale.setScalar(scale);
        actor.root.rotation.z = pose === 3 ? Math.sin(i + 1) * 0.43 : 0;
        labels.push([640 + x, 360 - y + scale * 1.37 + 20, Math.min(288, 1040 / count)]);
      });
      const cup = this.cup();
      cup.visible = pose === 0 || pose === 2;
      cup.scale.setScalar(37);
      cup.rotation.y = 0.16;
      cup.position.set(labels[0][0] - 640 + r * 0.77, 360 - labels[0][1] + r * 0.87, 230);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(this.scene, cam);
      const buf = new Uint8Array(1280 * 720 * 4);
      renderer.readRenderTargetPixels(target, 0, 0, 1280, 720, buf);
      const layer = document.createElement('canvas');
      layer.width = 1280;
      layer.height = 720;
      layer.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), 1280, 720), 0, 0);
      ctx.save();
      ctx.translate(0, 720);
      ctx.scale(1, -1);
      ctx.drawImage(layer, 0, 0);
      ctx.restore();
      return labels;
    } finally {
      renderer.setRenderTarget(old);
      renderer.setClearColor(color, alpha);
      target.dispose();
      for (const a of this.seats.splice(2)) {
        this.scene.remove(a.root);
        this.dispose(a.root);
      }
      for (const a of this.seats) { a.root.rotation.z = 0; a.root.visible = true; }
      if (this.trophy) this.trophy.visible = false;
    }
  }
  constructor(
    private dress: Dress,
    private dispose: (root: T.Group) => void,
  ) {
    const key = new T.DirectionalLight(0xfff4ea, 2.13);
    key.position.set(-4, 7, 5);
    this.scene.add(key, new T.HemisphereLight(0xfffaff, 0xc1c6ff, 1.65));
    this.camera.position.z = 12;
  }
  clear() {
    for (const actor of this.seats) {
      this.scene.remove(actor.root);
      this.dispose(actor.root);
    }
    this.seats = [];
  }
  private seat(index: number, kind: AvatarEmoji) {
    if (!Object.prototype.hasOwnProperty.call(AVATAR_EMOJIS, kind)) kind = 'smile';
    const current = this.seats[index];
    if (current?.kind === kind) return current;
    if (current) {
      this.scene.remove(current.root);
      this.dispose(current.root);
    }
    const actor = new Actor(kind, this.dress);
    this.seats[index] = actor;
    this.scene.add(actor.root);
    return actor;
  }

  // Do mesh construction, texture uploads and shader preparation before the camera clock starts.
  prepare(renderer: T.WebGLRenderer, kinds: AvatarEmoji[]) {
    if (kinds.every((kind, i) => this.seats[i]?.kind === kind)) return;
    kinds.forEach((kind, i) => {
      const actor = this.seat(i, kind);
      actor.draw('enter', 0, i ? 1 : -1, false);
      for (const mood of ['base', 'happy', 'win', 'shock'] as const)
        renderer.initTexture(getAvatarFaceTexture(actor.kind, mood));
    });
    renderer.compile(this.scene, this.camera);
  }

  render(renderer: T.WebGLRenderer, kinds: AvatarEmoji[], winner: number | null, t: number, low: boolean) {
    const entering = winner === null;
    const aspect = renderer.domElement.width / renderer.domElement.height;
    const width = 5 * aspect;
    this.camera.left = -width;
    this.camera.right = width;
    this.camera.updateProjectionMatrix();
    const fade = 1 - ease(t, entering ? 3.56 : 3.03, entering ? 4 : 3.5);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1,
        kind = kinds[i];
      const actor = this.seat(i, kind);
      const scale = entering ? Math.min(1.06, width * 0.21) : Math.min(1.22, width * 0.13);
      actor.root.position.set(side * width * (entering ? 0.55 : 0.77), entering ? 1.03 : 0, 0);
      actor.root.scale.setScalar(scale * fade * ease(t, 0, entering ? 0.74 : 0.3));
      actor.draw(entering ? 'enter' : winner === i ? 'win' : 'lose', t, side, low);
    }
    if (!entering) {
      const cup = this.cup();
      cup.visible = true;
      cup.position.set(0, 0.65 + Math.sin(t * 3) * 0.09, 1);
      cup.rotation.y = 0.42 * Math.sin(t * 2.8);
      cup.scale.setScalar(fade * ease(t, 0.06, 0.52) * 1.28);
    } else if (this.trophy) this.trophy.visible = false;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.clearDepth();
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.autoClear = auto;
    }
  }
}
