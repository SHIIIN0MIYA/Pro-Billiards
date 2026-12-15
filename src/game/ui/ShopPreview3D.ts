import * as THREE from 'three';
import type { AvatarMood } from '../constants';
import { isPlayerSkin, type PlayerSkin } from '../shop/PlayerSkins';
import { createAvatarHead, getAvatarFaceTexture } from '../graphics/AvatarArt';
import { buildPlayerAccessories, type PlayerMotion } from '../graphics/PlayerSkins3D';
import { CUE_SKINS, CueSkin, FELT_THEMES, FeltTheme } from '../constants';
import {
  createBallTexture,
  getCueFinish,
  createCuePatternTexture,
  createFeltTextures,
  createWoodTextures,
} from '../graphics/ProceduralTextures';
import { DanmakuEngine, DanmakuSkinId } from './DanmakuEngine';
import { ShopItemDef } from '../shop/ShopCatalog';

const reactions: {mood:AvatarMood; label:string; start:number}[] = [
  { mood:'base', label:'待机', start:0 },
  { mood:'charge', label:'蓄力', start:3 },
  { mood:'happy', label:'进球', start:4.5 },
  { mood:'shock', label:'犯规', start:6.6 },
  { mood:'win', label:'获胜', start:7.9 },
];

/**
 * Dedicated Interactive 3D Showroom Renderer embedded inside the Boutique Shop Modal!
 * - Players use the same animated accessories and mood textures as the table.
 * - Cue skins: museum-lit full 3D cue stick with procedural patterns, glowing rings & 360° touch/mouse orbit!
 * - Table felt skins: live miniature 3D championship pool table with bespoke artwork, 15 glossy racked balls & neon underglow!
 * - Danmaku skins: atmospheric 3D mini arena backdrop + real live sliding Danmaku preview stream!
 * Automatically stops its RAF loop whenever the Shop modal is closed (0% background GPU cost).
 */
export class ShopPreview3D {
  private canvas: HTMLCanvasElement;
  private danmakuOverlay: HTMLElement;
  private previewDanmaku: DanmakuEngine;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private viewportSize = new THREE.Vector2();
  private rootGroup: THREE.Group;
  private cueGroup: THREE.Group;
  private playerPreview?: {
    kind: PlayerSkin;
    head: THREE.Mesh<THREE.SphereGeometry,THREE.MeshPhysicalMaterial>;
    motion: PlayerMotion;
    elapsed: number;
    cycle: number;
    mood: AvatarMood;
  };
  private tableGroup: THREE.Group;
  private accentLight: THREE.PointLight;

  // Cue materials for live switching
  private cueTipMat!: THREE.MeshStandardMaterial;
  private cueFerruleMat!: THREE.MeshStandardMaterial;
  private cueShaftMat!: THREE.MeshStandardMaterial;
  private cueCollarMat!: THREE.MeshStandardMaterial;
  private cueForearmMat!: THREE.MeshPhysicalMaterial;
  private cueAccentMat!: THREE.MeshStandardMaterial;
  private cueWrapMat!: THREE.MeshStandardMaterial;
  private cueButtMat!: THREE.MeshPhysicalMaterial;

  // Miniature 3D Table materials for live switching
  private feltMat!: THREE.MeshStandardMaterial;
  private cushionMat!: THREE.MeshStandardMaterial;
  private underglowMat!: THREE.MeshBasicMaterial;
  private underglowLight!: THREE.PointLight;

  // Interactive turntable state
  private active = false;
  private rafId = 0;
  private lastTs = 0;
  private yaw = 0.45;
  private pitch = 0.34;
  private dragging = false;
  private lastPtrX = 0;
  private lastPtrY = 0;
  private activeItem: ShopItemDef | null = null;
  private danmakuIntervalId: number | null = null;
  private sampleMsgIdx = 0;

  private readonly sampleDanmakuLines = [
    '👏 漂亮！这杆走位绝了',
    '🔥 太强了，丝滑清台！',
    '🎯 神仙弧线，满分 10.0',
    '🤝 好球好球，再来一局',
  ];

  constructor(canvas: HTMLCanvasElement, danmakuOverlay: HTMLElement, private moodButton: HTMLButtonElement) {
    moodButton.addEventListener('click', () => {
      const preview = this.playerPreview;
      if (!preview) return;
      const next = (reactions.findIndex(r => r.mood === preview.mood) + 1) % reactions.length;
      preview.cycle = reactions[next].start;
      this.updatePlayer(0);
    });
    this.canvas = canvas;
    this.danmakuOverlay = danmakuOverlay;
    this.previewDanmaku = new DanmakuEngine(danmakuOverlay);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070d1a');
    this.camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 30);
    this.camera.position.set(0, 1.15, 2.55);
    this.camera.lookAt(0, 0, 0);

    // Studio 3-point lighting
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#0f172a', 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
    keyLight.position.set(2.4, 3.6, 2.2);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.1);
    rimLight.position.set(-2.5, 1.8, -2.2);
    this.scene.add(rimLight);

    this.accentLight = new THREE.PointLight('#38bdf8', 1.4, 7);
    this.accentLight.position.set(0, 1.4, 1.3);
    this.scene.add(this.accentLight);

    // Subtle reflective showroom pedestal ring
    const ringGeo = new THREE.RingGeometry(0.95, 1.03, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const pedRing = new THREE.Mesh(ringGeo, ringMat);
    pedRing.position.y = -0.34;
    this.scene.add(pedRing);

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this.cueGroup = this.buildShowcaseCue();
    this.tableGroup = this.buildShowcaseTable();
    this.rootGroup.add(this.cueGroup);
    this.rootGroup.add(this.tableGroup);

    this.bindPointerDrag();
  }

  private ensureRenderer(): boolean {
    if (this.renderer) return true;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      return true;
    } catch {
      return false;
    }
  }

  private buildShowcaseCue(): THREE.Group {
    const group = new THREE.Group();
    const stick = new THREE.Group();

    this.cueTipMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.85 });
    this.cueFerruleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22 });
    this.cueShaftMat = new THREE.MeshStandardMaterial({ color: '#e2c18f', roughness: 0.24, metalness: 0.1 });
    this.cueCollarMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.16, metalness: 0.94 });
    this.cueForearmMat = new THREE.MeshPhysicalMaterial({
      color: '#0c4a6e',
      roughness: 0.29,
      specularIntensity: 0.44,
      metalness: 0.12,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18,
    });
    this.cueAccentMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.18,
      metalness: 0.55,
      emissive: '#38bdf8',
      emissiveIntensity: 0.65,
    });
    this.cueWrapMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.72 });
    this.cueButtMat = new THREE.MeshPhysicalMaterial({
      color: '#0c4a6e',
      roughness: 0.29,
      specularIntensity: 0.44,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18,
    });

    // Scaled up slightly & centered at x=0 so the forearm/rings fill the 3D showroom cleanly!
    const scale = 1.75;
    const addCyl = (rF: number, rB: number, len: number, xStart: number, mat: THREE.Material) => {
      const geo = new THREE.CylinderGeometry(rF * scale * 1.85, rB * scale * 1.85, len * scale, 40);
      geo.rotateZ(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.x = (xStart - len * 0.5 + 0.76) * scale;
      stick.add(m);
    };

    let c = 0;
    addCyl(0.0064, 0.0068, 0.012, c, this.cueTipMat); c -= 0.012;
    addCyl(0.0068, 0.0072, 0.028, c, this.cueFerruleMat); c -= 0.028;
    addCyl(0.0072, 0.0108, 0.56, c, this.cueShaftMat); c -= 0.56;
    addCyl(0.0114, 0.0118, 0.028, c, this.cueCollarMat); c -= 0.028;
    addCyl(0.0118, 0.0138, 0.34, c, this.cueForearmMat); c -= 0.34;
    addCyl(0.0144, 0.0146, 0.022, c, this.cueAccentMat); c -= 0.022;
    addCyl(0.0142, 0.0158, 0.28, c, this.cueWrapMat); c -= 0.28;
    addCyl(0.0162, 0.0164, 0.020, c, this.cueCollarMat); c -= 0.020;
    addCyl(0.0164, 0.0176, 0.20, c, this.cueButtMat); c -= 0.20;
    addCyl(0.0176, 0.0160, 0.022, c, this.cueAccentMat);

    // Subtle floating presentation tilt
    stick.rotation.z = 0.26;
    group.add(stick);
    return group;
  }

  private buildShowcaseTable(): THREE.Group {
    const group = new THREE.Group();
    const len = 1.96;
    const wid = 0.98;
    const railW = 0.11;
    const railH = 0.068;

    const initTex = createFeltTextures('obsidian-dragon', false);
    this.feltMat = new THREE.MeshStandardMaterial({
      map: initTex.map,
      bumpMap: initTex.bumpMap,
      bumpScale: 0.0018,
      roughness: 0.78,
    });
    const feltGeo = new THREE.PlaneGeometry(len, wid);
    feltGeo.rotateX(-Math.PI / 2);
    const feltMesh = new THREE.Mesh(feltGeo, this.feltMat);
    feltMesh.position.y = 0.002;
    group.add(feltMesh);

    // Cushions
    this.cushionMat = new THREE.MeshStandardMaterial({ color: '#15161c', roughness: 0.78 });
    const addCushion = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), this.cushionMat);
      m.position.set(x, 0.02, z);
      group.add(m);
    };
    addCushion(len, 0.04, 0, -wid * 0.5 - 0.02);
    addCushion(len, 0.04, 0, wid * 0.5 + 0.02);
    addCushion(0.04, wid, -len * 0.5 - 0.02, 0);
    addCushion(0.04, wid, len * 0.5 + 0.02, 0);

    // Walnut wood outer rails
    const wood = createWoodTextures();
    const woodMat = new THREE.MeshPhysicalMaterial({
      map: wood.map,
      bumpMap: wood.bumpMap,
      bumpScale: 0.002,
      roughness: 0.28,
      clearcoat: 0.72,
    });
    const addRail = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, railH, d), woodMat);
      m.position.set(x, 0.022, z);
      group.add(m);
    };
    addRail(len + railW * 2 + 0.08, railW, 0, -(wid * 0.5 + 0.04 + railW * 0.5));
    addRail(len + railW * 2 + 0.08, railW, 0, wid * 0.5 + 0.04 + railW * 0.5);
    addRail(railW, wid + 0.08, -(len * 0.5 + 0.04 + railW * 0.5), 0);
    addRail(railW, wid + 0.08, len * 0.5 + 0.04 + railW * 0.5, 0);

    // Dark chassis apron + glowing underglow trim strip
    const apronMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55, metalness: 0.35 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(len + 0.16, 0.16, wid + 0.16), apronMat);
    apron.position.y = -0.095;
    group.add(apron);

    this.underglowMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(len + 0.175, 0.016, wid + 0.175), this.underglowMat);
    glowStrip.position.y = -0.155;
    group.add(glowStrip);

    this.underglowLight = new THREE.PointLight('#facc15', 1.2, 4);
    this.underglowLight.position.set(0, -0.26, 0);
    group.add(this.underglowLight);

    // 6 dark pocket mouths
    const pocketMat = new THREE.MeshBasicMaterial({ color: '#030712' });
    const pocketGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.046, 20);
    const pocketPts = [
      [-len * 0.5, -wid * 0.5],
      [len * 0.5, -wid * 0.5],
      [-len * 0.5, wid * 0.5],
      [len * 0.5, wid * 0.5],
      [0, -wid * 0.5 - 0.018],
      [0, wid * 0.5 + 0.018],
    ];
    for (const [px, pz] of pocketPts) {
      const pk = new THREE.Mesh(pocketGeo, pocketMat);
      pk.position.set(px, 0.022, pz);
      group.add(pk);
    }

    // Mini glossy cue ball + triangle rack of 15 balls so players see ball readability on every felt!
    const R = 0.025;
    const sphereGeo = new THREE.SphereGeometry(R, 20, 16);
    const addBall = (id: number, x: number, z: number) => {
      const m = new THREE.Mesh(
        sphereGeo,
        new THREE.MeshPhysicalMaterial({
          map: createBallTexture(id),
          roughness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
        })
      );
      m.position.set(x, R + 0.002, z);
      group.add(m);
    };
    addBall(0, -len * 0.26, 0);
    const rackOrder = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
    let idx = 0;
    const apexX = len * 0.24;
    const rowDx = R * Math.sqrt(3) * 1.02;
    const colDz = R * 2.02;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col <= row; col++) {
        const bx = apexX + row * rowDx;
        const bz = (col - row * 0.5) * colDz;
        addBall(rackOrder[idx++], bx, bz);
      }
    }

    return group;
  }

  private bindPointerDrag(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPtrX;
      const dy = e.clientY - this.lastPtrY;
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
      this.yaw += dx * 0.011;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.008, -0.35, 1.15);
    });
    const endDrag = (e: PointerEvent) => {
      this.dragging = false;
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  private clearPlayer(): void {
    if (!this.playerPreview) return;
    const {head} = this.playerPreview;
    this.rootGroup.remove(head);
    const materials = new Set<THREE.Material>();
    const geometries = new Set<THREE.BufferGeometry>();
    head.traverse(obj => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (obj instanceof THREE.Mesh) {
        materials.add(obj.material);
        geometries.add(obj.geometry);
      }
    });
    materials.forEach(mat=>mat.dispose());
    geometries.forEach(geo=>geo.dispose());
    this.playerPreview = undefined;
    this.moodButton.classList.add('hidden');
  }

  private showPlayer(kind: PlayerSkin): void {
    this.cueGroup.visible = this.tableGroup.visible = false;
    this.danmakuOverlay.classList.add('hidden');
    const map = getAvatarFaceTexture(kind,'base');
    const head = new THREE.Mesh(createAvatarHead(1),new THREE.MeshPhysicalMaterial({
      map, emissiveMap:map, emissive:'#ffffff', emissiveIntensity:.26, specularIntensity:.3,
      roughness:.46,clearcoat:.12,clearcoatRoughness:.32,
    }));
    head.rotation.y = -Math.PI / 2;
    head.scale.setScalar(.26);
    const motion = buildPlayerAccessories(head,kind,1);
    const bow = new THREE.MeshStandardMaterial({color:this.activeItem!.accentColor,roughness:.33});
    for (const side of [-1,1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(.2,.38,8),bow);
      wing.position.set(.42,-1.12,side*.19);
      wing.rotation.x=-side*Math.PI/2;
      wing.scale.x=.45;
      head.add(wing);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),bow);
    knot.position.set(.47,-1.12,0);
    head.add(knot);
    this.rootGroup.add(head);
    this.playerPreview={kind,head,motion,elapsed:0,cycle:0,mood:'base'};
    this.moodButton.textContent = reactions[0].label + '  ›';
    this.moodButton.classList.remove('hidden');
    this.yaw = .16;
    this.pitch = .1;
  }

  private updatePlayer(dt: number): void {
    const preview = this.playerPreview!;
    const {head,kind,motion} = preview;
    const t = preview.elapsed += dt;
    preview.cycle = (preview.cycle + dt) % 10;
    let index = reactions.length-1;
    while (index > 0 && preview.cycle < reactions[index].start) index--;
    const {mood, label} = reactions[index];
    if (mood !== preview.mood) {
      head.material.map = head.material.emissiveMap = getAvatarFaceTexture(kind,mood);
      preview.mood = mood;
      this.moodButton.textContent = label + '  ›';
    }
    motion(t,mood);
    head.position.y = Math.sin(t*2.8)*.012;
    const yaw = this.yaw + .20*Math.sin(.88*t);
    const dist = 1.44 / Math.min(1,this.camera.aspect);
    this.camera.position.set(Math.sin(yaw)*Math.cos(this.pitch)*dist,.08+Math.sin(this.pitch)*dist,
      Math.cos(yaw)*Math.cos(this.pitch)*dist);
    this.camera.lookAt(0,.08,0);
  }

  public showItem(item: ShopItemDef): void {
    this.clearPlayer();
    this.activeItem = item;
    this.accentLight.color.set(item.accentColor);
    this.stopDanmakuLoop();

    if (item.category === 'avatar' && isPlayerSkin(item.skinId)) {
      this.showPlayer(item.skinId);
    } else if (item.category === 'cue') {
      this.cueGroup.visible = true;
      this.tableGroup.visible = false;
      this.danmakuOverlay.classList.add('hidden');
      this.applyCueSkin(item.skinId as CueSkin);
      this.pitch = 0.22;
      this.yaw = 0.35;
    } else if (item.category === 'felt') {
      this.cueGroup.visible = false;
      this.tableGroup.visible = true;
      this.danmakuOverlay.classList.add('hidden');
      this.applyFeltSkin(item.skinId as FeltTheme);
      this.pitch = 0.62;
      this.yaw = -0.32;
    } else {
      // Danmaku: show subtle sleek dark table stage behind live sliding danmaku stream!
      this.cueGroup.visible = false;
      this.tableGroup.visible = true;
      this.applyFeltSkin('obsidian-dragon');
      this.pitch = 0.46;
      this.yaw = 0.2;
      this.danmakuOverlay.classList.remove('hidden');
      this.startDanmakuLoop(item.skinId as DanmakuSkinId, item.name);
    }
  }

  private applyCueSkin(skinId: CueSkin): void {
    const skin = CUE_SKINS[skinId] ?? CUE_SKINS['classic-maple'];
    this.cueTipMat.color.set(skin.tip);
    this.cueFerruleMat.color.set(skin.ferrule);
    this.cueShaftMat.color.set(skin.shaft);
    if (skin.carbonShaft) {
      this.cueShaftMat.map = getCueFinish('carbon');
      this.cueShaftMat.roughness = 0.35;
      this.cueShaftMat.metalness = 0.32;
    } else {
      this.cueShaftMat.map = getCueFinish('maple');
      this.cueShaftMat.roughness = 0.22;
      this.cueShaftMat.metalness = 0.08;
    }

    this.cueCollarMat.color.set(skin.collar);
    if (skin.pattern) {
      const pTex = createCuePatternTexture(skin.pattern);
      this.cueForearmMat.color.set('#ffffff');
      this.cueForearmMat.map = pTex;
      this.cueButtMat.color.set('#ffffff');
      this.cueButtMat.map = pTex;
    } else {
      this.cueForearmMat.map = null;
      this.cueForearmMat.color.set(skin.forearm);
      this.cueButtMat.map = null;
      this.cueButtMat.color.set(skin.butt);
    }
    this.cueForearmMat.needsUpdate = true;
    this.cueButtMat.needsUpdate = true;
    this.cueAccentMat.color.set(skin.accent);
    this.cueAccentMat.emissive.set(skin.accent);
    this.cueAccentMat.emissiveIntensity = skin.emissiveGlow ?? 0.35;
    this.cueWrapMat.map = getCueFinish('wrap');
    this.cueWrapMat.color.set(skin.wrap);
  }

  private applyFeltSkin(themeId: FeltTheme): void {
    const pal = FELT_THEMES[themeId] ?? FELT_THEMES['tournament-blue'];
    const tex = createFeltTextures(themeId, false);
    this.feltMat.map?.dispose();
    this.feltMat.bumpMap?.dispose();
    this.feltMat.map = tex.map;
    this.feltMat.bumpMap = tex.bumpMap;
    this.feltMat.needsUpdate = true;
    this.cushionMat.color.set(pal.railCloth);
    this.underglowMat.color.set(pal.underglow);
    this.underglowLight.color.set(pal.underglow);
  }

  private startDanmakuLoop(skinId: DanmakuSkinId, skinName: string): void {
    this.previewDanmaku.clear();
    const fireOne = () => {
      const text = this.sampleDanmakuLines[this.sampleMsgIdx++ % this.sampleDanmakuLines.length];
      this.previewDanmaku.fire({
        text,
        senderName: skinName,
        senderRole: this.sampleMsgIdx % 2 === 0 ? 'p0' : 'spectator',
        skinId,
      });
    };
    fireOne();
    window.setTimeout(() => {
      if (this.active && this.activeItem?.category === 'danmaku' && this.activeItem.skinId === skinId) {
        fireOne();
      }
    }, 650);
    this.danmakuIntervalId = window.setInterval(() => {
      if (!this.active) return;
      fireOne();
    }, 1750);
  }

  private stopDanmakuLoop(): void {
    if (this.danmakuIntervalId !== null) {
      window.clearInterval(this.danmakuIntervalId);
      this.danmakuIntervalId = null;
    }
    this.previewDanmaku.clear();
  }

  public start(): void {
    if (this.active) return;
    if (!this.ensureRenderer()) return;
    this.active = true;
    this.lastTs = performance.now();
    this.syncSize();
    this.loop(this.lastTs);
  }

  public stop(): void {
    this.active = false;
    this.clearPlayer();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.stopDanmakuLoop();
  }

  public syncSize(): void {
    if (!this.renderer) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(180, Math.round(rect.width));
    const h = Math.max(120, Math.round(rect.height));
    const size = this.renderer.getSize(this.viewportSize);
    if (size.x === w && size.y === h && this.camera.aspect === w / h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop = (ts: number): void => {
    if (!this.active) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    this.syncSize();

    if (this.playerPreview) {
      this.updatePlayer(dt);
      this.renderer?.render(this.scene,this.camera);
      return;
    }
    if (!this.dragging) {
      this.yaw += dt * (this.activeItem?.category === 'cue' ? 0.55 : 0.34);
    }

    const cue = this.cueGroup.visible;
    const pitch = Math.max(0.12, this.pitch);
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);
    // Fit the tilted cue ends or all four table corners as the camera orbits.
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 0.93;
    const halfWidth = halfHeight * this.camera.aspect;
    let dist = cue ? 2.45 : 2.35;
    for (const side of [-1, 1]) {
      const x = side * (cue ? 1.34 : 1.14);
      const y = cue ? side * 0.35 : 0;
      for (const z of cue ? [0] : [-0.65, 0.65]) {
        const along = x * sinYaw + z * cosYaw;
        const depth = along * Math.cos(pitch) + y * Math.sin(pitch);
        const right = Math.abs(x * cosYaw - z * sinYaw) + 0.05;
        const up = Math.abs(y * Math.cos(pitch) - along * Math.sin(pitch)) + (cue ? 0.09 : 0.14);
        dist = Math.max(dist, depth + right / halfWidth, depth + up / halfHeight);
      }
    }
    const horiz = Math.cos(pitch) * dist;
    const centerY = cue ? 0 : -0.05;
    this.camera.position.set(sinYaw * horiz, centerY + Math.sin(pitch) * dist, cosYaw * horiz);
    this.camera.lookAt(0, centerY, 0);

    // Gentle floating levitation for cue showcase
    if (this.cueGroup.visible) {
      this.cueGroup.position.y = Math.sin(ts * 0.0024) * 0.035;
    }

    this.renderer?.render(this.scene, this.camera);
  };
}
