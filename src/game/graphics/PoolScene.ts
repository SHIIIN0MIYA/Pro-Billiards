import * as THREE from 'three';
import {
  ARENA_THEMES,
  ArenaTheme,
  AVATAR_HALOS,
  AVATAR_EMOJIS,
  AvatarEmoji,
  AvatarHaloColor,
  AvatarMood,
  CUE_SKINS,
  CueSkin,
  FELT_THEMES,
  FeltTheme,
  GRAPHICS_QUALITIES,
  GraphicsQuality,
  SNOOKER,
  TABLE,
} from '../constants';
import { AimPrediction, BallState, BilliardsPhysics } from '../physics/BilliardsPhysics';
import { RefereeCharacter, RefereeGesture, SpectatorCrowd } from './ArenaCharacters';
import type { RefereeAppearance } from './ArenaCharacters';
import { REFEREE_STYLES, type RefereeStyle } from './RefereeStyles';
import {
  createArenaEnvMap,
  createArenaWoodFloorTexture,
  createBallTexture,
  getCueFinish,
  createCarpetTexture,
  createContactShadowTexture,
  createConveyorBeltTexture,
  createCuePatternTexture,
  createDynamicArenaScoreboard,
  createFeltTextures,
  createSnookerBallTexture,
  createSpectatorNameTagTexture,
  createWoodTextures,
  ScoreboardRenderData,
} from './ProceduralTextures';

import { isPlayerSkin } from '../shop/PlayerSkins';
import { buildPlayerAccessories, type PlayerMotion } from './PlayerSkins3D';
import { addEclipseCrown } from './EclipseCrown';
import { MatchStage } from './MatchStage';
import { FrameBudget, comfort } from '../Comfort';
import { createAvatarHead, getAvatarFaceTexture } from './AvatarArt';

export type CameraMode = 'orbit3d' | 'topdown' | 'freeroam';
export type AimGuideMode = 'full' | 'line-only' | 'off';

export type SmileyAvatarRole = 'player0' | 'player1' | 'spectator';

const POCKET_CHUTE_RADIUS = 0.036;
const POCKET_CHUTE_ENTRY_Y = -0.182;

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
  accessoryGroup: THREE.Group;
  motion?: PlayerMotion;
  outerHalo: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  bowTieMat: THREE.MeshStandardMaterial;
  radius: number;
  tagSprite: THREE.Sprite;
  judgeSprite: THREE.Sprite | null;
  judgeTimer: number;
  judgePop: number;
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
  private poolBallTextures: THREE.CanvasTexture[] = [];
  private shadowDecals: THREE.Mesh[] = [];
  private feltMesh!: THREE.Mesh;
  private currentFeltTheme: FeltTheme = 'tournament-blue';
  private isSnookerMode = false;
  private cushionClothMaterials: THREE.MeshStandardMaterial[] = [];
  private canopyGroup = new THREE.Group();
  private lightBeamGroup = new THREE.Group();

  // Live 3D Arena Scoreboard, Referee & Audience Crowd
  private arenaScoreboard = createDynamicArenaScoreboard();
  private refereeCharacter: RefereeCharacter;
  private refereeStyle: RefereeStyle | undefined;
  public readonly crowd = new SpectatorCrowd();

  public get referee(): RefereeCharacter {
    return this.refereeCharacter;
  }

  // Table underglow LED ambiance & live-swappable Arena Theme / Graphics Quality refs
  private underglowMat!: THREE.MeshBasicMaterial;
  private underglowLight!: THREE.PointLight;
  public readonly matchStage = new MatchStage(
    (group,kind,r)=>this.populateAvatarAccessories(group,kind,r),
    group=>this.disposeAvatarParts(group)
  );
  private budget=new FrameBudget();
  private quality:GraphicsQuality='balanced';
  public detailLevel=0;
  private maxPixelRatio = 2.0;
  private hemiLight!: THREE.HemisphereLight;
  private ambLight!: THREE.AmbientLight;
  private mainDirLight!: THREE.DirectionalLight;
  private spotLights: THREE.SpotLight[] = [];
  private fillPointLights: THREE.PointLight[] = [];
  private arenaFloorMat!: THREE.MeshStandardMaterial;
  private arenaWallMat!: THREE.MeshStandardMaterial;
  private arenaTierMat!: THREE.MeshStandardMaterial;
  private arenaColMat!: THREE.MeshStandardMaterial;
  private arenaTrimMats: THREE.MeshBasicMaterial[] = [];
  private arenaLampDiffuserMat!: THREE.MeshBasicMaterial;
  private cueChalkAnim = 0;

  // Under-table motorized ball return system & front tray state
  private returnTransits: ReturnBallTransit[] = [];
  private poolTrayGroup!: THREE.Group;
  private snookerTrayGroup!: THREE.Group;
  private conveyorBeltLeftTex: THREE.CanvasTexture | null = null;
  private conveyorBeltRightTex: THREE.CanvasTexture | null = null;
  private elevatorBeltTex: THREE.CanvasTexture | null = null;
  private leftRollers: THREE.Mesh[] = [];
  private rightRollers: THREE.Mesh[] = [];
  private elevatorRollers: THREE.Mesh[] = [];
  private leftPulleys: THREE.Mesh[] = [];
  private rightPulleys: THREE.Mesh[] = [];
  private motorLedMat!: THREE.MeshBasicMaterial;
  private readonly trayZ = TABLE.HALF_WIDTH + TABLE.RAIL_WIDTH + 0.036;
  private readonly trayY = -0.044;
  private readonly spineY = -0.285;
  private readonly elevatorX = 0.44;
  private readonly elevStartZ = 0.058; // Starts strictly in front of central conveyor (zero overlap on main belt!)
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
  public partyGuide = '';
  public partyDark = false;
  public partyBoost = false;
  public partyEyePockets: number[] = [];
  public partyEyeBest: {
    ballId: number;
    pocketId: number;
    ballX: number;
    ballZ: number;
    pocketX: number;
    pocketZ: number;
  } | null = null;
  public partyPrecisionLock: { angle: number; pocketId: number; ballId: number } | null = null;
  private currentArenaTheme: ArenaTheme = 'tournament';
  private partyAtmoKey = '';
  private blindDisguiseOn = false;
  private partyEyeGroup!: THREE.Group;
  private partyEyeBeam!: THREE.Mesh;
  private partyEyeBallRing!: THREE.Mesh;
  private partyEyeLine!: THREE.Line;
  private readonly tmpProjVec = new THREE.Vector3();
  private aimGuideMode: AimGuideMode = 'full';
  private readonly maxAimPoints = 96;

  // Ball-in-hand helpers & Call-Pocket 3D glowing pocket beacons
  private cuePlaceRing!: THREE.Mesh;
  private cuePlaceCrosshair!: THREE.LineSegments;
  private kitchenOverlay!: THREE.Mesh;
  private snookerDOverlay!: THREE.Mesh;
  private pocketCallRings: THREE.Mesh[] = [];
  private pocketCallCoords: Array<{ x: number; z: number }> = [];

  // Practice Sandbox Position Coach 3D Green Zone & Drag-Edit Selection Halo
  private positionCoachGroup!: THREE.Group;
  private positionCoachFill!: THREE.Mesh;
  private positionCoachRing!: THREE.Mesh;
  private positionCoachPulse = 0;
  private editBallRing!: THREE.Mesh;
  public lastAimPrediction: AimPrediction | null = null;

  // Chalk dust particles
  private chalkParticles: ChalkParticle[] = [];
  private chalkDust = new THREE.SphereGeometry(.0042,6,6);
  private strikeDust = new THREE.SphereGeometry(.0045,6,6);

  // Camera state
  public cameraMode: CameraMode = 'orbit3d';
  public aimAngle = 0; // Radians in XZ plane (0 = +X toward rack)
  public viewYawOffset = 0; // Free-orbit yaw offset around cue ball when cue is locked
  public camElevation = 0.42; // Radians (~24°)
  public camDistance = 1.38;

  // First-person free-roam state (for players walking around the table & free-roaming LAN spectators)
  public freePos = new THREE.Vector3(-1.85, 0.72, 0.85);
  public freeYaw = 0;
  public freePitch = -0.32;

  // Floating 3D dynamic-mood emoji avatars for participating players & remote LAN spectators
  private spectatorAvatars = new Map<string, FloatingSmileyAvatar>();
  public directorCloseUp: {
    basePos: THREE.Vector3;
    lookAt: THREE.Vector3;
    timer: number;
    duration: number;
    label: string;
  } | null = null;

  private smoothCamPos = new THREE.Vector3(-2.1, 1.05, 0);
  private smoothCamLook = new THREE.Vector3(0, 0.04, 0);
  private isShotCameraActive = false;
  private shotCamSideZ = 1;
  private menuOrbitAngle = 0.55;

  // Raycasting plane for mouse/touch placement
  private readonly tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TABLE.BALL_RADIUS);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly container: HTMLElement,
    feltTheme: FeltTheme = 'tournament-blue',
    refereeAppearance?: RefereeAppearance,
  ) {
    this.refereeCharacter = new RefereeCharacter(refereeAppearance);
    this.refereeStyle = refereeAppearance ? undefined : 'tournament';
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
    this.buildPracticeSandboxHelpers();

    window.addEventListener('resize', this.handleResize);
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.referee.dispose();
    this.clearAllSpectatorAvatars();
    this.matchStage.clear();
    this.chalkDust.dispose();
    this.strikeDust.dispose();
    this.renderer.dispose();
  }

  public setRefereeStyle(style: RefereeStyle): void {
    if (this.refereeStyle === style) return;
    const definition = REFEREE_STYLES[style];
    const replacement = new RefereeCharacter(definition.build, 'restPose' in definition ? definition.restPose : undefined);
    this.referee.dispose();
    this.refereeCharacter = replacement;
    this.refereeStyle = style;
    this.scene.add(replacement.root);
  }

  public handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxPixelRatio));
    this.renderer.setSize(w, h);
  };

  private buildLighting(): void {
    // Rich balanced arena hemisphere fill so lower cabinet, pedestals, referee & crowd never crush to dead black!
    this.hemiLight = new THREE.HemisphereLight('#e8f2ff', '#4b5e7a', 1.05);
    this.scene.add(this.hemiLight);

    // Subtle soft ambient lift for dark surfaces
    this.ambLight = new THREE.AmbientLight('#364966', 0.42);
    this.scene.add(this.ambLight);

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
    this.mainDirLight = mainLight;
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
    this.spotLights.push(spotLeft, spotRight);

    // Front & back soft fill lights so table apron, ball return tray, referee & spectator tiers show rich depth
    const frontFill = new THREE.PointLight('#93c5fd', 2.2, 9.0, 1.3);
    frontFill.position.set(0, 0.55, 2.55);
    this.scene.add(frontFill);

    const backFill = new THREE.PointLight('#c7d9f8', 2.2, 9.0, 1.3);
    backFill.position.set(0, 1.15, -2.65);
    this.scene.add(backFill);
    this.fillPointLights.push(frontFill, backFill);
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
    this.arenaFloorMat = floorMat;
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
    this.arenaTrimMats.push(stageBorderMat);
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
    this.arenaWallMat = wallMat;
    const arenaCyl = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 6.4, 36, 1, true), wallMat);
    arenaCyl.position.y = 2.0;
    this.scene.add(arenaCyl);

    const tierMat = new THREE.MeshStandardMaterial({
      color: '#111929',
      roughness: 0.86,
      metalness: 0.06,
    });
    this.arenaTierMat = tierMat;
    const tierEdgeMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.18,
    });
    this.arenaTrimMats.push(tierEdgeMat);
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
    this.arenaColMat = colMat;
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
    this.arenaLampDiffuserMat = diffuserMat;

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
    this.arenaTrimMats.push(neonTrimMat);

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

  public setPartyPockets:(surface?:string)=>void=()=>{}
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

    const slate = (scale:number) => {
      // 1. Real Cutout Slate Playing Surface (Shape with 6 real circular pocket holes!)
      // Keep its boundary beyond every pocket hole, including the corner offset.
      // so Earcut triangulates every circular hole cleanly with ZERO felt triangles intruding into pockets!
      const bedPad = scale > 1 ? 0.145 : 0.105;
      const bedShape = new THREE.Shape();
      bedShape.moveTo(-HL - bedPad, -HW - bedPad);
      bedShape.lineTo(HL + bedPad, -HW - bedPad);
      bedShape.lineTo(HL + bedPad, HW + bedPad);
      bedShape.lineTo(-HL - bedPad, HW + bedPad);
      bedShape.closePath();

      for (const pk of pocketDefs) {
        const holePath = new THREE.Path();
        holePath.absarc(pk.x, -pk.z, pk.r*scale, 0, Math.PI * 2, true);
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

      return feltGeo
    }
    const feltGeo=slate(1)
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
    // Leave room for the bevel at the cushion back without crossing the hole in the cloth.
    const cjInset = 0.043;
    const sjInset = 0.004;

    const cushions:THREE.Mesh[]=[]
    const rails=(scale:number)=>{
      let index=0
      const cg=TABLE.CORNER_GAP*scale,sg=TABLE.SIDE_GAP*scale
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
        const old=cushions[index++]
        if(old){old.geometry.dispose(); old.geometry=geo;return}
        const mesh = new THREE.Mesh(geo, cushionMat);
        cushions.push(mesh)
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

    }
    rails(1)
    const wells: THREE.Mesh[]=[]
    let previous=1
    this.setPartyPockets=(surface='')=>{
      const scale=surface==='wide'?1.65:surface==='narrow'?0.68:1
      if(previous===scale)return
      previous=scale
      const bed=slate(scale)
      this.feltMesh.geometry.dispose()
      this.feltMesh.geometry=bed
      rails(scale)
      for(const well of wells)well.scale.set(scale,1,scale)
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
      side: THREE.DoubleSide,
    });
    const pocketWellMat = new THREE.MeshStandardMaterial({
      color: '#08090d',
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    for (const pk of pocketDefs) {
      const segments = 56; // Match the segments of the circular cutout in the felt.
      const wellDepth = -POCKET_CHUTE_ENTRY_Y;
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(pk.r, POCKET_CHUTE_RADIUS, wellDepth, segments, 1, true),
        pocketWellMat
      );
      well.position.set(pk.x, -wellDepth * 0.5, pk.z);
      wells.push(well)
      this.scene.add(well);

      // Follow the casting cutout with a single flared surface from slate to rail height.
      const addPocketLiner = (cutR: number, start: number, end: number) => {
        const span = THREE.MathUtils.euclideanModulo(end - start, Math.PI * 2);
        const profile = [
          new THREE.Vector2(pk.r, 0),
          new THREE.Vector2(pk.r + 0.001, rh * 0.38),
          new THREE.Vector2(pk.r + (cutR - pk.r) * 0.28, rh * 0.73),
          new THREE.Vector2(cutR - 0.003, rh - 0.004),
          new THREE.Vector2(cutR + 0.001, rh + 0.001),
        ];
        const geometry = new THREE.LatheGeometry(profile, segments, Math.PI / 2 - start - span, span);
        const liner = new THREE.Mesh(geometry, leatherRimMat);
        liner.position.set(pk.x, 0, pk.z);
        liner.scale.set(pk.corner ? pk.sx : 1, 1, pk.sz);
        liner.receiveShadow = true;
        this.scene.add(liner);
      };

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
        addPocketLiner(cutR, angStart, angEnd);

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
        addPocketLiner(cutR, angStart, angEnd);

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

    // 6. TRUE HOLLOW 3D Table Cabinet Apron (with 6 real through-pocket cutouts + REAL open elevator shaft!)
    const apronMat = new THREE.MeshStandardMaterial({
      color: '#1b1412',
      roughness: 0.45,
      metalness: 0.18,
    });
    const innerTunnelMat = new THREE.MeshStandardMaterial({
      color: '#252e3d',
      roughness: 0.34,
      metalness: 0.72,
    });
    const apronHalfX = HL + rw - 0.010;
    const apronHalfZ = HW + rw - 0.009;
    const wallThick = 0.010;
    // The side pocket sits farther out than the four corners. Keep its full well inside the apron.
    const longWallThick = 0.004;
    const apronTopY = -0.008;
    const apronBotY = -0.180;
    const apronH = apronTopY - apronBotY;
    const apronMidY = (apronTopY + apronBotY) * 0.5;
    const elevOpenHalfW = 0.056;
    const elevOpenMin = this.elevatorX - elevOpenHalfW;
    const elevOpenMax = this.elevatorX + elevOpenHalfW;
    const elevCutBackZ = 0.085; // Real floor cutout starts cleanly ahead of central conveyor spine!

    // 6a. 4 Outer Perimeter Cabinet Walls (Front wall cleanly SPLIT around the real open elevator shaft!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(apronHalfX * 2, apronH, longWallThick), apronMat);
    backWall.position.set(0, apronMidY, -apronHalfZ + longWallThick * 0.5);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    const sideWallLen = (apronHalfZ - longWallThick) * 2;
    for (const sx of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(wallThick, apronH, sideWallLen), apronMat);
      sw.position.set(sx * (apronHalfX - wallThick * 0.5), apronMidY, 0);
      sw.castShadow = true;
      sw.receiveShadow = true;
      this.scene.add(sw);
    }

    const frontLeftW = elevOpenMin - -apronHalfX;
    const frontRightW = apronHalfX - elevOpenMax;
    const frontLeftWall = new THREE.Mesh(new THREE.BoxGeometry(frontLeftW, apronH, longWallThick), apronMat);
    frontLeftWall.position.set(-apronHalfX + frontLeftW * 0.5, apronMidY, apronHalfZ - longWallThick * 0.5);
    frontLeftWall.castShadow = true;
    frontLeftWall.receiveShadow = true;
    const frontRightWall = new THREE.Mesh(new THREE.BoxGeometry(frontRightW, apronH, longWallThick), apronMat);
    frontRightWall.position.set(elevOpenMax + frontRightW * 0.5, apronMidY, apronHalfZ - longWallThick * 0.5);
    frontRightWall.castShadow = true;
    frontRightWall.receiveShadow = true;
    this.scene.add(frontLeftWall, frontRightWall);

    // 6b. True Perforated Cabinet Floor Plate (6 circular through-pocket holes + REAL U-notch elevator opening!)
    // Shape XY maps to world (x, -z) after rotateX(-PI/2), so world +apronHalfZ is shape y = -apronHalfZ.
    const floorShape = new THREE.Shape();
    floorShape.moveTo(-apronHalfX, -apronHalfZ);
    floorShape.lineTo(elevOpenMin, -apronHalfZ);
    floorShape.lineTo(elevOpenMin, -elevCutBackZ);
    floorShape.lineTo(elevOpenMax, -elevCutBackZ);
    floorShape.lineTo(elevOpenMax, -apronHalfZ);
    floorShape.lineTo(apronHalfX, -apronHalfZ);
    floorShape.lineTo(apronHalfX, apronHalfZ);
    floorShape.lineTo(-apronHalfX, apronHalfZ);
    floorShape.closePath();

    for (const pk of pocketDefs) {
      const pHole = new THREE.Path();
      pHole.absarc(pk.x, -pk.z, pk.r * 0.82, 0, Math.PI * 2, true);
      floorShape.holes.push(pHole);
    }

    const floorGeo = new THREE.ExtrudeGeometry(floorShape, { depth: 0.012, bevelEnabled: false });
    floorGeo.rotateX(-Math.PI / 2);
    const floorPlate = new THREE.Mesh(floorGeo, apronMat);
    floorPlate.position.y = apronBotY;
    floorPlate.castShadow = true;
    floorPlate.receiveShadow = true;
    this.scene.add(floorPlate);

    // 6c. Machined Inner Steel Tunnel Walls lining the real open elevator shaft inside the cabinet!
    const shaftDepth = apronHalfZ - elevCutBackZ;
    for (const sx of [-1, 1]) {
      const liner = new THREE.Mesh(new THREE.BoxGeometry(0.008, apronH, shaftDepth), innerTunnelMat);
      liner.position.set(this.elevatorX + sx * (elevOpenHalfW + 0.004), apronMidY, elevCutBackZ + shaftDepth * 0.5);
      this.scene.add(liner);
    }
    const shaftBackPlate = new THREE.Mesh(new THREE.BoxGeometry(elevOpenHalfW * 2 + 0.016, apronH, 0.008), innerTunnelMat);
    shaftBackPlate.position.set(this.elevatorX, apronMidY, elevCutBackZ - 0.004);
    this.scene.add(shaftBackPlate);

    // 6d. Hollow Perimeter Brushed-Metal Trim Strips (cleanly split around front elevator archway!)
    const trimY = -0.174;
    const trimH = 0.014;
    const trimT = 0.012;
    const trimBack = new THREE.Mesh(new THREE.BoxGeometry(apronHalfX * 2 + 0.014, trimH, trimT), brushedMetalMat);
    trimBack.position.set(0, trimY, -apronHalfZ - 0.002);
    const trimLeft = new THREE.Mesh(new THREE.BoxGeometry(trimT, trimH, apronHalfZ * 2 + 0.014), brushedMetalMat);
    trimLeft.position.set(-apronHalfX - 0.002, trimY, 0);
    const trimRight = new THREE.Mesh(new THREE.BoxGeometry(trimT, trimH, apronHalfZ * 2 + 0.014), brushedMetalMat);
    trimRight.position.set(apronHalfX + 0.002, trimY, 0);
    const trimFrontL = new THREE.Mesh(new THREE.BoxGeometry(frontLeftW + 0.007, trimH, trimT), brushedMetalMat);
    trimFrontL.position.set(-apronHalfX - 0.0035 + (frontLeftW + 0.007) * 0.5, trimY, apronHalfZ + 0.002);
    const trimFrontR = new THREE.Mesh(new THREE.BoxGeometry(frontRightW + 0.007, trimH, trimT), brushedMetalMat);
    trimFrontR.position.set(elevOpenMax + (frontRightW + 0.007) * 0.5, trimY, apronHalfZ + 0.002);
    this.scene.add(trimBack, trimLeft, trimRight, trimFrontL, trimFrontR);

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
    const glowLenX = apronHalfX * 2 + 0.016;
    const glowLenZ = apronHalfZ * 2 + 0.016;
    const glowY = -0.181;
    const stripThick = 0.008;

    // Front LED strip cleanly splits around the machined elevator exit tunnel (x = 0.44) with ZERO clipping!
    const elevGapMin = this.elevatorX - 0.076;
    const elevGapMax = this.elevatorX + 0.076;
    const leftSegLen = Math.max(0.05, elevGapMin - -glowLenX * 0.5);
    const rightSegLen = Math.max(0.05, glowLenX * 0.5 - elevGapMax);
    const stripFrontLeft = new THREE.Mesh(new THREE.BoxGeometry(leftSegLen, stripThick, 0.012), this.underglowMat);
    stripFrontLeft.position.set(-glowLenX * 0.5 + leftSegLen * 0.5, glowY, glowLenZ * 0.5);
    const stripFrontRight = new THREE.Mesh(new THREE.BoxGeometry(rightSegLen, stripThick, 0.012), this.underglowMat);
    stripFrontRight.position.set(elevGapMax + rightSegLen * 0.5, glowY, glowLenZ * 0.5);
    const stripBack = new THREE.Mesh(new THREE.BoxGeometry(glowLenX, stripThick, 0.012), this.underglowMat);
    stripBack.position.set(0, glowY, -glowLenZ * 0.5);
    const stripLeft = new THREE.Mesh(new THREE.BoxGeometry(0.012, stripThick, glowLenZ), this.underglowMat);
    stripLeft.position.set(-glowLenX * 0.5, glowY, 0);
    const stripRight = new THREE.Mesh(new THREE.BoxGeometry(0.012, stripThick, glowLenZ), this.underglowMat);
    stripRight.position.set(glowLenX * 0.5, glowY, 0);
    this.scene.add(stripFrontLeft, stripFrontRight, stripBack, stripLeft, stripRight);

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

    const buildTrayVariant = (extraLeft: number): THREE.Group => {
      const trayGroup = new THREE.Group();
      const baseWidth = 0.98;
      const trayWidth = baseWidth + extraLeft;
      const centerShiftX = -extraLeft * 0.5; // Extend strictly leftward while keeping right portal fixed at +0.44!

      // Bottom padded trough bed (leaves open intake mouth under x = +0.44 for the climbing elevator!)
      const bedLeftLen = trayWidth - 0.09;
      const bottom = new THREE.Mesh(new THREE.BoxGeometry(bedLeftLen, 0.014, trayDepth), padMat);
      bottom.position.set(-0.045 + centerShiftX, 0, 0);
      trayGroup.add(bottom);

      // Front low brushed-steel retention rail (keeps balls clearly visible)
      const frontLip = new THREE.Mesh(new THREE.BoxGeometry(trayWidth + 0.014, 0.028, 0.01), steelMat);
      frontLip.position.set(centerShiftX, 0.012, trayDepth * 0.5);
      trayGroup.add(frontLip);

      // Subtle glowing cyan micro-trim along the bottom of the front tray
      const trayAccent = new THREE.Mesh(
        new THREE.BoxGeometry(trayWidth, 0.004, 0.004),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72 })
      );
      trayAccent.position.set(centerShiftX, -0.005, trayDepth * 0.5 + 0.004);
      trayGroup.add(trayAccent);

      // Back wall against table apron (stops cleanly before x = +0.44 so the elevator intake throat is 100% open!)
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(bedLeftLen + 0.01, 0.046, 0.01), darkAnodizedMat);
      backWall.position.set(-0.045 + centerShiftX, 0.019, -trayDepth * 0.5);
      trayGroup.add(backWall);

      // Left end bumper cap
      const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.046, trayDepth + 0.01), steelMat);
      leftCap.position.set(-baseWidth * 0.5 - extraLeft - 0.003, 0.018, 0);
      trayGroup.add(leftCap);

      // TRUE HOLLOW OPEN-ARCH RETURN PORTAL on the right entrance (x = +0.40 .. +0.49)
      const portalCenterX = this.elevatorX;
      const portalW = 0.094;
      const portalH = 0.078;

      const rightEnd = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, portalH, trayDepth + 0.012),
        steelMat
      );
      rightEnd.position.set(portalCenterX + portalW * 0.5, portalH * 0.5 - 0.006, 0);
      trayGroup.add(rightEnd);

      const hoodTop = new THREE.Mesh(
        new THREE.BoxGeometry(portalW + 0.012, 0.009, trayDepth + 0.014),
        steelMat
      );
      hoodTop.position.set(portalCenterX, portalH - 0.005, 0);
      trayGroup.add(hoodTop);

      // Leave the lower back of the return portal OPEN so balls rising up the inclined elevator enter through open air!
      const portalBackHeader = new THREE.Mesh(
        new THREE.BoxGeometry(portalW + 0.01, 0.018, 0.01),
        darkAnodizedMat
      );
      portalBackHeader.position.set(portalCenterX, portalH - 0.015, -trayDepth * 0.5);
      trayGroup.add(portalBackHeader);

      const frontWindow = new THREE.Mesh(
        new THREE.BoxGeometry(portalW - 0.004, portalH - 0.026, 0.005),
        acrylicMat
      );
      frontWindow.position.set(portalCenterX, portalH * 0.5 + 0.008, trayDepth * 0.5 + 0.001);
      trayGroup.add(frontWindow);

      const pillarGeo = new THREE.BoxGeometry(0.008, portalH, 0.008);
      const pillarFront = new THREE.Mesh(pillarGeo, steelMat);
      pillarFront.position.set(portalCenterX - portalW * 0.5, portalH * 0.5 - 0.006, trayDepth * 0.5);
      const pillarBack = new THREE.Mesh(pillarGeo, steelMat);
      pillarBack.position.set(portalCenterX - portalW * 0.5, portalH * 0.5 - 0.006, -trayDepth * 0.5);
      trayGroup.add(pillarFront, pillarBack);

      const exitRoller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.009, trayDepth - 0.008, 12),
        steelMat
      );
      exitRoller.rotation.x = Math.PI / 2;
      exitRoller.position.set(portalCenterX - portalW * 0.44, 0.002, 0);
      trayGroup.add(exitRoller);

      trayGroup.position.set(0, this.trayY, this.trayZ);
      return trayGroup;
    };

    // Standard 15-ball tray (8-Ball / 9-Ball / Puzzle) + Left-extended 21-ball tray exclusively for Snooker!
    this.poolTrayGroup = buildTrayVariant(0);
    this.snookerTrayGroup = buildTrayVariant(0.42);
    this.snookerTrayGroup.visible = false;
    this.scene.add(this.poolTrayGroup, this.snookerTrayGroup);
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

    // Helper: creates a flanged metal roller + external drive pulley wheel that spins in the exact belt direction
    const createFlangedRoller = (width: number, radius: number, isRightSide: boolean): THREE.Group => {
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
      if (isRightSide) this.rightPulleys.push(pulley);
      else this.leftPulleys.push(pulley);
      return g;
    };

    const apronBottomY = -0.180; // Exact underside of solid table cabinet apron

    // Helper: precision twin-rail stainless guide gully with slope-aligned CNC U-clamps & bolted ceiling mounts
    const addPrecisionGuideTrack = (a: THREE.Vector3, b: THREE.Vector3) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 0.01) return;
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

      const dirNorm = dir.clone().normalize();
      const side = new THREE.Vector3().crossVectors(dirNorm, this.upVec);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      else side.normalize();
      const trackUp = new THREE.Vector3().crossVectors(side, dirNorm).normalize();

      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirNorm);
      // Full slope-aligned basis for U-clamps (X = side, Y = trackUp, Z = dirNorm)
      const clampBasis = new THREE.Matrix4().makeBasis(side, trackUp, dirNorm);
      const clampQuat = new THREE.Quaternion().setFromRotationMatrix(clampBasis);

      const railOffset = R * 0.86;
      const railGeo = new THREE.CylinderGeometry(0.0055, 0.0055, len, 10);

      for (const s of [-1, 1]) {
        // Lower main polished bearing rail
        const rail = new THREE.Mesh(railGeo, steelMat);
        rail.position.copy(mid).addScaledVector(side, s * railOffset).addScaledVector(trackUp, -R * 0.56);
        rail.quaternion.copy(quat);
        mechGroup.add(rail);

        // Upper guard rail keeping fast balls cleanly aligned
        const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, len, 8), aluminumMat);
        guard.position.copy(mid).addScaledVector(side, s * (R * 1.12)).addScaledVector(trackUp, R * 0.12);
        guard.quaternion.copy(quat);
        mechGroup.add(guard);
      }

      // Slope-aligned CNC U-clamps + vertical hanger rods capped with bolted apron mounting pads
      const clampBaseGeo = new THREE.BoxGeometry(railOffset * 2.55, 0.007, 0.015);
      const clampArmGeo = new THREE.BoxGeometry(0.0065, 0.034, 0.013);
      const mountPadGeo = new THREE.CylinderGeometry(0.013, 0.014, 0.005, 12);
      const steps = Math.max(2, Math.floor(len / 0.24));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const pt = new THREE.Vector3().lerpVectors(a, b, t);

        const clamp = new THREE.Group();
        clamp.position.copy(pt).addScaledVector(trackUp, -R * 0.84);
        clamp.quaternion.copy(clampQuat);

        const base = new THREE.Mesh(clampBaseGeo, darkChassisMat);
        clamp.add(base);
        for (const s of [-1, 1]) {
          const arm = new THREE.Mesh(clampArmGeo, darkChassisMat);
          arm.position.set(s * (R * 1.14), 0.015, 0);
          clamp.add(arm);
        }
        mechGroup.add(clamp);

        // Twin outer trapeze ceiling hanger rods rising from the TOP of each outer U-clamp arm
        // so the entire center ball passage stays 100% wide open and unobstructed!
        const armTopOffset = 0.031;
        for (const s of [-1, 1]) {
          const armTopPos = clamp.position
            .clone()
            .addScaledVector(side, s * (R * 1.14))
            .addScaledVector(trackUp, armTopOffset);
          const rodH = apronBottomY - armTopPos.y;
          if (rodH > 0.006) {
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, rodH, 8), aluminumMat);
            rod.position.set(armTopPos.x, armTopPos.y + rodH * 0.5, armTopPos.z);
            mechGroup.add(rod);

            const pad = new THREE.Mesh(
              new THREE.CylinderGeometry(0.008, 0.009, 0.004, 10),
              steelMat
            );
            pad.position.set(armTopPos.x, apronBottomY - 0.002, armTopPos.z);
            mechGroup.add(pad);
          }
        }
      }
    };

    const spineBeltTopY = this.spineY + 0.005;
    // Ball sits EXACTLY flush (0.0mm air gap!) on top of the central conveyor belt cleats!
    const spineBallY = spineBeltTopY + R;
    const spineWidth = 0.088;
    const spineMergeEdgeZ = spineWidth * 0.5 + 0.012; // 0.056m: pipes terminate flush at outer belt edge, NEVER over the belt!
    // Strictly below apron underside (-0.180) so collector elbows & rails NEVER pierce the cabinet floor!
    const pocketExitY = -0.214;
    const pocketNodes: Array<{ x: number; z: number; entryX: number }> = [
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, entryX: -1.12 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, entryX: 1.12 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, entryX: 1.12 },
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, entryX: -1.12 },
      { x: 0, z: -HW - TABLE.SIDE_POCKET_OFFSET, entryX: 0 },
      { x: 0, z: HW + TABLE.SIDE_POCKET_OFFSET, entryX: 0 },
    ];

    // 1. 6 TRUE HOLLOW OPEN-THROUGH Collector Flanges + 90° Curved Drop Chute Tubes (concentric with pocket wells!)
    const flangeRingShape = new THREE.Shape();
    flangeRingShape.absarc(0, 0, 0.060, 0, Math.PI * 2, false);
    const flangeInnerHole = new THREE.Path();
    flangeInnerHole.absarc(0, 0, POCKET_CHUTE_RADIUS + 0.002, 0, Math.PI * 2, true);
    flangeRingShape.holes.push(flangeInnerHole);
    const hollowCollarGeo = new THREE.ExtrudeGeometry(flangeRingShape, { depth: 0.008, bevelEnabled: false });
    hollowCollarGeo.rotateX(-Math.PI / 2);

    const boltGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 0.006, 6);
    const chuteTubeMat = new THREE.MeshStandardMaterial({
      color: '#181e29',
      roughness: 0.62,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });
    const chuteRimMat = new THREE.MeshStandardMaterial({
      color: '#252b34',
      roughness: 0.64,
      metalness: 0.32,
      side: THREE.DoubleSide,
    });

    for (const p of pocketNodes) {
      // Exact pocket coordinates (concentric with the hollow pocket shaft above — ZERO offset!)
      const cx = p.x;
      const cz = p.z;

      // Open-center bolted CNC flange ring flush under the perforated cabinet floor
      const collar = new THREE.Mesh(hollowCollarGeo, steelMat);
      collar.position.set(cx, apronBottomY - 0.008, cz);
      mechGroup.add(collar);

      for (let b = 0; b < 4; b++) {
        const ang = (b * Math.PI) / 2 + Math.PI / 4;
        const bolt = new THREE.Mesh(boltGeo, aluminumMat);
        bolt.position.set(cx + Math.cos(ang) * 0.051, apronBottomY - 0.010, cz + Math.sin(ang) * 0.051);
        mechGroup.add(bolt);
      }

      // Compute exact horizontal unit direction from pocket toward flush side-entry edge of central conveyor
      const sideSign = Math.sign(cz) || 1;
      const mergeZ = sideSign * spineMergeEdgeZ;
      const toSpineX = p.entryX - cx;
      const toSpineZ = mergeZ - cz;
      const toSpineLen = Math.hypot(toSpineX, toSpineZ) || 1;
      const ux = toSpineX / toSpineLen;
      const uz = toSpineZ / toSpineLen;

      // True hollow open-ended 90° curved drop chute tube (no closed sphere, no blocking end-cap!)
      const elbowStart = new THREE.Vector3(cx, POCKET_CHUTE_ENTRY_Y, cz);
      const elbowMid = new THREE.Vector3(cx, pocketExitY, cz);
      const elbowEnd = new THREE.Vector3(cx + ux * 0.058, pocketExitY - 0.003, cz + uz * 0.058);
      const curve = new THREE.QuadraticBezierCurve3(elbowStart, elbowMid, elbowEnd);
      const chuteGeo = new THREE.TubeGeometry(curve, 14, POCKET_CHUTE_RADIUS, 56, false);
      const chuteMesh = new THREE.Mesh(chuteGeo, chuteTubeMat);
      mechGroup.add(chuteMesh);

      // Open metallic mouth bezel ring around the curved chute exit
      const exitDir = new THREE.Vector3().subVectors(elbowEnd, elbowMid).normalize();
      const mouthRing = new THREE.Mesh(new THREE.TorusGeometry(POCKET_CHUTE_RADIUS, 0.0038, 10, 32), chuteRimMat);
      mouthRing.position.copy(elbowEnd);
      mouthRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), exitDir);
      mechGroup.add(mouthRing);

      // Twin stainless rails terminate FLUSH at the conveyor outer side edge (z = ±0.056), NEVER protruding over the belt!
      addPrecisionGuideTrack(elbowEnd, new THREE.Vector3(p.entryX, spineBallY, mergeZ));

      // Flush stainless side-entry apron ramp + twin flared entry guide cheeks guiding balls smoothly onto the belt
      const entryRamp = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.008, 0.022), steelMat);
      entryRamp.position.set(p.entryX, spineBeltTopY - 0.004, sideSign * (spineWidth * 0.5 + 0.008));
      mechGroup.add(entryRamp);
      for (const sx of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.034, 0.024), aluminumMat);
        cheek.position.set(p.entryX + sx * 0.044, this.spineY + 0.020, sideSign * (spineWidth * 0.5 + 0.016));
        cheek.rotation.y = -sx * sideSign * 0.28;
        mechGroup.add(cheek);
      }
    }

    // 2. Central Extruded Aluminum Motorized Conveyor Gantry (x = -1.22 .. +1.22, z = 0)
    // Features DUAL COUNTER-RUNNING BELTS meeting at x = elevatorX (+0.44):
    // - Left Belt (-1.20 .. +0.396) moves RIGHTWARD (+X) toward the elevator gate
    // - Right Belt (+0.484 .. +1.20) moves LEFTWARD (-X) toward the elevator gate
    const spineLen = 2.44;
    const spineMinX = -spineLen * 0.5;
    const spineMaxX = spineLen * 0.5;

    // Lower dark anodized C-channel chassis
    const spineBed = new THREE.Mesh(
      new THREE.BoxGeometry(spineLen, 0.024, spineWidth + 0.026),
      darkChassisMat
    );
    spineBed.position.set(0, this.spineY - 0.009, 0);
    mechGroup.add(spineBed);

    // Sculpted end-stop bumper bulkheads closing BOTH left (-1.22) and right (+1.22) ends of the conveyor gantry!
    const endCapBodyGeo = new THREE.BoxGeometry(0.014, 0.068, spineWidth + 0.028);
    const endCapPadGeo = new THREE.BoxGeometry(0.006, 0.044, spineWidth + 0.006);
    const endCapTopGeo = new THREE.BoxGeometry(0.018, 0.007, spineWidth + 0.032);
    for (const sx of [-1, 1]) {
      const endBody = new THREE.Mesh(endCapBodyGeo, darkChassisMat);
      endBody.position.set(sx * (spineLen * 0.5 + 0.005), this.spineY + 0.017, 0);
      mechGroup.add(endBody);

      const endPad = new THREE.Mesh(endCapPadGeo, rubberMat);
      endPad.position.set(sx * (spineLen * 0.5 - 0.004), this.spineY + 0.026, 0);
      mechGroup.add(endPad);

      const endTop = new THREE.Mesh(endCapTopGeo, steelMat);
      endTop.position.set(sx * (spineLen * 0.5 + 0.005), this.spineY + 0.053, 0);
      mechGroup.add(endTop);
    }

    // Side rails + smoked acrylic inspection shields with CLEAN OPEN PORTALS at all 6 pipe merge points AND the elevator gate!
    const addSpineSideSegment = (x0: number, x1: number, sz: number) => {
      const segLen = x1 - x0;
      if (segLen < 0.015) return;
      const midX = (x0 + x1) * 0.5;
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.016, 0.009), aluminumMat);
      sideBeam.position.set(midX, this.spineY - 0.006, sz * (spineWidth * 0.5 + 0.014));
      mechGroup.add(sideBeam);

      const acrylicShield = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.044, 0.005), acrylicMat);
      acrylicShield.position.set(midX, this.spineY + 0.024, sz * (spineWidth * 0.5 + 0.009));
      mechGroup.add(acrylicShield);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.006, 0.008), steelMat);
      topBar.position.set(midX, this.spineY + 0.048, sz * (spineWidth * 0.5 + 0.009));
      mechGroup.add(topBar);
    };

    const mergeHalfW = 0.044;
    const gateMinX = this.elevatorX - 0.052;
    const gateMaxX = this.elevatorX + 0.052;
    // Back wall (sz = -1): open at the 3 back pocket entry portals (-1.12, 0, +1.12)
    addSpineSideSegment(spineMinX, -1.12 - mergeHalfW, -1);
    addSpineSideSegment(-1.12 + mergeHalfW, -mergeHalfW, -1);
    addSpineSideSegment(mergeHalfW, 1.12 - mergeHalfW, -1);
    addSpineSideSegment(1.12 + mergeHalfW, spineMaxX, -1);

    // Front wall (sz = +1): open at the 3 front pocket entry portals (-1.12, 0, +1.12) AND the elevator exit gate (+0.44)
    addSpineSideSegment(spineMinX, -1.12 - mergeHalfW, 1);
    addSpineSideSegment(-1.12 + mergeHalfW, -mergeHalfW, 1);
    addSpineSideSegment(mergeHalfW, gateMinX, 1);
    addSpineSideSegment(gateMaxX, 1.12 - mergeHalfW, 1);
    addSpineSideSegment(1.12 + mergeHalfW, spineMaxX, 1);

    // Dual Counter-Running Cleated Rubber Conveyor Belts!
    const beltMinX = -1.20;
    const beltMaxX = 1.20;
    const transferHalfW = 0.044;
    const leftBeltLen = (this.elevatorX - transferHalfW) - beltMinX;
    const rightBeltLen = beltMaxX - (this.elevatorX + transferHalfW);

    this.conveyorBeltLeftTex = createConveyorBeltTexture();
    this.conveyorBeltLeftTex.repeat.set(9, 1);
    const leftBeltMat = new THREE.MeshStandardMaterial({
      map: this.conveyorBeltLeftTex,
      roughness: 0.72,
      metalness: 0.12,
    });
    const leftBelt = new THREE.Mesh(new THREE.PlaneGeometry(leftBeltLen, spineWidth), leftBeltMat);
    leftBelt.rotation.x = -Math.PI / 2;
    leftBelt.position.set(beltMinX + leftBeltLen * 0.5, spineBeltTopY, 0);
    mechGroup.add(leftBelt);

    this.conveyorBeltRightTex = createConveyorBeltTexture();
    this.conveyorBeltRightTex.repeat.set(4, 1);
    const rightBeltMat = new THREE.MeshStandardMaterial({
      map: this.conveyorBeltRightTex,
      roughness: 0.72,
      metalness: 0.12,
    });
    const rightBelt = new THREE.Mesh(new THREE.PlaneGeometry(rightBeltLen, spineWidth), rightBeltMat);
    rightBelt.rotation.x = -Math.PI / 2;
    rightBelt.position.set(this.elevatorX + transferHalfW + rightBeltLen * 0.5, spineBeltTopY, 0);
    mechGroup.add(rightBelt);

    // Low-friction brushed stainless transfer deck at x = elevatorX bridging Left Belt, Right Belt & Forward Elevator!
    const transferDeck = new THREE.Mesh(new THREE.BoxGeometry(transferHalfW * 2, 0.008, spineWidth + 0.024), steelMat);
    transferDeck.position.set(this.elevatorX, spineBeltTopY - 0.004, 0.008);
    mechGroup.add(transferDeck);

    // Sculpted Bidirectional Mechanical Diverter Bumper Block on the back edge of the transfer deck:
    // Deflects incoming balls from BOTH Left Belt (+X) and Right Belt (-X) smoothly 90° forward (+Z) onto the elevator!
    const diverterGroup = new THREE.Group();
    diverterGroup.position.set(this.elevatorX, spineBeltTopY, 0);

    // Curved rear backstop housing behind transfer deck (z = -0.048)
    const divBack = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.044, 0.014), darkChassisMat);
    divBack.position.set(0, 0.022, -spineWidth * 0.5 - 0.004);
    diverterGroup.add(divBack);

    // Twin 45° rubber-cushioned V-guide deflectors steering left/right balls cleanly toward the front elevator mouth!
    const wingGeo = new THREE.BoxGeometry(0.046, 0.036, 0.012);
    const padGeo = new THREE.BoxGeometry(0.044, 0.024, 0.005);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, steelMat);
      wing.position.set(sx * 0.038, 0.019, -0.026);
      wing.rotation.y = sx * 0.62;
      diverterGroup.add(wing);

      const bumperPad = new THREE.Mesh(padGeo, rubberMat);
      bumperPad.position.set(sx * 0.035, 0.019, -0.021);
      bumperPad.rotation.y = sx * 0.62;
      diverterGroup.add(bumperPad);

      // Subtle glowing cyan chevron accent strip on top of diverter wing
      const accent = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.004, 0.005),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      accent.position.set(sx * 0.038, 0.038, -0.026);
      accent.rotation.y = sx * 0.62;
      diverterGroup.add(accent);
    }

    // Center rounded bumper boss at the V apex (prevents head-on stalling between left & right balls)
    const apexBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.038, 12), rubberMat);
    apexBoss.position.set(0, 0.019, -0.034);
    diverterGroup.add(apexBoss);

    mechGroup.add(diverterGroup);

    // Drive Rollers + External Copper Pulleys split cleanly into Left-Belt (+X) and Right-Belt (-X) groups!
    const leftRollerXs = [-1.18, -0.78, -0.38, 0, 0.36];
    for (const rx of leftRollerXs) {
      const rGroup = createFlangedRoller(spineWidth + 0.008, 0.014, false);
      rGroup.position.set(rx, this.spineY - 0.008, 0);
      mechGroup.add(rGroup);
      this.leftRollers.push(rGroup as unknown as THREE.Mesh);
    }
    const rightRollerXs = [0.52, 0.86, 1.18];
    for (const rx of rightRollerXs) {
      const rGroup = createFlangedRoller(spineWidth + 0.008, 0.014, true);
      rGroup.position.set(rx, this.spineY - 0.008, 0);
      mechGroup.add(rGroup);
      this.rightRollers.push(rGroup as unknown as THREE.Mesh);
    }

    // Separate Left & Right external side rubber timing belt loops (split cleanly at the elevator gate!)
    const timingBeltZ = spineWidth * 0.5 + 0.020;
    const addTimingLoop = (x0: number, x1: number) => {
      const l = x1 - x0;
      const mx = (x0 + x1) * 0.5;
      const tTop = new THREE.Mesh(new THREE.BoxGeometry(l, 0.004, 0.007), rubberMat);
      tTop.position.set(mx, this.spineY + 0.008, timingBeltZ);
      const tBot = new THREE.Mesh(new THREE.BoxGeometry(l, 0.004, 0.007), rubberMat);
      tBot.position.set(mx, this.spineY - 0.024, timingBeltZ);
      mechGroup.add(tTop, tBot);
    };
    addTimingLoop(-1.18, 0.36);
    addTimingLoop(0.52, 1.18);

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

    // Armored power conduit rising cleanly into a bolted industrial junction box flush on apron underside
    const conduitTopY = apronBottomY - (this.spineY - 0.008); // Local Y of apron bottom relative to motorGroup
    const conduitH = Math.max(0.04, conduitTopY - 0.02);
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, conduitH, 8), rubberMat);
    conduit.position.set(-0.05, 0.02 + conduitH * 0.5, -0.02);
    motorGroup.add(conduit);

    const glandNut = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 6), copperMat);
    glandNut.position.set(-0.05, 0.024, -0.02);
    motorGroup.add(glandNut);

    const jBox = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.052), darkChassisMat);
    jBox.position.set(-0.05, conduitTopY - 0.011, -0.02);
    motorGroup.add(jBox);
    const jBoxLid = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.004, 0.056), aluminumMat);
    jBoxLid.position.set(-0.05, conduitTopY - 0.023, -0.02);
    motorGroup.add(jBoxLid);

    mechGroup.add(motorGroup);

    // 4. Precision Front Inclined Motorized Belt Elevator:
    // Positioned STRICTLY IN FRONT of the central conveyor (z = +0.058 .. trayZ) and lowered flush to belt level
    // so NOTHING overlaps or sits above the central conveyor belt! Balls sit tangentially with 0.0mm air gap!
    const elevStart = new THREE.Vector3(this.elevatorX, spineBallY - 0.003, this.elevStartZ);
    const elevEnd = new THREE.Vector3(this.elevatorX, this.trayY + 0.007 + R, this.trayZ);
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

    // Exact perpendicular surface normal of the sloped belt so ball bottom kisses belt plane with 0.0mm gap!
    const beltNormalY = Math.cos(elevPitch);
    const beltNormalZ = -Math.sin(elevPitch);
    const elevGroup = new THREE.Group();
    elevGroup.position.set(
      elevMid.x,
      elevMid.y - beltNormalY * (R + 0.013),
      elevMid.z - beltNormalZ * (R + 0.013)
    );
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

    // Elevator flanged top, mid & bottom drive rollers (tucked cleanly inside elevator chassis)
    const elevRollerGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.102, 14);
    elevRollerGeo.rotateZ(Math.PI / 2);
    for (const rz of [-elevLen * 0.45, 0, elevLen * 0.45]) {
      const er = new THREE.Mesh(elevRollerGeo, steelMat);
      er.position.set(0, -0.001, rz);
      elevGroup.add(er);
      this.elevatorRollers.push(er);
    }

    mechGroup.add(elevGroup);

    // 4b. Open-Throat Inner Frame + Sleek Exterior Under-Portal Belly Cowl (clean factory-molded front look, 100% open inside!)
    const frontApronZ = TABLE.HALF_WIDTH + TABLE.RAIL_WIDTH - 0.009;
    const shroudGroup = new THREE.Group();
    shroudGroup.position.set(this.elevatorX, 0, frontApronZ);

    // Flush side-skirt fairings cleanly sealing the exterior gap between front apron and return portal (leaving interior shaft 100% open!)
    const portalFrontZ = this.trayZ + 0.039 - frontApronZ; // ~0.090m proud of front apron
    const fairingH = Math.abs(apronBottomY - (this.trayY - 0.008)); // ~0.128m vertical span below tray
    for (const sx of [-1, 1]) {
      // Sculpted right-triangular side fairing from front apron edge up to front tray lip
      const sideShape = new THREE.Shape();
      sideShape.moveTo(0, apronBottomY);
      sideShape.lineTo(portalFrontZ, this.trayY - 0.008);
      sideShape.lineTo(portalFrontZ, this.trayY + 0.006);
      sideShape.lineTo(0, -0.008);
      sideShape.closePath();
      const sideGeo = new THREE.ExtrudeGeometry(sideShape, { depth: 0.009, bevelEnabled: false });
      sideGeo.rotateY(-Math.PI / 2); // Shape +X -> world +Z, Shape +Y -> world +Y
      const sideSkirt = new THREE.Mesh(sideGeo, darkChassisMat);
      sideSkirt.position.set(sx * 0.056 + (sx < 0 ? 0.0045 : 0.0045), 0, 0);
      shroudGroup.add(sideSkirt);

      // Brushed stainless edge trim along the diagonal underside lip
      const diagLen = Math.hypot(portalFrontZ, fairingH);
      const diagAngle = Math.atan2(fairingH, portalFrontZ);
      const trimBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, diagLen + 0.008), steelMat);
      trimBar.position.set(sx * 0.057, (apronBottomY + this.trayY - 0.008) * 0.5, portalFrontZ * 0.5);
      trimBar.rotation.x = -diagAngle;
      shroudGroup.add(trimBar);

      // Open underside structural side rails flanking the real floor notch (leaving center shaft 100% open!)
      const notchLen = frontApronZ - 0.085;
      const underRail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, notchLen), steelMat);
      underRail.position.set(sx * 0.062, apronBottomY - 0.006, -notchLen * 0.5);
      shroudGroup.add(underRail);
    }

    // Sleek angled exterior belly fairing plate closing the visible underside gap beneath the front tray portal
    // (sits strictly BELOW the inclined elevator chassis so ZERO clipping occurs internally!)
    const bellyLen = Math.hypot(portalFrontZ, fairingH);
    const bellyAngle = Math.atan2(fairingH, portalFrontZ);
    const bellyPlate = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.009, bellyLen + 0.006), darkChassisMat);
    bellyPlate.position.set(0, (apronBottomY + this.trayY - 0.008) * 0.5 - 0.004, portalFrontZ * 0.5 + 0.002);
    bellyPlate.rotation.x = -bellyAngle;
    shroudGroup.add(bellyPlate);

    // Matching brushed-steel lower horizontal lip tying the belly fairing cleanly into the front apron trim
    const bottomLip = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.014, 0.014), steelMat);
    bottomLip.position.set(0, -0.174, 0.002);
    shroudGroup.add(bottomLip);

    // Open-ended back edge lip of floor cutout at z = +0.085
    const notchBackLip = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.012, 0.012), steelMat);
    notchBackLip.position.set(0, apronBottomY - 0.006, -(frontApronZ - 0.085));
    shroudGroup.add(notchBackLip);

    // Low side-only intake guide rails at central spine gate (zero solid block across the moving belt!)
    for (const sx of [-1, 1]) {
      const gateCheek = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.032), aluminumMat);
      gateCheek.position.set(this.elevatorX + sx * 0.052, this.spineY + 0.020, spineWidth * 0.5 + 0.012);
      mechGroup.add(gateCheek);
    }

    mechGroup.add(shroudGroup);
    this.scene.add(mechGroup);
  }

  private savedCloth: { theme: FeltTheme; map: THREE.Texture; bumpMap: THREE.Texture } | null = null;

  public setFeltTheme(theme: FeltTheme): void {
    const tex = createFeltTextures(theme, this.isSnookerMode);
    const mat = this.feltMesh.material as THREE.MeshStandardMaterial;
    mat.map?.dispose();
    mat.bumpMap?.dispose();
    mat.map = tex.map;
    mat.bumpMap = tex.bumpMap;
    mat.needsUpdate = true;
    this.tintTable(theme);
  }

  private tintTable(theme: FeltTheme): void {
    this.currentFeltTheme = theme;
    const palette = FELT_THEMES[theme];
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

  /**
   * Switches 3D table markings (Baulk D-Zone + 6 color spots) and ball textures cleanly between
   * Pool (8-Ball / 9-Ball numbered) and Championship Snooker (15 crimson reds + 6 pure colors).
   */
  public setSnookerMode(enabled: boolean): void {
    if (this.isSnookerMode === enabled) return;
    this.isSnookerMode = enabled;
    if (this.poolTrayGroup && this.snookerTrayGroup) {
      this.poolTrayGroup.visible = !enabled;
      this.snookerTrayGroup.visible = enabled;
    }
    this.setFeltTheme(this.currentFeltTheme);

    for (let id = 0; id < this.ballMeshes.length; id++) {
      const mat = this.ballMeshes[id].material as THREE.MeshPhysicalMaterial;
      if (this.blindDisguiseOn && id >= 1) {
        mat.map = null;
        mat.color.set(id === 8 || id === 21 ? '#171724' : '#303856');
        mat.roughness = 0.24;
      } else {
        mat.map = enabled ? createSnookerBallTexture(id) : this.poolBallTextures[id];
        mat.color.set('#ffffff');
        mat.roughness = 0.085;
      }
      mat.needsUpdate = true;
    }
  }

  private buildBalls(): void {
    const R = TABLE.BALL_RADIUS;
    const sphereGeo = new THREE.SphereGeometry(R, 36, 28);
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(R * 2.55, R * 2.55);

    for (let id = 0; id < SNOOKER.TOTAL_BALLS; id++) {
      const tex = id < 16 ? createBallTexture(id) : createSnookerBallTexture(id);
      this.poolBallTextures.push(tex);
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
      roughness: 0.29,
      specularIntensity: 0.44,
      clearcoat: 0.88,
      clearcoatRoughness: 0.18,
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
      roughness: 0.29,
      specularIntensity: 0.44,
      clearcoat: 0.85,
      clearcoatRoughness: 0.18,
    });

    const addCyl = (
      rFront: number,
      rBack: number,
      len: number,
      xStart: number,
      mat: THREE.Material
    ) => {
      const geo = new THREE.CylinderGeometry(rFront, rBack, len, 36);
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

    // Snooker Baulk D-Zone glowing semicircle highlight for D-zone ball-in-hand placement!
    const dGeo = new THREE.CircleGeometry(SNOOKER.D_RADIUS, 36, Math.PI * 0.5, Math.PI);
    dGeo.rotateX(-Math.PI / 2);
    const dMat = new THREE.MeshBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.snookerDOverlay = new THREE.Mesh(dGeo, dMat);
    this.snookerDOverlay.position.set(SNOOKER.BAULK_X, 0.0024, 0);
    this.snookerDOverlay.visible = false;
    this.scene.add(this.snookerDOverlay);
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

    // Eye-of-Insight 3D beacon (vertical golden pocket beam + target ball ring + pocket line)
    this.partyEyeGroup = new THREE.Group();
    this.partyEyeGroup.visible = false;

    const beamGeo = new THREE.CylinderGeometry(0.036, 0.064, 0.42, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.partyEyeBeam = new THREE.Mesh(beamGeo, beamMat);
    this.partyEyeBeam.position.y = TABLE.RAIL_HEIGHT + 0.21;
    this.partyEyeGroup.add(this.partyEyeBeam);

    const ballRingGeo = new THREE.RingGeometry(TABLE.BALL_RADIUS * 1.18, TABLE.BALL_RADIUS * 1.68, 32);
    ballRingGeo.rotateX(-Math.PI / 2);
    const ballRingMat = new THREE.MeshBasicMaterial({
      color: '#5cf5ff',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.partyEyeBallRing = new THREE.Mesh(ballRingGeo, ballRingMat);
    this.partyEyeBallRing.position.y = 0.004;
    this.partyEyeGroup.add(this.partyEyeBallRing);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, TABLE.BALL_RADIUS, 0),
      new THREE.Vector3(0, TABLE.BALL_RADIUS, 0),
    ]);
    const lineMat = new THREE.LineBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.92,
    });
    this.partyEyeLine = new THREE.Line(lineGeo, lineMat);
    this.partyEyeGroup.add(this.partyEyeLine);
    this.scene.add(this.partyEyeGroup);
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

  private buildPracticeSandboxHelpers(): void {
    this.positionCoachGroup = new THREE.Group();
    this.positionCoachGroup.position.y = 0.0028;
    this.positionCoachGroup.visible = false;

    const discGeo = new THREE.CircleGeometry(1, 44);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: '#22c55e',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.positionCoachFill = new THREE.Mesh(discGeo, discMat);
    this.positionCoachGroup.add(this.positionCoachFill);

    const ringGeo = new THREE.RingGeometry(0.88, 1.0, 44);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.positionCoachRing = new THREE.Mesh(ringGeo, ringMat);
    this.positionCoachRing.position.y = 0.0005;
    this.positionCoachGroup.add(this.positionCoachRing);

    const crossGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.35, 0.0008, 0),
      new THREE.Vector3(0.35, 0.0008, 0),
      new THREE.Vector3(0, 0.0008, -0.35),
      new THREE.Vector3(0, 0.0008, 0.35),
    ]);
    const crossMat = new THREE.LineBasicMaterial({
      color: '#bbf7d0',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.positionCoachGroup.add(new THREE.LineSegments(crossGeo, crossMat));
    this.scene.add(this.positionCoachGroup);

    const editGeo = new THREE.RingGeometry(TABLE.BALL_RADIUS * 1.25, TABLE.BALL_RADIUS * 1.9, 36);
    editGeo.rotateX(-Math.PI / 2);
    const editMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.editBallRing = new THREE.Mesh(editGeo, editMat);
    this.editBallRing.position.y = 0.0036;
    this.editBallRing.visible = false;
    this.scene.add(this.editBallRing);
  }

  public setPositionCoachZone(
    zone: { x: number; z: number; radius: number } | null,
    predictedInside = false
  ): void {
    if (!zone) {
      this.positionCoachGroup.visible = false;
      return;
    }
    this.positionCoachGroup.visible = true;
    this.positionCoachGroup.position.set(zone.x, 0.0028, zone.z);
    this.positionCoachGroup.scale.set(zone.radius, 1, zone.radius);
    const fillMat = this.positionCoachFill.material as THREE.MeshBasicMaterial;
    const ringMat = this.positionCoachRing.material as THREE.MeshBasicMaterial;
    if (predictedInside) {
      fillMat.color.set('#facc15');
      fillMat.opacity = 0.30;
      ringMat.color.set('#fef08a');
      ringMat.opacity = 0.96;
    } else {
      fillMat.color.set('#22c55e');
      fillMat.opacity = 0.20;
      ringMat.color.set('#4ade80');
      ringMat.opacity = 0.82;
    }
  }

  public setSelectedEditBall(pos: { x: number; z: number } | null): void {
    if (!pos) {
      this.editBallRing.visible = false;
      return;
    }
    this.editBallRing.visible = true;
    this.editBallRing.position.set(pos.x, 0.0036, pos.z);
  }

  public pickBallAtScreen(clientX: number, clientY: number, balls: BallState[]): number | null {
    const pt = this.screenToTablePoint(clientX, clientY);
    if (!pt) return null;
    let bestId: number | null = null;
    let bestDist = TABLE.BALL_RADIUS * 3.1; // Friendly touch radius
    for (const b of balls) {
      if (b.pocketed || b.pocketing) continue;
      const d = Math.hypot(pt.x - b.x, pt.z - b.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = b.id;
      }
    }
    return bestId;
  }

  // One continuous dolly from the arena to the patterned forearm and butt.
  // Uniform time per control point slows the camera naturally for the close-up.
  private readonly showcasePath = new THREE.CatmullRomCurve3([
    [-1.94, 1.53, 2.35], [-1.14, 1.95, 1.94], [-0.18, 2.09, 1.34],
    [0.57, 1.45, 1.25], [0.64, 0.55, 0.98], [0.16, 0.212, 0.514],
    [-0.15, 0.179, 0.473], [-0.47, 0.195, 0.508], [-0.78, 0.24, 0.58],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  private readonly showcaseLook = new THREE.CatmullRomCurve3([
    [0, 0, 0], [0, 0, 0], [0, 0, 0], [0.04, 0.02, 0.09],
    [0.13, 0.07, 0.26], [-0.05, 0.116, 0.32], [-0.17, 0.118, 0.32],
    [-0.6, 0.119, 0.32], [-0.65, 0.12, 0.32],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));

  public beginShowcase(felt: FeltTheme, cue: CueSkin): void {
    // Keep the original GPU textures alive for an instant switch underneath the blackout.
    if (felt !== this.currentFeltTheme) {
      const mat = this.feltMesh.material as THREE.MeshStandardMaterial;
      const tex = createFeltTextures(felt, this.isSnookerMode);
      this.savedCloth = { theme: this.currentFeltTheme, map: mat.map!, bumpMap: mat.bumpMap! };
      mat.map = tex.map;
      mat.bumpMap = tex.bumpMap;
      this.tintTable(felt);
    }
    this.setCueSkin(cue);
    this.crowd.triggerCheer(5.9);
  }

  public poseShowcase(seconds: number): void {
    const t = Math.min(1, seconds / 6.1);
    const lift = THREE.MathUtils.smootherstep(seconds, 2, 3.45);
    this.showcasePath.getPoint(t, this.camera.position);
    this.camera.lookAt(this.showcaseLook.getPoint(t));
    this.aimGroup.visible = false;
    this.cuePowerScaleGroup.visible = false;
    for (const avatar of this.spectatorAvatars.values()) {
      avatar.group.visible=avatar.role==='spectator' && !avatar.hideLocally && this.detailLevel<2;
      if (avatar.group.visible) avatar.headMesh.position.y+=avatar.radius*.34*Math.sin(Math.min(seconds,3)*Math.PI);
    }
    this.cuePivot.visible = seconds > 2;
    this.cuePivot.position.set(0.76, 0.125 * lift, 0.32 + (1 - lift) * 1.65);
    this.cuePivot.rotation.set(0, 0, 0);
    this.cueStickGroup.position.set(0, 0, 0);
    this.cueStickGroup.rotation.set((seconds - 2) * 1.45, 0, 0);
  }

  public endShowcase(cue: CueSkin): void {
    if (this.savedCloth) {
      const mat = this.feltMesh.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.bumpMap?.dispose();
      mat.map = this.savedCloth.map;
      mat.bumpMap = this.savedCloth.bumpMap;
      this.tintTable(this.savedCloth.theme);
      this.savedCloth = null;
    }
    this.setCueSkin(cue);
    this.cueStickGroup.rotation.x = 0;
  }

  public setCueSkin(skinId: CueSkin): void {
    const skin = CUE_SKINS[skinId] ?? CUE_SKINS['classic-maple'];
    this.cueTipMat.color.set(skin.tip);
    this.cueFerruleMat.color.set(skin.ferrule);
    this.cueShaftMat.color.set(skin.shaft);
    if (skin.carbonShaft) {
      this.cueShaftMat.map = getCueFinish('carbon');
      this.cueShaftMat.roughness = 0.36;
      this.cueShaftMat.metalness = 0.30;
    } else {
      this.cueShaftMat.map = getCueFinish('maple');
      this.cueShaftMat.roughness = 0.24;
      this.cueShaftMat.metalness = 0.06;
    }

    this.cueCollarMat.color.set(skin.collar);
    if (skin.pattern) {
      const pTex = createCuePatternTexture(skin.pattern);
      this.cueForearmMat.color.set('#ffffff');
      this.cueForearmMat.map = pTex;
      this.cueForearmMat.clearcoat = 0.42;
      this.cueButtMat.color.set('#ffffff');
      this.cueButtMat.map = pTex;
      this.cueButtMat.clearcoat = 0.42;
    } else {
      this.cueForearmMat.map = null;
      this.cueForearmMat.color.set(skin.forearm);
      this.cueForearmMat.clearcoat = 0.88;
      this.cueButtMat.map = null;
      this.cueButtMat.color.set(skin.butt);
      this.cueButtMat.clearcoat = 0.85;
    }
    this.cueForearmMat.needsUpdate = true;
    this.cueButtMat.needsUpdate = true;

    this.cueAccentMat.color.set(skin.accent);
    this.cueAccentMat.emissive.set(skin.accent);
    this.cueAccentMat.emissiveIntensity = skin.emissiveGlow ?? 0.16;
    this.cueWrapMat.map = getCueFinish('wrap');
    this.cueWrapMat.color.set(skin.wrap);
  }

  /**
   * Real-time 3D Arena Theme switch ('tournament' | 'cyber-neon' | 'vintage-lodge').
   */
  public setArenaTheme(themeId: ArenaTheme): void {
    this.currentArenaTheme = themeId;
    this.partyAtmoKey = '';
    const pal = ARENA_THEMES[themeId] ?? ARENA_THEMES.tournament;
    this.scene.background = new THREE.Color(pal.bgHex);
    this.scene.fog = new THREE.FogExp2(pal.fogHex, themeId === 'cyber-neon' ? 0.052 : 0.048);

    if (this.hemiLight) {
      this.hemiLight.color.set(pal.ambientHex);
      this.hemiLight.groundColor.set(pal.floorHex);
      this.hemiLight.intensity = themeId === 'vintage-lodge' ? 1.15 : 1.05;
    }
    if (this.ambLight) {
      this.ambLight.color.set(pal.ambientHex);
      this.ambLight.intensity = pal.ambientIntensity * 0.56;
    }
    if (this.mainDirLight) {
      this.mainDirLight.color.set(pal.spotHex);
      this.mainDirLight.intensity = themeId === 'vintage-lodge' ? 2.15 : 2.0;
    }
    for (const sp of this.spotLights) {
      sp.color.set(pal.spotHex);
      sp.intensity = pal.spotIntensity * 0.76;
    }
    if (this.fillPointLights.length >= 2) {
      this.fillPointLights[0].color.set(pal.trimHex);
      this.fillPointLights[1].color.set(pal.accentHex);
    }
    if (this.arenaFloorMat) {
      this.arenaFloorMat.color.set(themeId === 'tournament' ? '#ffffff' : pal.floorHex);
      if (themeId === 'vintage-lodge') this.arenaFloorMat.color.set('#d9b08c');
      if (themeId === 'cyber-neon') this.arenaFloorMat.color.set('#a5b4fc');
    }
    if (this.arenaWallMat) this.arenaWallMat.color.set(pal.wallHex);
    if (this.arenaTierMat) this.arenaTierMat.color.set(pal.floorHex);
    if (this.arenaColMat) this.arenaColMat.color.set(pal.wallHex);
    for (const tm of this.arenaTrimMats) {
      tm.color.set(pal.trimHex);
      tm.opacity = themeId === 'cyber-neon' ? 0.85 : themeId === 'vintage-lodge' ? 0.45 : 0.65;
    }
    if (this.arenaLampDiffuserMat) this.arenaLampDiffuserMat.color.set(pal.lampGlowHex);
    if (this.underglowMat) this.underglowMat.color.set(pal.trimHex);
    if (this.underglowLight) this.underglowLight.color.set(pal.trimHex);
  }

  public setPartyAtmosphere(surface: string, isDark: boolean): void {
    const blind = surface === 'blind';
    if (blind !== this.blindDisguiseOn) {
      this.blindDisguiseOn = blind;
      for (let id = 1; id < this.ballMeshes.length; id++) {
        const mat = this.ballMeshes[id].material as THREE.MeshPhysicalMaterial;
        if (blind) {
          mat.map = null;
          mat.color.set(id === 8 || id === 21 ? '#171724' : '#303856');
          mat.roughness = 0.24;
        } else {
          mat.map = this.isSnookerMode ? createSnookerBallTexture(id) : this.poolBallTextures[id];
          mat.color.set('#ffffff');
          mat.roughness = 0.085;
        }
        mat.needsUpdate = true;
      }
    }
    const key = `${surface}|${isDark ? 1 : 0}`;
    if (key === this.partyAtmoKey) return;
    this.partyAtmoKey = key;
    const savedKey = key;
    this.setArenaTheme(this.currentArenaTheme);
    this.partyAtmoKey = savedKey;
    if (isDark) {
      if (this.hemiLight) this.hemiLight.intensity = 0.14;
      if (this.ambLight) this.ambLight.intensity = 0.08;
      if (this.mainDirLight) this.mainDirLight.intensity = 0.42;
      for (const sp of this.spotLights) sp.intensity *= 0.22;
      if (this.underglowLight) this.underglowLight.intensity = 0.15;
    } else if (surface === 'ice') {
      if (this.hemiLight) {
        this.hemiLight.color.set('#b8f3ff');
        this.hemiLight.intensity = 1.2;
      }
      if (this.ambLight) {
        this.ambLight.color.set('#226080');
        this.ambLight.intensity = 0.56;
      }
      if (this.underglowMat) this.underglowMat.color.set('#38bdf8');
      if (this.underglowLight) this.underglowLight.color.set('#38bdf8');
    } else if (surface === 'sand') {
      if (this.hemiLight) {
        this.hemiLight.color.set('#ffe2a8');
        this.hemiLight.intensity = 1.22;
      }
      if (this.ambLight) {
        this.ambLight.color.set('#754a22');
        this.ambLight.intensity = 0.56;
      }
      if (this.underglowMat) this.underglowMat.color.set('#f59e0b');
      if (this.underglowLight) this.underglowLight.color.set('#f59e0b');
    } else if (surface === 'spring') {
      if (this.hemiLight) {
        this.hemiLight.color.set('#e9d5ff');
        this.hemiLight.intensity = 1.18;
      }
      if (this.ambLight) {
        this.ambLight.color.set('#4c1d95');
        this.ambLight.intensity = 0.55;
      }
      if (this.underglowMat) this.underglowMat.color.set('#e879f9');
      if (this.underglowLight) this.underglowLight.color.set('#e879f9');
    } else if (surface === 'mirror') {
      if (this.underglowMat) this.underglowMat.color.set('#fb7185');
      if (this.underglowLight) this.underglowLight.color.set('#fb7185');
    }
  }

  public projectCueToViewport(cueX: number, cueZ: number): { xPct: number; yPct: number; topdown: boolean } {
    this.tmpProjVec.set(cueX, TABLE.BALL_RADIUS, cueZ).project(this.camera);
    const xPct = Math.max(6, Math.min(94, (this.tmpProjVec.x * 0.5 + 0.5) * 100));
    const yPct = Math.max(8, Math.min(92, (-this.tmpProjVec.y * 0.5 + 0.5) * 100));
    return { xPct, yPct, topdown: this.cameraMode === 'topdown' };
  }

  public spawnBoostBurst(x: number, z: number): void {
    const count = this.detailLevel ? 10 : 22;
    const geo = this.strikeDust;
    const dirX = Math.cos(this.aimAngle);
    const dirZ = Math.sin(this.aimAngle);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#facc15' : '#fb923c',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.scale.setScalar(1.6 + Math.random() * 1.1);
      m.position.set(
        x + (Math.random() - 0.5) * 0.03,
        TABLE.BALL_RADIUS + Math.random() * 0.02,
        z + (Math.random() - 0.5) * 0.03
      );
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = 0.25 + Math.random() * 0.65;
      this.chalkParticles.push({
        mesh: m,
        vx: Math.cos(a) * sp + dirX * 0.55,
        vy: 0.22 + Math.random() * 0.42,
        vz: Math.sin(a) * sp + dirZ * 0.55,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.26,
      });
    }
  }

  /**
   * Real-time Mobile/Desktop Graphics Quality Preset ('ultra' | 'balanced' | 'saver').
   */
  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.quality=quality;
    this.budget=new FrameBudget();
    this.applyDetail(0);
  }

  public trackFrame(ms:number):void {
    const level=comfort.adaptive ? this.budget.sample(ms) : 0;
    if(level!==this.detailLevel)this.applyDetail(level);
  }

  private applyDetail(level:number):void {
    this.detailLevel=level;
    const quality=level>=2?'saver':this.quality;
    const cfg = GRAPHICS_QUALITIES[quality] ?? GRAPHICS_QUALITIES.balanced;
    this.maxPixelRatio = level>=3?.8:cfg.maxDpr;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxPixelRatio));
    for(const ball of this.ballMeshes){
      const mat=ball.material as THREE.MeshPhysicalMaterial;
      mat.envMapIntensity=level>=2?.65:1.35;
    }
    this.renderer.shadowMap.enabled = cfg.shadows;
    if (this.mainDirLight) {
      this.mainDirLight.castShadow = cfg.shadows;
    }
    const enableExtraLights = quality !== 'saver';
    for (const fl of this.fillPointLights) {
      fl.visible = enableExtraLights;
    }
    if (this.underglowLight) {
      this.underglowLight.visible = enableExtraLights;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  /**
   * Interactive Cue Chalking Ritual: spawns 24 drifting blue chalk dust particles right at the cue tip
   * and plays a crisp 0.36s micro-rub animation on the cue stick!
   */
  public triggerChalkEffect(cueX: number, cueZ: number): void {
    this.cueChalkAnim = 1.0;

    // Locate the real 3D cue tip world coordinates when visible, fallback near cue ball
    const tipWorld = new THREE.Vector3();
    if (this.cuePivot.visible) {
      this.cueStickGroup.updateWorldMatrix(true, false);
      tipWorld.set(0, 0, 0).applyMatrix4(this.cueStickGroup.matrixWorld);
    } else {
      const dirX = Math.cos(this.aimAngle);
      const dirZ = Math.sin(this.aimAngle);
      tipWorld.set(
        cueX - dirX * (TABLE.BALL_RADIUS + 0.025),
        TABLE.BALL_RADIUS + 0.02,
        cueZ - dirZ * (TABLE.BALL_RADIUS + 0.025)
      );
    }

    const geo = this.chalkDust;
    const palette = ['#38bdf8', '#7dd3fc', '#bae6fd', '#60a5fa'];
    const count = this.detailLevel ? 8 : 24;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.016;
      m.position.set(
        tipWorld.x + Math.cos(ang) * rad,
        tipWorld.y + (Math.random() - 0.35) * 0.016,
        tipWorld.z + Math.sin(ang) * rad
      );
      this.scene.add(m);
      this.chalkParticles.push({
        mesh: m,
        vx: Math.cos(ang) * (0.08 + Math.random() * 0.16),
        vy: 0.12 + Math.random() * 0.22,
        vz: Math.sin(ang) * (0.08 + Math.random() * 0.16),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.28,
      });
    }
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

    const baseEmoji = opts.baseEmoji && Object.prototype.hasOwnProperty.call(AVATAR_EMOJIS, opts.baseEmoji) ? opts.baseEmoji : 'smile';
    const mood: AvatarMood = opts.mood || 'base';
    const defaultHaloHex =
      opts.role === 'player0'
        ? '#facc15'
        : opts.role === 'player1'
          ? '#4ade80'
          : '#38bdf8';
    const haloHex = opts.haloColor && AVATAR_HALOS[opts.haloColor] ? AVATAR_HALOS[opts.haloColor].hex : defaultHaloHex;

    let avatar = this.spectatorAvatars.get(opts.clientId);
    if (!avatar) {
      const group = new THREE.Group();
      // Compact sleek 3D avatar scale
      const radius = opts.role === 'spectator' ? 0.058 : 0.052;

      const face = getAvatarFaceTexture(baseEmoji, mood);
      const headMat = new THREE.MeshPhysicalMaterial({
        map: face,
        emissiveMap: face,
        emissive: '#ffffff',
        emissiveIntensity: .26,
        specularIntensity: .3,
        roughness: 0.46,
        clearcoat: 0.12,
        clearcoatRoughness: 0.32,
        envMapIntensity: 0.52,
      });
      const headMesh = new THREE.Mesh(createAvatarHead(radius), headMat);
      headMesh.castShadow = true;
      group.add(headMesh);

      // Sculpted 3D character accessory group (sunglasses / devil horns / cowboy hat / robot antenna / cat ears / crown!)
      const accessoryGroup = new THREE.Group();
      const motion = this.populateAvatarAccessories(accessoryGroup, baseEmoji, radius);
      headMesh.add(accessoryGroup);

      // Stylized floating championship tuxedo bow-tie beneath the head!
      const bowTieMat = new THREE.MeshStandardMaterial({
        color: haloHex,
        roughness: 0.28,
        metalness: 0.35,
        emissive: haloHex,
        emissiveIntensity: 0.18,
      });
      const bowGroup = new THREE.Group();
      bowGroup.position.set(radius * 0.42, -(radius * 1.12), 0);
      for (const sz of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.20, radius * 0.38, 8), bowTieMat);
        wing.rotation.x = -sz * (Math.PI / 2);
        wing.scale.set(0.45, 1, 1);
        wing.position.z = sz * radius * 0.19;
        bowGroup.add(wing);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.11, 10, 8), bowTieMat);
      knot.position.x = radius * 0.05;
      bowGroup.add(knot);
      headMesh.add(bowGroup);

      // Dual concentric glowing levitation rings floating cleanly beneath the avatar
      const haloGeo = new THREE.RingGeometry(radius * 0.68, radius * 0.94, 32);
      haloGeo.rotateX(-Math.PI / 2);
      const haloMat = new THREE.MeshBasicMaterial({
        color: haloHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.y = -(radius + 0.022);
      group.add(halo);

      const outerHaloGeo = new THREE.RingGeometry(radius * 1.12, radius * 1.24, 32);
      outerHaloGeo.rotateX(-Math.PI / 2);
      const outerHalo = new THREE.Mesh(
        outerHaloGeo,
        new THREE.MeshBasicMaterial({
          color: haloHex,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      outerHalo.position.y = -(radius + 0.026);
      group.add(outerHalo);

      // Floating nickname badge sprite perched cleanly above 3D hats/horns/crowns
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
      tagSprite.position.y = radius * 1.68 + 0.052;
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
        accessoryGroup,
        motion,
        outerHalo,
        haloMat,
        bowTieMat,
        radius,
        tagSprite,
        judgeSprite: null,
        judgeTimer: 0,
        judgePop: 0,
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
        const emojiChanged = avatar.baseEmoji !== baseEmoji;
        avatar.baseEmoji = baseEmoji;
        avatar.mood = mood;
        avatar.headMat.map = avatar.headMat.emissiveMap = getAvatarFaceTexture(baseEmoji, mood);
        if (emojiChanged) {
          avatar.motion = this.populateAvatarAccessories(avatar.accessoryGroup, baseEmoji, avatar.radius);
        }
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
        (avatar.outerHalo.material as THREE.MeshBasicMaterial).color.set(haloHex);
        avatar.bowTieMat.color.set(haloHex);
        avatar.bowTieMat.emissive.set(haloHex);
      }
      avatar.targetPos.set(opts.x, opts.y, opts.z);
      avatar.targetYaw = opts.yaw;
      avatar.targetPitch = opts.pitch;
      avatar.bobAmp = opts.bobAmp ?? 0.018;
      avatar.isLocalPlayer = Boolean(opts.isLocalPlayer);
      avatar.hideLocally = Boolean(opts.hideLocally);
    }
  }

  /**
   * Sculpted 3D signature headgear & accessories per AvatarEmoji (oriented cleanly toward local +X face!).
   */
  private populateAvatarAccessories(
    accGroup: THREE.Group,
    emoji: AvatarEmoji,
    r: number
  ): PlayerMotion | undefined {
    this.disposeAvatarParts(accGroup);
    accGroup.rotation.set(0, 0, 0);
    if (isPlayerSkin(emoji)) return buildPlayerAccessories(accGroup, emoji, r);
    if (emoji === 'eclipse') {
      addEclipseCrown(accGroup, r);
      return;
    }
    const goldMat = new THREE.MeshStandardMaterial({ color: '#ffc347', roughness: 0.24, metalness: 0.58, emissive: '#9b4906', emissiveIntensity: .48 });
    const darkMetal = new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      roughness: 0.14,
      metalness: 0.45,
      clearcoat: 1.0,
    });

    if (emoji === 'cool') {
      // Curved enamel frames, mirrored blue lenses and gold temples.
      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(.035*r,.035*r,.30*r,10), goldMat);
      bridge.rotation.x = Math.PI / 2;
      bridge.position.set(r*1.035,r*.19,0);
      accGroup.add(bridge);
      const glass = new THREE.MeshPhysicalMaterial({
        color: '#124389', roughness: .16, metalness: .58, clearcoat: 1, clearcoatRoughness: .1,
      });
      for (const side of [-1,1]) {
        const rim = new THREE.Mesh(new THREE.SphereGeometry(r,24,16),darkMetal);
        rim.scale.set(.095,.267,.354);
        rim.position.set(.926*r,.118*r,side*.39*r);
        rim.rotation.y = -side*.40;
        accGroup.add(rim);
        const lens = new THREE.Mesh(new THREE.SphereGeometry(r,24,16),glass);
        lens.scale.set(.077,.221,.305);
        lens.position.set(.968*r,.118*r,side*.407*r);
        lens.rotation.y = rim.rotation.y;
        accGroup.add(lens);
        const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
          new THREE.Vector3(.73*r,.19*r,side*.68*r), new THREE.Vector3(.45*r,.16*r,side*.91*r),
          new THREE.Vector3(-.13*r,.09*r,side*r)
        ]),10,.028*r,6),goldMat);
        accGroup.add(arm);
      }
    } else if (emoji === 'devil') {
      // 😈 Twin Sculpted 3D Curved Crimson-Violet Devil Horns!
      const hornMat = new THREE.MeshStandardMaterial({color:'#421151',roughness:.24,metalness:.24});
      for (const sz of [-1,1]) {
        const geo = new THREE.LatheGeometry([
          [.26,0],[.248,.16],[.195,.32],[.13,.47],[.062,.60],[.012,.72],[0,.735]
        ].map(([x,y]) => new THREE.Vector2(x*r,y*r)),24);
        const pos = geo.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i)/r;
          pos.setXYZ(i,pos.getX(i)-.31*y*y*r,pos.getY(i),pos.getZ(i)+sz*y*(.87-.72*y)*r);
        }
        geo.computeVertexNormals();
        const horn = new THREE.Mesh(geo,hornMat);
        horn.position.set(.12*r,.674*r,sz*.52*r);
        accGroup.add(horn);
        const band = new THREE.Mesh(new THREE.TorusGeometry(.221*r,.029*r,8,22),goldMat);
        band.rotation.x = Math.PI/2 + sz*.5;
        band.position.set(.105*r,.93*r,sz*.69*r);
        accGroup.add(band);
      }
    } else if (emoji === 'cowboy') {
      // 🤠 Real 3D Sculpted Leather Cowboy Hat with Brim, Band & Gold Sheriff Buckle!
      const leatherMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.68 });
      const bandMat = new THREE.MeshStandardMaterial({ color: '#3b1506', roughness: 0.52 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.48, r * 1.54, r * 0.09, 40), leatherMat);
      const edge = brim.geometry.getAttribute('position');
      for (let i=0; i<edge.count; i++) {
        edge.setY(i, edge.getY(i) + .16 * edge.getZ(i)**2/r - .075 * edge.getX(i));
      }
      brim.geometry.computeVertexNormals();
      brim.scale.set(.93, 1, .96);
      brim.position.set(0, r * 0.72, 0);
      brim.rotation.z = 0.06;
      accGroup.add(brim);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.74, r * 0.90, r * 0.64, 20), leatherMat);
      crown.position.set(-r * 0.04, r * 1.04, 0);
      crown.rotation.z = 0.06;
      accGroup.add(crown);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.91, r * 0.92, r * 0.15, 20), bandMat);
      band.position.set(-r * 0.02, r * 0.88, 0);
      band.rotation.z = 0.06;
      accGroup.add(band);

      const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(r * .145), goldMat);
      buckle.position.set(r * 0.91, r * 0.94, 0);
      accGroup.add(buckle);
    } else if (emoji === 'robot') {
      // 🤖 3D Cyber Mecha Antenna + Glowing Cyan Beacon + Twin Metallic Ear Pods!
      const steelMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.24, metalness: 0.9 });
      const cyanGlow = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.05, r * 0.07, r * 0.56, 10), steelMat);
      stalk.position.set(0, r * 1.18, 0);
      accGroup.add(stalk);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(r * 0.15, 14, 12), cyanGlow);
      orb.position.set(0, r * 1.48, 0);
      accGroup.add(orb);
      for (const sz of [-1, 1]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.24, r * 0.18, 16), steelMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(0, r * 0.04, sz * r * 0.96);
        accGroup.add(pod);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.17, r * 0.03, 8, 16), cyanGlow);
        ring.position.set(0, r * 0.04, sz * r * 1.06);
        accGroup.add(ring);
      }
    } else if (emoji === 'cat') {
      // 🐱 Twin Sculpted 3D Pointed Tabby Cat Ears with Pink Inner Ears + Whiskers!
      const furMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45 });
      const innerMat = new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.55 });
      const whiskerMat = new THREE.MeshBasicMaterial({ color: '#fffbeb' });
      for (const sz of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(r * 0.39, r * 0.76, 16), furMat);
        ear.position.set(r * 0.08, r * 0.88, sz * r * 0.58);
        ear.rotation.x = sz * 0.34;
        ear.rotation.y = Math.PI / 4;
        accGroup.add(ear);

        const inner = new THREE.Mesh(new THREE.ConeGeometry(r * 0.245, r * 0.51, 16), innerMat);
        inner.position.set(r * 0.214, r * 0.90, sz * r * 0.59);
        inner.rotation.x = sz * 0.34;
        inner.rotation.y = Math.PI / 4;
        accGroup.add(inner);

        for (const dy of [-0.08, 0.06]) {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.015, r * 0.015, r * 0.48, 6), whiskerMat);
          wh.rotation.x = Math.PI / 2 + sz * dy * 1.8;
          wh.position.set(r * 0.72, -r * 0.12 + dy * r, sz * r * 0.76);
          accGroup.add(wh);
        }
      }
    } else {
      const crown = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.52*r,.052*r,10,36),goldMat);
      rim.rotation.x = Math.PI/2;
      crown.add(rim);
      const circlet = new THREE.CylinderGeometry(.61*r,.52*r,.32*r,48,1,true);
      const pos = circlet.getAttribute('position');
      for (let i=0; i<pos.count; i++) {
        const a = Math.atan2(pos.getZ(i),pos.getX(i));
        if (pos.getY(i)>0) pos.setY(i,r*(.12+.21*Math.cos(3*a)**4));
      }
      circlet.computeVertexNormals();
      goldMat.side = THREE.DoubleSide;
      const band = new THREE.Mesh(circlet,goldMat);
      band.position.y=.16*r;
      crown.add(band);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.125*r),
        new THREE.MeshStandardMaterial({color:'#097dd8',emissive:'#003569',roughness:.14,metalness:.25}));
      gem.position.set(.58*r,.19*r,0);
      crown.add(gem);
      crown.rotation.x=-.16;
      crown.position.y=.902*r;
      accGroup.add(crown);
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
    this.disposeAvatarParts(avatar.group);
    this.spectatorAvatars.delete(clientId);
  }

  public clearAllSpectatorAvatars(): void {
    for (const id of this.spectatorAvatars.keys()) this.removeSpectatorAvatar(id);
  }

  private disposeAvatarParts(group: THREE.Group): void {
    const materials = new Set<THREE.Material>();
    group.traverse(part => {
      if (part instanceof THREE.InstancedMesh) part.dispose();
      if (part instanceof THREE.Mesh) {
        part.geometry.dispose();
        materials.add(part.material);
      } else if (part instanceof THREE.Sprite) {
        // Sprite geometry and painted faces are shared. Name tags and score cards are unique.
        part.material.map?.dispose();
        materials.add(part.material);
      }
    });
    for (const material of materials) material.dispose();
    group.clear();
  }

  bubbleAnchor(id:string){
    const av=this.spectatorAvatars.get(id);
    if(!av?.group.visible)return;
    const pt=av.group.position.clone();pt.y+=av.radius*1.5;pt.project(this.camera);
    if(Math.abs(pt.x)>.96||Math.abs(pt.y)>.95||Math.abs(pt.z)>1)return;
    return [(1+pt.x)*50,(1-pt.y)*50]
  }
  private createJudgeCardTexture(score: number, tag: string, name: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 176;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const isHigh = score >= 9.5 || score===-1;
    const isLow = score <= 6.0 && score!==-2;
    const borderColor = isHigh ? '#facc15' : isLow ? '#fb7185' : '#38bdf8';
    const bgTop = isHigh ? '#422006' : isLow ? '#4c0519' : '#082f49';
    const bgBot = '#090f1c';

    const grad = ctx.createLinearGradient(0, 12, 0, 164);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, bgBot);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(14, 12, 292, 152, 22);
    ctx.fill();

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Score number
    ctx.fillStyle = isHigh ? '#fef08a' : '#ffffff';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if(score<0)ctx.font='900 48px system-ui';
    ctx.fillText(score<0?tag:score.toFixed(1), 160, 74,264);

    // Tag + name
    ctx.fillStyle = borderColor;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText((score<0?'':tag+' · ')+name.slice(0,6),160,134,260);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Raises a glowing 3D Judge Scoreboard Card directly above a spectator's floating 3D avatar!
   * If that spectator isn't roaming yet, places them cleanly in the VIP spectator ringside!
   */
  public showAvatarJudgeCard(
    clientId: string,
    name: string,
    score: number,
    tag: string,
    avatarEmoji: AvatarEmoji = 'smile',
    haloColor: AvatarHaloColor = 'cyan',
    livePose?: { x: number; y: number; z: number; yaw: number; pitch: number; isLocal?: boolean }
  ): { x: number; y: number; z: number } {
    let av = this.spectatorAvatars.get(clientId);
    if (!av) {
      let sx: number;
      let sy: number;
      let sz: number;
      let yaw: number;
      let pitch: number;
      if (livePose) {
        sx = livePose.x;
        sy = livePose.y;
        sz = livePose.z;
        yaw = livePose.yaw;
        pitch = livePose.pitch;
      } else {
        // Deterministically place along front VIP spectator railing facing the table
        let hash = 0;
        for (let i = 0; i < clientId.length; i++) hash = (hash * 31 + clientId.charCodeAt(i)) | 0;
        const slot = ((Math.abs(hash) % 7) - 3) * 0.42;
        sx = THREE.MathUtils.clamp(slot, -1.35, 1.35);
        sz = 1.62;
        sy = 0.56;
        yaw = Math.atan2(-sz, -sx);
        pitch = -0.22;
      }
      this.upsertSmileyAvatar({
        clientId,
        name,
        role: 'spectator',
        x: sx,
        y: sy,
        z: sz,
        yaw,
        pitch,
        active: true,
        baseEmoji: avatarEmoji,
        haloColor,
        mood: score >= 9.5 ? 'happy' : score <= 5 ? 'shock' : 'base',
        bobAmp: 0.02,
        isLocalPlayer: Boolean(livePose?.isLocal),
        hideLocally: false,
      });
      av = this.spectatorAvatars.get(clientId)!;
    } else if (livePose) {
      // Preserve live moving free-roam pose — NEVER snap back to starting ringside!
      av.targetPos.set(livePose.x, livePose.y, livePose.z);
      av.group.position.set(livePose.x, livePose.y, livePose.z);
      av.targetYaw = livePose.yaw;
      av.targetPitch = livePose.pitch;
      if (livePose.isLocal !== undefined) av.isLocalPlayer = livePose.isLocal;
    }

    const tex = this.createJudgeCardTexture(score, tag, name);
    if (!av.judgeSprite) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(0.46, 0.25, 1);
      sp.position.set(0, av.radius + 0.25, 0);
      av.group.add(sp);
      av.judgeSprite = sp;
    } else {
      const mat = av.judgeSprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.map = tex;
      mat.needsUpdate = true;
      av.judgeSprite.visible = true;
    }
    av.judgeTimer = 5.5;
    av.judgePop = 1.0;
    av.moodPop = 1.0;
    if (score >= 9.5) {
      this.crowd.triggerCheer(2.2);
    }
    return { x: av.targetPos.x, y: av.targetPos.y, z: av.targetPos.z };
  }

  public triggerDirectorCloseUp(opts: {
    kind: 'judge' | 'pocket' | 'shooter';
    clientId?: string;
    pocketIndex?: number;
    shooterIndex?: 0 | 1;
    label: string;
    durationSec?: number;
  }): boolean {
    const duration = Math.max(1.4, Math.min(4.0, opts.durationSec ?? 2.5));
    if (opts.kind === 'judge') {
      const av =
        (opts.clientId && this.spectatorAvatars.get(opts.clientId)) ||
        Array.from(this.spectatorAvatars.values()).find((a) => a.judgeTimer > 0);
      if (!av) return false;
      const p = av.targetPos.clone();
      // Comfortable mid-wide broadcast framing (~1.62m away, never awkwardly crammed into face!)
      const toCenter = new THREE.Vector3(-p.x, 0, -p.z);
      if (toCenter.lengthSq() < 0.04) {
        toCenter.set(Math.cos(av.targetYaw), 0, Math.sin(av.targetYaw));
      }
      toCenter.normalize();
      const camPos = p.clone().addScaledVector(toCenter, 1.62);
      camPos.x = THREE.MathUtils.clamp(camPos.x, -3.25, 3.25);
      camPos.z = THREE.MathUtils.clamp(camPos.z, -2.45, 2.45);
      camPos.y = THREE.MathUtils.clamp(p.y + 0.34, 0.36, 2.25);
      const lookAt = p.clone();
      lookAt.y += 0.14;
      this.directorCloseUp = { basePos: camPos, lookAt, timer: duration, duration, label: opts.label };
      return true;
    }

    if (opts.kind === 'shooter') {
      const id = opts.shooterIndex === 1 ? '__player_1__' : '__player_0__';
      const av = this.spectatorAvatars.get(id);
      if (!av) return false;
      const p = av.targetPos.clone();
      const fwd = new THREE.Vector3(Math.cos(av.targetYaw), 0, Math.sin(av.targetYaw));
      const camPos = p.clone().addScaledVector(fwd, 0.56);
      camPos.y = Math.max(0.26, p.y + 0.10);
      this.directorCloseUp = { basePos: camPos, lookAt: p.clone(), timer: duration, duration, label: opts.label };
      return true;
    }

    // Pocket close-up
    const pkIdx = opts.pocketIndex ?? 1;
    const pk = this.pocketCallCoords[pkIdx] ?? this.pocketCallCoords[1];
    if (!pk) return false;
    const towardX = -Math.sign(pk.x || 1);
    const towardZ = -Math.sign(pk.z || 1);
    const camPos = new THREE.Vector3(
      pk.x + (Math.abs(pk.x) > 0.2 ? towardX * 0.58 : 0.44),
      0.52,
      pk.z + towardZ * 0.58
    );
    const lookAt = new THREE.Vector3(pk.x * 0.92, 0.02, pk.z * 0.92);
    this.directorCloseUp = { basePos: camPos, lookAt, timer: duration, duration, label: opts.label };
    return true;
  }

  public clearDirectorCloseUp(): void {
    this.directorCloseUp = null;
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
    const count = this.detailLevel ? 4 : Math.floor(5 + power01 * 9);
    const geo = this.strikeDust;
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
    // Exact 0.0mm flush contact heights on every belt & tray surface!
    const spineBallY = this.spineY + 0.005 + R;
    const trayBallY = this.trayY + 0.007 + R;
    const pocketExitY = -0.214;
    const spineMergeEdgeZ = 0.056;

    const pocketCoords = [
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, entryX: -1.12 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: -HW - TABLE.CORNER_POCKET_OFFSET, entryX: 1.12 },
      { x: HL + TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, entryX: 1.12 },
      { x: -HL - TABLE.CORNER_POCKET_OFFSET, z: HW + TABLE.CORNER_POCKET_OFFSET, entryX: -1.12 },
      { x: 0, z: -HW - TABLE.SIDE_POCKET_OFFSET, entryX: 0 },
      { x: 0, z: HW + TABLE.SIDE_POCKET_OFFSET, entryX: 0 },
    ];
    const pk = pocketCoords[Math.max(0, Math.min(5, pocketIndex))];
    const sideSign = Math.sign(pk.z) || 1;
    // Snooker uses the left-extended 21-ball tray (starting at x=-0.855); 8-ball/9-ball keep standard x=-0.43!
    const trayStartX = this.isSnookerMode ? -0.855 : -0.43;
    const targetTrayX = Math.min(this.elevatorX - R * 2.1, trayStartX + slotIndex * (R * 2.04));

    return [
      // 0: Drop straight down the open hollow pocket shaft
      new THREE.Vector3(pk.x, -0.176, pk.z),
      // 1: Curve cleanly through the hollow 90° drop elbow
      new THREE.Vector3(pk.x, pocketExitY, pk.z),
      // 2: Roll down sloped twin-rail gully to flush side-entry edge of central conveyor
      new THREE.Vector3(pk.entryX, spineBallY, sideSign * spineMergeEdgeZ),
      // 3: Glide smoothly onto the center of the counter-running conveyor belt
      new THREE.Vector3(pk.entryX, spineBallY, 0),
      // 4: Carried along Left (+X) or Right (-X) belt to the V-diverter bumper at x = elevatorX
      new THREE.Vector3(this.elevatorX, spineBallY, 0),
      // 5: Deflected cleanly forward (+Z) onto the flush inclined elevator intake
      new THREE.Vector3(this.elevatorX, spineBallY - 0.003, this.elevStartZ),
      // 6: Lifted smoothly up the inclined elevator belt through the open shaft into front tray mouth
      new THREE.Vector3(this.elevatorX, trayBallY, this.trayZ),
      // 7: Roll leftward across padded front ball return tray to final slot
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

    // Calibrated mechanical speeds across all 7 transit segments (drop -> gully -> side-entry -> central belt -> diverter -> elevator -> front tray)
    const segSpeeds = [0.44, 0.30, 0.24, 0.26, 0.22, 0.115, 0.38];
    for (const tr of this.returnTransits) {
      if (!tr.arrived) {
        if (tr.segmentIndex <= 5) motorActive = true;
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

    // Animate dual counter-running conveyor belts, opposing drive rollers/pulleys, upward elevator & status LED!
    if (motorActive) {
      // Left Belt moves RIGHTWARD (+X -> offset.x decreases); Right Belt moves LEFTWARD (-X -> offset.x increases)!
      if (this.conveyorBeltLeftTex) this.conveyorBeltLeftTex.offset.x -= dt * 1.15;
      if (this.conveyorBeltRightTex) this.conveyorBeltRightTex.offset.x += dt * 1.15;
      // Inclined Elevator moves UPWARD (+Z -> offset.x increases)!
      if (this.elevatorBeltTex) this.elevatorBeltTex.offset.x += dt * 0.62;
      for (const r of this.leftRollers) {
        r.rotation.z -= dt * 3.8;
      }
      for (const r of this.rightRollers) {
        r.rotation.z += dt * 3.8;
      }
      for (const er of this.elevatorRollers) {
        er.rotation.x += dt * 3.2;
      }
      for (const pw of this.leftPulleys) {
        pw.rotation.z -= dt * 3.8;
      }
      for (const pw of this.rightPulleys) {
        pw.rotation.z += dt * 3.8;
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
      inSnookerD?: boolean;
      placementValid: boolean;
      ballsMoving: boolean;
      slowMoFocus?: { x: number; z: number } | null;
      menuShowcase?: boolean;
      remoteSpectate?: boolean;
      showPocketCall?: boolean;
      calledPocket?: number | null;
      replayBottomClearance?: boolean;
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
        let chalkShiftX = 0;
        let chalkShiftZ = 0;
        let chalkSpin = 0;
        if (this.cueChalkAnim > 0) {
          this.cueChalkAnim = Math.max(0, this.cueChalkAnim - dt * 2.8);
          const env = Math.sin(this.cueChalkAnim * Math.PI);
          chalkShiftX = Math.sin(this.cueChalkAnim * Math.PI * 6) * 0.014 * env;
          chalkShiftZ = Math.cos(this.cueChalkAnim * Math.PI * 6) * 0.008 * env;
          chalkSpin = Math.sin(this.cueChalkAnim * Math.PI * 6) * 0.18 * env;
        }
        const backDist = R + 0.016 + this.cuePullOffset + Math.max(0, chalkShiftX);
        this.cueStickGroup.rotation.x = chalkSpin;
        this.cueStickGroup.position.set(
          -backDist * cosE,
          backDist * sinE + options.spinY * R * 0.45,
          options.spinX * R * 0.48 + chalkShiftZ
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
      this.partyGuide !== 'blind' && (this.aimGuideMode !== 'off' || !!this.partyGuide) &&
      !cue.pocketed &&
      !cue.pocketing &&
      !options.ballsMoving;

    this.aimGroup.visible = shouldShowAim;
    if (shouldShowAim) {
      const precLock = this.partyGuide !== 'blind' ? this.partyPrecisionLock : null;
      const guideAngle = precLock
        ? precLock.angle
        : this.aimAngle + (this.partyGuide === 'fake' ? 0.074 : 0);
      const dirX = Math.cos(guideAngle);
      const dirZ = Math.sin(guideAngle);
      const isFullAssist = this.aimGuideMode === 'full' || this.partyGuide === 'eye' || !!precLock;
      const pred: AimPrediction = physics.predictAim(
        dirX,
        dirZ,
        options.spinX,
        options.spinY,
        options.elevationDeg,
        isFullAssist ? options.power || (this.partyGuide === 'eye' || precLock ? 0.54 : 0) : 0
      );
      this.lastAimPrediction = pred;
      const yLine = TABLE.BALL_RADIUS;
      const darkClip = this.partyDark && this.partyGuide !== 'eye';

      const setPolyline = (line: THREE.Line, pts: Array<{ x: number; y?: number; z: number }>) => {
        const count = Math.min(this.maxAimPoints, pts.length);
        const attr = line.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < count; i++) {
          attr.setXYZ(i, pts[i].x, pts[i].y ?? yLine, pts[i].z);
        }
        attr.needsUpdate = true;
        line.geometry.setDrawRange(0, count);
      };

      // In Dark mode, clamp the cue aim guide to a tight 0.46m radius around the cue ball so it can't act as sonar!
      let mainPts = pred.pathPoints;
      if (darkClip && mainPts.length >= 2) {
        const maxR = 0.46;
        const clipped: Array<{ x: number; y?: number; z: number }> = [mainPts[0]];
        for (let i = 1; i < mainPts.length; i++) {
          const prev = mainPts[i - 1];
          const cur = mainPts[i];
          const d = Math.hypot(cur.x - cue.x, cur.z - cue.z);
          if (d <= maxR) {
            clipped.push(cur);
          } else {
            const pd = Math.hypot(prev.x - cue.x, prev.z - cue.z);
            const t = Math.max(0, Math.min(1, (maxR - pd) / Math.max(1e-5, d - pd)));
            clipped.push({ x: prev.x + (cur.x - prev.x) * t, z: prev.z + (cur.z - prev.z) * t });
            break;
          }
        }
        mainPts = clipped;
      }

      // Main cue-ball aim line (always shown in 'full' and 'line-only', supports 3D Jump Shot arcs & Masse curves!)
      setPolyline(this.mainAimLine, mainPts);
      this.mainAimLine.computeLineDistances();

      const isJumpArc = Boolean(pred.isJumpShot);
      const isMasseCurve = !isJumpArc && options.elevationDeg > 10 && Math.abs(options.spinX) > 0.06;
      const isPrecLocked = Boolean(precLock);
      (this.mainAimLine.material as THREE.LineDashedMaterial).color.set(
        isPrecLocked
          ? '#facc15'
          : this.partyBoost
            ? '#fb923c'
            : isJumpArc
              ? '#22d3ee'
              : isMasseCurve
                ? '#c084fc'
                : '#ffffff'
      );

      const ghostDist = Math.hypot(pred.ghostX - cue.x, pred.ghostZ - cue.z);
      const hideFarInDark = darkClip && ghostDist > 0.48;
      this.ghostBallMesh.position.set(pred.ghostX, TABLE.BALL_RADIUS, pred.ghostZ);
      this.ghostRingMesh.position.set(pred.ghostX, 0.0025, pred.ghostZ);
      this.ghostBallMesh.visible = pred.hitType !== 'stop' && !hideFarInDark;
      this.ghostRingMesh.visible = !hideFarInDark;

      const accentColor = isPrecLocked
        ? '#facc15'
        : options.isIllegalTarget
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

      // 'line-only' or far dark clip: hide target trajectory, deflection, and stop rings
      if (!isFullAssist || hideFarInDark) {
        this.targetAimLine.visible = false;
        this.deflectAimLine.visible = false;
      } else {
        // 'full': physics-exact target ball trajectory, post-contact cue path, and exact resting rings!
        if (pred.targetPathPoints.length >= 2) {
          this.targetAimLine.visible = true;
          setPolyline(this.targetAimLine, pred.targetPathPoints);
          (this.targetAimLine.material as THREE.LineBasicMaterial).color.set(
            isPrecLocked
              ? '#facc15'
              : pred.hitType === 'cushion'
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
            { x: target.x + pred.targetDirX * (this.partyGuide === 'eye' || isPrecLocked ? 1.8 : .56), z: target.z + pred.targetDirZ * (this.partyGuide === 'eye' || isPrecLocked ? 1.8 : .56) },
          ]);
          (this.targetAimLine.material as THREE.LineBasicMaterial).color.set(
            isPrecLocked ? '#facc15' : options.isIllegalTarget ? '#f87171' : '#38bdf8'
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
    this.kitchenOverlay.visible = options.ballInHand && options.behindHeadString && !options.inSnookerD;
    this.snookerDOverlay.visible = options.ballInHand && Boolean(options.inSnookerD);
    if (options.ballInHand) {
      this.cuePlaceRing.position.set(cue.x, 0.003, cue.z);
      this.cuePlaceCrosshair.position.set(cue.x, 0.0034, cue.z);
      const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.1;
      this.cuePlaceRing.scale.set(pulse, 1, pulse);
      const stateColor = options.placementValid ? '#4ade80' : '#f87171';
      (this.cuePlaceRing.material as THREE.MeshBasicMaterial).color.set(stateColor);
      (this.cuePlaceCrosshair.material as THREE.LineBasicMaterial).color.set(stateColor);
    }

    // 3b. Call Pocket + Party Eye-of-Insight / Precision Lock 3D pulsing beacons over all 6 pockets
    const showPockets = Boolean(options.showPocketCall) && !options.menuShowcase;
    const calledIdx = options.calledPocket ?? null;
    const eyeBest = !options.menuShowcase && !options.ballsMoving ? this.partyEyeBest : null;
    const eyeSet = !options.menuShowcase && !options.ballsMoving ? this.partyEyePockets : [];
    const precPocket =
      !options.menuShowcase && !options.ballsMoving && this.partyPrecisionLock
        ? this.partyPrecisionLock.pocketId
        : null;
    const nowPulse = performance.now() * 0.006;
    for (let i = 0; i < this.pocketCallRings.length; i++) {
      const ring = this.pocketCallRings[i];
      const isChosen = calledIdx === i;
      const isEyeBest = eyeBest?.pocketId === i;
      const isEyeAvail = eyeSet.includes(i);
      const isPrecLockedPocket = precPocket === i;
      ring.visible =
        showPockets ||
        (calledIdx === i && !options.menuShowcase) ||
        isEyeBest ||
        isEyeAvail ||
        isPrecLockedPocket;
      if (!ring.visible) continue;
      const mat = ring.material as THREE.MeshBasicMaterial;
      if (isEyeBest || isPrecLockedPocket) {
        mat.color.set('#facc15');
        mat.opacity = 0.92 + Math.sin(nowPulse * 1.8) * 0.08;
        const sc = 1.28 + Math.sin(nowPulse * 1.8) * 0.16;
        ring.scale.set(sc, 1, sc);
        ring.position.y = TABLE.RAIL_HEIGHT + 0.022 + Math.sin(nowPulse * 1.8) * 0.008;
      } else if (isEyeAvail) {
        mat.color.set('#22d3ee');
        mat.opacity = 0.78 + Math.sin(nowPulse * 1.3 + i) * 0.14;
        const sc = 1.12 + Math.sin(nowPulse * 1.3 + i) * 0.1;
        ring.scale.set(sc, 1, sc);
        ring.position.y = TABLE.RAIL_HEIGHT + 0.016;
      } else if (isChosen) {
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

    if (this.partyEyeGroup) {
      this.partyEyeGroup.visible = Boolean(eyeBest);
      if (eyeBest) {
        const pk = this.pocketCallCoords[eyeBest.pocketId] ?? { x: eyeBest.pocketX, z: eyeBest.pocketZ };
        this.partyEyeBeam.position.set(pk.x, TABLE.RAIL_HEIGHT + 0.21, pk.z);
        const beamPulse = 0.95 + Math.sin(nowPulse * 1.8) * 0.14;
        this.partyEyeBeam.scale.set(beamPulse, 1, beamPulse);
        (this.partyEyeBeam.material as THREE.MeshBasicMaterial).opacity =
          0.26 + Math.sin(nowPulse * 1.8) * 0.1;

        this.partyEyeBallRing.position.set(eyeBest.ballX, 0.004, eyeBest.ballZ);
        const brScale = 1.05 + Math.sin(nowPulse * 2.0) * 0.16;
        this.partyEyeBallRing.scale.set(brScale, 1, brScale);

        const attr = this.partyEyeLine.geometry.attributes.position as THREE.BufferAttribute;
        attr.setXYZ(0, eyeBest.ballX, TABLE.BALL_RADIUS, eyeBest.ballZ);
        attr.setXYZ(1, eyeBest.pocketX, TABLE.BALL_RADIUS, eyeBest.pocketZ);
        attr.needsUpdate = true;
      }
    }

    if (!shouldShowAim) {
      this.lastAimPrediction = null;
    }

    if (this.positionCoachGroup.visible) {
      this.positionCoachPulse += dt * 3.6;
      const pulse = 1 + Math.sin(this.positionCoachPulse) * 0.05;
      this.positionCoachRing.scale.set(pulse, 1, pulse);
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
      Boolean(options.remoteSpectate),
      Boolean(options.replayBottomClearance)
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

      // Never show your own smiley in first-person views (behind-cue aiming OR first-person free-roam),
      // EXCEPT during an intentional Broadcast Director Close-Up!
      const isOwnFirstPersonView =
        !this.directorCloseUp &&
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
        !this.directorCloseUp &&
        this.cameraMode === 'orbit3d' && !options.ballsMoving && !options.ballInHand && !options.remoteSpectate && camDist < 0.85;
      if (camDist < 0.28 || isFollowingBehindCue) {
        av.group.visible = false;
        continue;
      }

      av.group.visible = true;
      const distant=this.detailLevel>=2 && av.role==='spectator' && camDist>1.6;
      av.accessoryGroup.visible=!(distant && this.detailLevel>=3);
      if (!distant || av.accessoryGroup.visible) av.motion?.(av.bobPhase / 2.8, av.mood, undefined, this.detailLevel>0);
      if (av.baseEmoji === 'eclipse') {
        const dial = av.accessoryGroup.children[0];
        dial.rotation.x += dt * (av.mood === 'win' ? 2.8 : av.mood === 'charge' ? 1.3 : .34);
        dial.scale.setScalar(1 + .022 * Math.sin(av.bobPhase) + .09 * av.moodPop);
      }
      // Lift the shades for the wide-eyed foul and victory reactions.
      if (av.baseEmoji === 'cool') {
        const lift = av.mood === 'shock' || av.mood === 'win' ? 1.06 : 0;
        av.accessoryGroup.rotation.z = THREE.MathUtils.lerp(av.accessoryGroup.rotation.z, lift, avRotAlpha);
      }
      const bounce = Math.sin(av.moodPop * Math.PI);
      av.headMesh.rotation.x = (av.mood === 'win' ? 0.18 : av.mood === 'shock' ? -0.14 : 0) * bounce;
      av.headMesh.rotation.z += (av.mood === 'happy' ? 0.06 : av.mood === 'charge' ? -0.04 : 0) * bounce * avRotAlpha;
      av.haloMat.opacity = 0.72;
      av.tagSprite.visible = !av.isLocalPlayer || this.cameraMode === 'topdown' || Boolean(this.directorCloseUp);

      // Animate floating 3D Judge Scoreboard Card above avatar head!
      if (av.judgeSprite) {
        if (av.judgeTimer > 0) {
          av.judgeTimer = Math.max(0, av.judgeTimer - dt);
          av.judgeSprite.visible = true;
          if (av.judgePop > 0) {
            av.judgePop = Math.max(0, av.judgePop - dt * 3.8);
          }
          const popScale = 1 + Math.sin(av.judgePop * Math.PI) * 0.32;
          const fadeAlpha = av.judgeTimer < 0.7 ? av.judgeTimer / 0.7 : 1;
          av.judgeSprite.scale.set(0.42 * popScale, 0.23 * popScale, 1);
          av.judgeSprite.position.y = av.radius + 0.23 + Math.sin(av.bobPhase * 1.4) * 0.016;
          (av.judgeSprite.material as THREE.SpriteMaterial).opacity = fadeAlpha;
        } else {
          av.judgeSprite.visible = false;
        }
      }
    }

    if (this.directorCloseUp) {
      this.directorCloseUp.timer = Math.max(0, this.directorCloseUp.timer - dt);
      if (this.directorCloseUp.timer <= 0) {
        this.directorCloseUp = null;
      }
    }
  }

  private updateCamera(
    dt: number,
    balls: BallState[],
    ballsMoving: boolean,
    ballInHand: boolean,
    slowMoFocus: { x: number; z: number } | null,
    menuShowcase: boolean,
    remoteSpectate: boolean,
    replayBottomClearance = false
  ): void {
    const cue = balls[0];
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    const effectiveTopDown = !menuShowcase && (this.cameraMode === 'topdown' || ballInHand);
    this.canopyGroup.visible = !effectiveTopDown && !ballsMoving && !remoteSpectate;

    // Smooth wide-angle FOV (64°) during first-person walking/roaming; crisp 44° during judge pan & aiming!
    const targetFov =
      !menuShowcase && !this.directorCloseUp && this.cameraMode === 'freeroam' && !ballInHand
        ? 64
        : 42;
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
    } else if (this.directorCloseUp) {
      // Everyone's broadcast camera smoothly pans over to view who raised a judge card (then returns seamlessly!)
      this.isShotCameraActive = true;
      this.canopyGroup.visible = true;
      const elapsed = this.directorCloseUp.duration - this.directorCloseUp.timer;
      const panAngle = Math.sin(elapsed * 1.1) * 0.10;
      const rel = this.directorCloseUp.basePos.clone().sub(this.directorCloseUp.lookAt);
      rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), panAngle);
      targetPos.copy(this.directorCloseUp.lookAt).add(rel);
      targetLook.copy(this.directorCloseUp.lookAt);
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
      // Fit full table cleanly: during replay with expanded bottom dock, frame slightly higher so
      // ALL 6 pockets & rails sit squarely in the clear band between top HUD and bottom replay dock!
      const vFovRad = (this.camera.fov * Math.PI) / 180;
      const spanZ = replayBottomClearance ? 2.72 : 2.42;
      const spanX = replayBottomClearance ? 3.72 : 3.58;
      const neededHeightForZ = spanZ / (2 * Math.tan(vFovRad * 0.5));
      const neededHeightForX = spanX / (2 * Math.tan(vFovRad * 0.5) * aspect);
      const height = Math.max(neededHeightForZ, neededHeightForX, replayBottomClearance ? 3.35 : 3.05);

      const topHudOffsetZ = replayBottomClearance ? 0.04 : -0.115;
      targetPos.set(0, height, topHudOffsetZ + 0.001);
      targetLook.set(0, 0, topHudOffsetZ);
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
      const aimDirX = Math.cos(this.aimAngle);
      const aimDirZ = Math.sin(this.aimAngle);
      const camAngle = this.aimAngle + this.viewYawOffset;
      const camDirX = Math.cos(camAngle);
      const camDirZ = Math.sin(camAngle);
      const horiz = Math.cos(this.camElevation) * this.camDistance;
      const vert = Math.sin(this.camElevation) * this.camDistance;

      // Allow crouching below table height (camElevation < 0) to inspect the under-table motorized ball return!
      const camY = Math.max(-TABLE.TABLE_HEIGHT + 0.14, TABLE.BALL_RADIUS + vert + 0.04);
      targetPos.set(cue.x - camDirX * horiz, camY, cue.z - camDirZ * horiz);

      // When orbiting freely around a locked cue, frame the cue ball + aiming line cleanly
      const freeOrbitFrac = Math.min(1, Math.abs(this.viewYawOffset) / 0.35);
      const lookFwd = THREE.MathUtils.lerp(0.42, 0.22, freeOrbitFrac);
      const baseLookX = cue.x + aimDirX * lookFwd;
      const baseLookZ = cue.z + aimDirZ * lookFwd;

      if (this.camElevation < 0) {
        const peekFrac = Math.min(1, -this.camElevation / 0.28);
        targetLook.set(
          THREE.MathUtils.lerp(baseLookX, 0.12, peekFrac),
          THREE.MathUtils.lerp(TABLE.BALL_RADIUS + 0.01, this.spineY + 0.04, peekFrac),
          THREE.MathUtils.lerp(baseLookZ, 0.15, peekFrac)
        );
      } else {
        targetLook.set(baseLookX, TABLE.BALL_RADIUS + 0.01, baseLookZ);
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
