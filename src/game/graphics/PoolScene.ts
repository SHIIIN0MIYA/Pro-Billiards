import * as THREE from 'three';
import {
  AVATAR_HALOS,
  AvatarEmoji,
  AvatarHaloColor,
  AvatarMood,
  CUE_SKINS,
  CueSkin,
  FELT_THEMES,
  FeltTheme,
  TABLE,
} from '../constants';
import { AimPrediction, BallState, BilliardsPhysics } from '../physics/BilliardsPhysics';
import { RefereeCharacter, RefereeGesture, SpectatorCrowd } from './ArenaCharacters';
import {
  createArenaEnvMap,
  createArenaWoodFloorTexture,
  createBallTexture,
  createCarbonTexture,
  createCarpetTexture,
  createContactShadowTexture,
  createConveyorBeltTexture,
  createDynamicArenaScoreboard,
  createFeltTextures,
  createSpectatorNameTagTexture,
  createWoodTextures,
  getAvatarFaceTexture,
  ScoreboardRenderData,
} from './ProceduralTextures';

export type CameraMode = 'orbit3d' | 'topdown' | 'freeroam';
export type AimGuideMode = 'full' | 'line-only' | 'off';

export type SmileyAvatarRole = 'player0' | 'player1' | 'spectator';

interface FloatingSmileyAvatar {
  clientId: string;
  name: string;
  role: SmileyAvatarRole;
  baseEmoji: AvatarEmoji;
  mood: AvatarMood;
  haloHex: string;
  moodPop: number;
  group: THREE.Group;
  headMesh: THREE.Mesh;
  headMat: THREE.MeshPhysicalMaterial;
  haloMat: THREE.MeshBasicMaterial;
  tagSprite: THREE.Sprite;
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetPitch: number;
  bobPhase: number;
  bobAmp: number;
  isLocalPlayer: boolean;
  hideLocally: boolean;
}

interface ChalkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ReturnBallTransit {
  id: number;
  slotIndex: number;
  waypoints: THREE.Vector3[];
  segmentIndex: number;
  segmentProgress: number; // meters traveled along current segment
  arrived: boolean;
}

export class PoolScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private ballMeshes: THREE.Mesh[] = [];
  private shadowDecals: THREE.Mesh[] = [];
  private feltMesh!: THREE.Mesh;
  private cushionClothMaterials: THREE.MeshStandardMaterial[] = [];
  private canopyGroup = new THREE.Group();
  private lightBeamGroup = new THREE.Group();

  // Live 3D Arena Scoreboard, Referee & Audience Crowd
  private arenaScoreboard = createDynamicArenaScoreboard();
  public readonly referee = new RefereeCharacter();
  public readonly crowd = new SpectatorCrowd();

  // Table underglow LED ambiance
  private underglowMat!: THREE.MeshBasicMaterial;
  private underglowLight!: THREE.PointLight;

  // Under-table motorized ball return system & front tray state
  private returnTransits: ReturnBallTransit[] = [];
  private conveyorBeltTex: THREE.CanvasTexture | null = null;
  private elevatorBeltTex: THREE.CanvasTexture | null = null;
  private conveyorRollers: THREE.Mesh[] = [];
  private pulleyWheels: THREE.Mesh[] = [];
  private motorLedMat!: THREE.MeshBasicMaterial;
  private readonly trayZ = TABLE.HALF_WIDTH + TABLE.RAIL_WIDTH + 0.036;
  private readonly trayY = -0.044;
  private readonly spineY = -0.285;
  private readonly elevatorX = 0.44;
  private readonly tmpTransitDir = new THREE.Vector3();
  private readonly tmpTransitAxis = new THREE.Vector3();
  private readonly tmpTransitQuat = new THREE.Quaternion();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  // Cue stick rig & live-swappable skin materials
  private cuePivot = new THREE.Group();
  private cueStickGroup = new THREE.Group();
  private cueTipMat!: THREE.MeshStandardMaterial;
  private cueFerruleMat!: THREE.MeshStandardMaterial;
  private cueShaftMat!: THREE.MeshStandardMaterial;
  private cueCollarMat!: THREE.MeshStandardMaterial;
  private cueForearmMat!: THREE.MeshPhysicalMaterial;
  private cueAccentMat!: THREE.MeshStandardMaterial;
  private cueWrapMat!: THREE.MeshStandardMaterial;
  private cueButtMat!: THREE.MeshPhysicalMaterial;
  private carbonTex: THREE.CanvasTexture | null = null;
  private cuePullOffset = 0;
  private cueStrikeAnim = 0;
  private cueStrikeFrom = 0;

  // Aiming guide objects
  private aimGroup = new THREE.Group();
  private mainAimLine!: THREE.Line;
  private targetAimLine!: THREE.Line;
  private deflectAimLine!: THREE.Line;
  private ghostBallMesh!: THREE.Mesh;
  private ghostRingMesh!: THREE.Mesh;
  private rollStopRingMesh!: THREE.Mesh;
  private targetStopRingMesh!: THREE.Mesh;
  private cuePowerScaleGroup = new THREE.Group();
  private cuePowerBarFill!: THREE.Mesh;
  private cueLastPowerTick!: THREE.Mesh;
  private aimGuideMode: AimGuideMode = 'full';
  private readonly maxAimPoints = 96;

  // Ball-in-hand helpers & Call-Pocket 3D glowing pocket beacons
  private cuePlaceRing!: THREE.Mesh;
  private cuePlaceCrosshair!: THREE.LineSegments;
  private kitchenOverlay!: THREE.Mesh;
  private pocketCallRings: THREE.Mesh[] = [];
  private pocketCallCoords: Array<{ x: number; z: number }> = [];

  // Chalk dust particles
  private chalkParticles: ChalkParticle[] = [];

  // Camera state
  public cameraMode: CameraMode = 'orbit3d';
  public aimAngle = 0; // Radians in XZ plane (0 = +X toward rack)
  public camElevation = 0.42; // Radians (~24°)
  public camDistance = 1.38;

  // First-person free-roam state (for players walking around the table & free-roaming LAN spectators)
  public freePos = new THREE.Vector3(-1.85, 0.72, 0.85);
  public freeYaw = 0;
  public freePitch = -0.32;

  // Floating 3D dynamic-mood emoji avatars for participating players & remote LAN spectators
  private spectatorAvatars = new Map<string, FloatingSmileyAvatar>();

  private smoothCamPos = new THREE.Vector3(-2.1, 1.05, 0);
  private smoothCamLook = new THREE.Vector3(0, 0.04, 0);
  private isShotCameraActive = false;
  private shotCamSideZ = 1;
  private menuOrbitAngle = 0.55;

  // Raycasting plane for mouse/touch placement
  private readonly tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TABLE.BALL_RADIUS);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(private readonly container: HTMLElement, feltTheme: FeltTheme = 'tournament-blue') {
    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1320');
    this.scene.fog = new THREE.FogExp2('#0c1320', 0.048);
    this.scene.environment = createArenaEnvMap(this.renderer);

    // 3. Camera
    const aspect = Math.max(0.5, container.clientWidth / Math.max(1, container.clientHeight));
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.05, 35);
    this.camera.position.copy(this.smoothCamPos);

    // 4. Build lights, arena, table, motorized under-table ball return & tray, balls, cue, guides
    this.buildLighting();
    this.buildArenaRoom();
    this.buildPoolTable(feltTheme);
    this.buildBallReturnTray();
    this.buildUnderTableReturnMechanism();
    this.buildBalls();
    this.buildCueStick('classic-maple');
    this.buildAimingGuides();
    this.buildBallInHandHelpers();
    this.buildPocketCallMarkers();

    window.addEventListener('resize', this.handleResize);
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }

  public handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private buildLighting(): void {
    // Rich balanced arena hemisphere fill so lower cabinet, pedestals, referee & crowd never crush to dead black!
    const hemi = new THREE.HemisphereLight('#e8f2ff', '#4b5e7a', 1.05);
    this.scene.add(hemi);

    // Subtle soft ambient lift for dark surfaces
    const amb = new THREE.AmbientLight('#364966', 0.42);
    this.scene.add(amb);

    // Main tournament overhead directional light with crisp tight shadow frustum
    const mainLight = new THREE.DirectionalLight('#fff9f0', 2.0);
    mainLight.position.set(0.18, 3.6, 0.22);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    mainLight.shadow.camera.near = 1.5;
    mainLight.shadow.camera.far = 6.5;
    mainLight.shadow.camera.left = -1.75;
    mainLight.shadow.camera.right = 1.75;
    mainLight.shadow.camera.top = 1.15;
    mainLight.shadow.camera.bottom = -1.15;
    mainLight.shadow.bias = -0.00035;
    mainLight.shadow.normalBias = 0.006;
    this.scene.add(mainLight);

    // Dual arena spotlights above left and right halves of the table
    const spotLeft = new THREE.SpotLight('#fff9f0', 3.8, 8.5, Math.PI * 0.46, 0.65, 1.25);
    spotLeft.position.set(-0.62, 2.35, 0);
    spotLeft.target.position.set(-0.55, 0, 0);
    this.scene.add(spotLeft, spotLeft.target);

    const spotRight = new THREE.SpotLight('#fff9f0', 3.8, 8.5, Math.PI * 0.46, 0.65, 1.25);
    spotRight.position.set(0.62, 2.35, 0);
    spotRight.target.position.set(0.55, 0, 0);
    this.scene.add(spotRight, spotRight.target);

    // Front & back soft fill lights so table apron, ball return tray, referee & spectator tiers show rich depth
    const frontFill = new THREE.PointLight('#93c5fd', 2.2, 9.0, 1.3);
    frontFill.position.set(0, 0.55, 2.55);
    this.scene.add(frontFill);

    const backFill = new THREE.PointLight('#c7d9f8', 2.2, 9.0, 1.3);
    backFill.position.set(0, 1.15, -2.65);
    this.scene.add(backFill);
  }

  private buildArenaRoom(): void {
    // 1. Rich dark architectural wood-plank arena floor
    const woodFloorTex = createArenaWoodFloorTexture();
    const floorGeo = new THREE.CircleGeometry(12.5, 56);
    const floorMat = new THREE.MeshStandardMaterial({
      map: woodFloorTex,
      roughness: 0.68,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -TABLE.TABLE_HEIGHT;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 2. Woven Championship Navy Stage Carpet with brushed-metal trim border
    const carpetTex = createCarpetTexture();
    const rugGeo = new THREE.PlaneGeometry(6.5, 4.9);
    const rugMat = new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const rug = new THREE.Mesh(rugGeo, rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = -TABLE.TABLE_HEIGHT + 0.004;
    rug.receiveShadow = true;
    this.scene.add(rug);

    // Subtle glowing circular floor stage ring
    const stageBorderGeo = new THREE.RingGeometry(3.62, 3.66, 64);
    stageBorderGeo.rotateX(-Math.PI / 2);
    const stageBorderMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.16,
    });
    const stageBorder = new THREE.Mesh(stageBorderGeo, stageBorderMat);
    stageBorder.position.y = -TABLE.TABLE_HEIGHT + 0.006;
    this.scene.add(stageBorder);

    // 3. Tournament Perimeter Barriers (赛事围挡) framing the arena stage
    this.buildTournamentBarriers();

    // 4. Pro Player Lounge Seating Zones — cleanly facing directly toward the pool table center (0, 0)!
    this.buildPlayerLounge(-2.95, 1.92, Math.atan2(2.95, -1.92));
    this.buildPlayerLounge(2.95, -1.92, Math.atan2(-2.95, 1.92));

    // 5. Moody architectural arena walls, tiered bleachers & structural columns
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#0a0f19',
      roughness: 0.88,
      metalness: 0.1,
      side: THREE.BackSide,
    });
    const arenaCyl = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 6.4, 36, 1, true), wallMat);
    arenaCyl.position.y = 2.0;
    this.scene.add(arenaCyl);

    const tierMat = new THREE.MeshStandardMaterial({
      color: '#111929',
      roughness: 0.86,
      metalness: 0.06,
    });
    const tierEdgeMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.18,
    });
    for (let t = 0; t < 3; t++) {
      const rInner = 4.9 + t * 0.82;
      const rOuter = rInner + 0.78;
      const h = 0.34 + t * 0.34;
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(rOuter, rOuter, h, 36, 1, true), tierMat);
      tier.position.y = -TABLE.TABLE_HEIGHT + h * 0.5;
      this.scene.add(tier);

      const capGeo = new THREE.RingGeometry(rInner, rOuter, 36);
      capGeo.rotateX(-Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, tierMat);
      cap.position.y = -TABLE.TABLE_HEIGHT + h;
      this.scene.add(cap);

      // Subtle step-edge guide strip on each spectator bleacher tier
      const stepGlow = new THREE.Mesh(new THREE.RingGeometry(rInner, rInner + 0.02, 48), tierEdgeMat);
      stepGlow.rotation.x = -Math.PI / 2;
      stepGlow.position.y = -TABLE.TABLE_HEIGHT + h + 0.004;
      this.scene.add(stepGlow);
    }

    // Architectural perimeter pillars
    const colMat = new THREE.MeshStandardMaterial({ color: '#141e30', roughness: 0.62, metalness: 0.28 });
    const colGeo = new THREE.BoxGeometry(0.28, 5.4, 0.28);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + Math.PI / 12;
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(Math.cos(ang) * 7.8, 1.8, Math.sin(ang) * 7.8);
      col.rotation.y = -ang;
      this.scene.add(col);
    }

    // 6. Live-Synced 3D Arena LED Scoreboards on far front & back walls!
    const bannerMat = new THREE.MeshBasicMaterial({
      map: this.arenaScoreboard.texture,
      transparent: true,
      opacity: 0.92,
    });
    const bannerFrameMat = new THREE.MeshStandardMaterial({
      color: '#141b26',
      roughness: 0.38,
      metalness: 0.78,
    });
    for (const sz of [-1, 1]) {
      const screenGroup = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.08, 0.12), bannerFrameMat);
      screenGroup.add(frame);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(3.92, 0.94), bannerMat);
      face.position.z = 0.065;
      screenGroup.add(face);
      screenGroup.position.set(0, 1.56, sz * 5.65);
      if (sz > 0) screenGroup.rotation.y = Math.PI;
      this.scene.add(screenGroup);
    }

    // 7. Floor-standing wooden cue rack + Articulated 3D Referee + 135-person Spectator Crowd!
    this.buildBackgroundCueRack();
    this.scene.add(this.referee.root);
    this.scene.add(this.crowd.root);

    // 8. Overhead suspended tournament lighting canopy (clean physical LED fixture, no harsh cone haze!)
    const canopyGroup = this.canopyGroup;
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#1e2532',
      roughness: 0.35,
      metalness: 0.82,
    });
    const diffuserMat = new THREE.MeshBasicMaterial({ color: '#fffdf7' });

    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 0.76), frameMat);
    canopyGroup.add(housing);
    const diffuser = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.62), diffuserMat);
    diffuser.rotation.x = Math.PI / 2;
    diffuser.position.y = -0.048;
    canopyGroup.add(diffuser);

    const cableGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.8, 8);
    for (const sx of [-0.85, 0.85]) {
      for (const sz of [-0.25, 0.25]) {
        const cable = new THREE.Mesh(cableGeo, frameMat);
        cable.position.set(sx, 0.9, sz);
        canopyGroup.add(cable);
      }
    }
    canopyGroup.position.set(0, 3.85, 0);
    this.scene.add(canopyGroup);
  }

  private buildTournamentBarriers(): void {
    const group = new THREE.Group();
    const panelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72, metalness: 0.12 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#8a96a8', roughness: 0.25, metalness: 0.88 });
    const neonTrimMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.65 });

    const bx = 3.55;
    const bz = 2.68;
    const h = 0.48;
    const yBase = -TABLE.TABLE_HEIGHT + h * 0.5;

    const addWallSegment = (x: number, z: number, lenX: number, lenZ: number) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(lenX, h, lenZ), panelMat);
      panel.position.set(x, yBase, z);
      group.add(panel);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(lenX + 0.01, 0.025, lenZ + 0.01), chromeMat);
      cap.position.set(x, -TABLE.TABLE_HEIGHT + h + 0.012, z);
      group.add(cap);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(lenX + 0.008, 0.012, lenZ + 0.008), neonTrimMat);
      strip.position.set(x, -TABLE.TABLE_HEIGHT + h - 0.055, z);
      group.add(strip);
    };

    // Front & back barriers (leave subtle player entry gaps on sides)
    addWallSegment(0, -bz, bx * 1.9, 0.06);
    addWallSegment(0, bz, bx * 1.9, 0.06);
    // Left & right barriers
    addWallSegment(-bx, 0, 0.06, bz * 1.75);
    addWallSegment(bx, 0, 0.06, bz * 1.75);

    this.scene.add(group);
  }

  private buildPlayerLounge(x: number, z: number, rotY: number): void {
    const lounge = new THREE.Group();
    const leatherMat = new THREE.MeshStandardMaterial({ color: '#1b202b', roughness: 0.58, metalness: 0.08 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.24, metalness: 0.88 });
    const towelMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.92 });
    const bottleMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
      clearcoat: 1,
    });

    // Sleek Pro Player Chair
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.44), leatherMat);
    seat.position.set(0, 0.44, 0);
    lounge.add(seat);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.07), leatherMat);
    backrest.position.set(0, 0.68, -0.19);
    backrest.rotation.x = -0.12;
    lounge.add(backrest);

    for (const lx of [-0.19, 0.19]) {
      for (const lz of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.44, 8), chromeMat);
        leg.position.set(lx, 0.22, lz);
        lounge.add(leg);
      }
    }

    // Small Round Side Table beside chair
    const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.025, 20), leatherMat);
    tblTop.position.set(0.46, 0.54, 0.04);
    lounge.add(tblTop);
    const tblStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.54, 10), chromeMat);
    tblStem.position.set(0.46, 0.27, 0.04);
    lounge.add(tblStem);
    const tblBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.02, 16), chromeMat);
    tblBase.position.set(0.46, 0.01, 0.04);
    lounge.add(tblBase);

    // Folded white player towel & water bottle on side table
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.11), towelMat);
    towel.position.set(0.41, 0.566, 0.06);
    towel.rotation.y = 0.25;
    lounge.add(towel);

    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.17, 12), bottleMat);
    bottle.position.set(0.54, 0.635, -0.02);
    lounge.add(bottle);

    lounge.position.set(x, -TABLE.TABLE_HEIGHT, z);
    lounge.rotation.y = rotY;
    this.scene.add(lounge);
  }

  private buildBackgroundCueRack(): void {
    const rack = new THREE.Group();
    const darkWood = new THREE.MeshStandardMaterial({ color: '#2b1810', roughness: 0.55, metalness: 0.1 });
    const shaftMat = new THREE.MeshStandardMaterial({ color: '#c8a878', roughness: 0.38 });
    const buttMat = new THREE.MeshStandardMaterial({ color: '#1b1514', roughness: 0.35 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.22), darkWood);
    base.position.y = 0.02;
    rack.add(base);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.14), darkWood);
    topBar.position.y = 1.02;
    rack.add(topBar);

    for (const px of [-0.30, 0.30]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.05), darkWood);
      post.position.set(px, 0.52, -0.04);
      rack.add(post);
    }

    // 4 resting billiard cues
    for (let i = 0; i < 4; i++) {
      const cx = -0.21 + i * 0.14;
      const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.72, 10), buttMat);
      butt.position.set(cx, 0.40, 0);
      rack.add(butt);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 0.76, 10), shaftMat);
      shaft.position.set(cx, 1.14, 0);
      rack.add(shaft);
    }

    rack.position.set(-3.08, -TABLE.TABLE_HEIGHT, -2.28);
    rack.rotation.y = Math.atan2(3.08, 2.28);
    this.scene.add(rack);
  }

  private buildPoolTable(theme: FeltTheme): void {
    const HL = TABLE.HALF_LENGTH;
    const HW = TABLE.HALF_WIDTH;
    const cg = TABLE.CORNER_GAP;
    const sg = TABLE.SIDE_GAP;
    const rw = TABLE.RAIL_WIDTH;
    const rh = TABLE.RAIL_HEIGHT;

    const feltTex = createFeltTextures(theme);
    const woodTex = createWoodTextures();
    const palette = FELT_THEMES[theme];

    const pocketDefs = [
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, r: 0.054, corner: true, sx: -1, sz: -1 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, r: 0.054, corner: true, sx: 1, sz: -1 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, r: 0.054, corner: true, sx: 1, sz: 1 },
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, r: 0.054, corner: true, sx: -1, sz: 1 },
      { x: 0, z: -HW - TABLE.SIDE_POCKET_OFFSET, r: 0.051, corner: false, sx: 0, sz: -1 },
      { x: 0, z: HW + TABLE.SIDE_POCKET_OFFSET, r: 0.051, corner: false, sx: 0, sz: 1 },
    ];

    // 1. Real Cutout Slate Playing Surface (Shape with 6 real circular pocket holes!)
    // Shape sits in XY, then rotated -90° around X so shape +Y maps to world -Z.
    const bedPad = 0.052;
    const bedShape = new THREE.Shape();
    bedShape.moveTo(-HL - bedPad, -HW - bedPad);
    bedShape.lineTo(HL + bedPad, -HW - bedPad);
    bedShape.lineTo(HL + bedPad, HW + bedPad);
    bedShape.lineTo(-HL - bedPad, HW + bedPad);
    bedShape.closePath();

    for (const pk of pocketDefs) {
      const holePath = new THREE.Path();
      holePath.absarc(pk.x, -pk.z, pk.r, 0, Math.PI * 2, true);
      bedShape.holes.push(holePath);
    }

    const feltGeo = new THREE.ShapeGeometry(bedShape, 28);
    // Remap planar UVs so texture aligns identically with playing surface [-HL..HL, -HW..HW]
    const posAttr = feltGeo.attributes.position as THREE.BufferAttribute;
    const uvAttr = feltGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      uvAttr.setXY(i, (px + HL) / (HL * 2), (py + HW) / (HW * 2));
    }
    uvAttr.needsUpdate = true;

    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTex.map,
      bumpMap: feltTex.bumpMap,
      bumpScale: 0.0022,
      roughness: 0.86,
      metalness: 0.02,
    });
    this.feltMesh = new THREE.Mesh(feltGeo, feltMat);
    this.feltMesh.rotation.x = -Math.PI / 2;
    this.feltMesh.position.y = 0;
    this.feltMesh.receiveShadow = true;
    this.scene.add(this.feltMesh);

    // 2. Angled / Mitered Felt Cushions (matching the exact 142° corner & 104° side jaws!)
    const cushionMat = new THREE.MeshStandardMaterial({
      color: palette.railCloth,
      bumpMap: feltTex.bumpMap,
      bumpScale: 0.0018,
      roughness: 0.82,
      metalness: 0.02,
    });
    this.cushionClothMaterials.push(cushionMat);

    const cDepth = 0.046;
    const cHeight = 0.036;
    const cjInset = 0.052; // Mitered corner jaw taper along cushion back
    const sjInset = 0.014; // Mitered side jaw taper

    const buildMiteredCushion = (pts: Array<[number, number]>) => {
      // pts are in world (x, z); convert to shape (x, -z) then rotateX(-PI/2)
      const shape = new THREE.Shape();
      pts.forEach(([x, z], idx) => {
        if (idx === 0) shape.moveTo(x, -z);
        else shape.lineTo(x, -z);
      });
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: cHeight - 0.003,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.0025,
        bevelSegments: 2,
      });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, cushionMat);
      mesh.position.y = 0.001;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // 4 long cushions with authentic angled pocket jaws at both ends
    for (const sz of [-1, 1]) {
      const noseZ = sz * HW;
      const backZ = sz * (HW + cDepth);
      // Left half long cushion
      buildMiteredCushion([
        [-HL + cg, noseZ],
        [-sg, noseZ],
        [-sg + sjInset, backZ],
        [-HL + cg - cjInset, backZ],
      ]);
      // Right half long cushion
      buildMiteredCushion([
        [sg, noseZ],
        [HL - cg, noseZ],
        [HL - cg + cjInset, backZ],
        [sg - sjInset, backZ],
      ]);
    }
    // 2 short cushions with angled corner jaws
    for (const sx of [-1, 1]) {
      const noseX = sx * HL;
      const backX = sx * (HL + cDepth);
      buildMiteredCushion([
        [noseX, -HW + cg],
        [noseX, HW - cg],
        [backX, HW - cg + cjInset],
        [backX, -HW + cg - cjInset],
      ]);
    }

    // 3. Beveled Walnut Hardwood Top Rails
    const woodMat = new THREE.MeshPhysicalMaterial({
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.0022,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
    });

    const railZInner = HW + cDepth - 0.004;
    const railZOuter = HW + rw;
    const railXInner = HL + cDepth - 0.004;
    const railXOuter = HL + rw;
    const railZMid = (railZInner + railZOuter) * 0.5;
    const railXMid = (railXInner + railXOuter) * 0.5;

    const addBeveledWoodRail = (x1: number, z1: number, x2: number, z2: number) => {
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minZ = Math.min(z1, z2);
      const maxZ = Math.max(z1, z2);
      const shape = new THREE.Shape();
      shape.moveTo(minX, -minZ);
      shape.lineTo(maxX, -minZ);
      shape.lineTo(maxX, -maxZ);
      shape.lineTo(minX, -maxZ);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: rh - 0.004,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.0035,
        bevelSegments: 2,
      });
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, woodMat);
      m.position.y = 0.001;
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    };

    const cornerCastSpan = 0.092; // Where corner metal casting meets wood rail
    const sideCastHalf = sg + 0.022;
    // 4 long wood rail sections
    for (const sz of [-1, 1]) {
      const zA = sz * railZInner;
      const zB = sz * railZOuter;
      addBeveledWoodRail(-HL + cornerCastSpan, zA, -sideCastHalf, zB);
      addBeveledWoodRail(sideCastHalf, zA, HL - cornerCastSpan, zB);
    }
    // 2 short wood rail sections
    for (const sx of [-1, 1]) {
      const xA = sx * railXInner;
      const xB = sx * railXOuter;
      addBeveledWoodRail(xA, -HW + cornerCastSpan, xB, HW - cornerCastSpan);
    }

    // 4. Mother-of-Pearl Diamond Sights (18 inlaid sights spaced at exact 1/8 length & 1/4 width)
    const sightGeo = new THREE.BoxGeometry(0.013, 0.0025, 0.013);
    const sightMat = new THREE.MeshStandardMaterial({
      color: '#e8eef5',
      roughness: 0.18,
      metalness: 0.35,
      emissive: '#94a3b8',
      emissiveIntensity: 0.14,
    });
    const sightY = rh + 0.0035;
    for (const mult of [-3, -2, -1, 1, 2, 3]) {
      const sx = (mult / 8) * TABLE.LENGTH;
      for (const sz of [-railZMid, railZMid]) {
        const s = new THREE.Mesh(sightGeo, sightMat);
        s.position.set(sx, sightY, sz);
        s.rotation.y = Math.PI / 4;
        this.scene.add(s);
      }
    }
    for (const mult of [-1, 0, 1]) {
      const sz = (mult / 4) * TABLE.WIDTH;
      for (const sx of [-railXMid, railXMid]) {
        const s = new THREE.Mesh(sightGeo, sightMat);
        s.position.set(sx, sightY, sz);
        s.rotation.y = Math.PI / 4;
        this.scene.add(s);
      }
    }

    // 5. Sculpted 3D Metal Corner/Side Castings + Molded Leather Pocket Liners + Recessed Drop Wells
    const brushedMetalMat = new THREE.MeshStandardMaterial({
      color: '#6e7a8c',
      roughness: 0.28,
      metalness: 0.88,
    });
    const leatherRimMat = new THREE.MeshStandardMaterial({
      color: '#1e222a',
      roughness: 0.76,
      metalness: 0.08,
    });
    const pocketWellMat = new THREE.MeshStandardMaterial({
      color: '#08090d',
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const pocketBottomMat = new THREE.MeshBasicMaterial({ color: '#030406' });

    for (const pk of pocketDefs) {
      // Deep 3D leather-lined pocket well strictly BELOW the slate (open at bottom into return gully!)
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(pk.r, pk.r * 0.88, 0.145, 28, 1, true),
        pocketWellMat
      );
      well.position.set(pk.x, -0.073, pk.z);
      this.scene.add(well);

      // Molded 3D rounded leather pocket collar hugging the back rim of the pocket opening
      const collarRadius = pk.r + 0.008;
      const collarArc = pk.corner ? Math.PI * 1.18 : Math.PI * 1.06;
      const collarGeo = new THREE.TorusGeometry(collarRadius, 0.011, 12, 28, collarArc);
      collarGeo.rotateX(Math.PI / 2);
      const collar = new THREE.Mesh(collarGeo, leatherRimMat);
      collar.position.set(pk.x, rh - 0.011, pk.z);

      // Orient the partial torus so it wraps cleanly around the OUTER back wall of each pocket
      if (pk.corner) {
        // Angle pointing from pocket center outward toward the corner exterior (sx, sz)
        const outAngle = Math.atan2(pk.sz, pk.sx);
        // TorusGeometry after rotateX(PI/2) spans angle 0..collarArc in XZ (+X to +Z)
        collar.rotation.y = -(outAngle - collarArc * 0.5);
      } else {
        const outAngle = pk.sz > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        collar.rotation.y = -(outAngle - collarArc * 0.5);
      }
      collar.castShadow = true;
      collar.receiveShadow = true;
      this.scene.add(collar);

      // Vertical leather throat wall lining the back of the pocket from felt level up to the collar
      const wallHeight = rh - 0.006;
      const thetaStart = pk.corner
        ? Math.atan2(pk.sx, pk.sz) - collarArc * 0.5
        : pk.sz > 0
          ? -collarArc * 0.5
          : Math.PI - collarArc * 0.5;
      const throatWall = new THREE.Mesh(
        new THREE.CylinderGeometry(pk.r + 0.004, pk.r + 0.004, wallHeight, 24, 1, true, thetaStart, collarArc),
        leatherRimMat
      );
      throatWall.position.set(pk.x, wallHeight * 0.5, pk.z);
      this.scene.add(throatWall);

      if (pk.corner) {
        // Sleek sculpted L-shaped brushed-metal corner casting with rounded outer corner & curved inner pocket cutout!
        // Build in local quadrant (+X, +Z) then mirror cleanly via sx/sz
        const cShape = new THREE.Shape();
        const xIn = HL - cornerCastSpan;
        const xOut = railXOuter;
        const zIn = HW - cornerCastSpan;
        const zOut = railZOuter;
        const fillet = 0.038;
        const cutR = pk.r + 0.014;
        const pCx = HL + TABLE.CORNER_POCKET_OFFSET;
        const pCz = HW + TABLE.CORNER_POCKET_OFFSET;

        // Trace outer rounded corner + inner pocket cutout in local (+x, +y where y = z)
        // Start along long-rail wood joint at (xIn, railZInner)
        cShape.moveTo(xIn, railZInner);
        cShape.lineTo(xIn, zOut);
        // Outer rounded corner at (xOut, zOut)
        cShape.lineTo(xOut - fillet, zOut);
        cShape.quadraticCurveTo(xOut, zOut, xOut, zOut - fillet);
        // Down to short-rail wood joint at (xOut, zIn)
        cShape.lineTo(xOut, zIn);
        cShape.lineTo(railXInner, zIn);
        // Curve along inner pocket rim back to (xIn, railZInner)
        const angStart = Math.atan2(zIn - pCz, railXInner - pCx);
        const angEnd = Math.atan2(railZInner - pCz, xIn - pCx);
        cShape.absarc(pCx, pCz, cutR, angStart, angEnd, false);
        cShape.closePath();

        const castGeo = new THREE.ExtrudeGeometry(cShape, {
          depth: rh - 0.002,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.003,
          bevelSegments: 3,
        });
        // Extrude is in XY with depth +Z. Map local (x, y, z_extrude) -> world (sx*x, z_extrude, sz*y)
        castGeo.rotateX(Math.PI / 2);
        castGeo.scale(pk.sx, 1, pk.sz);
        // Flip face winding when scale has negative determinant (sx * sz < 0)
        if (pk.sx * pk.sz < 0) {
          flipGeometryWinding(castGeo);
        }
        const casting = new THREE.Mesh(castGeo, brushedMetalMat);
        casting.position.y = rh + 0.001;
        casting.castShadow = true;
        casting.receiveShadow = true;
        this.scene.add(casting);
      } else {
        // Sleek sculpted U-shaped brushed-metal side pocket casting with rounded outer lip & curved cutout
        const sShape = new THREE.Shape();
        const cutR = pk.r + 0.009;
        const pCz = HW + TABLE.SIDE_POCKET_OFFSET;
        const halfW = sideCastHalf;
        const zIn = railZInner;
        const zOut = railZOuter + 0.014;
        const lipFillet = 0.012;

        sShape.moveTo(-halfW, zIn);
        sShape.lineTo(-halfW, zOut - lipFillet);
        sShape.quadraticCurveTo(-halfW, zOut, -halfW + lipFillet, zOut);
        sShape.lineTo(halfW - lipFillet, zOut);
        sShape.quadraticCurveTo(halfW, zOut, halfW, zOut - lipFillet);
        sShape.lineTo(halfW, zIn);
        const angStart = Math.atan2(zIn - pCz, halfW);
        const angEnd = Math.atan2(zIn - pCz, -halfW);
        sShape.absarc(0, pCz, cutR, angStart, angEnd, false);
        sShape.closePath();

        const sideGeo = new THREE.ExtrudeGeometry(sShape, {
          depth: rh - 0.002,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.003,
          bevelSegments: 3,
        });
        sideGeo.rotateX(Math.PI / 2);
        sideGeo.scale(1, 1, pk.sz);
        if (pk.sz < 0) {
          flipGeometryWinding(sideGeo);
        }
        const sidePlate = new THREE.Mesh(sideGeo, brushedMetalMat);
        sidePlate.position.y = rh + 0.001;
        sidePlate.castShadow = true;
        sidePlate.receiveShadow = true;
        this.scene.add(sidePlate);
      }
    }

    // 6. Table Cabinet Apron & Modern Pedestal Legs
    const apronMat = new THREE.MeshStandardMaterial({
      color: '#1b1412',
      roughness: 0.45,
      metalness: 0.18,
    });
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE.LENGTH + rw * 2 - 0.06, 0.17, TABLE.WIDTH + rw * 2 - 0.06),
      apronMat
    );
    apron.position.set(0, -0.095, 0);
    apron.castShadow = true;
    apron.receiveShadow = true;
    this.scene.add(apron);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE.LENGTH + rw * 2 - 0.04, 0.014, TABLE.WIDTH + rw * 2 - 0.04),
      brushedMetalMat
    );
    trim.position.set(0, -0.172, 0);
    this.scene.add(trim);

    // Sculpted open-arch twin-column pedestals so the under-table conveyor spine passes cleanly through!
    const legHeight = TABLE.TABLE_HEIGHT - 0.17;
    const pillarGeo = new THREE.BoxGeometry(0.30, legHeight, 0.22);
    const crossBaseGeo = new THREE.BoxGeometry(0.34, 0.08, TABLE.WIDTH * 0.74);
    for (const px of [-0.76, 0.76]) {
      // Front & rear support pillars leaving a wide open mechanical tunnel in the center (z = -0.23..+0.23)
      for (const pz of [-0.34, 0.34]) {
        const pillar = new THREE.Mesh(pillarGeo, apronMat);
        pillar.position.set(px, -0.17 - legHeight * 0.5, pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        this.scene.add(pillar);
      }

      // Solid lower cross-beam foot connecting the two pillars
      const crossBase = new THREE.Mesh(crossBaseGeo, apronMat);
      crossBase.position.set(px, -TABLE.TABLE_HEIGHT + 0.06, 0);
      crossBase.castShadow = true;
      crossBase.receiveShadow = true;
      this.scene.add(crossBase);

      const footChrome = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.035, TABLE.WIDTH * 0.76),
        brushedMetalMat
      );
      footChrome.position.set(px, -TABLE.TABLE_HEIGHT + 0.018, 0);
      this.scene.add(footChrome);
    }

    // 7. Table Underglow Ambient LED Strip & Soft Floor Halo Light
    this.underglowMat = new THREE.MeshBasicMaterial({
      color: palette.underglow,
      transparent: true,
      opacity: 0.82,
    });
    const glowLenX = TABLE.LENGTH + rw * 2 - 0.08;
    const glowLenZ = TABLE.WIDTH + rw * 2 - 0.08;
    const glowY = -0.181;
    const stripThick = 0.008;

    const stripFront = new THREE.Mesh(new THREE.BoxGeometry(glowLenX, stripThick, 0.012), this.underglowMat);
    stripFront.position.set(0, glowY, glowLenZ * 0.5);
    const stripBack = new THREE.Mesh(new THREE.BoxGeometry(glowLenX, stripThick, 0.012), this.underglowMat);
    stripBack.position.set(0, glowY, -glowLenZ * 0.5);
    const stripLeft = new THREE.Mesh(new THREE.BoxGeometry(0.012, stripThick, glowLenZ), this.underglowMat);
    stripLeft.position.set(-glowLenX * 0.5, glowY, 0);
    const stripRight = new THREE.Mesh(new THREE.BoxGeometry(0.012, stripThick, glowLenZ), this.underglowMat);
    stripRight.position.set(glowLenX * 0.5, glowY, 0);
    this.scene.add(stripFront, stripBack, stripLeft, stripRight);

    // Pedestal base glow rings
    for (const px of [-0.76, 0.76]) {
      const baseGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.37, 0.008, TABLE.WIDTH * 0.77),
        this.underglowMat
      );
      baseGlow.position.set(px, -TABLE.TABLE_HEIGHT + 0.038, 0);
      this.scene.add(baseGlow);
    }

    this.underglowLight = new THREE.PointLight(palette.underglow, 2.8, 4.6, 1.6);
    this.underglowLight.position.set(0, -0.48, 0);
    this.scene.add(this.underglowLight);

    // 8. Subtle Billiard Chalk Cubes resting on far hardwood rails
    const chalkWrapMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.8 });
    const chalkTopMat = new THREE.MeshStandardMaterial({ color: '#60a5fa', roughness: 0.95 });
    const chalkPositions: Array<[number, number, number]> = [
      [0.74, rh + 0.013, -railZMid - 0.006],
      [-0.76, rh + 0.013, railZMid + 0.006],
    ];
    for (const [cx, cy, cz] of chalkPositions) {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.023, 0.023), [
        chalkWrapMat,
        chalkWrapMat,
        chalkTopMat,
        chalkWrapMat,
        chalkWrapMat,
        chalkWrapMat,
      ]);
      cube.position.set(cx, cy, cz);
      cube.rotation.y = 0.42;
      cube.castShadow = true;
      this.scene.add(cube);
    }
  }

  /**
   * Builds a visible 3D padded-leather & brushed-stainless Ball Return Tray along the front apron,
   * featuring a TRUE HOLLOW OPEN-ARCH RETURN PORTAL on the right entrance so balls visibly emerge
   * from the inclined belt elevator and roll cleanly onto the tray with ZERO clipping!
   */
  private buildBallReturnTray(): void {
    const trayGroup = new THREE.Group();
    const trayWidth = 0.98;
    const trayDepth = 0.078;

    const steelMat = new THREE.MeshStandardMaterial({
      color: '#788496',
      roughness: 0.25,
      metalness: 0.88,
    });
    const darkAnodizedMat = new THREE.MeshStandardMaterial({
      color: '#171c26',
      roughness: 0.48,
      metalness: 0.45,
    });
    const padMat = new THREE.MeshStandardMaterial({
      color: '#11151d',
      roughness: 0.86,
      metalness: 0.04,
    });
    const acrylicMat = new THREE.MeshPhysicalMaterial({
      color: '#93c5fd',
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      depthWrite: false,
    });

    // Bottom padded trough bed (leaves open intake mouth under x = +0.44 for the climbing elevator!)
    const bedLeftLen = trayWidth - 0.09;
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(bedLeftLen, 0.014, trayDepth), padMat);
    bottom.position.set(-0.045, 0, 0);
    trayGroup.add(bottom);

    // Front low brushed-steel retention rail (keeps balls clearly visible)
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(trayWidth + 0.014, 0.028, 0.01), steelMat);
    frontLip.position.set(0, 0.012, trayDepth * 0.5);
    trayGroup.add(frontLip);

    // Subtle glowing cyan micro-trim along the bottom of the front tray
    const trayAccent = new THREE.Mesh(
      new THREE.BoxGeometry(trayWidth, 0.004, 0.004),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72 })
    );
    trayAccent.position.set(0, -0.005, trayDepth * 0.5 + 0.004);
    trayGroup.add(trayAccent);

    // Back wall against table apron
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(trayWidth + 0.014, 0.046, 0.01), darkAnodizedMat);
    backWall.position.set(0, 0.019, -trayDepth * 0.5);
    trayGroup.add(backWall);

    // Left end bumper cap
    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.046, trayDepth + 0.01), steelMat);
    leftCap.position.set(-trayWidth * 0.5 - 0.003, 0.018, 0);
    trayGroup.add(leftCap);

    // TRUE HOLLOW OPEN-ARCH RETURN PORTAL on the right entrance (x = +0.40 .. +0.49)
    // Open on the LEFT (exit into tray) and open underneath (elevator feed) so balls NEVER clip!
    const portalCenterX = this.elevatorX;
    const portalW = 0.094;
    const portalH = 0.078;

    // Right end wall of the portal
    const rightEnd = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, portalH, trayDepth + 0.012),
      steelMat
    );
    rightEnd.position.set(portalCenterX + portalW * 0.5, portalH * 0.5 - 0.006, 0);
    trayGroup.add(rightEnd);

    // Curved arched top stainless hood spanning cleanly ABOVE the ball clearance (y = +0.072)
    const hoodTop = new THREE.Mesh(
      new THREE.BoxGeometry(portalW + 0.012, 0.009, trayDepth + 0.014),
      steelMat
    );
    hoodTop.position.set(portalCenterX, portalH - 0.005, 0);
    trayGroup.add(hoodTop);

    // Back wall extension behind portal
    const portalBack = new THREE.Mesh(
      new THREE.BoxGeometry(portalW + 0.01, portalH, 0.01),
      darkAnodizedMat
    );
    portalBack.position.set(portalCenterX, portalH * 0.5 - 0.006, -trayDepth * 0.5);
    trayGroup.add(portalBack);

    // Front transparent cyan-tinted acrylic inspection window (lets you watch the ball arrive & exit!)
    const frontWindow = new THREE.Mesh(
      new THREE.BoxGeometry(portalW - 0.004, portalH - 0.026, 0.005),
      acrylicMat
    );
    frontWindow.position.set(portalCenterX, portalH * 0.5 + 0.008, trayDepth * 0.5 + 0.001);
    trayGroup.add(frontWindow);

    // Left portal arch frame pillars (thin sleek corner posts framing the completely open exit archway!)
    const pillarGeo = new THREE.BoxGeometry(0.008, portalH, 0.008);
    const pillarFront = new THREE.Mesh(pillarGeo, steelMat);
    pillarFront.position.set(portalCenterX - portalW * 0.5, portalH * 0.5 - 0.006, trayDepth * 0.5);
    const pillarBack = new THREE.Mesh(pillarGeo, steelMat);
    pillarBack.position.set(portalCenterX - portalW * 0.5, portalH * 0.5 - 0.006, -trayDepth * 0.5);
    trayGroup.add(pillarFront, pillarBack);

    // Smooth brushed-steel guide threshold roller at the portal exit lip
    const exitRoller = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, trayDepth - 0.008, 12),
      steelMat
    );
    exitRoller.rotation.x = Math.PI / 2;
    exitRoller.position.set(portalCenterX - portalW * 0.44, 0.002, 0);
    trayGroup.add(exitRoller);

    trayGroup.position.set(0, this.trayY, this.trayZ);
    this.scene.add(trayGroup);
  }

  public resetBallReturnTray(): void {
    this.returnTransits = [];
  }

  public snapshotReturnTransits(): ReturnBallTransit[] {
    return this.returnTransits.map((tr) => ({
      id: tr.id,
      slotIndex: tr.slotIndex,
      waypoints: tr.waypoints.map((w) => w.clone()),
      segmentIndex: tr.segmentIndex,
      segmentProgress: tr.segmentProgress,
      arrived: tr.arrived,
    }));
  }

  public restoreReturnTransits(snap: ReturnBallTransit[]): void {
    this.returnTransits = snap.map((tr) => ({
      id: tr.id,
      slotIndex: tr.slotIndex,
      waypoints: tr.waypoints.map((w) => w.clone()),
      segmentIndex: tr.segmentIndex,
      segmentProgress: tr.segmentProgress,
      arrived: tr.arrived,
    }));
  }

  /**
   * Builds the precision tournament electromechanical under-table ball return system:
   * - 6 flanged steel collector funnels under every pocket well + CNC twin-rail stainless gullies
   * - Extruded aluminum central conveyor gantry with smoked translucent acrylic inspection guards
   * - 7 flanged metallic drive rollers, external synchronized pulley wheels & closed-loop drive belt
   * - Finned industrial servo motor housing with copper rotor cap, armored conduit & status LED bar
   * - Precision inclined front belt elevator feeding smoothly into the open bottom of the arched tray portal
   */
  private buildUnderTableReturnMechanism(): void {
    const HL = TABLE.HALF_LENGTH;
    const HW = TABLE.HALF_WIDTH;
    const R = TABLE.BALL_RADIUS;
    const mechGroup = new THREE.Group();

    const steelMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.22,
      metalness: 0.92,
    });
    const aluminumMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.30,
      metalness: 0.85,
    });
    const darkChassisMat = new THREE.MeshStandardMaterial({
      color: '#151b26',
      roughness: 0.48,
      metalness: 0.42,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: '#d99b52',
      roughness: 0.28,
      metalness: 0.88,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: '#1e2430',
      roughness: 0.84,
      metalness: 0.05,
    });
    const acrylicMat = new THREE.MeshPhysicalMaterial({
      color: '#93c5fd',
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      depthWrite: false,
    });

    // Helper: creates a flanged metal roller + external drive pulley wheel that spins visibly
    const createFlangedRoller = (width: number, radius: number): THREE.Group => {
      const g = new THREE.Group();
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), steelMat);
      drum.rotation.x = Math.PI / 2;
      g.add(drum);

      // Left & right machined flanges
      const flangeGeo = new THREE.CylinderGeometry(radius * 1.32, radius * 1.32, 0.004, 16);
      flangeGeo.rotateX(Math.PI / 2);
      for (const sz of [-1, 1]) {
        const fl = new THREE.Mesh(flangeGeo, aluminumMat);
        fl.position.z = sz * (width * 0.48);
        g.add(fl);
      }

      // Central steel axle extending through chassis + external pulley wheel on front side
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, width + 0.044, 10),
        steelMat
      );
      axle.rotation.x = Math.PI / 2;
      g.add(axle);

      const pulley = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, 0.009, 12),
        copperMat
      );
      pulley.rotation.x = Math.PI / 2;
      pulley.position.z = width * 0.5 + 0.016;
      g.add(pulley);
      // Visual spoke notch on pulley so rotation is clearly visible!
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.9, 0.004, 0.012), darkChassisMat);
      spoke.position.z = width * 0.5 + 0.016;
      g.add(spoke);
      this.pulleyWheels.push(pulley);
      return g;
    };

    // Helper: precision twin-rail stainless guide gully with CNC U-clamps & vertical suspension struts
    const addPrecisionGuideTrack = (a: THREE.Vector3, b: THREE.Vector3) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 0.01) return;
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

      const dirNorm = dir.clone().normalize();
      const side = new THREE.Vector3().crossVectors(dirNorm, this.upVec);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      else side.normalize();

      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirNorm);
      const railOffset = R * 0.86;
      const railGeo = new THREE.CylinderGeometry(0.006, 0.006, len, 10);

      for (const s of [-1, 1]) {
        // Lower main polished bearing rail
        const rail = new THREE.Mesh(railGeo, steelMat);
        rail.position.copy(mid).addScaledVector(side, s * railOffset);
        rail.position.y -= R * 0.56;
        rail.quaternion.copy(quat);
        mechGroup.add(rail);

        // Upper guard rail keeping fast balls cleanly aligned
        const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, len, 8), aluminumMat);
        guard.position.copy(mid).addScaledVector(side, s * (R * 1.12));
        guard.position.y += R * 0.12;
        guard.quaternion.copy(quat);
        mechGroup.add(guard);
      }

      // CNC U-clamps + vertical hanger struts anchored up into table apron underside
      const clampBaseGeo = new THREE.BoxGeometry(railOffset * 2.5, 0.008, 0.016);
      const clampArmGeo = new THREE.BoxGeometry(0.007, 0.036, 0.014);
      const steps = Math.max(2, Math.floor(len / 0.24));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const pt = new THREE.Vector3().lerpVectors(a, b, t);
        const yaw = Math.atan2(dirNorm.x, dirNorm.z);

        const clamp = new THREE.Group();
        clamp.position.set(pt.x, pt.y - R * 0.85, pt.z);
        clamp.rotation.y = yaw;

        const base = new THREE.Mesh(clampBaseGeo, darkChassisMat);
        clamp.add(base);
        for (const s of [-1, 1]) {
          const arm = new THREE.Mesh(clampArmGeo, darkChassisMat);
          arm.position.set(s * (R * 1.14), 0.016, 0);
          clamp.add(arm);
        }
        mechGroup.add(clamp);

        // Vertical ceiling suspension rod anchoring gully to table bottom (y = -0.175)
        const rodTopY = -0.175;
        const rodBotY = pt.y - R * 0.85;
        if (rodTopY - rodBotY > 0.015) {
          const rodH = rodTopY - rodBotY;
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, rodH, 8), aluminumMat);
          rod.position.set(pt.x, rodBotY + rodH * 0.5, pt.z);
          mechGroup.add(rod);
        }
      }
    };

    const spineBallY = this.spineY + 0.014 + R;
    const pocketExitY = -0.155;
    const pocketNodes: Array<{ x: number; z: number; entryX: number }> = [
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, entryX: -1.12 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, entryX: 1.12 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, entryX: 1.12 },
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, entryX: -1.12 },
      { x: 0, z: -HW - TABLE.SIDE_POCKET_OFFSET, entryX: 0 },
      { x: 0, z: HW + TABLE.SIDE_POCKET_OFFSET, entryX: 0 },
    ];

    // 1. 6 Flanged Metallic Collector Funnels directly under pocket wells + precision guide gullies
    const funnelGeo = new THREE.CylinderGeometry(0.052, 0.036, 0.045, 20, 1, true);
    const flangeRingGeo = new THREE.TorusGeometry(0.052, 0.005, 8, 20);
    flangeRingGeo.rotateX(Math.PI / 2);

    for (const p of pocketNodes) {
      const funnel = new THREE.Mesh(funnelGeo, aluminumMat);
      funnel.position.set(p.x, pocketExitY + 0.012, p.z);
      mechGroup.add(funnel);

      const flange = new THREE.Mesh(flangeRingGeo, steelMat);
      flange.position.set(p.x, pocketExitY + 0.034, p.z);
      mechGroup.add(flange);

      addPrecisionGuideTrack(
        new THREE.Vector3(p.x, pocketExitY, p.z),
        new THREE.Vector3(p.entryX, spineBallY, 0)
      );
    }

    // 2. Central Extruded Aluminum Motorized Conveyor Gantry (x = -1.22 .. +1.22, z = 0)
    const spineLen = 2.44;
    const spineWidth = 0.088;

    // Lower dark anodized C-channel chassis
    const spineBed = new THREE.Mesh(
      new THREE.BoxGeometry(spineLen, 0.024, spineWidth + 0.026),
      darkChassisMat
    );
    spineBed.position.set(0, this.spineY - 0.009, 0);
    mechGroup.add(spineBed);

    // Brushed aluminum extruded side rails along chassis
    for (const sz of [-1, 1]) {
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(spineLen + 0.02, 0.016, 0.009), aluminumMat);
      sideBeam.position.set(0, this.spineY - 0.006, sz * (spineWidth * 0.5 + 0.014));
      mechGroup.add(sideBeam);

      // Translucent smoked-acrylic inspection side-shields (lets you clearly watch balls gliding inside!)
      const acrylicShield = new THREE.Mesh(
        new THREE.BoxGeometry(spineLen - 0.04, 0.044, 0.005),
        acrylicMat
      );
      acrylicShield.position.set(0, this.spineY + 0.024, sz * (spineWidth * 0.5 + 0.009));
      mechGroup.add(acrylicShield);

      // Sleek top stainless retainer bar on acrylic shield
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(spineLen - 0.02, 0.006, 0.008), steelMat);
      topBar.position.set(0, this.spineY + 0.048, sz * (spineWidth * 0.5 + 0.009));
      mechGroup.add(topBar);
    }

    // Moving cleated rubber conveyor belt
    this.conveyorBeltTex = createConveyorBeltTexture();
    const beltMat = new THREE.MeshStandardMaterial({
      map: this.conveyorBeltTex,
      roughness: 0.72,
      metalness: 0.12,
    });
    const spineBelt = new THREE.Mesh(new THREE.PlaneGeometry(spineLen - 0.04, spineWidth), beltMat);
    spineBelt.rotation.x = -Math.PI / 2;
    spineBelt.position.set(0, this.spineY + 0.005, 0);
    mechGroup.add(spineBelt);

    // 7 Flanged Drive Rollers + External Copper Pulleys along the conveyor spine
    const rollerXs = [-1.18, -0.78, -0.38, 0, 0.44, 0.82, 1.18];
    for (const rx of rollerXs) {
      const rGroup = createFlangedRoller(spineWidth + 0.008, 0.014);
      rGroup.position.set(rx, this.spineY - 0.008, 0);
      mechGroup.add(rGroup);
      this.conveyorRollers.push(rGroup as unknown as THREE.Mesh);
    }

    // External side rubber timing belt loop visibly linking all front pulley wheels!
    const timingBeltZ = spineWidth * 0.5 + 0.020;
    const timingTop = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.004, 0.007), rubberMat);
    timingTop.position.set(0, this.spineY + 0.008, timingBeltZ);
    const timingBot = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.004, 0.007), rubberMat);
    timingBot.position.set(0, this.spineY - 0.024, timingBeltZ);
    mechGroup.add(timingTop, timingBot);

    // 3. Detailed Finned Servo Drive Motor Assembly + Armored Conduit + Status LED Bar
    const motorGroup = new THREE.Group();
    motorGroup.position.set(this.elevatorX + 0.14, this.spineY - 0.008, -0.115);

    const mountBracket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.12), darkChassisMat);
    mountBracket.position.y = -0.044;
    motorGroup.add(mountBracket);

    const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 18), darkChassisMat);
    motorBody.rotation.z = Math.PI / 2;
    motorGroup.add(motorBody);

    // 6 machined radial aluminum cooling fins along motor body
    const finGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.005, 18);
    finGeo.rotateZ(Math.PI / 2);
    for (let f = -2.5; f <= 2.5; f += 1) {
      const fin = new THREE.Mesh(finGeo, aluminumMat);
      fin.position.x = f * 0.018;
      motorGroup.add(fin);
    }

    // Copper-gold rotor end bell & steel drive shaft coupling to conveyor
    const endBell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.024, 16), copperMat);
    endBell.rotation.z = Math.PI / 2;
    endBell.position.x = 0.08;
    motorGroup.add(endBell);

    const couplingShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 10), steelMat);
    couplingShaft.rotation.x = Math.PI / 2;
    couplingShaft.position.set(-0.04, 0, 0.055);
    motorGroup.add(couplingShaft);

    // Dual status LED indicator strip on motor housing
    this.motorLedMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.008, 0.008), this.motorLedMat);
    ledBar.position.set(0, 0.012, 0.042);
    motorGroup.add(ledBar);

    // Armored power conduit rising neatly into table underside
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 8), rubberMat);
    conduit.position.set(-0.05, 0.065, -0.02);
    motorGroup.add(conduit);

    mechGroup.add(motorGroup);

    // 4. Precision Front Inclined Motorized Belt Elevator (feeds cleanly up into the open hollow tray portal!)
    const elevStart = new THREE.Vector3(this.elevatorX, spineBallY, 0);
    const elevEnd = new THREE.Vector3(this.elevatorX, this.trayY + 0.008 + R, this.trayZ);
    const elevVec = new THREE.Vector3().subVectors(elevEnd, elevStart);
    const elevLen = elevVec.length();
    const elevMid = new THREE.Vector3().addVectors(elevStart, elevEnd).multiplyScalar(0.5);
    const elevPitch = Math.atan2(elevVec.y, elevVec.z);

    this.elevatorBeltTex = createConveyorBeltTexture();
    this.elevatorBeltTex.repeat.set(7, 1);
    const elevBeltMat = new THREE.MeshStandardMaterial({
      map: this.elevatorBeltTex,
      roughness: 0.72,
      metalness: 0.12,
    });

    const elevGroup = new THREE.Group();
    elevGroup.position.set(elevMid.x, elevMid.y - R * 0.92, elevMid.z);
    elevGroup.rotation.x = -elevPitch;

    const elevFrame = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, elevLen), darkChassisMat);
    elevGroup.add(elevFrame);

    const elevBelt = new THREE.Mesh(new THREE.PlaneGeometry(0.072, elevLen - 0.02), elevBeltMat);
    elevBelt.rotation.x = -Math.PI / 2;
    elevBelt.rotation.z = Math.PI / 2;
    elevBelt.position.y = 0.013;
    elevGroup.add(elevBelt);

    for (const sx of [-1, 1]) {
      // Extruded aluminum structural side beam
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.018, elevLen + 0.01), aluminumMat);
      beam.position.set(sx * 0.048, 0.002, 0);
      elevGroup.add(beam);

      // Smoked translucent acrylic side-shields
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.046, elevLen - 0.03), acrylicMat);
      guard.position.set(sx * 0.044, 0.034, 0);
      elevGroup.add(guard);

      // Top stainless edge rail
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.006, elevLen - 0.02), steelMat);
      railTop.position.set(sx * 0.044, 0.058, 0);
      elevGroup.add(railTop);
    }

    // Elevator flanged top, mid & bottom drive rollers
    const elevRollerGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.106, 14);
    elevRollerGeo.rotateZ(Math.PI / 2);
    for (const rz of [-elevLen * 0.45, 0, elevLen * 0.45]) {
      const er = new THREE.Mesh(elevRollerGeo, steelMat);
      er.position.set(0, -0.002, rz);
      elevGroup.add(er);
      this.conveyorRollers.push(er);
    }

    mechGroup.add(elevGroup);
    this.scene.add(mechGroup);
  }

  public setFeltTheme(theme: FeltTheme): void {
    const tex = createFeltTextures(theme);
    const palette = FELT_THEMES[theme];
    const mat = this.feltMesh.material as THREE.MeshStandardMaterial;
    mat.map?.dispose();
    mat.bumpMap?.dispose();
    mat.map = tex.map;
    mat.bumpMap = tex.bumpMap;
    mat.needsUpdate = true;

    for (const cm of this.cushionClothMaterials) {
      cm.color.set(palette.railCloth);
      cm.needsUpdate = true;
    }

    if (this.underglowMat) {
      this.underglowMat.color.set(palette.underglow);
    }
    if (this.underglowLight) {
      this.underglowLight.color.set(palette.underglow);
    }
  }

  private buildBalls(): void {
    const R = TABLE.BALL_RADIUS;
    const sphereGeo = new THREE.SphereGeometry(R, 36, 28);
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(R * 2.55, R * 2.55);

    for (let id = 0; id < 16; id++) {
      const tex = createBallTexture(id);
      const mat = new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: 0.085,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.035,
        reflectivity: 0.95,
        envMapIntensity: 1.35,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      this.scene.add(mesh);
      this.ballMeshes.push(mesh);

      // Soft AO contact shadow decal directly beneath ball
      const decalMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      });
      const decal = new THREE.Mesh(shadowGeo, decalMat);
      decal.rotation.x = -Math.PI / 2;
      decal.position.y = 0.0014;
      this.scene.add(decal);
      this.shadowDecals.push(decal);
    }
  }

  private buildCueStick(initialSkin: CueSkin): void {
    const skin = CUE_SKINS[initialSkin];
    this.cueTipMat = new THREE.MeshStandardMaterial({ color: skin.tip, roughness: 0.9 });
    this.cueFerruleMat = new THREE.MeshStandardMaterial({ color: skin.ferrule, roughness: 0.25 });
    this.cueShaftMat = new THREE.MeshStandardMaterial({ color: skin.shaft, roughness: 0.26, metalness: 0.05 });
    this.cueCollarMat = new THREE.MeshStandardMaterial({ color: skin.collar, roughness: 0.2, metalness: 0.92 });
    this.cueForearmMat = new THREE.MeshPhysicalMaterial({
      color: skin.forearm,
      roughness: 0.2,
      clearcoat: 0.88,
      clearcoatRoughness: 0.1,
    });
    this.cueAccentMat = new THREE.MeshStandardMaterial({
      color: skin.accent,
      roughness: 0.22,
      metalness: 0.45,
      emissive: skin.accent,
      emissiveIntensity: 0.16,
    });
    this.cueWrapMat = new THREE.MeshStandardMaterial({ color: skin.wrap, roughness: 0.82 });
    this.cueButtMat = new THREE.MeshPhysicalMaterial({
      color: skin.butt,
      roughness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });

    const addCyl = (
      rFront: number,
      rBack: number,
      len: number,
      xStart: number,
      mat: THREE.Material
    ) => {
      const geo = new THREE.CylinderGeometry(rFront, rBack, len, 18);
      geo.rotateZ(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.x = xStart - len * 0.5;
      m.castShadow = true;
      this.cueStickGroup.add(m);
    };

    let cursor = 0;
    addCyl(0.0061, 0.0064, 0.008, cursor, this.cueTipMat);
    cursor -= 0.008;
    addCyl(0.0064, 0.0066, 0.022, cursor, this.cueFerruleMat);
    cursor -= 0.022;
    addCyl(0.0066, 0.0102, 0.70, cursor, this.cueShaftMat);
    cursor -= 0.70;
    addCyl(0.0103, 0.0106, 0.024, cursor, this.cueCollarMat);
    cursor -= 0.024;
    addCyl(0.0106, 0.0124, 0.25, cursor, this.cueForearmMat);
    cursor -= 0.25;
    addCyl(0.0124, 0.0126, 0.014, cursor, this.cueAccentMat);
    cursor -= 0.014;
    addCyl(0.0126, 0.0144, 0.30, cursor, this.cueWrapMat);
    cursor -= 0.30;
    addCyl(0.0144, 0.0146, 0.012, cursor, this.cueCollarMat);
    cursor -= 0.012;
    addCyl(0.0146, 0.0156, 0.13, cursor, this.cueButtMat);
    cursor -= 0.13;
    addCyl(0.0156, 0.0145, 0.018, cursor, this.cueWrapMat);

    this.setCueSkin(initialSkin);

    // Natural cue elevation (butt tilted UPWARD around tip via negative Z rotation)
    this.cueStickGroup.rotation.z = -THREE.MathUtils.degToRad(5);
    this.cuePivot.add(this.cueStickGroup);

    // 3D power & last-shot memory gauge projected cleanly beneath the cue stick shaft while pulling back
    const scaleBgGeo = new THREE.PlaneGeometry(0.34, 0.016);
    scaleBgGeo.rotateX(-Math.PI / 2);
    const scaleBgMat = new THREE.MeshBasicMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const scaleBg = new THREE.Mesh(scaleBgGeo, scaleBgMat);
    scaleBg.position.set(-(TABLE.BALL_RADIUS + 0.04 + 0.17), -TABLE.BALL_RADIUS + 0.004, 0);
    this.cuePowerScaleGroup.add(scaleBg);

    const fillGeo = new THREE.PlaneGeometry(0.34, 0.012);
    fillGeo.rotateX(-Math.PI / 2);
    const fillMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.cuePowerBarFill = new THREE.Mesh(fillGeo, fillMat);
    this.cuePowerBarFill.position.set(-(TABLE.BALL_RADIUS + 0.04), -TABLE.BALL_RADIUS + 0.0045, 0);
    this.cuePowerScaleGroup.add(this.cuePowerBarFill);

    // Golden memory tick marking the previous shot's power right beneath the 3D cue!
    const tickGeo = new THREE.PlaneGeometry(0.007, 0.036);
    tickGeo.rotateX(-Math.PI / 2);
    const tickMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.cueLastPowerTick = new THREE.Mesh(tickGeo, tickMat);
    this.cueLastPowerTick.position.set(-(TABLE.BALL_RADIUS + 0.04), -TABLE.BALL_RADIUS + 0.005, 0);
    this.cueLastPowerTick.visible = false;
    this.cuePowerScaleGroup.add(this.cueLastPowerTick);

    this.cuePowerScaleGroup.visible = false;
    this.cuePivot.add(this.cuePowerScaleGroup);
    this.scene.add(this.cuePivot);
  }

  private buildAimingGuides(): void {
    // 1. Main aim dashed polyline (supports straight shots AND curved Masse arcs!)
    const mainPositions = new Float32Array(this.maxAimPoints * 3);
    const mainGeo = new THREE.BufferGeometry();
    mainGeo.setAttribute('position', new THREE.BufferAttribute(mainPositions, 3));
    mainGeo.setDrawRange(0, 2);
    const mainMat = new THREE.LineDashedMaterial({
      color: '#ffffff',
      dashSize: 0.042,
      gapSize: 0.024,
      transparent: true,
      opacity: 0.9,
    });
    this.mainAimLine = new THREE.Line(mainGeo, mainMat);
    this.aimGroup.add(this.mainAimLine);

    // 2. Target object ball trajectory polyline (supports exact bounces & curves!)
    const targetPositions = new Float32Array(this.maxAimPoints * 3);
    const targetGeo = new THREE.BufferGeometry();
    targetGeo.setAttribute('position', new THREE.BufferAttribute(targetPositions, 3));
    targetGeo.setDrawRange(0, 2);
    const targetMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.92,
    });
    this.targetAimLine = new THREE.Line(targetGeo, targetMat);
    this.aimGroup.add(this.targetAimLine);

    // 3. Cue ball post-contact follow/draw/stun trajectory polyline
    const defPositions = new Float32Array(this.maxAimPoints * 3);
    const defGeo = new THREE.BufferGeometry();
    defGeo.setAttribute('position', new THREE.BufferAttribute(defPositions, 3));
    defGeo.setDrawRange(0, 2);
    const defMat = new THREE.LineBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.82,
    });
    this.deflectAimLine = new THREE.Line(defGeo, defMat);
    this.aimGroup.add(this.deflectAimLine);

    // 4. Ghost ball translucent preview + ground ring
    const ghostGeo = new THREE.SphereGeometry(TABLE.BALL_RADIUS * 0.98, 24, 18);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.ghostBallMesh = new THREE.Mesh(ghostGeo, ghostMat);
    this.aimGroup.add(this.ghostBallMesh);

    const ringGeo = new THREE.RingGeometry(TABLE.BALL_RADIUS * 0.85, TABLE.BALL_RADIUS * 1.12, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghostRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.aimGroup.add(this.ghostRingMesh);

    // 5. Real-time exact cue-ball resting reticle & target-ball resting reticle
    const stopRingGeo = new THREE.RingGeometry(TABLE.BALL_RADIUS * 0.58, TABLE.BALL_RADIUS * 0.95, 28);
    stopRingGeo.rotateX(-Math.PI / 2);
    const stopRingMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rollStopRingMesh = new THREE.Mesh(stopRingGeo, stopRingMat);
    this.rollStopRingMesh.visible = false;
    this.aimGroup.add(this.rollStopRingMesh);

    const targetStopMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.targetStopRingMesh = new THREE.Mesh(stopRingGeo.clone(), targetStopMat);
    this.targetStopRingMesh.visible = false;
    this.aimGroup.add(this.targetStopRingMesh);

    this.scene.add(this.aimGroup);
  }

  private buildBallInHandHelpers(): void {
    const ringGeo = new THREE.RingGeometry(TABLE.BALL_RADIUS * 1.25, TABLE.BALL_RADIUS * 1.75, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.cuePlaceRing = new THREE.Mesh(ringGeo, ringMat);
    this.cuePlaceRing.position.y = 0.003;
    this.cuePlaceRing.visible = false;
    this.scene.add(this.cuePlaceRing);

    // Subtle precision alignment crosshairs around cue ball during ball-in-hand placement
    const chIn = TABLE.BALL_RADIUS * 1.9;
    const chOut = TABLE.BALL_RADIUS * 5.2;
    const chGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-chOut, 0, 0),
      new THREE.Vector3(-chIn, 0, 0),
      new THREE.Vector3(chIn, 0, 0),
      new THREE.Vector3(chOut, 0, 0),
      new THREE.Vector3(0, 0, -chOut),
      new THREE.Vector3(0, 0, -chIn),
      new THREE.Vector3(0, 0, chIn),
      new THREE.Vector3(0, 0, chOut),
    ]);
    const chMat = new THREE.LineBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.cuePlaceCrosshair = new THREE.LineSegments(chGeo, chMat);
    this.cuePlaceCrosshair.position.y = 0.0034;
    this.cuePlaceCrosshair.visible = false;
    this.scene.add(this.cuePlaceCrosshair);

    // Head-string kitchen highlight overlay (when break scratch restricts ball-in-hand)
    const kitchenLen = TABLE.HALF_LENGTH + TABLE.HEAD_STRING_X;
    const kGeo = new THREE.PlaneGeometry(kitchenLen, TABLE.WIDTH);
    kGeo.rotateX(-Math.PI / 2);
    const kMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    this.kitchenOverlay = new THREE.Mesh(kGeo, kMat);
    this.kitchenOverlay.position.set(-TABLE.HALF_LENGTH + kitchenLen * 0.5, 0.002, 0);
    this.kitchenOverlay.visible = false;
    this.scene.add(this.kitchenOverlay);
  }

  private buildPocketCallMarkers(): void {
    const HL = TABLE.HALF_LENGTH;
    const HW = TABLE.HALF_WIDTH;
    const cOff = TABLE.CORNER_POCKET_OFFSET;
    const sOff = TABLE.SIDE_POCKET_OFFSET;

    this.pocketCallCoords = [
      { x: -HL - cOff, z: -HW - cOff }, // 0: Top-Left
      { x: HL + cOff, z: -HW - cOff },  // 1: Top-Right
      { x: HL + cOff, z: HW + cOff },   // 2: Bottom-Right
      { x: -HL - cOff, z: HW + cOff },  // 3: Bottom-Left
      { x: 0, z: -HW - sOff },          // 4: Top-Side
      { x: 0, z: HW + sOff },           // 5: Bottom-Side
    ];

    const ringGeo = new THREE.RingGeometry(0.056, 0.082, 32);
    ringGeo.rotateX(-Math.PI / 2);

    for (const pt of this.pocketCallCoords) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.position.set(pt.x, TABLE.RAIL_HEIGHT + 0.012, pt.z);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pocketCallRings.push(mesh);
    }
  }

  /**
   * Returns the pocket index (0..5) if the user tapped/clicked cleanly over a 3D pocket mouth, else null.
   */
  public pickPocketAtScreen(clientX: number, clientY: number): number | null {
    const pt = this.screenToTablePoint(clientX, clientY);
    if (!pt) return null;
    let bestIdx: number | null = null;
    let bestDist = 0.24; // Generous mobile tap tolerance over pocket corner/side
    for (let i = 0; i < this.pocketCallCoords.length; i++) {
      const pk = this.pocketCallCoords[i];
      const d = Math.hypot(pt.x - pk.x, pt.z - pk.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  public setCueSkin(skinId: CueSkin): void {
    const skin = CUE_SKINS[skinId];
    this.cueTipMat.color.set(skin.tip);
    this.cueFerruleMat.color.set(skin.ferrule);
    this.cueShaftMat.color.set(skin.shaft);
    if (skin.carbonShaft) {
      if (!this.carbonTex) this.carbonTex = createCarbonTexture();
      this.cueShaftMat.map = this.carbonTex;
      this.cueShaftMat.roughness = 0.38;
      this.cueShaftMat.metalness = 0.28;
    } else {
      this.cueShaftMat.map = null;
      this.cueShaftMat.roughness = 0.26;
      this.cueShaftMat.metalness = 0.05;
    }
    this.cueShaftMat.needsUpdate = true;

    this.cueCollarMat.color.set(skin.collar);
    this.cueForearmMat.color.set(skin.forearm);
    this.cueAccentMat.color.set(skin.accent);
    this.cueAccentMat.emissive.set(skin.accent);
    this.cueWrapMat.color.set(skin.wrap);
    this.cueButtMat.color.set(skin.butt);
  }

  public updateArenaScoreboard(data: ScoreboardRenderData): void {
    this.arenaScoreboard.update(data);
  }

  public triggerArenaReaction(type: RefereeGesture): void {
    this.referee.triggerGesture(type);
    if (type === 'pot') {
      this.crowd.triggerCheer(1.3);
    } else if (type === 'win') {
      this.crowd.triggerCheer(3.4);
    }
  }

  /**
   * Initializes First-Person Free-Roam camera smoothly from the current camera pose.
   */
  public enterFreeRoam(isSpectator = false): void {
    this.cameraMode = 'freeroam';
    this.freePos.copy(this.camera.position);
    this.freePos.y = THREE.MathUtils.clamp(
      this.freePos.y,
      isSpectator ? 0.25 : 0.45,
      isSpectator ? 1.45 : 0.92
    );
    this.clampFreeRoamPos(isSpectator);

    const lookDir = new THREE.Vector3();
    this.camera.getWorldDirection(lookDir);
    this.freeYaw = Math.atan2(lookDir.z, lookDir.x);
    this.freePitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(lookDir.y, -0.95, 0.95)), -1.15, 0.72);
  }

  public moveFreeRoam(forward: number, right: number, vertical: number, dt: number, isSpectator = false): void {
    if (this.cameraMode !== 'freeroam') return;
    const speed = isSpectator ? 2.25 : 1.95;
    const fx = Math.cos(this.freeYaw);
    const fz = Math.sin(this.freeYaw);
    const rx = -fz;
    const rz = fx;

    this.freePos.x += (fx * forward + rx * right) * speed * dt;
    this.freePos.z += (fz * forward + rz * right) * speed * dt;
    this.freePos.y += vertical * 1.55 * dt;
    this.clampFreeRoamPos(isSpectator);
  }

  public rotateFreeRoam(deltaYaw: number, deltaPitch: number): void {
    if (this.cameraMode !== 'freeroam') return;
    this.freeYaw += deltaYaw;
    while (this.freeYaw > Math.PI) this.freeYaw -= Math.PI * 2;
    while (this.freeYaw < -Math.PI) this.freeYaw += Math.PI * 2;
    this.freePitch = THREE.MathUtils.clamp(this.freePitch + deltaPitch, -1.32, 0.92);
  }

  private clampFreeRoamPos(isSpectator: boolean): void {
    // Spacious arena walk perimeter cleanly inside the expanded tournament barriers (bx=3.55, bz=2.68)
    const maxX = isSpectator ? 3.46 : 3.38;
    const maxZ = isSpectator ? 2.58 : 2.50;
    this.freePos.x = THREE.MathUtils.clamp(this.freePos.x, -maxX, maxX);
    this.freePos.z = THREE.MathUtils.clamp(this.freePos.z, -maxZ, maxZ);
    // Wide vertical range: right down to the carpet (-0.68m, floor is -0.80m) up to high aerial overview (+2.35m)!
    this.freePos.y = THREE.MathUtils.clamp(this.freePos.y, -0.68, 2.35);

    const tableBlockX = TABLE.HALF_LENGTH + TABLE.RAIL_WIDTH + 0.14; // ~1.52m
    const tableBlockZ = TABLE.HALF_WIDTH + TABLE.RAIL_WIDTH + 0.14;  // ~0.89m

    if (this.freePos.y >= -0.22 && this.freePos.y <= 0.34) {
      // At table-slab height (-0.22..+0.34): smoothly stay outside solid tabletop slab
      if (Math.abs(this.freePos.x) < tableBlockX && Math.abs(this.freePos.z) < tableBlockZ) {
        const penX = tableBlockX - Math.abs(this.freePos.x);
        const penZ = tableBlockZ - Math.abs(this.freePos.z);
        if (penX < penZ) {
          this.freePos.x = Math.sign(this.freePos.x || 1) * tableBlockX;
        } else {
          this.freePos.z = Math.sign(this.freePos.z || 1) * tableBlockZ;
        }
      }
    } else if (this.freePos.y < -0.22) {
      // Crouched UNDER the table (y < -0.22): freely crawl right underneath from side to side!
      // Only softly nudge around the 4 outer corner pedestal columns at (±0.76, ±0.34)
      const pillars: Array<[number, number]> = [
        [-0.76, -0.34],
        [-0.76, 0.34],
        [0.76, -0.34],
        [0.76, 0.34],
      ];
      const padX = 0.23;
      const padZ = 0.19;
      for (const [px, pz] of pillars) {
        const dx = this.freePos.x - px;
        const dz = this.freePos.z - pz;
        if (Math.abs(dx) < padX && Math.abs(dz) < padZ) {
          const penX = padX - Math.abs(dx);
          const penZ = padZ - Math.abs(dz);
          if (penX < penZ) {
            this.freePos.x = px + Math.sign(dx || 1) * padX;
          } else {
            this.freePos.z = pz + Math.sign(dz || 1) * padZ;
          }
        }
      }
    }
    // When y > 0.34: players/spectators can also lean over or rise high above the table freely!
  }

  /**
   * Computes the natural 3D head pose of a player aiming or shooting along the cue stick —
   * hovering right above the cue wrap/shaft just where a real billiards player positions their face!
   */
  public computeCueShooterPose(
    cueX: number,
    cueZ: number,
    aimAngle: number,
    elevationDeg: number,
    standingUp = false
  ): { x: number; y: number; z: number; yaw: number; pitch: number } {
    const dirX = Math.cos(aimAngle);
    const dirZ = Math.sin(aimAngle);
    const elevRad = THREE.MathUtils.degToRad(Math.max(5, Math.min(65, elevationDeg)));
    const distAlongCue = standingUp ? 0.92 : 0.76;
    const horizBack = distAlongCue * Math.cos(elevRad);
    const shaftY =
      TABLE.BALL_RADIUS + (distAlongCue + this.cuePullOffset * 0.22) * Math.sin(elevRad);
    return {
      x: cueX - dirX * horizBack,
      y: shaftY + (standingUp ? 0.34 : 0.078),
      z: cueZ - dirZ * horizBack,
      yaw: aimAngle,
      pitch: standingUp ? -0.34 : -0.18 - elevRad * 0.35,
    };
  }

  /**
   * Computes a waiting player's resting head pose at their lounge chair, facing the action on the table.
   */
  public getPlayerLoungePose(
    playerIndex: 0 | 1,
    lookX: number,
    lookZ: number
  ): { x: number; y: number; z: number; yaw: number; pitch: number } {
    const x = playerIndex === 0 ? -2.95 : 2.95;
    const z = playerIndex === 0 ? 1.92 : -1.92;
    const y = -TABLE.TABLE_HEIGHT + 1.06; // Seated head height above the lounge chair
    const yaw = Math.atan2(lookZ - z, lookX - x);
    return { x, y, z, yaw, pitch: -0.08 };
  }

  /**
   * Updates or spawns a floating 3D dynamic-mood emoji avatar for a participating player or a remote LAN spectator.
   */
  public upsertSmileyAvatar(opts: {
    clientId: string;
    name: string;
    role: SmileyAvatarRole;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    active: boolean;
    baseEmoji?: AvatarEmoji;
    mood?: AvatarMood;
    haloColor?: AvatarHaloColor;
    bobAmp?: number;
    isLocalPlayer?: boolean;
    hideLocally?: boolean;
  }): void {
    if (!opts.active) {
      this.removeSpectatorAvatar(opts.clientId);
      return;
    }

    const baseEmoji: AvatarEmoji = opts.baseEmoji || 'smile';
    const mood: AvatarMood = opts.mood || 'base';
    const defaultHaloHex =
      opts.role === 'player0'
        ? '#facc15'
        : opts.role === 'player1'
          ? '#4ade80'
          : '#38bdf8';
    const haloHex = opts.haloColor && AVATAR_HALOS[opts.haloColor] ? AVATAR_HALOS[opts.haloColor].hex : defaultHaloHex;
    const faceTex = getAvatarFaceTexture(baseEmoji, mood);

    let avatar = this.spectatorAvatars.get(opts.clientId);
    if (!avatar) {
      const group = new THREE.Group();
      // Compact sleek 3D avatar scale
      const radius = opts.role === 'spectator' ? 0.058 : 0.052;

      // Glossy 3D Sphere Head (u=0.5 faces local +X, matching yaw = atan2(z, x) via rotation.y = -yaw!)
      const headMat = new THREE.MeshPhysicalMaterial({
        map: faceTex,
        roughness: 0.18,
        metalness: 0.04,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 1,
      });
      const headMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 18), headMat);
      headMesh.castShadow = true;
      group.add(headMesh);

      // Soft glowing levitation ring floating cleanly beneath the avatar
      const haloGeo = new THREE.RingGeometry(radius * 0.7, radius * 0.96, 24);
      haloGeo.rotateX(-Math.PI / 2);
      const haloMat = new THREE.MeshBasicMaterial({
        color: haloHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.y = -(radius + 0.016);
      group.add(halo);

      // Floating nickname badge sprite above the avatar
      const tagTex = createSpectatorNameTagTexture(
        opts.name || (opts.role === 'spectator' ? '观战者' : '选手'),
        opts.role,
        haloHex
      );
      const tagMat = new THREE.SpriteMaterial({
        map: tagTex,
        transparent: true,
        depthTest: false,
      });
      const tagSprite = new THREE.Sprite(tagMat);
      tagSprite.scale.set(0.28, 0.064, 1);
      tagSprite.position.y = radius + 0.052;
      group.add(tagSprite);

      group.position.set(opts.x, opts.y, opts.z);
      this.scene.add(group);

      avatar = {
        clientId: opts.clientId,
        name: opts.name,
        role: opts.role,
        baseEmoji,
        mood,
        haloHex,
        moodPop: 0,
        group,
        headMesh,
        headMat,
        haloMat,
        tagSprite,
        targetPos: new THREE.Vector3(opts.x, opts.y, opts.z),
        targetYaw: opts.yaw,
        targetPitch: opts.pitch,
        bobPhase: Math.random() * Math.PI * 2,
        bobAmp: opts.bobAmp ?? 0.018,
        isLocalPlayer: Boolean(opts.isLocalPlayer),
        hideLocally: Boolean(opts.hideLocally),
      };
      this.spectatorAvatars.set(opts.clientId, avatar);
    } else {
      if (avatar.baseEmoji !== baseEmoji || avatar.mood !== mood) {
        if (avatar.mood !== mood && mood !== 'base') {
          avatar.moodPop = 1.0; // Trigger expressive scale pop on mood switch!
        }
        avatar.baseEmoji = baseEmoji;
        avatar.mood = mood;
        avatar.headMat.map = faceTex;
        avatar.headMat.needsUpdate = true;
      }
      if (avatar.name !== opts.name || avatar.role !== opts.role || avatar.haloHex !== haloHex) {
        avatar.name = opts.name;
        avatar.role = opts.role;
        avatar.haloHex = haloHex;
        const oldMap = avatar.tagSprite.material.map;
        avatar.tagSprite.material.map = createSpectatorNameTagTexture(
          opts.name || (opts.role === 'spectator' ? '观战者' : '选手'),
          opts.role,
          haloHex
        );
        avatar.tagSprite.material.needsUpdate = true;
        oldMap?.dispose();
        avatar.haloMat.color.set(haloHex);
      }
      avatar.targetPos.set(opts.x, opts.y, opts.z);
      avatar.targetYaw = opts.yaw;
      avatar.targetPitch = opts.pitch;
      avatar.bobAmp = opts.bobAmp ?? 0.018;
      avatar.isLocalPlayer = Boolean(opts.isLocalPlayer);
      avatar.hideLocally = Boolean(opts.hideLocally);
    }
  }

  public upsertSpectatorAvatar(
    clientId: string,
    name: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    active: boolean,
    role: SmileyAvatarRole = 'spectator',
    baseEmoji: AvatarEmoji = 'smile',
    haloColor?: AvatarHaloColor,
    mood: AvatarMood = 'base'
  ): void {
    this.upsertSmileyAvatar({
      clientId,
      name,
      role,
      x,
      y,
      z,
      yaw,
      pitch,
      active,
      baseEmoji,
      haloColor,
      mood,
      bobAmp: 0.02,
      isLocalPlayer: false,
      hideLocally: false,
    });
  }

  public removeSpectatorAvatar(clientId: string): void {
    const avatar = this.spectatorAvatars.get(clientId);
    if (!avatar) return;
    this.scene.remove(avatar.group);
    this.spectatorAvatars.delete(clientId);
  }

  public clearAllSpectatorAvatars(): void {
    for (const av of this.spectatorAvatars.values()) {
      this.scene.remove(av.group);
    }
    this.spectatorAvatars.clear();
  }

  public setAimGuideMode(mode: AimGuideMode): void {
    this.aimGuideMode = mode;
  }

  public setCuePullBack(power01: number): void {
    this.cuePullOffset = Math.max(0, Math.min(1, power01)) * 0.34;
  }

  public triggerStrikeAnimation(power01: number, cueX: number, cueZ: number): void {
    this.cueStrikeFrom = this.cuePullOffset;
    this.cueStrikeAnim = 1.0;
    this.cuePullOffset = 0;

    // Spawn subtle blue chalk dust puff on medium/strong strikes
    if (power01 > 0.22) {
      this.spawnChalkBurst(cueX, cueZ, power01);
    }
  }

  private spawnChalkBurst(x: number, z: number, power01: number): void {
    const count = Math.floor(5 + power01 * 9);
    const geo = new THREE.SphereGeometry(0.0045, 6, 6);
    const dirX = Math.cos(this.aimAngle);
    const dirZ = Math.sin(this.aimAngle);

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#93c5fd',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(
        x - dirX * TABLE.BALL_RADIUS + (Math.random() - 0.5) * 0.015,
        TABLE.BALL_RADIUS + (Math.random() - 0.5) * 0.012,
        z - dirZ * TABLE.BALL_RADIUS + (Math.random() - 0.5) * 0.015
      );
      this.scene.add(m);
      this.chalkParticles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 0.38 + dirX * 0.18 * power01,
        vy: 0.14 + Math.random() * 0.25,
        vz: (Math.random() - 0.5) * 0.38 + dirZ * 0.18 * power01,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.22,
      });
    }
  }

  private createReturnWaypoints(pocketIndex: number, slotIndex: number): THREE.Vector3[] {
    const HL = TABLE.HALF_LENGTH;
    const HW = TABLE.HALF_WIDTH;
    const R = TABLE.BALL_RADIUS;
    const spineBallY = this.spineY + 0.012 + R;
    const trayBallY = this.trayY + 0.008 + R;
    const pocketExitY = -0.155;

    const pocketCoords = [
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, entryX: -1.12 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, entryX: 1.12 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, entryX: 1.12 },
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, entryX: -1.12 },
      { x: 0, z: -HW - TABLE.SIDE_POCKET_OFFSET, entryX: 0 },
      { x: 0, z: HW + TABLE.SIDE_POCKET_OFFSET, entryX: 0 },
    ];
    const pk = pocketCoords[Math.max(0, Math.min(5, pocketIndex))];
    const targetTrayX = -0.43 + slotIndex * (R * 2.04);

    return [
      // 0: Emerge from bottom of pocket well
      new THREE.Vector3(pk.x, pocketExitY, pk.z),
      // 1: Roll down sloped twin-rail gully onto central conveyor spine
      new THREE.Vector3(pk.entryX, spineBallY, 0),
      // 2: Carried by central motorized conveyor belt to elevator intake
      new THREE.Vector3(this.elevatorX, spineBallY, 0),
      // 3: Lifted upward & outward by inclined front motorized belt elevator into tray mouth
      new THREE.Vector3(this.elevatorX, trayBallY, this.trayZ),
      // 4: Roll leftward across padded front ball return tray to final slot
      new THREE.Vector3(targetTrayX, trayBallY, this.trayZ),
    ];
  }

  public syncBalls(balls: BallState[], dt = 0.016): void {
    const R = TABLE.BALL_RADIUS;

    // 1. Prune respotted balls & enqueue newly pocketed object balls (with valid pocketIndex >= 0)
    const activeIds = new Set<number>();
    for (const b of balls) {
      if (b.id === 0) continue;
      if (b.pocketed && b.pocketIndex >= 0) {
        activeIds.add(b.id);
        if (!this.returnTransits.some((s) => s.id === b.id)) {
          const slotIndex = this.returnTransits.length;
          this.returnTransits.push({
            id: b.id,
            slotIndex,
            waypoints: this.createReturnWaypoints(b.pocketIndex, slotIndex),
            segmentIndex: 0,
            segmentProgress: 0,
            arrived: false,
          });
        }
      }
    }
    if (this.returnTransits.length > 0) {
      this.returnTransits = this.returnTransits.filter((tr) => activeIds.has(tr.id));
    }

    // 2. Advance every transiting ball along its 3D mechanical route & animate motorized belts/rollers!
    const transitMap = new Map<number, { pos: THREE.Vector3; moved: number; dir: THREE.Vector3 }>();
    let motorActive = false;

    // Calibrated mechanical speeds so full under-table transit takes ~14-17 seconds total!
    const segSpeeds = [0.30, 0.26, 0.105, 0.38]; // gully -> central belt -> slow steady elevator -> front tray
    for (const tr of this.returnTransits) {
      if (!tr.arrived) {
        if (tr.segmentIndex <= 2) motorActive = true;
        let remainingMove = segSpeeds[Math.min(segSpeeds.length - 1, tr.segmentIndex)] * dt;
        let totalMoved = 0;

        while (remainingMove > 0 && !tr.arrived) {
          const a = tr.waypoints[tr.segmentIndex];
          const bPt = tr.waypoints[tr.segmentIndex + 1];
          const segLen = a.distanceTo(bPt);
          if (segLen < 1e-4) {
            tr.segmentIndex++;
            tr.segmentProgress = 0;
            if (tr.segmentIndex >= tr.waypoints.length - 1) tr.arrived = true;
            continue;
          }
          const leftInSeg = segLen - tr.segmentProgress;
          if (remainingMove < leftInSeg) {
            tr.segmentProgress += remainingMove;
            totalMoved += remainingMove;
            remainingMove = 0;
          } else {
            totalMoved += leftInSeg;
            remainingMove -= leftInSeg;
            tr.segmentIndex++;
            tr.segmentProgress = 0;
            if (tr.segmentIndex >= tr.waypoints.length - 1) {
              tr.arrived = true;
            }
          }
        }

        const idx = Math.min(tr.segmentIndex, tr.waypoints.length - 2);
        const a = tr.waypoints[idx];
        const bPt = tr.waypoints[idx + 1];
        const segLen = Math.max(1e-4, a.distanceTo(bPt));
        const frac = tr.arrived ? 1 : Math.min(1, tr.segmentProgress / segLen);
        const pos = new THREE.Vector3().lerpVectors(a, bPt, frac);
        const dir = new THREE.Vector3().subVectors(bPt, a).normalize();
        transitMap.set(tr.id, { pos, moved: totalMoved, dir });
      } else {
        const finalPt = tr.waypoints[tr.waypoints.length - 1];
        transitMap.set(tr.id, { pos: finalPt, moved: 0, dir: this.tmpTransitDir.set(-1, 0, 0) });
      }
    }

    // Animate conveyor belt textures, drive rollers, pulley wheels, and motor status LED
    if (motorActive) {
      if (this.conveyorBeltTex) this.conveyorBeltTex.offset.x -= dt * 1.15;
      if (this.elevatorBeltTex) this.elevatorBeltTex.offset.x -= dt * 0.62;
      for (const r of this.conveyorRollers) {
        r.rotation.z -= dt * 3.8;
      }
      for (const pw of this.pulleyWheels) {
        pw.rotation.z -= dt * 3.8;
      }
      if (this.motorLedMat) this.motorLedMat.color.set('#22d3ee');
    } else if (this.motorLedMat) {
      this.motorLedMat.color.set('#b45309');
    }

    // 3. Sync ball meshes + dynamic proximity contact AO shadows
    const proxThresh = R * 2.65;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      const mesh = this.ballMeshes[b.id];
      const decal = this.shadowDecals[b.id];
      if (!mesh || !decal) continue;

      const tr = transitMap.get(b.id);
      if (b.pocketed && tr) {
        mesh.visible = true;
        mesh.position.copy(tr.pos);
        if (tr.moved > 1e-5) {
          this.tmpTransitAxis.crossVectors(this.upVec, tr.dir);
          if (this.tmpTransitAxis.lengthSq() > 1e-5) {
            this.tmpTransitAxis.normalize();
            this.tmpTransitQuat.setFromAxisAngle(this.tmpTransitAxis, tr.moved / R);
            mesh.quaternion.premultiply(this.tmpTransitQuat).normalize();
          }
        }
        decal.visible = false;
        continue;
      }

      mesh.visible = !b.pocketed;
      mesh.position.set(b.x, b.y, b.z);
      mesh.quaternion.copy(b.quaternion);

      const onTable = !b.pocketed && !b.pocketing;
      decal.visible = onTable;
      if (onTable) {
        decal.position.set(b.x, 0.0014, b.z);
        let closestDist = Infinity;
        for (let j = 0; j < balls.length; j++) {
          if (i === j) continue;
          const o = balls[j];
          if (o.pocketed || o.pocketing) continue;
          const d = Math.hypot(b.x - o.x, b.z - o.z);
          if (d < closestDist) closestDist = d;
        }
        const proximity =
          closestDist < proxThresh
            ? Math.max(0, Math.min(1, (proxThresh - closestDist) / (R * 0.65)))
            : 0;
        const airHeight = Math.max(0, b.y - R);
        const airFade = Math.max(0.22, 1 - airHeight * 3.4);
        const airScale = Math.max(0.62, 1 - airHeight * 1.4);
        decal.scale.setScalar((1 + proximity * 0.14) * airScale);
        (decal.material as THREE.MeshBasicMaterial).opacity = (0.84 + proximity * 0.14) * airFade;
      }
    }
  }

  public updateVisuals(
    dt: number,
    physics: BilliardsPhysics,
    options: {
      showCue: boolean;
      showAim: boolean;
      spinX: number;
      spinY: number;
      elevationDeg: number;
      power: number;
      lastShotPower: number | null;
      isIllegalTarget?: boolean;
      ballInHand: boolean;
      behindHeadString: boolean;
      placementValid: boolean;
      ballsMoving: boolean;
      slowMoFocus?: { x: number; z: number } | null;
      menuShowcase?: boolean;
      remoteSpectate?: boolean;
      showPocketCall?: boolean;
      calledPocket?: number | null;
    }
  ): void {
    const cue = physics.getCueBall();
    const elevRad = THREE.MathUtils.degToRad(Math.max(5, Math.min(65, options.elevationDeg)));
    const cosE = Math.cos(elevRad);
    const sinE = Math.sin(elevRad);

    // 1. Update cue stick transform, live elevation tilt, strike animation & 3D power gauge
    if (this.cueStrikeAnim > 0) {
      this.cueStrikeAnim = Math.max(0, this.cueStrikeAnim - dt * 9.5);
      const t = 1 - this.cueStrikeAnim; // 0 -> 1
      const strokeDist =
        t < 0.45
          ? THREE.MathUtils.lerp(this.cueStrikeFrom, -0.04, t / 0.45)
          : THREE.MathUtils.lerp(-0.04, -0.015, (t - 0.45) / 0.55);
      this.cuePivot.visible = true;
      this.cuePowerScaleGroup.visible = false;
      const baseDist = TABLE.BALL_RADIUS + 0.014 + strokeDist;
      this.cueStickGroup.rotation.z = -elevRad;
      this.cueStickGroup.position.set(
        -baseDist * cosE,
        baseDist * sinE + options.spinY * TABLE.BALL_RADIUS * 0.45,
        options.spinX * TABLE.BALL_RADIUS * 0.48
      );
    } else {
      this.cuePivot.visible = options.showCue && !cue.pocketed && !cue.pocketing;
      if (this.cuePivot.visible) {
        this.cuePivot.position.set(cue.x, TABLE.BALL_RADIUS, cue.z);
        this.cuePivot.rotation.y = -this.aimAngle;
        this.cueStickGroup.rotation.z = -elevRad;

        const R = TABLE.BALL_RADIUS;
        const backDist = R + 0.016 + this.cuePullOffset;
        this.cueStickGroup.position.set(
          -backDist * cosE,
          backDist * sinE + options.spinY * R * 0.45,
          options.spinX * R * 0.48
        );

        // Show 3D power bar + golden last-shot memory tick directly beneath cue shaft when pulling/locking power
        const showPowerGauge = options.showAim && (options.power > 0.02 || options.lastShotPower !== null);
        this.cuePowerScaleGroup.visible = showPowerGauge && options.power > 0.02;
        if (this.cuePowerScaleGroup.visible) {
          const p = Math.max(0.01, Math.min(1, options.power));
          this.cuePowerBarFill.scale.x = p;
          this.cuePowerBarFill.position.x = -(R + 0.04 + 0.17 * p);
          const barMat = this.cuePowerBarFill.material as THREE.MeshBasicMaterial;
          if (p < 0.45) barMat.color.set('#4ade80');
          else if (p < 0.78) barMat.color.set('#facc15');
          else barMat.color.set('#f87171');

          if (options.lastShotPower !== null) {
            this.cueLastPowerTick.visible = true;
            this.cueLastPowerTick.position.x = -(R + 0.04 + 0.34 * options.lastShotPower);
          } else {
            this.cueLastPowerTick.visible = false;
          }
        }
      }
    }

    // 2. Update aiming prediction lines (3 clean modes: 'full' | 'line-only' | 'off')
    const shouldShowAim =
      options.showAim &&
      this.aimGuideMode !== 'off' &&
      !cue.pocketed &&
      !cue.pocketing &&
      !options.ballsMoving;

    this.aimGroup.visible = shouldShowAim;
    if (shouldShowAim) {
      const dirX = Math.cos(this.aimAngle);
      const dirZ = Math.sin(this.aimAngle);
      const isFullAssist = this.aimGuideMode === 'full';
      const pred: AimPrediction = physics.predictAim(
        dirX,
        dirZ,
        options.spinX,
        options.spinY,
        options.elevationDeg,
        isFullAssist ? options.power : 0
      );
      const yLine = TABLE.BALL_RADIUS;

      const setPolyline = (line: THREE.Line, pts: Array<{ x: number; y?: number; z: number }>) => {
        const count = Math.min(this.maxAimPoints, pts.length);
        const attr = line.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < count; i++) {
          attr.setXYZ(i, pts[i].x, pts[i].y ?? yLine, pts[i].z);
        }
        attr.needsUpdate = true;
        line.geometry.setDrawRange(0, count);
      };

      // Main cue-ball aim line (always shown in 'full' and 'line-only', supports 3D Jump Shot arcs & Masse curves!)
      setPolyline(this.mainAimLine, pred.pathPoints);
      this.mainAimLine.computeLineDistances();

      const isJumpArc = Boolean(pred.isJumpShot);
      const isMasseCurve = !isJumpArc && options.elevationDeg > 10 && Math.abs(options.spinX) > 0.06;
      (this.mainAimLine.material as THREE.LineDashedMaterial).color.set(
        isJumpArc ? '#22d3ee' : isMasseCurve ? '#c084fc' : '#ffffff'
      );

      this.ghostBallMesh.position.set(pred.ghostX, TABLE.BALL_RADIUS, pred.ghostZ);
      this.ghostRingMesh.position.set(pred.ghostX, 0.0025, pred.ghostZ);
      this.ghostBallMesh.visible = pred.hitType !== 'stop';

      const accentColor = options.isIllegalTarget
        ? '#f87171'
        : isJumpArc
          ? '#22d3ee'
          : isMasseCurve
            ? '#c084fc'
            : '#ffffff';
      (this.ghostRingMesh.material as THREE.MeshBasicMaterial).color.set(accentColor);
      (this.ghostBallMesh.material as THREE.MeshBasicMaterial).color.set(accentColor);

      this.rollStopRingMesh.visible = false;
      this.targetStopRingMesh.visible = false;

      // 'line-only': ONLY clean aiming line + ghost ball ring (no target trajectory, deflection, or stop rings)
      if (!isFullAssist) {
        this.targetAimLine.visible = false;
        this.deflectAimLine.visible = false;
      } else {
        // 'full': physics-exact target ball trajectory, post-contact cue path, and exact resting rings!
        if (pred.targetPathPoints.length >= 2) {
          this.targetAimLine.visible = true;
          setPolyline(this.targetAimLine, pred.targetPathPoints);
          (this.targetAimLine.material as THREE.LineBasicMaterial).color.set(
            pred.hitType === 'cushion'
              ? '#94a3b8'
              : options.isIllegalTarget
                ? '#f87171'
                : '#38bdf8'
          );
        } else if (pred.hitType === 'ball' && pred.targetBallId !== null) {
          const target = physics.balls[pred.targetBallId];
          this.targetAimLine.visible = true;
          setPolyline(this.targetAimLine, [
            { x: target.x, z: target.z },
            { x: target.x + pred.targetDirX * 0.56, z: target.z + pred.targetDirZ * 0.56 },
          ]);
          (this.targetAimLine.material as THREE.LineBasicMaterial).color.set(
            options.isIllegalTarget ? '#f87171' : '#38bdf8'
          );
        } else if (pred.hitType === 'cushion') {
          this.targetAimLine.visible = true;
          setPolyline(this.targetAimLine, [
            { x: pred.ghostX, z: pred.ghostZ },
            { x: pred.ghostX + pred.targetDirX * 0.30, z: pred.ghostZ + pred.targetDirZ * 0.30 },
          ]);
          (this.targetAimLine.material as THREE.LineBasicMaterial).color.set('#94a3b8');
        } else {
          this.targetAimLine.visible = false;
        }

        // Exact cue ball post-contact follow/draw/stun trajectory
        if (pred.cuePostPoints.length >= 2) {
          this.deflectAimLine.visible = true;
          setPolyline(this.deflectAimLine, pred.cuePostPoints);
        } else if (pred.hitType === 'ball' && pred.cueDeflectStrength > 0.06) {
          this.deflectAimLine.visible = true;
          const dLen = 0.24 * pred.cueDeflectStrength;
          setPolyline(this.deflectAimLine, [
            { x: pred.ghostX, z: pred.ghostZ },
            { x: pred.ghostX + pred.cueDeflectX * dLen, z: pred.ghostZ + pred.cueDeflectZ * dLen },
          ]);
        } else {
          this.deflectAimLine.visible = false;
        }

        // Exact cue ball & target ball resting rings when charging/locking power!
        if (pred.estimatedCueStopPoint) {
          this.rollStopRingMesh.visible = true;
          this.rollStopRingMesh.position.set(
            pred.estimatedCueStopPoint.x,
            0.0032,
            pred.estimatedCueStopPoint.z
          );
          (this.rollStopRingMesh.material as THREE.MeshBasicMaterial).color.set(
            pred.hitType === 'stop' ? '#4ade80' : '#facc15'
          );
        }
        if (pred.estimatedTargetStopPoint) {
          this.targetStopRingMesh.visible = true;
          this.targetStopRingMesh.position.set(
            pred.estimatedTargetStopPoint.x,
            0.003,
            pred.estimatedTargetStopPoint.z
          );
        }
      }
    }

    // 3. Ball-in-hand helpers
    this.cuePlaceRing.visible = options.ballInHand;
    this.cuePlaceCrosshair.visible = options.ballInHand;
    this.kitchenOverlay.visible = options.ballInHand && options.behindHeadString;
    if (options.ballInHand) {
      this.cuePlaceRing.position.set(cue.x, 0.003, cue.z);
      this.cuePlaceCrosshair.position.set(cue.x, 0.0034, cue.z);
      const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.1;
      this.cuePlaceRing.scale.set(pulse, 1, pulse);
      const stateColor = options.placementValid ? '#4ade80' : '#f87171';
      (this.cuePlaceRing.material as THREE.MeshBasicMaterial).color.set(stateColor);
      (this.cuePlaceCrosshair.material as THREE.LineBasicMaterial).color.set(stateColor);
    }

    // 3b. Call Pocket 3D pulsing beacons over all 6 pockets
    const showPockets = Boolean(options.showPocketCall) && !options.menuShowcase;
    const calledIdx = options.calledPocket ?? null;
    const nowPulse = performance.now() * 0.006;
    for (let i = 0; i < this.pocketCallRings.length; i++) {
      const ring = this.pocketCallRings[i];
      const isChosen = calledIdx === i;
      ring.visible = showPockets || (calledIdx === i && !options.menuShowcase);
      if (!ring.visible) continue;
      const mat = ring.material as THREE.MeshBasicMaterial;
      if (isChosen) {
        mat.color.set('#facc15');
        mat.opacity = 0.88 + Math.sin(nowPulse * 1.4) * 0.12;
        const sc = 1.18 + Math.sin(nowPulse * 1.4) * 0.12;
        ring.scale.set(sc, 1, sc);
        ring.position.y = TABLE.RAIL_HEIGHT + 0.018 + Math.sin(nowPulse * 1.4) * 0.006;
      } else {
        mat.color.set('#38bdf8');
        mat.opacity = 0.36 + Math.sin(nowPulse + i * 0.7) * 0.12;
        const sc = 0.94 + Math.sin(nowPulse + i * 0.7) * 0.06;
        ring.scale.set(sc, 1, sc);
        ring.position.y = TABLE.RAIL_HEIGHT + 0.012;
      }
    }

    // 4. Update chalk particles
    for (let i = this.chalkParticles.length - 1; i >= 0; i--) {
      const p = this.chalkParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.chalkParticles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vx *= 0.94;
      p.vz *= 0.94;
      p.vy -= 0.45 * dt;
      const frac = 1 - p.life / p.maxLife;
      const scale = 1 + (1 - frac) * 2.2;
      p.mesh.scale.setScalar(scale);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.5;
    }

    // 4b. Update articulated Referee gaze/gestures & 135-person Instanced Crowd
    let focusX = cue.x;
    let focusZ = cue.z;
    if (options.ballsMoving) {
      let sx = 0;
      let sz = 0;
      let sw = 0;
      for (const b of physics.balls) {
        if (b.pocketed) continue;
        const spd = Math.hypot(b.vx, b.vz);
        if (spd > 0.08) {
          sx += b.x * spd;
          sz += b.z * spd;
          sw += spd;
        }
      }
      if (sw > 0.01) {
        focusX = sx / sw;
        focusZ = sz / sw;
      }
    }
    this.referee.update(dt, focusX, focusZ);
    this.crowd.update(dt);

    // 5. Update camera smoothly
    this.updateCamera(
      dt,
      physics.balls,
      options.ballsMoving,
      options.ballInHand,
      options.slowMoFocus ?? null,
      Boolean(options.menuShowcase),
      Boolean(options.remoteSpectate)
    );

    // 6. Smoothly glide all floating 3D 😃 Player & Spectator Avatars
    const avPosAlpha = 1 - Math.exp(-7.5 * dt);
    const avRotAlpha = 1 - Math.exp(-10 * dt);
    const camPos = this.camera.position;

    for (const av of this.spectatorAvatars.values()) {
      av.bobPhase += dt * 2.8;
      // Smooth expressive scale pop on mood switch (e.g. 🤩 / 😱 / 🥳 / 😤)
      if (av.moodPop > 0) {
        av.moodPop = Math.max(0, av.moodPop - dt * 3.4);
        const popScale = 1 + Math.sin(av.moodPop * Math.PI) * 0.22;
        av.headMesh.scale.setScalar(popScale);
      } else if (av.headMesh.scale.x !== 1) {
        av.headMesh.scale.setScalar(1);
      }
      // When hidden locally in first-person free-roam, still track targetPos smoothly so returning to cue glides naturally!
      av.group.position.lerp(av.targetPos, avPosAlpha);
      av.headMesh.position.y = Math.sin(av.bobPhase) * av.bobAmp;

      // Local +X is face forward; rotate Y by -yaw and Z by pitch!
      let dyaw = -av.targetYaw - av.headMesh.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      av.headMesh.rotation.y += dyaw * avRotAlpha;
      av.headMesh.rotation.z = THREE.MathUtils.lerp(
        av.headMesh.rotation.z,
        av.targetPitch * 0.65,
        avRotAlpha
      );

      // Never show your own smiley in first-person views (behind-cue aiming OR first-person free-roam)!
      const isOwnFirstPersonView =
        av.isLocalPlayer &&
        (this.cameraMode === 'freeroam' ||
          (this.cameraMode === 'orbit3d' && !options.ballsMoving && !options.ballInHand && !options.remoteSpectate));

      if (av.hideLocally || isOwnFirstPersonView || options.menuShowcase) {
        av.group.visible = false;
        continue;
      }

      const camDist = camPos.distanceTo(av.group.position);
      // Also hide if a spectator in 'follow' mode is positioned right behind the active shooter's head
      const isFollowingBehindCue =
        this.cameraMode === 'orbit3d' && !options.ballsMoving && !options.ballInHand && !options.remoteSpectate && camDist < 0.85;
      if (camDist < 0.28 || isFollowingBehindCue) {
        av.group.visible = false;
        continue;
      }

      av.group.visible = true;
      av.headMat.opacity = 1.0;
      av.headMat.depthWrite = true;
      av.haloMat.opacity = 0.72;
      av.tagSprite.visible = !av.isLocalPlayer || this.cameraMode === 'topdown';
    }
  }

  private updateCamera(
    dt: number,
    balls: BallState[],
    ballsMoving: boolean,
    ballInHand: boolean,
    slowMoFocus: { x: number; z: number } | null,
    menuShowcase: boolean,
    remoteSpectate: boolean
  ): void {
    const cue = balls[0];
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    const effectiveTopDown = !menuShowcase && (this.cameraMode === 'topdown' || ballInHand);
    this.canopyGroup.visible = !effectiveTopDown && !ballsMoving && !remoteSpectate;

    // Smooth wide-angle FOV (64°) during first-person walking/roaming; crisp 42° during cue aiming & top-down!
    const targetFov = !menuShowcase && this.cameraMode === 'freeroam' && !ballInHand ? 64 : 42;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }

    if (menuShowcase) {
      // Silky 3D cinematic orbit camera around the illuminated tournament pool table for the Home screen!
      this.menuOrbitAngle += dt * 0.17;
      const dist = 2.68;
      const elev = 0.42 + Math.sin(this.menuOrbitAngle * 0.7) * 0.08;
      targetPos.set(
        Math.cos(this.menuOrbitAngle) * dist,
        Math.sin(elev) * dist + 0.14,
        Math.sin(this.menuOrbitAngle) * dist
      );
      targetLook.set(0.08, -0.02, 0);
      this.isShotCameraActive = false;
    } else if (this.cameraMode === 'freeroam' && !ballInHand) {
      // First-Person Free-Roam camera (player walking around table OR spectator freely flying/walking)
      this.isShotCameraActive = false;
      this.canopyGroup.visible = true;
      const cosP = Math.cos(this.freePitch);
      const lookX = this.freePos.x + Math.cos(this.freeYaw) * cosP * 2.0;
      const lookY = this.freePos.y + Math.sin(this.freePitch) * 2.0;
      const lookZ = this.freePos.z + Math.sin(this.freeYaw) * cosP * 2.0;

      const fpAlpha = 1 - Math.exp(-16 * dt);
      this.smoothCamPos.lerp(this.freePos, fpAlpha);
      targetLook.set(lookX, lookY, lookZ);
      this.smoothCamLook.lerp(targetLook, fpAlpha);
      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothCamLook);
      return;
    } else if (effectiveTopDown) {
      const aspect = this.camera.aspect;
      // Fit full table with clean breathing room around HUD panels on all sides
      const vFovRad = (this.camera.fov * Math.PI) / 180;
      const neededHeightForZ = 2.18 / (2 * Math.tan(vFovRad * 0.5));
      const neededHeightForX = 3.55 / (2 * Math.tan(vFovRad * 0.5) * aspect);
      const height = Math.max(neededHeightForZ, neededHeightForX, 2.85);

      targetPos.set(0, height, 0.001);
      targetLook.set(0, 0, 0);
      this.isShotCameraActive = false;
    } else if (slowMoFocus) {
      // Dramatic 0.6s highlight close-up zooming cleanly toward the pocket!
      this.isShotCameraActive = true;
      const towardCenterX = -Math.sign(slowMoFocus.x || 1);
      const towardCenterZ = -Math.sign(slowMoFocus.z || 1);
      const offsetX = Math.abs(slowMoFocus.x) > 0.2 ? towardCenterX * 0.62 : 0.45;
      const offsetZ = towardCenterZ * 0.62;
      targetPos.set(slowMoFocus.x + offsetX, 0.56, slowMoFocus.z + offsetZ);
      targetLook.set(slowMoFocus.x * 0.92, 0.02, slowMoFocus.z * 0.92);
    } else if (ballsMoving || remoteSpectate) {
      // Broadcast full-table shot camera: pulls back smoothly so ALL 6 pockets & whole table stay in view,
      // while subtly tracking the active moving balls!
      if (!this.isShotCameraActive) {
        this.isShotCameraActive = true;
        // Stay on whichever long-rail side the camera is currently closer to (avoids disorienting 180° flips)
        this.shotCamSideZ = this.smoothCamPos.z < -0.15 ? -1 : 1;
      }

      // Compute gentle weighted action center of moving balls
      let sumX = 0;
      let sumWeight = 0;
      for (const b of balls) {
        if (b.pocketed) continue;
        const spd = Math.hypot(b.vx, b.vz);
        if (spd > 0.05) {
          const w = spd + (b.id === 0 ? 0.5 : 1.0);
          sumX += b.x * w;
          sumWeight += w;
        }
      }
      const actionX = sumWeight > 0 ? THREE.MathUtils.clamp(sumX / sumWeight, -0.55, 0.55) : 0;

      const vFovRad = (this.camera.fov * Math.PI) / 180;
      const tanHalfV = Math.tan(vFovRad * 0.5);
      const aspect = Math.max(0.6, this.camera.aspect);
      // Dynamically size distance so ALL 6 pockets and the entire table fill ~75% of the viewport cleanly
      const distForX = 1.56 / (tanHalfV * aspect);
      const distForZ = 1.18 / tanHalfV;
      const dist = Math.max(2.85, distForX, distForZ);

      const elev = 0.92; // ~53° classic tournament broadcast angle
      targetPos.set(
        actionX * 0.25,
        Math.sin(elev) * dist,
        this.shotCamSideZ * Math.cos(elev) * dist
      );
      targetLook.set(actionX * 0.18, 0.0, 0);
    } else {
      this.isShotCameraActive = false;
      const dirX = Math.cos(this.aimAngle);
      const dirZ = Math.sin(this.aimAngle);
      const horiz = Math.cos(this.camElevation) * this.camDistance;
      const vert = Math.sin(this.camElevation) * this.camDistance;

      // Allow crouching below table height (camElevation < 0) to inspect the under-table motorized ball return!
      const camY = Math.max(-TABLE.TABLE_HEIGHT + 0.14, TABLE.BALL_RADIUS + vert + 0.04);
      targetPos.set(cue.x - dirX * horiz, camY, cue.z - dirZ * horiz);

      if (this.camElevation < 0) {
        const peekFrac = Math.min(1, -this.camElevation / 0.28);
        targetLook.set(
          THREE.MathUtils.lerp(cue.x + dirX * 0.42, 0.12, peekFrac),
          THREE.MathUtils.lerp(TABLE.BALL_RADIUS + 0.01, this.spineY + 0.04, peekFrac),
          THREE.MathUtils.lerp(cue.z + dirZ * 0.42, 0.15, peekFrac)
        );
      } else {
        targetLook.set(
          cue.x + dirX * 0.42,
          TABLE.BALL_RADIUS + 0.01,
          cue.z + dirZ * 0.42
        );
      }
    }

    const lerpSpeed = this.isShotCameraActive ? 5.6 : 8.2;
    const alpha = 1 - Math.exp(-lerpSpeed * dt);
    this.smoothCamPos.lerp(targetPos, alpha);
    this.smoothCamLook.lerp(targetLook, alpha);

    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothCamLook);
  }

  /**
   * Projects a screen clientX/clientY point onto the table surface plane (y = BALL_RADIUS).
   */
  public screenToTablePoint(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const out = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(this.tablePlane, out);
    if (!hit) return null;
    return { x: out.x, z: out.z };
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}

function flipGeometryWinding(geo: THREE.BufferGeometry): void {
  const index = geo.getIndex();
  if (index) {
    const arr = index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
  } else {
    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < pos.count; i += 3) {
      swapAttr(pos, i + 1, i + 2);
      if (norm) swapAttr(norm, i + 1, i + 2);
      if (uv) swapAttr(uv, i + 1, i + 2);
    }
    pos.needsUpdate = true;
    if (norm) norm.needsUpdate = true;
    if (uv) uv.needsUpdate = true;
  }
  geo.computeVertexNormals();
}

function swapAttr(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, a: number, b: number): void {
  for (let k = 0; k < attr.itemSize; k++) {
    const va = attr.getComponent(a, k);
    const vb = attr.getComponent(b, k);
    attr.setComponent(a, k, vb);
    attr.setComponent(b, k, va);
  }
}
