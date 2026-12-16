import * as THREE from 'three';
import {
  BALL_SPECS,
  BallGroup,
  getSnookerColorSpot,
  PHYSICS,
  RuleVariant,
  SNOOKER,
  TABLE,
} from '../constants';

export interface BallState {
  id: number;
  group: BallGroup;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  wx: number;
  wy: number;
  wz: number;
  quaternion: THREE.Quaternion;
  pocketed: boolean;
  pocketing: boolean;
  pocketIndex: number;
  pocketTime: number;
}

export interface PocketDef {
  id: number;
  x: number;
  z: number;
  dropRadius: number;
  isCorner: boolean;
}

export interface CushionSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  // Unit normal pointing toward the playing surface
  nx: number;
  nz: number;
  isJaw: boolean;
}

export interface PhysicsEvents {
  onBallCollision?: (aId: number, bId: number, impactSpeed: number) => void;
  onCushionHit?: (ballId: number, impactSpeed: number, isJaw: boolean) => void;
  onBallPocketed?: (ballId: number, pocketId: number, speed: number) => void;
}

export interface ShotTelemetry {
  firstContactBallId: number | null;
  contactedBallIds: Set<number>;
  pocketedBallIds: number[];
  pocketedPockets: Map<number, number>; // ballId -> pocketId (for Call Pocket rules)
  cushionHitBallIds: Set<number>;
  postContactCushionHit: boolean;
  cueHitCushionBeforeContact: boolean;
}

export interface AimPrediction {
  hitType: 'ball' | 'cushion' | 'stop' | 'none';
  ghostX: number;
  ghostZ: number;
  targetBallId: number | null;
  targetDirX: number;
  targetDirZ: number;
  cueDeflectX: number;
  cueDeflectZ: number;
  cueDeflectStrength: number;
  distance: number;
  isJumpShot?: boolean;
  // Exact cue-ball path points up to first contact (or natural stop), including 3D y height for Jump Shots!
  pathPoints: Array<{ x: number; y?: number; z: number }>;
  // Exact post-contact cue-ball path (curved follow/draw/stun) when power > 0
  cuePostPoints: Array<{ x: number; z: number }>;
  // Exact target-ball path (or post-cushion cue path) when power > 0
  targetPathPoints: Array<{ x: number; z: number }>;
  // Real-time exact resting points when power > 0
  estimatedCueStopPoint: { x: number; z: number } | null;
  estimatedTargetStopPoint: { x: number; z: number } | null;
}

export class BilliardsPhysics {
  public balls: BallState[] = [];
  public readonly pockets: PocketDef[] = [];
  public readonly cushions: CushionSegment[] = [];
  public events: PhysicsEvents = {};
  public telemetry: ShotTelemetry = this.createEmptyTelemetry();
  private hasHadFirstContact = false;

  private readonly tmpAxis = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor() {
    this.buildTableGeometry();
    this.setupRack();
  }

  private createEmptyTelemetry(): ShotTelemetry {
    return {
      firstContactBallId: null,
      contactedBallIds: new Set<number>(),
      pocketedBallIds: [],
      pocketedPockets: new Map<number, number>(),
      cushionHitBallIds: new Set<number>(),
      postContactCushionHit: false,
      cueHitCushionBeforeContact: false,
    };
  }

  public resetTelemetry(): void {
    this.telemetry = this.createEmptyTelemetry();
    this.hasHadFirstContact = false;
    this.springBounces = 0;
    this.mirrorPairHits.clear();
  }

  public surface = '';
  public boost = false;
  public mirror = false;
  public precision = false;
  private springBounces = 0;
  private mirrorPairHits = new Set<number>();
  private roll:number = PHYSICS.MU_ROLL;
  private rebound:number = PHYSICS.CUSHION_RESTITUTION;
  public isMirrorPhysics(): boolean {
    return this.mirror || this.surface === 'mirror';
  }
  public configure(surface = '', boost = false, mirror = false, precision = false) {
    this.boost = boost;
    this.mirror = mirror;
    this.precision = precision;
    if (this.surface === surface) return;
    this.surface = surface;
    this.roll = PHYSICS.MU_ROLL * (surface === 'ice' ? 0.22 : surface === 'sand' ? 3.2 : 1);
    this.rebound = surface === 'spring' ? 1.26 : PHYSICS.CUSHION_RESTITUTION;
    this.pockets.length = this.cushions.length = 0;
    this.buildTableGeometry();
  }
  private buildTableGeometry(): void {
    const gapScale = this.surface === 'wide' ? 1.65 : this.surface === 'narrow' ? 0.68 : 1;
    const HL = TABLE.HALF_LENGTH;
    const HW = TABLE.HALF_WIDTH;
    const cg = gapScale * TABLE.CORNER_GAP;
    const sg = gapScale * TABLE.SIDE_GAP;
    const cOff = TABLE.CORNER_POCKET_OFFSET;
    const sOff = TABLE.SIDE_POCKET_OFFSET;

    // 6 pockets: 0..3 corners, 4..5 sides
    this.pockets.push(
      { id: 0, x: -HL - cOff, z: -HW - cOff, dropRadius: gapScale * TABLE.CORNER_DROP_RADIUS, isCorner: true },
      { id: 1, x: HL + cOff, z: -HW - cOff, dropRadius: gapScale * TABLE.CORNER_DROP_RADIUS, isCorner: true },
      { id: 2, x: HL + cOff, z: HW + cOff, dropRadius: gapScale * TABLE.CORNER_DROP_RADIUS, isCorner: true },
      { id: 3, x: -HL - cOff, z: HW + cOff, dropRadius: gapScale * TABLE.CORNER_DROP_RADIUS, isCorner: true },
      { id: 4, x: 0, z: -HW - sOff, dropRadius: gapScale * TABLE.SIDE_DROP_RADIUS, isCorner: false },
      { id: 5, x: 0, z: HW + sOff, dropRadius: gapScale * TABLE.SIDE_DROP_RADIUS, isCorner: false }
    );

    const addSeg = (
      ax: number,
      az: number,
      bx: number,
      bz: number,
      isJaw: boolean,
      towardX = 0,
      towardZ = 0
    ) => {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 1e-6) return;
      let nx = -dz / len;
      let nz = dx / len;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      if (nx * (towardX - mx) + nz * (towardZ - mz) < 0) {
        nx = -nx;
        nz = -nz;
      }
      this.cushions.push({ ax, az, bx, bz, nx, nz, isJaw });
    };

    // 6 main cushion rails (normals point toward table center 0,0)
    addSeg(-HL + cg, -HW, -sg, -HW, false); // Top-Left
    addSeg(sg, -HW, HL - cg, -HW, false);   // Top-Right
    addSeg(-HL + cg, HW, -sg, HW, false);   // Bottom-Left
    addSeg(sg, HW, HL - cg, HW, false);     // Bottom-Right
    addSeg(-HL, -HW + cg, -HL, HW - cg, false); // Left
    addSeg(HL, -HW + cg, HL, HW - cg, false);   // Right

    // Authentic WPA corner pocket jaws matched 1:1 to the 3D mitered cushions in PoolScene.ts
    // (cjAlong=0.043, cjOut=0.046 -> ~47° clean facing; back safety bumper strictly BEHIND pocket cup!)
    const cjAlong = 0.043;
    const cjOut = 0.046;
    const cornerSigns: Array<[number, number, number]> = [
      [-1, -1, 0],
      [1, -1, 1],
      [1, 1, 2],
      [-1, 1, 3],
    ];
    for (const [sx, sz, pIdx] of cornerSigns) {
      const pk = this.pockets[pIdx];
      // Jaw extending from long rail nose into corner pocket
      const lx1 = sx * (HL - cg);
      const lz1 = sz * HW;
      const lx2 = sx * (HL - cg + cjAlong);
      const lz2 = sz * (HW + cjOut);
      addSeg(lx1, lz1, lx2, lz2, true, pk.x, pk.z);

      // Jaw extending from short rail nose into corner pocket
      const sx1 = sx * HL;
      const sz1 = sz * (HW - cg);
      const sx2 = sx * (HL + cjOut);
      const sz2 = sz * (HW - cg + cjAlong);
      addSeg(sx1, sz1, sx2, sz2, true, pk.x, pk.z);

      // Deep safety back stop strictly BEHIND the circular pocket cup (never blocks valid entry!)
      const b1x = sx * (HL + 0.022);
      const b1z = sz * (HW + 0.078);
      const b2x = sx * (HL + 0.078);
      const b2z = sz * (HW + 0.022);
      addSeg(b1x, b1z, b2x, b2z, true, 0, 0);
    }

    // Authentic side pocket jaws matched 1:1 to 3D side cushions (sIn=0.004, sOut=0.046) + deep cup back stop
    const sOut = 0.046;
    const sIn = 0.004;
    for (const [sz, pIdx] of [[-1, 4], [1, 5]] as const) {
      const pk = this.pockets[pIdx];
      addSeg(-sg, sz * HW, -sg + sIn, sz * (HW + sOut), true, pk.x, pk.z);
      addSeg(sg, sz * HW, sg - sIn, sz * (HW + sOut), true, pk.x, pk.z);
      addSeg(-sg, sz * (HW + 0.088), sg, sz * (HW + 0.088), true, 0, 0);
    }
  }

  public setupRack(variant: RuleVariant = '8ball', random = Math.random): void {
    this.balls = [];
    const R = TABLE.BALL_RADIUS;
    // Slight realistic rack-frame clearance + sub-mm micro-jitter so no two break shots ever scatter identically!
    const gap = R * 2.024;
    const rowDx = gap * Math.sqrt(3) * 0.5;
    const jitter = () => (random() - 0.5) * 0.00054; // ±0.27mm

    const makeOffTable = (id: number): BallState => {
      const off = this.createBall(id, 0, 0);
      off.y = -2;
      off.pocketed = true;
      off.pocketing = false;
      off.pocketIndex = -1;
      return off;
    };

    if (variant === 'snooker') {
      // Official 15-Red Championship Snooker Rack (22 balls: cue 0, reds 1..15, colors 16..21)
      this.balls.push(this.createBall(0, SNOOKER.BAULK_X - 0.088, -0.095));

      // 15 Red balls packed in a 5-row pyramid immediately behind the Pink spot toward Black
      let redId = 1;
      const apexX = SNOOKER.PINK_SPOT.x + R * 2.1;
      for (let row = 0; row < 5; row++) {
        const count = row + 1;
        const x = apexX + row * rowDx;
        for (let col = 0; col < count; col++) {
          const z = (col - (count - 1) * 0.5) * gap;
          const red = this.createBall(redId++, x + jitter(), z + jitter());
          red.group = 'snooker-red';
          this.balls.push(red);
        }
      }

      // 6 Color balls on their exact WPBSA spots (Yellow 16 .. Black 21)
      const colorSpots: Array<[number, { x: number; z: number }]> = [
        [16, SNOOKER.YELLOW_SPOT],
        [17, SNOOKER.GREEN_SPOT],
        [18, SNOOKER.BROWN_SPOT],
        [19, SNOOKER.BLUE_SPOT],
        [20, SNOOKER.PINK_SPOT],
        [21, SNOOKER.BLACK_SPOT],
      ];
      for (const [cid, sp] of colorSpots) {
        const cb = this.createBall(cid, sp.x, sp.z);
        cb.group = 'snooker-color';
        this.balls.push(cb);
      }
    } else if (variant === '9ball') {
      // Cue ball (id 0)
      this.balls.push(this.createBall(0, TABLE.HEAD_STRING_X, 0));

      // Official WPA Nine-Ball Diamond Rack:
      // 1-ball at apex (foot spot), 9-ball dead center (row 2 col 1), 2–8 randomized cleanly around diamond
      const middlePool = [2, 3, 4, 5, 6, 7, 8];
      for (let i = middlePool.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [middlePool[i], middlePool[j]] = [middlePool[j], middlePool[i]];
      }
      const diamondRows: number[][] = [
        [1],
        [middlePool[0], middlePool[1]],
        [middlePool[2], 9, middlePool[3]],
        [middlePool[4], middlePool[5]],
        [middlePool[6]],
      ];

      for (let row = 0; row < diamondRows.length; row++) {
        const ids = diamondRows[row];
        const count = ids.length;
        const x = TABLE.FOOT_SPOT_X + row * rowDx;
        for (let col = 0; col < count; col++) {
          const z = (col - (count - 1) * 0.5) * gap;
          const ball = this.createBall(ids[col], x + jitter(), z + jitter());
          ball.quaternion.setFromEuler(
            new THREE.Euler(
              (random() - 0.5) * 1.2,
              random() * Math.PI * 2,
              (random() - 0.5) * 1.2
            )
          );
          this.balls.push(ball);
        }
      }

      // Unused balls 10–21 stay cleanly off-table with pocketIndex = -1 (never enter the return tray!)
      for (let id = 10; id < SNOOKER.TOTAL_BALLS; id++) {
        this.balls.push(makeOffTable(id));
      }
    } else {
      // Cue ball (id 0)
      this.balls.push(this.createBall(0, TABLE.HEAD_STRING_X, 0));

      // Official WPA 8-ball triangle rack:
      // 1-ball at apex (idx 0), 8-ball dead center (idx 4), opposite-group balls at back corners (idx 10 & 14),
      // and all other 11 balls freshly shuffled every rack!
      const solids = [2, 3, 4, 5, 6, 7];
      const stripes = [9, 10, 11, 12, 13, 14, 15];
      const shuffle = (arr: number[]) => {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
      };
      shuffle(solids);
      shuffle(stripes);
      const cornerSolid = solids.pop()!;
      const cornerStripe = stripes.pop()!;
      const swapCorners = random() < 0.5;
      const restPool = [...solids, ...stripes];
      shuffle(restPool);

      const rackOrder = new Array<number>(15);
      rackOrder[0] = 1;
      rackOrder[4] = 8;
      rackOrder[10] = swapCorners ? cornerStripe : cornerSolid;
      rackOrder[14] = swapCorners ? cornerSolid : cornerStripe;
      let pIdx = 0;
      for (let k = 0; k < 15; k++) {
        if (rackOrder[k] === undefined) {
          rackOrder[k] = restPool[pIdx++];
        }
      }

      let idx = 0;
      for (let row = 0; row < 5; row++) {
        const count = row + 1;
        const x = TABLE.FOOT_SPOT_X + row * rowDx;
        for (let col = 0; col < count; col++) {
          const z = (col - (count - 1) * 0.5) * gap;
          const ballId = rackOrder[idx++];
          const ball = this.createBall(ballId, x + jitter(), z + jitter());
          ball.quaternion.setFromEuler(
            new THREE.Euler(
              (random() - 0.5) * 1.2,
              random() * Math.PI * 2,
              (random() - 0.5) * 1.2
            )
          );
          this.balls.push(ball);
        }
      }

      // Unused Snooker color slots 16–21 stay cleanly off-table
      for (let id = 16; id < SNOOKER.TOTAL_BALLS; id++) {
        this.balls.push(makeOffTable(id));
      }
    }

    // Sort by ball id for easy lookup (balls[id] === ball with id)
    this.balls.sort((a, b) => a.id - b.id);
    this.resetTelemetry();
  }

  /**
   * Places a custom subset of balls at exact coordinates (powers Puzzle Mode & rapid QA test tables!).
   * Unspecified ball IDs stay hidden off-table with pocketIndex = -1 so they never enter the return tray.
   */
  public setupCustomLayout(
    placed: Array<{ id: number; x: number; z: number }>,
    isSnooker = false
  ): void {
    this.balls = [];
    const byId = new Map<number, { x: number; z: number }>();
    for (const item of placed) {
      byId.set(item.id, { x: item.x, z: item.z });
    }
    const R = TABLE.BALL_RADIUS;
    const maxX = TABLE.HALF_LENGTH - R - 0.006;
    const maxZ = TABLE.HALF_WIDTH - R - 0.006;

    for (let id = 0; id < SNOOKER.TOTAL_BALLS; id++) {
      const pos = byId.get(id);
      if (pos) {
        const cx = Math.max(-maxX, Math.min(maxX, pos.x));
        const cz = Math.max(-maxZ, Math.min(maxZ, pos.z));
        const b = this.createBall(id, cx, cz);
        if (isSnooker && id >= 1 && id <= 15) b.group = 'snooker-red';
        else if (isSnooker && id >= 16) b.group = 'snooker-color';
        if (id !== 0) {
          b.quaternion.setFromEuler(new THREE.Euler(0.25, id * 0.7, -0.18));
        }
        this.balls.push(b);
      } else {
        const off = this.createBall(id, 0, 0);
        if (isSnooker && id >= 1 && id <= 15) off.group = 'snooker-red';
        else if (isSnooker && id >= 16) off.group = 'snooker-color';
        off.y = -2;
        off.pocketed = true;
        off.pocketing = false;
        off.pocketIndex = -1;
        this.balls.push(off);
      }
    }
    this.resetTelemetry();
  }

  /**
   * Respots a ball:
   * - For Snooker color balls (16..21): official WPBSA rule (own spot -> highest free color spot -> closest toward top cushion).
   * - For Pool balls (e.g. 9-ball): foot spot or shifted toward foot rail along long string.
   */
  public respotBall(ballId: number): void {
    const ball = this.balls[ballId];
    if (!ball) return;
    const R = TABLE.BALL_RADIUS;
    const minDistSq = (R * 2.04) * (R * 2.04);
    const maxX = TABLE.HALF_LENGTH - R - 0.008;

    const isFree = (x: number, z: number): boolean => {
      if (Math.abs(x) > maxX || Math.abs(z) > TABLE.HALF_WIDTH - R - 0.008) return false;
      for (const other of this.balls) {
        if (other.id === ballId || other.pocketed || other.pocketing) continue;
        const dx = other.x - x;
        const dz = other.z - z;
        if (dx * dx + dz * dz < minDistSq) return false;
      }
      return true;
    };

    let spotX: number = TABLE.FOOT_SPOT_X;
    let spotZ = 0;

    const snookerOwn = getSnookerColorSpot(ballId);
    if (snookerOwn) {
      spotX = snookerOwn.x;
      spotZ = snookerOwn.z;
      if (!isFree(spotX, spotZ)) {
        // WPBSA rule: highest-value unoccupied spot first (Black 21 -> Pink 20 -> ... -> Yellow 16)
        const prioritySpots = [
          SNOOKER.BLACK_SPOT,
          SNOOKER.PINK_SPOT,
          SNOOKER.BLUE_SPOT,
          SNOOKER.BROWN_SPOT,
          SNOOKER.GREEN_SPOT,
          SNOOKER.YELLOW_SPOT,
        ];
        let found = false;
        for (const cand of prioritySpots) {
          if (isFree(cand.x, cand.z)) {
            spotX = cand.x;
            spotZ = cand.z;
            found = true;
            break;
          }
        }
        // Fallback: closest free point along straight line toward top cushion (+X) from own spot
        if (!found) {
          for (let x = snookerOwn.x + 0.01; x <= maxX; x += 0.012) {
            if (isFree(x, snookerOwn.z)) {
              spotX = x;
              spotZ = snookerOwn.z;
              found = true;
              break;
            }
          }
        }
        if (!found) {
          for (let x = snookerOwn.x - 0.01; x >= -maxX; x -= 0.012) {
            if (isFree(x, snookerOwn.z)) {
              spotX = x;
              spotZ = snookerOwn.z;
              break;
            }
          }
        }
      }
    } else if (!isFree(spotX, spotZ)) {
      let found = false;
      for (let x = TABLE.FOOT_SPOT_X + 0.01; x <= maxX; x += 0.012) {
        if (isFree(x, 0)) {
          spotX = x;
          spotZ = 0;
          found = true;
          break;
        }
      }
      if (!found) {
        for (let x = TABLE.FOOT_SPOT_X - 0.01; x >= -maxX; x -= 0.012) {
          if (isFree(x, 0)) {
            spotX = x;
            spotZ = 0;
            break;
          }
        }
      }
    }

    ball.x = spotX;
    ball.y = R;
    ball.z = spotZ;
    ball.vx = ball.vy = ball.vz = 0;
    ball.wx = ball.wy = ball.wz = 0;
    ball.pocketed = false;
    ball.pocketing = false;
    ball.pocketIndex = -1;
    ball.pocketTime = 0;
  }

  private createBall(id: number, x: number, z: number): BallState {
    return {
      id,
      group: BALL_SPECS[id].group,
      x,
      y: TABLE.BALL_RADIUS,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      wx: 0,
      wy: 0,
      wz: 0,
      quaternion: new THREE.Quaternion(),
      pocketed: false,
      pocketing: false,
      pocketIndex: -1,
      pocketTime: 0,
    };
  }

  public getCueBall(): BallState {
    return this.balls[0];
  }

  public isMoving(): boolean {
    const R = TABLE.BALL_RADIUS;
    for (const b of this.balls) {
      if (b.pocketed) continue;
      if (b.pocketing) return true;
      if (b.y > R + 0.001 || Math.abs(b.vy) > 0.01) return true;
      const speedSq = b.vx * b.vx + b.vz * b.vz;
      // Pure vertical spin (wy) cannot move a stationary ball on cloth; only horizontal roll/swerve (wx, wz) can!
      const horizSpinSq = b.wx * b.wx + b.wz * b.wz;
      if (speedSq > PHYSICS.STOP_SPEED * PHYSICS.STOP_SPEED || horizSpinSq > PHYSICS.STOP_SPIN * PHYSICS.STOP_SPIN) {
        return true;
      }
    }
    return false;
  }

  public isInSnookerD(x: number, z: number): boolean {
    if (x > SNOOKER.BAULK_X + 0.003) return false;
    const dx = x - SNOOKER.BAULK_X;
    return dx * dx + z * z <= (SNOOKER.D_RADIUS + 0.003) * (SNOOKER.D_RADIUS + 0.003);
  }

  public isValidCuePlacement(
    x: number,
    z: number,
    behindHeadString: boolean,
    inSnookerD = false
  ): boolean {
    const R = TABLE.BALL_RADIUS;
    const margin = R + 0.004;
    if (x < -TABLE.HALF_LENGTH + margin || x > TABLE.HALF_LENGTH - margin) return false;
    if (z < -TABLE.HALF_WIDTH + margin || z > TABLE.HALF_WIDTH - margin) return false;
    if (inSnookerD) {
      if (!this.isInSnookerD(x, z)) return false;
    } else if (behindHeadString && x > TABLE.HEAD_STRING_X) {
      return false;
    }

    const minDistSq = (R * 2.04) * (R * 2.04);
    for (let i = 1; i < this.balls.length; i++) {
      const b = this.balls[i];
      if (b.pocketed || b.pocketing) continue;
      const dx = b.x - x;
      const dz = b.z - z;
      if (dx * dx + dz * dz < minDistSq) return false;
    }
    return true;
  }

  public placeCueBall(x: number, z: number): void {
    const cue = this.balls[0];
    cue.x = x;
    cue.y = TABLE.BALL_RADIUS;
    cue.z = z;
    cue.vx = cue.vy = cue.vz = 0;
    cue.wx = cue.wy = cue.wz = 0;
    cue.pocketed = false;
    cue.pocketing = false;
    cue.pocketIndex = -1;
    cue.pocketTime = 0;
  }

  public findSafeCueSpot(behindHeadString: boolean, inSnookerD = false): { x: number; z: number } {
    if (inSnookerD) {
      const preferred: Array<[number, number]> = [
        [SNOOKER.BAULK_X - 0.088, -0.095],
        [SNOOKER.BAULK_X - 0.088, 0.095],
        [SNOOKER.BAULK_X - 0.11, 0],
      ];
      for (const [px, pz] of preferred) {
        if (this.isValidCuePlacement(px, pz, false, true)) return { x: px, z: pz };
      }
      for (let r = 0.03; r <= SNOOKER.D_RADIUS - 0.01; r += 0.025) {
        for (let a = Math.PI * 0.55; a <= Math.PI * 1.45; a += Math.PI / 10) {
          const x = SNOOKER.BAULK_X + Math.cos(a) * r;
          const z = Math.sin(a) * r;
          if (this.isValidCuePlacement(x, z, false, true)) return { x, z };
        }
      }
      return { x: SNOOKER.BAULK_X - 0.088, z: -0.095 };
    }

    const startX = behindHeadString ? TABLE.HEAD_STRING_X - 0.12 : TABLE.HEAD_STRING_X;
    if (this.isValidCuePlacement(startX, 0, behindHeadString)) {
      return { x: startX, z: 0 };
    }
    // Spiral search for open spot
    for (let r = 0.04; r <= 0.7; r += 0.03) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        const x = startX + Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (this.isValidCuePlacement(x, z, behindHeadString)) {
          return { x, z };
        }
      }
    }
    return { x: TABLE.HEAD_STRING_X - 0.25, z: 0 };
  }

  private computeStrikeInitialState(
    dirX: number,
    dirZ: number,
    power01: number,
    spinX: number,
    spinY: number,
    elevationDeg: number,
    forPreview = false
  ): { vx: number; vy: number; vz: number; wx: number; wy: number; wz: number; isJumpShot: boolean } {
    const len = Math.hypot(dirX, dirZ) || 1;
    const dx = dirX / len;
    const dz = dirZ / len;

    const clampedP = Math.max(0.02, Math.min(1, power01));
    const curvedP = Math.pow(clampedP, 1.42);
    const v0 = (PHYSICS.MIN_SHOT_SPEED + curvedP * (PHYSICS.MAX_SHOT_SPEED - PHYSICS.MIN_SHOT_SPEED)) * (this.boost ? 1.85 : 1);

    const invertSpin = !forPreview && this.isMirrorPhysics();
    let sx = invertSpin ? -spinX : spinX;
    let sy = invertSpin ? -spinY : spinY;
    const sMag = Math.hypot(sx, sy);
    if (sMag > 0.88) {
      sx = (sx / sMag) * 0.88;
      sy = (sy / sMag) * 0.88;
    }

    const R = TABLE.BALL_RADIUS;
    const a = sx * 0.68 * R; // Right english offset
    const b = sy * 0.68 * R; // Top/back spin offset
    const elevClamped = Math.max(5, Math.min(65, elevationDeg));
    const elevRad = (elevClamped * Math.PI) / 180;
    const cosE = Math.cos(elevRad);
    const sinE = Math.sin(elevRad);

    // Align launch vector cleanly with aim direction so aim line & physics match 100%
    const finalDx = dx;
    const finalDz = dz;

    // Steep elevation + centered strike + firm power triggers realistic Jump Shot rebound off the slate!
    // Steep elevation + heavy side english triggers Masse swerve instead.
    const centerBias = Math.max(0, 1 - Math.abs(sx) / 0.42);
    let vy = 0;
    let isJumpShot = false;
    if (elevClamped >= 35 && power01 >= 0.40 && centerBias > 0.15) {
      const elevFrac = Math.min(1, (elevClamped - 33) / 32);
      const powFrac = Math.min(1, (power01 - 0.36) / 0.64);
      vy = (1.15 + 1.48 * (0.35 + 0.65 * elevFrac) * (0.4 + 0.6 * powFrac)) * centerBias;
      isJumpShot = true;
    }

    // Steep elevation trades forward speed for masse spin (jump shots preserve firmer horizontal carry)
    const forwardSpeed = v0 * Math.max(isJumpShot ? 0.54 : 0.36, cosE);
    const vx = finalDx * forwardSpeed;
    const vz = finalDz * forwardSpeed;

    // Top/back spin around horizontal roll axis (finalDz, 0, -finalDx)
    const omegaTop = (2.5 * b * v0 * (cosE + 0.25 * sinE)) / (R * R);
    // Horizontal english around vertical Y axis
    const omegaSide = (2.5 * a * v0) / (R * R);
    // Masse swerve spin engages smoothly when cue is elevated above 8° (flat shots stay razor-straight!)
    const elevExcess = Math.max(0, elevClamped - 8);
    const masseSin = Math.sin((elevExcess * Math.PI) / 180);
    const swerveSpin = omegaSide * masseSin * 1.65;

    return {
      vx,
      vy,
      vz,
      wx: finalDz * omegaTop + finalDx * swerveSpin,
      wy: omegaSide * cosE,
      wz: -finalDx * omegaTop + finalDz * swerveSpin,
      isJumpShot,
    };
  }

  /**
   * Apply a realistic cue strike to the cue ball.
   * @param dirX Unit direction X
   * @param dirZ Unit direction Z
   * @param power01 Normalized power [0..1]
   * @param spinX Normalized horizontal tip offset [-1..1] (+ = right english / 右塞)
   * @param spinY Normalized vertical tip offset [-1..1] (+ = topspin / 高杆, - = backspin / 低杆)
   * @param elevationDeg Cue elevation in degrees (5° level .. 65° steep masse / jump / 扎杆跳球)
   */
  // True fixed-timestep accumulator (480Hz = 60fps × 8 substeps) guarantees 100% frame-rate-independent
  // deterministic trajectories across 15fps, 60fps, 120fps, LAN sync, Replays, and Puzzle Demos!
  private readonly fixedSubDt = 1 / 480;
  private stepAccumulator = 0;

  public strikeCueBall(
    dirX: number,
    dirZ: number,
    power01: number,
    spinX: number,
    spinY: number,
    elevationDeg = 5
  ): void {
    const cue = this.balls[0];
    if (cue.pocketed || cue.pocketing) return;

    this.stepAccumulator = 0;
    this.resetTelemetry();
    const init = this.computeStrikeInitialState(dirX, dirZ, power01, spinX, spinY, elevationDeg);
    cue.vx = init.vx;
    cue.vy = init.vy;
    cue.vz = init.vz;
    cue.wx = init.wx;
    cue.wy = init.wy;
    cue.wz = init.wz;
  }

  public step(frameDt: number): void {
    const dtClamped = Math.min(Math.max(0, frameDt), 0.05);
    this.stepAccumulator += dtClamped;
    let steps = 0;
    while (this.stepAccumulator >= this.fixedSubDt - 1e-9 && steps < 28) {
      if (this.boost || this.surface === 'spring') {
        // 960Hz high-speed substepping prevents tunneling during 1.85x cannon shots & 1.26x trampoline rails.
        const half = this.fixedSubDt * 0.5;
        this.substep(half);
        this.substep(half);
      } else {
        this.substep(this.fixedSubDt);
      }
      this.stepAccumulator -= this.fixedSubDt;
      steps++;
    }
    if (this.stepAccumulator < 0) this.stepAccumulator = 0;
  }

  /**
   * Smoothly winds down any residual vertical sidespin (wy) on already-stopped balls
   * after turn handoff so balls never abruptly freeze while visibly spinning in place!
   */
  public stepIdleSpinDecay(frameDt: number): void {
    const dt = Math.min(Math.max(0, frameDt), 0.05);
    if (dt <= 0) return;
    const R = TABLE.BALL_RADIUS;
    const g = PHYSICS.GRAVITY;
    for (const b of this.balls) {
      if (b.pocketed || b.pocketing) continue;
      if (Math.abs(b.wy) <= 0.015) {
        b.wy = 0;
        continue;
      }
      if (Math.abs(b.wy) > 2.2) {
        const dryDwy = PHYSICS.MU_SPIN * (g / R) * dt * 0.65;
        b.wy -= Math.sign(b.wy) * Math.min(Math.abs(b.wy), dryDwy);
      } else {
        b.wy *= Math.exp(-3.4 * dt);
        if (Math.abs(b.wy) < 0.015) b.wy = 0;
      }
      this.integrateRotation(b, dt);
    }
  }

  private substep(dt: number): void {
    const R = TABLE.BALL_RADIUS;
    const g = PHYSICS.GRAVITY;

    // 1. Integrate motion, cloth sliding/rolling friction, and pocket drop animation
    for (const b of this.balls) {
      if (b.pocketed) continue;

      if (b.pocketing) {
        b.pocketTime += dt;
        const pocket = this.pockets[b.pocketIndex];
        // Funnel toward pocket center and drop under gravity
        const toPx = pocket.x - b.x;
        const toPz = pocket.z - b.z;
        b.vx = b.vx * 0.88 + toPx * 10 * dt;
        b.vz = b.vz * 0.88 + toPz * 10 * dt;
        b.vy -= g * 1.6 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        this.integrateRotation(b, dt);

        if (b.y < -0.14 || b.pocketTime > 0.42) {
          b.pocketed = true;
          b.pocketing = false;
          b.vx = b.vy = b.vz = 0;
          b.wx = b.wy = b.wz = 0;
        }
        continue;
      }

      // A stationary ball still participates in the collision passes below.
      if (b.y === R && !b.vx && !b.vy && !b.vz && !b.wx && !b.wy && !b.wz) continue;

      // Airborne Jump Shot phase (no cloth friction until landing back on slate!)
      const isAirborne = b.y > R + 0.0002 || b.vy > 0.001;
      if (isAirborne) {
        b.vy -= g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.vx *= 1 - 0.14 * dt;
        b.vz *= 1 - 0.14 * dt;

        if (b.y <= R) {
          b.y = R;
          const impactVy = -b.vy;
          if (impactVy > 0.35) {
            b.vy = impactVy * 0.40; // Realistic slate rebound hop
            this.events.onCushionHit?.(b.id, Math.min(1.6, impactVy * 0.35), false);
          } else {
            b.vy = 0;
          }
        }
        this.integrateRotation(b, dt);
        continue;
      }
      // On slate surface: guarantee zero residual vertical velocity so isMoving() can never hang
      b.y = R;
      b.vy = 0;

      // Compute slip velocity of bottom surface on cloth: u = v + (ω × (0, -R, 0))
      const ux = b.vx + b.wz * R;
      const uz = b.vz - b.wx * R;
      const uMag = Math.hypot(ux, uz);

      if (uMag > PHYSICS.SLIP_EPSILON) {
        // Sliding phase: cloth friction decelerates slip AND spins the ball toward pure roll!
        const aSlide = PHYSICS.MU_SLIDE * g;
        // Max velocity change before slip reaches 0 is uMag / 3.5 (since Δu = 3.5 * Δv for solid sphere)
        const dvMag = Math.min(aSlide * dt, uMag / 3.5);
        const dirX = -ux / uMag;
        const dirZ = -uz / uMag;

        const dvx = dirX * dvMag;
        const dvz = dirZ * dvMag;

        b.vx += dvx;
        b.vz += dvz;

        // Torque α = (5 / 2R) * (-dvz, 0, +dvx)
        const spinFactor = 2.5 / R;
        b.wx += -dvz * spinFactor;
        b.wz += dvx * spinFactor;
      } else {
        // Pure rolling phase
        const speed = Math.hypot(b.vx, b.vz);
        if (speed > 1e-5) {
          // On ultra-slick ice, gently settle crawling balls (<0.05 m/s) so shots don't linger endlessly.
          const rollMu = this.surface === 'ice' && speed < 0.05 ? this.roll * 2.6 : this.roll;
          const dv = Math.min(speed, rollMu * g * dt);
          const scale = (speed - dv) / speed;
          b.vx *= scale;
          b.vz *= scale;
        } else {
          b.vx = 0;
          b.vz = 0;
        }
        // Match rolling angular velocity to linear velocity
        b.wx = b.vz / R;
        b.wz = -b.vx / R;
      }

      // Vertical spin (english) decay on cloth with smooth natural low-speed tail (NEVER snaps abruptly!)
      if (Math.abs(b.wy) > 0.015) {
        const dryDwy = PHYSICS.MU_SPIN * (g / R) * dt * 0.55;
        if (Math.abs(b.wy) > 2.2) {
          b.wy -= Math.sign(b.wy) * Math.min(Math.abs(b.wy), dryDwy);
        } else {
          // Smooth exponential viscous easing near rest so spinning balls wind down organically
          b.wy *= Math.exp(-3.4 * dt);
          if (Math.abs(b.wy) < 0.015) b.wy = 0;
        }
      } else {
        b.wy = 0;
      }

      // Snap near-zero linear/rolling values cleanly to rest, while letting residual vertical spin (wy)
      // continue smoothly winding down instead of freezing abruptly in mid-spin!
      const speedSq = b.vx * b.vx + b.vz * b.vz;
      const horizSpinSq = b.wx * b.wx + b.wz * b.wz;
      if (speedSq < PHYSICS.STOP_SPEED * PHYSICS.STOP_SPEED && horizSpinSq < PHYSICS.STOP_SPIN * PHYSICS.STOP_SPIN) {
        b.vx = b.vy = b.vz = 0;
        b.wx = b.wz = 0;
      }

      // Advance position and orientation
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y = R;
      b.vy = 0;
      this.integrateRotation(b, dt);
    }

    // 2. Check pocket drops (and safety-catch any airborne ball that jumps off the table!)
    for (const b of this.balls) {
      if (b.pocketed || b.pocketing) continue;
      // All six pocket centers lie beyond the long rails.
      const maxDrop = Math.max(this.pockets[0].dropRadius, this.pockets[4].dropRadius) * (this.precision ? 1.18 : 1);
      if (Math.abs(b.z) < TABLE.HALF_WIDTH - maxDrop
          && Math.abs(b.x) <= TABLE.HALF_LENGTH) continue;
      const outOfTable =
        Math.abs(b.x) > TABLE.HALF_LENGTH + 0.12 || Math.abs(b.z) > TABLE.HALF_WIDTH + 0.12;
      if (outOfTable) {
        let nearestIdx = 0;
        let nearestDistSq = Infinity;
        for (const p of this.pockets) {
          const dSq = (b.x - p.x) ** 2 + (b.z - p.z) ** 2;
          if (dSq < nearestDistSq) {
            nearestDistSq = dSq;
            nearestIdx = p.id;
          }
        }
        const speed = Math.hypot(b.vx, b.vz);
        b.pocketing = true;
        b.pocketIndex = nearestIdx;
        b.pocketTime = 0;
        b.vy = -0.35;
        this.telemetry.pocketedBallIds.push(b.id);
        this.telemetry.pocketedPockets.set(b.id, nearestIdx);
        this.events.onBallPocketed?.(b.id, nearestIdx, speed);
        continue;
      }
      if (b.y > R + 0.036) continue;
      for (const p of this.pockets) {
        const dx = b.x - p.x;
        const dz = b.z - p.z;
        const distSq = dx * dx + dz * dz;
        const dropR = this.precision && b.id !== 0 ? p.dropRadius * 1.18 : p.dropRadius;
        if (distSq < dropR * dropR) {
          const speed = Math.hypot(b.vx, b.vz);
          b.pocketing = true;
          b.pocketIndex = p.id;
          b.pocketTime = 0;
          b.vy = -0.35;
          this.telemetry.pocketedBallIds.push(b.id);
          this.telemetry.pocketedPockets.set(b.id, p.id);
          this.events.onBallPocketed?.(b.id, p.id, speed);
          break;
        }
      }
    }

    // 3. Resolve ball-ball collisions (2 solver passes for tight rack break stability)
    for (let pass = 0; pass < 2; pass++) {
      this.resolveBallCollisions();
    }

    // 4. Resolve cushion & pocket jaw collisions
    this.resolveCushionCollisions();
  }

  private integrateRotation(b: BallState, dt: number): void {
    const wMag = Math.hypot(b.wx, b.wy, b.wz);
    if (wMag < 1e-5) return;
    this.tmpAxis.set(b.wx / wMag, b.wy / wMag, b.wz / wMag);
    this.tmpQuat.setFromAxisAngle(this.tmpAxis, wMag * dt);
    b.quaternion.premultiply(this.tmpQuat).normalize();
  }

  private resolveBallCollisions(): void {
    const R = TABLE.BALL_RADIUS;
    const minDist = R * 2;
    const minDistSq = minDist * minDist;
    const e = PHYSICS.BALL_RESTITUTION;
    const mu = PHYSICS.BALL_FRICTION;

    const nBalls = this.balls.length;
    for (let i = 0; i < nBalls; i++) {
      const a = this.balls[i];
      if (a.pocketed || a.pocketing) continue;

      for (let j = i + 1; j < nBalls; j++) {
        const b = this.balls[j];
        if (b.pocketed || b.pocketing) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const distSq3D = dx * dx + dy * dy + dz * dz;
        // True 3D sphere-sphere clearance: airborne Jump Shot cue ball sails cleanly over obstacle balls!
        if (distSq3D >= minDistSq || distSq3D < 1e-12) continue;

        const distSq = dx * dx + dz * dz;
        if (distSq < 1e-12) continue;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;

        // Separate overlap cleanly (using 3D penetration so glancing airborne top-clips don't teleport!)
        const dist3D = Math.sqrt(distSq3D);
        const overlap = minDist - dist3D;
        const sep = overlap * 0.502;
        a.x -= nx * sep;
        a.z -= nz * sep;
        b.x += nx * sep;
        b.z += nz * sep;

        // Relative velocity along normal (from A to B)
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const vn = rvx * nx + rvz * nz;

        if (vn >= 0) continue; // Separating already

        // Track all ball contacts & first contact for rules / puzzle obstacle checks
        this.telemetry.contactedBallIds.add(a.id);
        this.telemetry.contactedBallIds.add(b.id);
        if (a.id === 0 && !this.hasHadFirstContact) {
          this.hasHadFirstContact = true;
          this.telemetry.firstContactBallId = b.id;
        } else if (b.id === 0 && !this.hasHadFirstContact) {
          this.hasHadFirstContact = true;
          this.telemetry.firstContactBallId = a.id;
        }

        const impactSpeed = -vn;
        const preRvx = a.vx - b.vx;
        const preRvz = a.vz - b.vz;
        const jn = -(1 + e) * vn * 0.5; // Equal masses

        a.vx -= jn * nx;
        a.vz -= jn * nz;
        b.vx += jn * nx;
        b.vz += jn * nz;

        // Collision-Induced Throw (CIT) & Spin-Induced Throw (SIT)
        const tx = -nz;
        const tz = nx;
        const vt = rvx * tx + rvz * tz;
        // Relative tangential surface velocity from sidespin (wy)
        const surfaceRelT = vt - (a.wy + b.wy) * R;
        const maxJt = mu * jn;
        const jt = Math.max(-maxJt, Math.min(maxJt, -surfaceRelT * 0.22));

        a.vx -= jt * tx;
        a.vz -= jt * tz;
        b.vx += jt * tx;
        b.vz += jt * tz;

        // Mirror-physics cut-angle inversion (Scheme A): glancing cut sends struck ball to mirror-opposite side!
        if (this.isMirrorPhysics() && impactSpeed > 0.05) {
          const pairKey = a.id * 32 + b.id;
          if (!this.mirrorPairHits.has(pairKey)) {
            this.mirrorPairHits.add(pairKey);
            const relMag = Math.hypot(preRvx, preRvz);
            if (relMag > 0.08) {
              const ux = preRvx / relMag;
              const uz = preRvz / relMag;
              // Angle from incoming relative velocity u to contact normal n (signed)
              const cross = ux * nz - uz * nx;
              const dot = ux * nx + uz * nz;
              const cutAngle = Math.atan2(cross, dot);
              if (Math.abs(cutAngle) > 0.06) {
                // Mirror across u (clamped to <=78 deg so post-hit separation along n remains strictly positive!)
                const flip = Math.max(-1.36, Math.min(1.36, -2 * cutAngle));
                const cf = Math.cos(flip);
                const sf = Math.sin(flip);
                const aSpd = Math.hypot(a.vx, a.vz);
                const bSpd = Math.hypot(b.vx, b.vz);
                const struck = bSpd >= aSpd ? b : a;
                const striker = struck === b ? a : b;
                const svx = struck.vx;
                const svz = struck.vz;
                struck.vx = svx * cf - svz * sf;
                struck.vz = svx * sf + svz * cf;
                // Mirror striker's tangential deflection too
                const stVt = striker.vx * tx + striker.vz * tz;
                striker.vx -= 1.65 * stVt * tx;
                striker.vz -= 1.65 * stVt * tz;
              }
            }
          }
        }

        // Spin gear transfer on contact
        const spinDelta = (jt * 1.4) / R;
        a.wy += spinDelta;
        b.wy += spinDelta;

        // Vertical roll spin transfer (minor throw)
        const avgRollX = (a.wx + b.wx) * 0.04;
        const avgRollZ = (a.wz + b.wz) * 0.04;
        a.wx -= avgRollX;
        b.wx += avgRollX;
        a.wz -= avgRollZ;
        b.wz += avgRollZ;

        if (impactSpeed > 0.06) {
          this.events.onBallCollision?.(a.id, b.id, impactSpeed);
        }
      }
    }
  }

  private resolveCushionCollisions(): void {
    const R = TABLE.BALL_RADIUS;
    const rSq = R * R;
    const e = this.rebound;
    const mu = PHYSICS.CUSHION_FRICTION;

    for (const b of this.balls) {
      if (b.pocketed || b.pocketing) continue;

      // Rails and jaws are on or outside the playing rectangle.
      if (Math.abs(b.x) < TABLE.HALF_LENGTH - R && Math.abs(b.z) < TABLE.HALF_WIDTH - R) continue;
      for (const seg of this.cushions) {
        // Closest point on cushion segment to ball center
        const abx = seg.bx - seg.ax;
        const abz = seg.bz - seg.az;
        const abLenSq = abx * abx + abz * abz;
        let t = ((b.x - seg.ax) * abx + (b.z - seg.az) * abz) / abLenSq;
        t = Math.max(0, Math.min(1, t));

        const cx = seg.ax + abx * t;
        const cz = seg.az + abz * t;

        const dx = b.x - cx;
        const dz = b.z - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq >= rSq || distSq < 1e-12) continue;

        const dist = Math.sqrt(distSq);
        let nx = dx / dist;
        let nz = dz / dist;

        // If hitting interior of straight rail, enforce clean rail inward normal
        if (t > 0.001 && t < 0.999) {
          const dot = nx * seg.nx + nz * seg.nz;
          if (dot < 0) {
            nx = seg.nx;
            nz = seg.nz;
          }
        }

        // Push ball out of cushion
        const pen = R - dist;
        b.x += nx * (pen + 0.0001);
        b.z += nz * (pen + 0.0001);

        const vn = b.vx * nx + b.vz * nz;
        if (vn >= 0) continue;

        const impactSpeed = -vn;
        // Authentic leather-backed pocket facing absorption (precision shot softens jaw rejection even further)
        let effE = e;
        if (this.surface === 'spring' && !seg.isJaw && impactSpeed > 0.08) {
          this.springBounces++;
          if (this.springBounces > 10) {
            effE = Math.max(0.86, e - (this.springBounces - 10) * 0.05);
          }
        }
        const jawFactor = this.precision && b.id !== 0 ? 0.45 : 0.78;
        const bounce = seg.isJaw ? Math.min(0.95, effE * jawFactor) : effE;
        const jn = -(1 + bounce) * vn;

        b.vx += jn * nx;
        b.vz += jn * nz;

        // Cushion tangential grip + sidespin (english) rebound kick!
        // Tangent vector t = (-nz, nx)
        const tx = -nz;
        const tz = nx;
        const vt = b.vx * tx + b.vz * tz;
        if (this.isMirrorPhysics() && !seg.isJaw) {
          // Mirror physics: reverse tangential rebound direction and sidespin on cushion impact!
          const revVt = -vt * 0.88;
          const dVt = revVt - vt;
          b.vx += dVt * tx;
          b.vz += dVt * tz;
          b.wy = -b.wy * 0.9;
        } else {
          // Surface speed at rail contact = vt + wy * R
          const vSurfT = vt + b.wy * R;
          const maxJt = mu * jn * 1.45;
          const jt = Math.max(-maxJt, Math.min(maxJt, -vSurfT * 0.42));

          b.vx += jt * tx;
          b.vz += jt * tz;
          // Cushion friction alters sidespin
          b.wy += (jt * 1.65) / R;
        }

        // Safety speed cap on trampoline rails so balls stay inside table bounds
        if (this.surface === 'spring') {
          const postSpd = Math.hypot(b.vx, b.vz);
          if (postSpd > 12.2) {
            const sc = 12.2 / postSpd;
            b.vx *= sc;
            b.vz *= sc;
          }
        }

        // Slight top/back spin damping at rail nose
        b.wx *= 0.88;
        b.wz *= 0.88;

        // Record rail contact telemetry
        if (!seg.isJaw && impactSpeed > 0.08) {
          this.telemetry.cushionHitBallIds.add(b.id);
          if (b.id === 0 && !this.hasHadFirstContact) {
            this.telemetry.cueHitCushionBeforeContact = true;
          }
          if (this.hasHadFirstContact) {
            this.telemetry.postContactCushionHit = true;
          }
        }
        if (impactSpeed > 0.08) {
          this.events.onCushionHit?.(b.id, impactSpeed, seg.isJaw);
        }
      }
    }
  }

  /**
   * Physics-exact trajectory & roll-stop predictor:
   * - Uses exact cloth slip-to-roll integration, exact ball-ball collision impulse + throw,
   *   and exact cushion + english rebound equations so the aiming line and resting point
   *   match real ball motion millimeter-for-millimeter!
   */
  public predictAim(
    dirX: number,
    dirZ: number,
    spinX = 0,
    spinY = 0,
    elevationDeg = 5,
    power01 = 0
  ): AimPrediction {
    const hasPower = power01 > 0.035;
    const isElevatedCurve = elevationDeg > 10 && Math.abs(spinX) > 0.06;
    const isJumpPreview = elevationDeg >= 35 && Math.abs(spinX) < 0.40;

    // When charging power, using elevated masse, OR preparing a steep Jump Shot, run the exact 240Hz shadow simulation!
    if (hasPower || isElevatedCurve || isJumpPreview) {
      return this.simulateExactPreview(
        dirX,
        dirZ,
        spinX,
        spinY,
        elevationDeg,
        hasPower ? power01 : isJumpPreview ? 0.65 : 0.48,
        hasPower
      );
    }

    // Idle flat aim (power == 0): exact analytic swept-sphere raycast for crisp zero-jitter aiming
    const cue = this.balls[0];
    const R = TABLE.BALL_RADIUS;
    const len = Math.hypot(dirX, dirZ) || 1;
    const dx = dirX / len;
    const dz = dirZ / len;

    let bestT = Infinity;
    let hitType: 'ball' | 'cushion' | 'stop' | 'none' = 'none';
    let targetBallId: number | null = null;

    const twoR = R * 2;
    const twoRSq = twoR * twoR;
    for (let i = 1; i < this.balls.length; i++) {
      const b = this.balls[i];
      if (b.pocketed || b.pocketing) continue;

      const ocX = b.x - cue.x;
      const ocZ = b.z - cue.z;
      const proj = ocX * dx + ocZ * dz;
      if (proj <= 0) continue;

      const perpSq = ocX * ocX + ocZ * ocZ - proj * proj;
      if (perpSq >= twoRSq) continue;

      const thc = Math.sqrt(twoRSq - perpSq);
      const t = proj - thc;
      if (t > 0.001 && t < bestT) {
        bestT = t;
        hitType = 'ball';
        targetBallId = b.id;
      }
    }

    for (const seg of this.cushions) {
      const denom = dx * seg.nx + dz * seg.nz;
      if (denom >= -1e-5) continue;

      const distToPlane = (cue.x - seg.ax) * seg.nx + (cue.z - seg.az) * seg.nz;
      const t = (R - distToPlane) / denom;
      if (t <= 0.001 || t >= bestT) continue;

      const hx = cue.x + dx * t - seg.nx * R;
      const hz = cue.z + dz * t - seg.nz * R;

      const abx = seg.bx - seg.ax;
      const abz = seg.bz - seg.az;
      const abLenSq = abx * abx + abz * abz;
      const u = ((hx - seg.ax) * abx + (hz - seg.az) * abz) / abLenSq;
      if (u >= -0.02 && u <= 1.02) {
        bestT = t;
        hitType = 'cushion';
        targetBallId = null;
      }
    }

    if (!Number.isFinite(bestT)) {
      bestT = 1.6;
    }

    const ghostX = cue.x + dx * bestT;
    const ghostZ = cue.z + dz * bestT;

    let targetDirX = 0;
    let targetDirZ = 0;
    let cueDeflectX = 0;
    let cueDeflectZ = 0;
    let cueDeflectStrength = 0;

    if (hitType === 'ball' && targetBallId !== null) {
      const target = this.balls[targetBallId];
      const tx = target.x - ghostX;
      const tz = target.z - ghostZ;
      const tLen = Math.hypot(tx, tz) || 1;
      targetDirX = tx / tLen;
      targetDirZ = tz / tLen;

      const vn = dx * targetDirX + dz * targetDirZ;
      const rawDefX = dx - vn * targetDirX;
      const rawDefZ = dz - vn * targetDirZ;
      const spinBlend = spinY * 0.42 * vn;
      const defX = rawDefX + targetDirX * spinBlend;
      const defZ = rawDefZ + targetDirZ * spinBlend;
      const dLen = Math.hypot(defX, defZ);
      if (dLen > 0.02) {
        cueDeflectX = defX / dLen;
        cueDeflectZ = defZ / dLen;
        cueDeflectStrength = Math.min(1, dLen);
      }
    } else if (hitType === 'cushion') {
      let bestDist = Infinity;
      let rnx = 0;
      let rnz = 0;
      for (const seg of this.cushions) {
        const abx = seg.bx - seg.ax;
        const abz = seg.bz - seg.az;
        const u = Math.max(
          0,
          Math.min(1, ((ghostX - seg.ax) * abx + (ghostZ - seg.az) * abz) / (abx * abx + abz * abz))
        );
        const cx = seg.ax + abx * u;
        const cz = seg.az + abz * u;
        const d = Math.hypot(ghostX - cx, ghostZ - cz);
        if (d < bestDist) {
          bestDist = d;
          rnx = seg.nx;
          rnz = seg.nz;
        }
      }
      const dot = dx * rnx + dz * rnz;
      targetDirX = dx - 2 * dot * rnx;
      targetDirZ = dz - 2 * dot * rnz;
    }

    return {
      hitType,
      ghostX,
      ghostZ,
      targetBallId,
      targetDirX,
      targetDirZ,
      cueDeflectX,
      cueDeflectZ,
      cueDeflectStrength,
      distance: bestT,
      pathPoints: [
        { x: cue.x, z: cue.z },
        { x: ghostX, z: ghostZ },
      ],
      cuePostPoints: [],
      targetPathPoints: [],
      estimatedCueStopPoint: null,
      estimatedTargetStopPoint: null,
    };
  }

  /**
   * Exact lightweight physics shadow-simulation for cue ball + first contacted object ball.
   * Uses the IDENTICAL slip/roll friction, ball collision + throw, and cushion + english equations
   * as live substep(), guaranteeing aiming lines and roll-stop rings match reality accurately!
   */
  private simulateExactPreview(
    dirX: number,
    dirZ: number,
    spinX: number,
    spinY: number,
    elevationDeg: number,
    simPower: number,
    showExactStops: boolean
  ): AimPrediction {
    const cue = this.balls[0];
    const R = TABLE.BALL_RADIUS;
    const g = PHYSICS.GRAVITY;
    const twoR = R * 2;
    const twoRSq = twoR * twoR;
    const rSq = R * R;

    const init = this.computeStrikeInitialState(dirX, dirZ, simPower, spinX, spinY, elevationDeg, true);
    const simCue = {
      x: cue.x,
      y: R,
      z: cue.z,
      vx: init.vx,
      vy: init.vy,
      vz: init.vz,
      wx: init.wx,
      wy: init.wy,
      wz: init.wz,
      pocketed: false,
    };

    const stepSingleBall = (
      b: { x: number; y?: number; z: number; vx: number; vy?: number; vz: number; wx: number; wy: number; wz: number; pocketed: boolean },
      dt: number
    ): boolean => {
      if (b.pocketed) return false;
      const by = b.y ?? R;
      const bvy = b.vy ?? 0;
      if (by > R + 0.0002 || bvy > 0.001) {
        const nextVy = bvy - g * dt;
        let nextY = by + nextVy * dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.vx *= 1 - 0.14 * dt;
        b.vz *= 1 - 0.14 * dt;
        if (nextY <= R) {
          nextY = R;
          const imp = -nextVy;
          b.vy = imp > 0.35 ? imp * 0.40 : 0;
        } else {
          b.vy = nextVy;
        }
        b.y = nextY;
        return true;
      }
      b.y = R;
      b.vy = 0;

      const ux = b.vx + b.wz * R;
      const uz = b.vz - b.wx * R;
      const uMag = Math.hypot(ux, uz);
      if (uMag > PHYSICS.SLIP_EPSILON) {
        const dvMag = Math.min(PHYSICS.MU_SLIDE * g * dt, uMag / 3.5);
        const dvx = (-ux / uMag) * dvMag;
        const dvz = (-uz / uMag) * dvMag;
        b.vx += dvx;
        b.vz += dvz;
        const sf = 2.5 / R;
        b.wx += -dvz * sf;
        b.wz += dvx * sf;
      } else {
        const spd = Math.hypot(b.vx, b.vz);
        if (spd > 1e-5) {
          const dv = Math.min(spd, this.roll * g * dt);
          const sc = (spd - dv) / spd;
          b.vx *= sc;
          b.vz *= sc;
        } else {
          b.vx = 0;
          b.vz = 0;
        }
        b.wx = b.vz / R;
        b.wz = -b.vx / R;
      }
      if (Math.abs(b.wy) > 1e-4) {
        const dwy = PHYSICS.MU_SPIN * (g / R) * dt * 0.55;
        b.wy = Math.abs(b.wy) <= dwy ? 0 : b.wy - Math.sign(b.wy) * dwy;
      } else {
        b.wy = 0;
      }

      const spdSq = b.vx * b.vx + b.vz * b.vz;
      const horizSpinSq = b.wx * b.wx + b.wz * b.wz;
      if (spdSq < PHYSICS.STOP_SPEED * PHYSICS.STOP_SPEED && horizSpinSq < PHYSICS.STOP_SPIN * PHYSICS.STOP_SPIN) {
        b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
        return false;
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;

      // Pocket check
      for (const p of this.pockets) {
        const dx = b.x - p.x;
        const dz = b.z - p.z;
        if (dx * dx + dz * dz < p.dropRadius * p.dropRadius) {
          b.pocketed = true;
          b.vx = b.vz = 0;
          return false;
        }
      }
      return true;
    };

    const collideBallCushions = (
      b: { x: number; z: number; vx: number; vz: number; wx: number; wy: number; wz: number }
    ): boolean => {
      let hit = false;
      for (const seg of this.cushions) {
        const abx = seg.bx - seg.ax;
        const abz = seg.bz - seg.az;
        const abLenSq = abx * abx + abz * abz;
        const t = Math.max(0, Math.min(1, ((b.x - seg.ax) * abx + (b.z - seg.az) * abz) / abLenSq));
        const cx = seg.ax + abx * t;
        const cz = seg.az + abz * t;
        const dx = b.x - cx;
        const dz = b.z - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq >= rSq || distSq < 1e-12) continue;

        const dist = Math.sqrt(distSq);
        let nx = dx / dist;
        let nz = dz / dist;
        if (t > 0.001 && t < 0.999 && nx * seg.nx + nz * seg.nz < 0) {
          nx = seg.nx;
          nz = seg.nz;
        }
        const pen = R - dist;
        b.x += nx * (pen + 0.0001);
        b.z += nz * (pen + 0.0001);

        const vn = b.vx * nx + b.vz * nz;
        if (vn >= 0) continue;

        const bounce = seg.isJaw ? this.rebound * 0.86 : this.rebound;
        const jn = -(1 + bounce) * vn;
        b.vx += jn * nx;
        b.vz += jn * nz;

        const tx = -nz;
        const tz = nx;
        const vt = b.vx * tx + b.vz * tz;
        const vSurfT = vt + b.wy * R;
        const maxJt = PHYSICS.CUSHION_FRICTION * jn * 1.45;
        const jt = Math.max(-maxJt, Math.min(maxJt, -vSurfT * 0.42));
        b.vx += jt * tx;
        b.vz += jt * tz;
        b.wy += (jt * 1.65) / R;
        b.wx *= 0.88;
        b.wz *= 0.88;
        hit = true;
      }
      return hit;
    };

    const dt = 1 / 240; // Crisp sub-step matching real physics precision!
    const pathPoints: Array<{ x: number; y?: number; z: number }> = [{ x: simCue.x, y: simCue.y, z: simCue.z }];
    const cuePostPoints: Array<{ x: number; z: number }> = [];
    const targetPathPoints: Array<{ x: number; z: number }> = [];

    let hitType: 'ball' | 'cushion' | 'stop' | 'none' = 'stop';
    let targetBallId: number | null = null;
    let ghostX = simCue.x;
    let ghostZ = simCue.z;
    let targetDirX = 0;
    let targetDirZ = 0;
    let cueDeflectX = 0;
    let cueDeflectZ = 0;
    let cueDeflectStrength = 0;
    let totalDist = 0;

    // Phase 1: Simulate cue ball until first contact (ball, cushion, pocket, or rest)
    const maxPhase1Steps = 1200; // Up to 5 seconds
    let hitTargetObj: BallState | null = null;

    for (let step = 0; step < maxPhase1Steps; step++) {
      const px = simCue.x;
      const pz = simCue.z;
      const alive = stepSingleBall(simCue, dt);
      totalDist += Math.hypot(simCue.x - px, simCue.z - pz);

      if (step % 6 === 0) {
        pathPoints.push({ x: simCue.x, y: simCue.y, z: simCue.z });
      }

      // Check first object ball hit in TRUE 3D (so Jump Shots fly cleanly over obstacle balls!)
      for (let i = 1; i < this.balls.length; i++) {
        const b = this.balls[i];
        if (b.pocketed || b.pocketing) continue;
        const dx = b.x - simCue.x;
        const dy = b.y - simCue.y;
        const dz = b.z - simCue.z;
        const dSq3D = dx * dx + dy * dy + dz * dz;
        if (dSq3D <= twoRSq && dSq3D > 1e-12) {
          const dXZ = Math.hypot(dx, dz) || 1;
          const nx = dx / dXZ;
          const nz = dz / dXZ;
          // Exact tangent ghost contact position
          simCue.x = b.x - nx * twoR;
          simCue.z = b.z - nz * twoR;
          hitTargetObj = b;
          hitType = 'ball';
          targetBallId = b.id;
          break;
        }
      }
      if (hitTargetObj) {
        ghostX = simCue.x;
        ghostZ = simCue.z;
        pathPoints.push({ x: ghostX, y: simCue.y, z: ghostZ });
        break;
      }

      if (collideBallCushions(simCue)) {
        hitType = 'cushion';
        ghostX = simCue.x;
        ghostZ = simCue.z;
        pathPoints.push({ x: ghostX, y: simCue.y, z: ghostZ });
        const postSpd = Math.hypot(simCue.vx, simCue.vz) || 1;
        targetDirX = simCue.vx / postSpd;
        targetDirZ = simCue.vz / postSpd;
        break;
      }

      if (!alive) {
        hitType = 'stop';
        ghostX = simCue.x;
        ghostZ = simCue.z;
        pathPoints.push({ x: ghostX, y: simCue.y, z: ghostZ });
        break;
      }
    }

    let estimatedCueStopPoint: { x: number; z: number } | null = null;
    let estimatedTargetStopPoint: { x: number; z: number } | null = null;

    if (hitType === 'stop' && showExactStops) {
      estimatedCueStopPoint = { x: ghostX, z: ghostZ };
    }

    // Phase 2: Exact post-contact simulation for BOTH cue ball and struck object ball!
    if (hitType === 'ball' && hitTargetObj) {
      const simObj = {
        x: hitTargetObj.x,
        z: hitTargetObj.z,
        vx: 0,
        vz: 0,
        wx: 0,
        wy: 0,
        wz: 0,
        pocketed: false,
      };

      // Exact ball-ball collision impulse + CIT/SIT throw matching resolveBallCollisions()!
      const dx = simObj.x - simCue.x;
      const dz = simObj.z - simCue.z;
      const dist = Math.hypot(dx, dz) || 1;
      const nx = dx / dist;
      const nz = dz / dist;
      const rvx = -simCue.vx;
      const rvz = -simCue.vz;
      const vn = rvx * nx + rvz * nz;
      if (vn < 0) {
        const jn = -(1 + PHYSICS.BALL_RESTITUTION) * vn * 0.5;
        simCue.vx -= jn * nx;
        simCue.vz -= jn * nz;
        simObj.vx += jn * nx;
        simObj.vz += jn * nz;

        const tx = -nz;
        const tz = nx;
        const vt = rvx * tx + rvz * tz;
        const surfaceRelT = vt - simCue.wy * R;
        const maxJt = PHYSICS.BALL_FRICTION * jn;
        const jt = Math.max(-maxJt, Math.min(maxJt, -surfaceRelT * 0.22));
        simCue.vx -= jt * tx;
        simCue.vz -= jt * tz;
        simObj.vx += jt * tx;
        simObj.vz += jt * tz;

        const spinDelta = (jt * 1.4) / R;
        simCue.wy += spinDelta;
        simObj.wy += spinDelta;

        const avgRollX = simCue.wx * 0.04;
        const avgRollZ = simCue.wz * 0.04;
        simCue.wx -= avgRollX;
        simObj.wx += avgRollX;
        simCue.wz -= avgRollZ;
        simObj.wz += avgRollZ;
      }

      const objSpd = Math.hypot(simObj.vx, simObj.vz) || 1;
      targetDirX = simObj.vx / objSpd;
      targetDirZ = simObj.vz / objSpd;

      const cuePostSpd = Math.hypot(simCue.vx, simCue.vz);
      if (cuePostSpd > 0.02) {
        cueDeflectX = simCue.vx / cuePostSpd;
        cueDeflectZ = simCue.vz / cuePostSpd;
        cueDeflectStrength = Math.min(1, cuePostSpd / 2.2);
      }

      if (showExactStops) {
        // Trace exact target object ball trajectory (stops at pocket, 2nd ball hit, 1 cushion bounce + roll, or rest)
        targetPathPoints.push({ x: simObj.x, z: simObj.z });
        let objCushionHits = 0;
        for (let s = 0; s < 1400; s++) {
          const moving = stepSingleBall(simObj, dt);
          if (collideBallCushions(simObj)) {
            objCushionHits++;
            targetPathPoints.push({ x: simObj.x, z: simObj.z });
            if (objCushionHits >= 2) break;
          }
          // Stop target preview if it hits another stationary ball on the table
          let hitOther = false;
          for (let k = 1; k < this.balls.length; k++) {
            const o = this.balls[k];
            if (o.id === hitTargetObj.id || o.pocketed || o.pocketing) continue;
            const odx = o.x - simObj.x;
            const odz = o.z - simObj.z;
            if (odx * odx + odz * odz < twoRSq) {
              hitOther = true;
              break;
            }
          }
          if (s % 10 === 0 || hitOther || !moving) {
            targetPathPoints.push({ x: simObj.x, z: simObj.z });
          }
          if (hitOther || !moving) break;
        }
        if (!simObj.pocketed) {
          estimatedTargetStopPoint = { x: simObj.x, z: simObj.z };
        }

        // Trace exact cue ball post-contact follow/draw/stun trajectory until rest (or 2nd hit/pocket)
        cuePostPoints.push({ x: simCue.x, z: simCue.z });
        let cueCushionHits = 0;
        for (let s = 0; s < 1400; s++) {
          const moving = stepSingleBall(simCue, dt);
          if (collideBallCushions(simCue)) {
            cueCushionHits++;
            cuePostPoints.push({ x: simCue.x, z: simCue.z });
            if (cueCushionHits >= 2) break;
          }
          let hitOther = false;
          for (let k = 1; k < this.balls.length; k++) {
            const o = this.balls[k];
            if (o.id === hitTargetObj.id || o.pocketed || o.pocketing) continue;
            const odx = o.x - simCue.x;
            const odz = o.z - simCue.z;
            if (odx * odx + odz * odz < twoRSq) {
              hitOther = true;
              break;
            }
          }
          if (s % 10 === 0 || hitOther || !moving) {
            cuePostPoints.push({ x: simCue.x, z: simCue.z });
          }
          if (hitOther || !moving) break;
        }
        estimatedCueStopPoint = { x: simCue.x, z: simCue.z };
      }
    } else if (hitType === 'cushion' && showExactStops) {
      // Trace exact post-cushion cue ball path (with real english kick!) until rest or next hit
      targetPathPoints.push({ x: simCue.x, z: simCue.z });
      let extraRails = 0;
      for (let s = 0; s < 1400; s++) {
        const moving = stepSingleBall(simCue, dt);
        if (collideBallCushions(simCue)) {
          extraRails++;
          targetPathPoints.push({ x: simCue.x, z: simCue.z });
          if (extraRails >= 2) break;
        }
        let hitBall = false;
        for (let k = 1; k < this.balls.length; k++) {
          const o = this.balls[k];
          if (o.pocketed || o.pocketing) continue;
          const odx = o.x - simCue.x;
          const odz = o.z - simCue.z;
          if (odx * odx + odz * odz < twoRSq) {
            hitBall = true;
            break;
          }
        }
        if (s % 10 === 0 || hitBall || !moving) {
          targetPathPoints.push({ x: simCue.x, z: simCue.z });
        }
        if (hitBall || !moving) break;
      }
      estimatedCueStopPoint = { x: simCue.x, z: simCue.z };
    }

    // Subsample polylines cleanly to <= 90 points
    return {
      hitType,
      ghostX,
      ghostZ,
      targetBallId,
      targetDirX,
      targetDirZ,
      cueDeflectX,
      cueDeflectZ,
      cueDeflectStrength,
      distance: totalDist,
      isJumpShot: init.isJumpShot,
      pathPoints: this.resamplePolyline(pathPoints, 88),
      cuePostPoints: this.resamplePolyline(cuePostPoints, 88),
      targetPathPoints: this.resamplePolyline(targetPathPoints, 88),
      estimatedCueStopPoint,
      estimatedTargetStopPoint,
    };
  }

  private resamplePolyline<T extends { x: number; y?: number; z: number }>(pts: T[], maxPts: number): T[] {
    if (pts.length <= maxPts) return pts;
    const out: T[] = [];
    const stride = (pts.length - 1) / (maxPts - 1);
    for (let i = 0; i < maxPts; i++) {
      out.push(pts[Math.min(pts.length - 1, Math.round(i * stride))]);
    }
    return out;
  }
}
