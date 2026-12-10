import { POCKET_NAMES, RuleVariant, SNOOKER, TABLE } from '../constants';
import { BallState, PocketDef } from '../physics/BilliardsPhysics';
import { PuzzleBallPlacement } from '../puzzle/PuzzleLevels';

export type PracticeDrillId =
  | 'straight-draw'
  | 'cut-follow'
  | 'rail-shot'
  | 'bank-practice'
  | 'four-ball-runout'
  | 'snooker-colors';

export interface PracticeDrillPreset {
  id: PracticeDrillId;
  name: string;
  icon: string;
  desc: string;
  ruleVariant: RuleVariant;
  balls: PuzzleBallPlacement[];
  defaultAimTargetId: number;
}

export interface PositionCoachZone {
  x: number;
  z: number;
  radius: number;
  nextBallId: number;
  pocketIndex: number;
  pocketName: string;
  label: string;
}

export const PRACTICE_DRILLS: PracticeDrillPreset[] = [
  {
    id: 'straight-draw',
    name: '低杆拉回走位',
    icon: '⬇️',
    desc: '低杆打进 1 号中上袋，将母球拉回下方理想区衔接黑 8',
    ruleVariant: '8ball',
    defaultAimTargetId: 1,
    balls: [
      { id: 0, x: 0.0, z: 0.14 },
      { id: 1, x: 0.0, z: -0.42 },
      { id: 8, x: -0.66, z: -0.24 },
    ],
  },
  {
    id: 'cut-follow',
    name: '薄切高杆跟进',
    icon: '⬆️',
    desc: '中台薄切 2 号入右上角袋，高杆顺势向前走位 3 号与黑 8',
    ruleVariant: '8ball',
    defaultAimTargetId: 2,
    balls: [
      { id: 0, x: -0.58, z: -0.14 },
      { id: 2, x: 0.34, z: -0.34 },
      { id: 3, x: 0.72, z: 0.24 },
      { id: 8, x: -0.62, z: 0.32 },
    ],
  },
  {
    id: 'rail-shot',
    name: '贴库极限薄球',
    icon: '📐',
    desc: '练习处理贴库球出杆稳定性与分离角控制',
    ruleVariant: '8ball',
    defaultAimTargetId: 5,
    balls: [
      { id: 0, x: -0.45, z: -0.32 },
      { id: 5, x: 0.48, z: -0.595 },
      { id: 8, x: 0.56, z: 0.30 },
    ],
  },
  {
    id: 'bank-practice',
    name: '一库翻袋特训',
    icon: '↩️',
    desc: '打向顶库反弹将 8 号球翻进中下袋',
    ruleVariant: '8ball',
    defaultAimTargetId: 8,
    balls: [
      { id: 0, x: -0.08, z: -0.02 },
      { id: 8, x: 0.14, z: -0.51 },
    ],
  },
  {
    id: 'four-ball-runout',
    name: '四球连清走位',
    icon: '🔥',
    desc: '经典四球清台练习：1 ➔ 2 ➔ 3 ➔ 黑 8 连续叫位',
    ruleVariant: '8ball',
    defaultAimTargetId: 1,
    balls: [
      { id: 0, x: -0.34, z: 0.16 },
      { id: 1, x: -0.02, z: -0.34 },
      { id: 2, x: 0.78, z: -0.34 },
      { id: 3, x: 0.78, z: 0.34 },
      { id: 8, x: -0.82, z: 0.36 },
    ],
  },
  {
    id: 'snooker-colors',
    name: '斯诺克清彩球',
    icon: '🌈',
    desc: '黄→绿→棕→蓝→粉→黑六彩球顺序清台走位特训',
    ruleVariant: 'snooker',
    defaultAimTargetId: 16,
    balls: [
      { id: 0, x: -0.88, z: 0.08 },
      { id: 16, x: SNOOKER.YELLOW_SPOT.x, z: SNOOKER.YELLOW_SPOT.z },
      { id: 17, x: SNOOKER.GREEN_SPOT.x, z: SNOOKER.GREEN_SPOT.z },
      { id: 18, x: SNOOKER.BROWN_SPOT.x, z: SNOOKER.BROWN_SPOT.z },
      { id: 19, x: SNOOKER.BLUE_SPOT.x, z: SNOOKER.BLUE_SPOT.z },
      { id: 20, x: SNOOKER.PINK_SPOT.x, z: SNOOKER.PINK_SPOT.z },
      { id: 21, x: SNOOKER.BLACK_SPOT.x, z: SNOOKER.BLACK_SPOT.z },
    ],
  },
];

/**
 * Computes an ideal emerald-green "Position Coaching Zone" on the felt for the NEXT ball
 * after the currently aimed ball (`aimedBallId`), teaching players real cue-ball positioning!
 */
export function computePositionCoachZone(
  balls: BallState[],
  pockets: PocketDef[],
  aimedBallId: number | null,
  ruleVariant: RuleVariant
): PositionCoachZone | null {
  const activeObjects = balls.filter(
    (b) => b.id !== 0 && !b.pocketed && !b.pocketing && b.id !== aimedBallId
  );
  if (activeObjects.length === 0) return null;

  // Pick the logical NEXT ball:
  // - Snooker: lowest color if no reds, else nearest red/color
  // - 9-ball: lowest remaining ball id
  // - 8-ball: lowest non-8 ball, or 8-ball if it's the only one left
  let nextBall: BallState | null = null;
  if (ruleVariant === '9ball') {
    activeObjects.sort((a, b) => a.id - b.id);
    nextBall = activeObjects[0];
  } else if (ruleVariant === 'snooker') {
    const reds = activeObjects.filter((b) => b.id >= 1 && b.id <= 15);
    if (reds.length > 0 && aimedBallId !== null && aimedBallId >= 1 && aimedBallId <= 15) {
      // Aiming at a red -> coach position toward highest-value open color (Black/Pink/Blue)
      const colors = activeObjects.filter((b) => b.id >= 16).sort((a, b) => b.id - a.id);
      nextBall = colors[0] ?? reds[0];
    } else if (reds.length > 0) {
      nextBall = reds[0];
    } else {
      activeObjects.sort((a, b) => a.id - b.id);
      nextBall = activeObjects[0];
    }
  } else {
    const nonEight = activeObjects.filter((b) => b.id !== 8);
    if (nonEight.length > 0) {
      nonEight.sort((a, b) => a.id - b.id);
      nextBall = nonEight[0];
    } else {
      nextBall = activeObjects[0];
    }
  }

  if (!nextBall) return null;

  const R = TABLE.BALL_RADIUS;
  const maxX = TABLE.HALF_LENGTH - R - 0.08;
  const maxZ = TABLE.HALF_WIDTH - R - 0.08;

  let best: PositionCoachZone | null = null;
  let bestScore = -Infinity;

  for (const pk of pockets) {
    const ptx = pk.x - nextBall.x;
    const ptz = pk.z - nextBall.z;
    const dist = Math.hypot(ptx, ptz);
    if (dist < 0.08) continue;
    const ux = ptx / dist;
    const uz = ptz / dist;

    // Check if path from nextBall to pocket is blocked by another ball
    let pathBlocked = false;
    for (const other of balls) {
      if (other.pocketed || other.pocketing || other.id === 0 || other.id === nextBall.id || other.id === aimedBallId) {
        continue;
      }
      const ox = other.x - nextBall.x;
      const oz = other.z - nextBall.z;
      const proj = ox * ux + oz * uz;
      if (proj > 0 && proj < dist) {
        const perp = Math.abs(ox * -uz + oz * ux);
        if (perp < R * 2.15) {
          pathBlocked = true;
          break;
        }
      }
    }
    if (pathBlocked) continue;

    // Ideal cue-ball resting point sits ~0.34m–0.46m behind the nextBall along the pocket line
    for (const backDist of [0.36, 0.26, 0.48]) {
      const zx = nextBall.x - ux * backDist;
      const zz = nextBall.z - uz * backDist;
      if (Math.abs(zx) > maxX || Math.abs(zz) > maxZ) continue;

      // Avoid overlapping any active ball
      let overlaps = false;
      for (const other of balls) {
        if (other.pocketed || other.pocketing || other.id === 0 || other.id === aimedBallId) continue;
        if (Math.hypot(other.x - zx, other.z - zz) < R * 3.2) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const centerBonus = 1 - Math.hypot(zx / TABLE.HALF_LENGTH, zz / TABLE.HALF_WIDTH) * 0.35;
      const score = (1.8 - dist) + centerBonus + (backDist === 0.36 ? 0.2 : 0);
      if (score > bestScore) {
        bestScore = score;
        const ballLabel =
          ruleVariant === 'snooker'
            ? nextBall.id >= 16
              ? ['黄', '绿', '棕', '蓝', '粉', '黑'][nextBall.id - 16] + '球'
              : '红球'
            : `${nextBall.id} 号球`;
        const pkName = POCKET_NAMES[pk.id] || '袋口';
        best = {
          x: zx,
          z: zz,
          radius: 0.145,
          nextBallId: nextBall.id,
          pocketIndex: pk.id,
          pocketName: pkName,
          label: `叫位 ${ballLabel} → ${pkName}`,
        };
      }
    }
  }

  return best;
}
