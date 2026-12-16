import * as THREE from 'three';
import {
  CallPocketMode,
  CueSkin,
  FeltTheme,
  MatchFormat,
  POCKET_NAMES,
  RuleVariant,
  SNOOKER,
  TABLE,
} from '../constants';
import { BallState, BilliardsPhysics } from '../physics/BilliardsPhysics';
import { GameMode } from '../rules/EightBallRules';

export interface ReplayBallSnapshot {
  id: number;
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  pocketed: boolean;
  pocketIndex: number;
}

export interface RecordedShot {
  surface?:string;boost?:boolean;mirror?:boolean;precision?:boolean;
  shotIndex: number;
  shooterIndex: 0 | 1;
  shooterName: string;
  ballsBefore: ReplayBallSnapshot[];
  dirX: number;
  dirZ: number;
  power: number;
  spinX: number;
  spinY: number;
  elevationDeg: number;
  aimAngle: number;
  calledPocket: number | null;
  pottedBallIds: number[];
}

export interface MatchReplayRecord {
  id: string;
  version: 1;
  createdAt: number;
  mode: GameMode;
  ruleVariant?: RuleVariant;
  playerNames: [string, string];
  winnerName: string | null;
  winReason: string;
  matchFormat: MatchFormat;
  rackNumber: number;
  matchScores: [number, number];
  feltTheme: FeltTheme;
  cueSkin: CueSkin;
  callPocketMode: CallPocketMode;
  shots: RecordedShot[];
  /** Approximate total duration in seconds (computed when saved) */
  durationSec?: number;
}

export interface BakedPotEvent {
  timeSec: number;
  shotIndex: number;
  ballId: number;
  pocketIndex: number;
  pocketName: string;
  shooterName: string;
}

export interface BakedShotSegment {
  shotIndex: number;
  shooterIndex: 0 | 1;
  shooterName: string;
  startSec: number;
  strikeSec: number;
  endSec: number;
  aimAngle: number;
  power: number;
  spinX: number;
  spinY: number;
  elevationDeg: number;
  calledPocket: number | null;
}

export interface BakedAudioEvent {
  timeSec: number;
  kind: 'strike' | 'ball' | 'cushion' | 'pocket';
  intensity: number;
  isJaw?: boolean;
}

export interface BakedReplayTimeline {
  record: MatchReplayRecord;
  fps: number;
  totalDuration: number;
  frameCount: number;
  /** Packed flat Float32Array: frameCount * 16 * 9 floats [x,y,z, qx,qy,qz,qw, pocketed(0/1), pocketIndex] */
  frames: Float32Array;
  shots: BakedShotSegment[];
  pots: BakedPotEvent[];
  audioEvents: BakedAudioEvent[];
}

export interface SampledReplayState {
  timeSec: number;
  activeShot: BakedShotSegment | null;
  showCue: boolean;
  cueAimAngle: number;
  cuePower: number;
  cueElevationDeg: number;
  cueSpinX: number;
  cueSpinY: number;
  calledPocket: number | null;
}

const STORAGE_KEY = 'pro_billiards_replay_history_v1';
const MAX_SAVED_REPLAYS = 10;

// Smooth pre-shot lead-in buffer so viewers have breathing room to see aim & pull-back before impact!
export const REPLAY_LEAD_IN_SEC = 1.25;
const REPLAY_PULLBACK_START_SEC = 0.55;
const REPLAY_STRIKE_THRUST_SEC = 0.10;
const REPLAY_TAIL_SEC = 0.45;
const BAKE_FPS = 60;
const REPLAY_BALL_COUNT = SNOOKER.TOTAL_BALLS;
const STRIDE_PER_BALL = 9;
const FLOATS_PER_FRAME = REPLAY_BALL_COUNT * STRIDE_PER_BALL;

export function captureBallsSnapshot(balls: BallState[]): ReplayBallSnapshot[] {
  return balls.map((b) => ({
    id: b.id,
    x: round4(b.x),
    y: round4(b.y),
    z: round4(b.z),
    qx: round4(b.quaternion.x),
    qy: round4(b.quaternion.y),
    qz: round4(b.quaternion.z),
    qw: round4(b.quaternion.w),
    pocketed: b.pocketed,
    pocketIndex: b.pocketIndex,
  }));
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function loadReplayHistory(): MatchReplayRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidReplayRecord).slice(0, MAX_SAVED_REPLAYS);
  } catch {
    return [];
  }
}

export function saveReplayRecord(record: MatchReplayRecord): MatchReplayRecord[] {
  if (!record.shots || record.shots.length === 0) return loadReplayHistory();
  const list = loadReplayHistory().filter((r) => r.id !== record.id);
  list.unshift(record);
  const trimmed = list.slice(0, MAX_SAVED_REPLAYS);
  persistReplayList(trimmed);
  return trimmed;
}

export function deleteReplayRecord(id: string): MatchReplayRecord[] {
  const next = loadReplayHistory().filter((r) => r.id !== id);
  persistReplayList(next);
  return next;
}

function persistReplayList(list: MatchReplayRecord[]): void {
  let working = [...list];
  while (working.length > 0) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(working));
      return;
    } catch {
      // Drop oldest entry if localStorage is tight
      working.pop();
    }
  }
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isValidReplayRecord(obj: unknown): obj is MatchReplayRecord {
  if (!obj || typeof obj !== 'object') return false;
  const r = obj as Partial<MatchReplayRecord>;
  return (
    typeof r.id === 'string' &&
    r.version === 1 &&
    Array.isArray(r.shots) &&
    r.shots.length > 0 &&
    Array.isArray(r.playerNames) &&
    r.playerNames.length === 2
  );
}

export function exportReplayToJsonFile(record: MatchReplayRecord): { filename: string; json: string } {
  const json = JSON.stringify(record, null, 2);
  const d = new Date(record.createdAt || Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  const filename = `ProBilliards_Replay_${stamp}_R${record.rackNumber || 1}.json`;

  try {
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    // Fallback handled by caller if needed
  }
  return { filename, json };
}

export function parseImportedReplayJson(rawText: string): MatchReplayRecord | null {
  try {
    const parsed = JSON.parse(rawText);
    if (!isValidReplayRecord(parsed)) return null;
    // Validate shots minimal structure
    for (const s of parsed.shots) {
      if (!Array.isArray(s.ballsBefore) || s.ballsBefore.length < 16) return null;
      if (typeof s.dirX !== 'number' || typeof s.dirZ !== 'number' || typeof s.power !== 'number') {
        return null;
      }
    }
    return {
      ...parsed,
      id: parsed.id || `imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
  } catch {
    return null;
  }
}

/**
 * Deterministically bakes an entire rack of recorded shots into a compact 60fps Float32Array timeline.
 * Enables O(1) instant forward/backward scrubbing, 0.05x–1.0x smooth slow-motion interpolation,
 * exact ball-pot timeline markers, and pre-shot aiming/pull-back lead-in buffers!
 */
export function bakeReplayTimeline(record: MatchReplayRecord): BakedReplayTimeline {
  const fps = BAKE_FPS;
  const dt = 1 / fps;
  const pots: BakedPotEvent[] = [];
  const shots: BakedShotSegment[] = [];
  const audioEvents: BakedAudioEvent[] = [];

  let currentTime = 0;
  let currentShotIdx = 0;
  let currentShooterName = '';

  const sim = new BilliardsPhysics();
  sim.events = {
    onBallCollision: (_a, _b, speed) => {
      if (speed > 0.08) {
        audioEvents.push({ timeSec: currentTime, kind: 'ball', intensity: speed });
      }
    },
    onCushionHit: (_id, speed, isJaw) => {
      if (speed > 0.08) {
        audioEvents.push({ timeSec: currentTime, kind: 'cushion', intensity: speed, isJaw });
      }
    },
    onBallPocketed: (ballId, pocketIndex, speed) => {
      audioEvents.push({ timeSec: currentTime, kind: 'pocket', intensity: speed });
      pots.push({
        timeSec: currentTime,
        shotIndex: currentShotIdx,
        ballId,
        pocketIndex,
        pocketName: POCKET_NAMES[pocketIndex] || '袋口',
        shooterName: currentShooterName,
      });
    },
  };

  const frameChunks: Float32Array[] = [];

  const pushCurrentPhysicsFrame = () => {
    const arr = new Float32Array(FLOATS_PER_FRAME);
    for (let i = 0; i < REPLAY_BALL_COUNT; i++) {
      const b = sim.balls[i];
      if (!b) continue;
      const off = i * STRIDE_PER_BALL;
      arr[off] = b.x;
      arr[off + 1] = b.y;
      arr[off + 2] = b.z;
      arr[off + 3] = b.quaternion.x;
      arr[off + 4] = b.quaternion.y;
      arr[off + 5] = b.quaternion.z;
      arr[off + 6] = b.quaternion.w;
      arr[off + 7] = b.pocketed ? 1 : 0;
      arr[off + 8] = b.pocketIndex;
    }
    frameChunks.push(arr);
  };

  const applySnapshotToSim = (snaps: ReplayBallSnapshot[]) => {
    // Default any unsaved slots (e.g. old 16-ball replays) to cleanly off-table
    for (const b of sim.balls) {
      b.x = 0;
      b.y = -2;
      b.z = 0;
      b.vx = b.vy = b.vz = 0;
      b.wx = b.wy = b.wz = 0;
      b.pocketed = true;
      b.pocketing = false;
      b.pocketIndex = -1;
      b.pocketTime = 0;
    }
    for (const snap of snaps) {
      const b = sim.balls[snap.id];
      if (!b) continue;
      b.x = snap.x;
      b.y = snap.y;
      b.z = snap.z;
      b.vx = b.vy = b.vz = 0;
      b.wx = b.wy = b.wz = 0;
      b.quaternion.set(snap.qx, snap.qy, snap.qz, snap.qw).normalize();
      b.pocketed = snap.pocketed;
      b.pocketing = false;
      b.pocketIndex = snap.pocketIndex;
      b.pocketTime = 0;
    }
  };

  const leadInFrames = Math.round(REPLAY_LEAD_IN_SEC * fps);
  const tailFrames = Math.round(REPLAY_TAIL_SEC * fps);
  const maxShotSimFrames = Math.round(14 * fps);

  for (let sIdx = 0; sIdx < record.shots.length; sIdx++) {
    const shot = record.shots[sIdx];
    currentShotIdx = sIdx;
    currentShooterName = shot.shooterName;

    const startSec = frameChunks.length * dt;
    applySnapshotToSim(shot.ballsBefore);

    // 1. Pre-shot buffer frames (balls stationary while viewer sees cue aim & pull-back!)
    for (let f = 0; f < leadInFrames; f++) {
      currentTime = frameChunks.length * dt;
      pushCurrentPhysicsFrame();
    }

    // 2. Strike moment
    const strikeSec = frameChunks.length * dt;
    currentTime = strikeSec;
    audioEvents.push({ timeSec: strikeSec, kind: 'strike', intensity: shot.power });
    sim.configure(shot.surface,shot.boost,shot.mirror,shot.precision);
    sim.strikeCueBall(
      shot.dirX,
      shot.dirZ,
      shot.power,
      shot.spinX,
      shot.spinY,
      shot.elevationDeg
    );

    // 3. Deterministic physics rollout
    let simSteps = 0;
    while (simSteps < maxShotSimFrames) {
      sim.step(dt);
      currentTime = frameChunks.length * dt;
      pushCurrentPhysicsFrame();
      simSteps++;
      if (!sim.isMoving()) break;
    }

    // 4. Short visual settle pause after balls rest
    for (let f = 0; f < tailFrames; f++) {
      currentTime = frameChunks.length * dt;
      pushCurrentPhysicsFrame();
    }

    const endSec = frameChunks.length * dt;
    shots.push({
      shotIndex: sIdx,
      shooterIndex: shot.shooterIndex,
      shooterName: shot.shooterName,
      startSec,
      strikeSec,
      endSec,
      aimAngle: shot.aimAngle,
      power: shot.power,
      spinX: shot.spinX,
      spinY: shot.spinY,
      elevationDeg: shot.elevationDeg,
      calledPocket: shot.calledPocket ?? null,
    });
  }

  const frameCount = Math.max(1, frameChunks.length);
  const packed = new Float32Array(frameCount * FLOATS_PER_FRAME);
  for (let f = 0; f < frameChunks.length; f++) {
    packed.set(frameChunks[f], f * FLOATS_PER_FRAME);
  }

  return {
    record,
    fps,
    totalDuration: (frameCount - 1) * dt,
    frameCount,
    frames: packed,
    shots,
    pots,
    audioEvents,
  };
}

const tmpQ0 = new THREE.Quaternion();
const tmpQ1 = new THREE.Quaternion();

/**
 * Samples the baked timeline at ANY continuous timestamp `timeSec` (O(1) instant)
 * and writes smoothly interpolated 16-ball states directly into `targetBalls`!
 */
export function applyBakedTimelineToBalls(
  timeline: BakedReplayTimeline,
  timeSec: number,
  targetBalls: BallState[]
): SampledReplayState {
  const clampedT = Math.max(0, Math.min(timeline.totalDuration, timeSec));
  const exactFrame = clampedT * timeline.fps;
  const f0 = Math.min(timeline.frameCount - 1, Math.floor(exactFrame));
  const f1 = Math.min(timeline.frameCount - 1, f0 + 1);
  const alpha = f0 === f1 ? 0 : exactFrame - f0;

  const base0 = f0 * FLOATS_PER_FRAME;
  const base1 = f1 * FLOATS_PER_FRAME;
  const data = timeline.frames;

  // Find active shot segment
  let activeShot: BakedShotSegment | null = null;
  for (let i = 0; i < timeline.shots.length; i++) {
    const seg = timeline.shots[i];
    if (clampedT >= seg.startSec && (clampedT < seg.endSec || i === timeline.shots.length - 1)) {
      activeShot = seg;
      break;
    }
  }

  // Prevent interpolating across a shot boundary (where ballsBefore might reposition a scratched cue ball!)
  const crossesShotCut =
    activeShot !== null &&
    f1 * (1 / timeline.fps) >= activeShot.endSec - 0.0005 &&
    activeShot.shotIndex < timeline.shots.length - 1;
  const blend = crossesShotCut ? 0 : alpha;

  for (let i = 0; i < REPLAY_BALL_COUNT; i++) {
    const b = targetBalls[i];
    if (!b) continue;
    const o0 = base0 + i * STRIDE_PER_BALL;
    const o1 = base1 + i * STRIDE_PER_BALL;

    const pock0 = data[o0 + 7] > 0.5;
    const pock1 = data[o1 + 7] > 0.5;

    if (pock0) {
      b.pocketed = true;
      b.pocketing = false;
      b.pocketIndex = Math.round(data[o0 + 8]);
      b.x = data[o0];
      b.y = data[o0 + 1];
      b.z = data[o0 + 2];
    } else if (pock1 && blend > 0.5) {
      b.pocketed = true;
      b.pocketing = false;
      b.pocketIndex = Math.round(data[o1 + 8]);
      b.x = data[o1];
      b.y = data[o1 + 1];
      b.z = data[o1 + 2];
    } else {
      b.pocketed = false;
      b.pocketing = false;
      b.pocketIndex = Math.round(data[o0 + 8]);
      const dx = data[o1] - data[o0];
      const dy = data[o1 + 1] - data[o0 + 1];
      const dz = data[o1 + 2] - data[o0 + 2];
      // Guard against teleports between shots
      if (dx * dx + dy * dy + dz * dz > 0.25) {
        b.x = data[o0];
        b.y = data[o0 + 1];
        b.z = data[o0 + 2];
        b.quaternion.set(data[o0 + 3], data[o0 + 4], data[o0 + 5], data[o0 + 6]).normalize();
      } else {
        b.x = data[o0] + dx * blend;
        b.y = Math.max(TABLE.BALL_RADIUS - 0.16, data[o0 + 1] + dy * blend);
        b.z = data[o0 + 2] + dz * blend;
        tmpQ0.set(data[o0 + 3], data[o0 + 4], data[o0 + 5], data[o0 + 6]).normalize();
        tmpQ1.set(data[o1 + 3], data[o1 + 4], data[o1 + 5], data[o1 + 6]).normalize();
        b.quaternion.copy(tmpQ0).slerp(tmpQ1, blend);
      }
    }
    b.vx = b.vy = b.vz = 0;
    b.wx = b.wy = b.wz = 0;
  }

  // Compute cue stick lead-in animation during [startSec .. strikeSec + 0.12]
  let showCue = false;
  let cuePower = 0;
  let cueAimAngle = 0;
  let cueElevationDeg = 5;
  let cueSpinX = 0;
  let cueSpinY = 0;
  let calledPocket: number | null = null;

  if (activeShot) {
    cueAimAngle = activeShot.aimAngle;
    cueElevationDeg = activeShot.elevationDeg;
    cueSpinX = activeShot.spinX;
    cueSpinY = activeShot.spinY;
    const localT = clampedT - activeShot.startSec;
    const leadDur = activeShot.strikeSec - activeShot.startSec;
    if (localT >= 0 && localT < leadDur + 0.12) {
      showCue = true;
      calledPocket = activeShot.calledPocket;
      if (localT < REPLAY_PULLBACK_START_SEC) {
        // Calm aiming buffer
        cuePower = 0;
      } else if (localT < leadDur - REPLAY_STRIKE_THRUST_SEC) {
        // Smooth cue pull-back
        const u =
          (localT - REPLAY_PULLBACK_START_SEC) /
          Math.max(0.05, leadDur - REPLAY_STRIKE_THRUST_SEC - REPLAY_PULLBACK_START_SEC);
        const eased = u * u * (3 - 2 * u);
        cuePower = activeShot.power * eased;
      } else if (localT <= leadDur) {
        // Crisp forward thrust to impact!
        const u = (localT - (leadDur - REPLAY_STRIKE_THRUST_SEC)) / REPLAY_STRIKE_THRUST_SEC;
        cuePower = activeShot.power * Math.max(0, 1 - u);
      } else {
        cuePower = 0;
      }
    }
  }

  return {
    timeSec: clampedT,
    activeShot,
    showCue,
    cueAimAngle,
    cuePower,
    cueElevationDeg,
    cueSpinX,
    cueSpinY,
    calledPocket,
  };
}
