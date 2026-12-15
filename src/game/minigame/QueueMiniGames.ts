import { isPlayerSkin } from '../shop/PlayerSkins';
import { AVATAR_EMOJIS, AVATAR_HALOS, AvatarEmoji, AvatarHaloColor } from '../constants';

export type QueueMiniGameKind =
  | 'lag'
  | 'curling'
  | 'bullseye'
  | 'bank_target'
  | 'ghost_brake'
  | 'pinball_slots'
  | 'speed_mash'
  | 'spin_curve'
  | 'reflex_pot'
  | 'cliff_edge';

export const ALL_MINIGAME_KINDS: QueueMiniGameKind[] = [
  'lag',
  'curling',
  'bullseye',
  'bank_target',
  'ghost_brake',
  'pinball_slots',
  'speed_mash',
  'spin_curve',
  'reflex_pot',
  'cliff_edge',
];

export type QueueMiniGamePoolMode = 'random' | QueueMiniGameKind;

export interface MiniGameParticipant {
  clientId: string;
  name: string;
  avatarEmoji?: AvatarEmoji;
  haloColor?: AvatarHaloColor;
}

export interface MiniGameSubmission {
  clientId: string;
  /** Shot power [0.05..1] (or normalized launch X for pinball) */
  power: number;
  /** Angle rad (curling / bank_target / pinball) OR curve spin [-1..1] (spin_curve) */
  angleRad: number;
  /** Timing/meter value: bullseye [0..100], ghost_brake [0..100], speed_mash count, reflex_pot ms (-1 = false start) */
  stopPos?: number;
  submittedAt: number;
}

export interface MiniGameRankEntry {
  clientId: string;
  name: string;
  rank: number; // 1-based
  metricLabel: string;
  scoreValue: number; // Higher is better
  foul?: boolean;
}

export interface MiniGameResolvedPayload {
  kind: QueueMiniGameKind;
  rankings: MiniGameRankEntry[];
}

export interface MiniGameMeta {
  icon: string;
  shortName: string;
  name: string;
  subtitle: string;
  actionHint: string;
  durationSec: number;
  slider1?: { label: string; min: number; max: number; step: number; defaultVal: number; unit: string };
  slider2?: { label: string; min: number; max: number; step: number; defaultVal: number; unit: string };
  buttonText: string;
  isMash?: boolean;
}

export const MINIGAME_META: Record<QueueMiniGameKind, MiniGameMeta> = {
  lag: {
    icon: '🎱',
    shortName: '比球',
    name: '1 · 职业比球贴库',
    subtitle: '每局随机快/慢台呢！撞右库弹回左顶库，停得离左库越近顺位越前！',
    actionHint: '注意本局台呢速度提示，调节力度轻推母球',
    durationSec: 11,
    slider2: { label: '推杆力度', min: 10, max: 100, step: 1, defaultVal: 56, unit: '%' },
    buttonText: '🎱 推杆比球贴库！',
  },
  curling: {
    icon: '🥌',
    shortName: '冰壶',
    name: '2 · 台球冰壶靶心',
    subtitle: '同台真实弹性互撞！把母球推向随机移动的右侧红心靶，离圆心最近者第 1！',
    actionHint: '调节推杆方向与力度，小心被对手撞飞出圈',
    durationSec: 11,
    slider1: { label: '推杆方向', min: -26, max: 26, step: 1, defaultVal: 0, unit: '°' },
    slider2: { label: '推杆力度', min: 10, max: 100, step: 1, defaultVal: 50, unit: '%' },
    buttonText: '🥌 推出冰壶母球！',
  },
  bullseye: {
    icon: '⚡',
    shortName: '急停',
    name: '3 · 变速金心急停',
    subtitle: '每局随机靶心位置 + 变速游标！单次点击急停，最接近金心者排第 1！',
    actionHint: '看准发光金心位置，点按钮或按空格键单次锁定',
    durationSec: 8,
    buttonText: '⚡ 立即急停锁定！(Space)',
  },
  bank_target: {
    icon: '↩️',
    shortName: '翻库',
    name: '4 · 一库反弹打靶',
    subtitle: '中央红墙封死直路！必须先撞击上库反弹落入右侧靶心，直撞障碍判负！',
    actionHint: '向上瞄准上库反弹点（入射角=反射角）并控好力度',
    durationSec: 12,
    slider1: { label: '上库仰角', min: -60, max: -25, step: 1, defaultVal: -44, unit: '°' },
    slider2: { label: '击球力度', min: 20, max: 100, step: 1, defaultVal: 64, unit: '%' },
    buttonText: '↩️ 一库反弹击球！',
  },
  ghost_brake: {
    icon: '👻',
    shortName: '盲刹',
    name: '5 · 隐形盲盒刹车',
    subtitle: '进度条超过 35% 后立刻隐形遮幕！凭脑内心算节奏在随机目标值精准急停！',
    actionHint: '记住起跑速度与目标百分比，盲数拍子按下急停',
    durationSec: 10,
    buttonText: '🛑 盲停锁定！(Space)',
  },
  pinball_slots: {
    icon: '🎰',
    shortName: '钉板',
    name: '6 · 台球弹珠钉板',
    subtitle: '挑选落球横坐标与发射角度，母球穿过多层弹珠铜钉，抢进 100 分大奖袋！',
    actionHint: '拖动起始位置与发射偏角，看谁最会算弹珠折射',
    durationSec: 11,
    slider1: { label: '起始位置', min: 15, max: 85, step: 1, defaultVal: 50, unit: '%' },
    slider2: { label: '发射偏角', min: -42, max: 42, step: 1, defaultVal: 0, unit: '°' },
    buttonText: '🎰 发射弹珠母球！',
  },
  speed_mash: {
    icon: '💥',
    shortName: '冲球',
    name: '7 · 5秒爆裂冲球',
    subtitle: '5 秒极速拼手速！疯狂连点按钮或狂按空格飙升冲球时速（km/h），最高者第 1！',
    actionHint: '倒计时内疯狂连点下方按钮 / 狂敲 Space 蓄力冲球！',
    durationSec: 6,
    buttonText: '💥 狂点蓄力冲球！(Space)',
    isMash: true,
  },
  spin_curve: {
    icon: '🌀',
    shortName: '弧线',
    name: '8 · 香蕉弧线绕障',
    subtitle: '中路高墙严禁触碰！调节左右加塞旋度与力度，打出华丽香蕉球绕障落靶！',
    actionHint: '选好上/下绕行侧旋弯度，碰到红柱直接判负',
    durationSec: 12,
    slider1: { label: '侧旋弯度', min: -100, max: 100, step: 2, defaultVal: 60, unit: '%' },
    slider2: { label: '扎杆力度', min: 20, max: 100, step: 1, defaultVal: 62, unit: '%' },
    buttonText: '🌀 扎杆发香蕉球！',
  },
  reflex_pot: {
    icon: '🚦',
    shortName: '抢灯',
    name: '9 · 绿灯闪电出杆',
    subtitle: '红灯严禁出手（抢跑直接垫底）！随机亮绿灯瞬间毫秒级闪电出杆，最快者第 1！',
    actionHint: '紧盯信号灯，亮绿灯瞬间立刻点击或按 Space！',
    durationSec: 9,
    buttonText: '🚦 等待绿灯… (切勿抢跑)',
  },
  cliff_edge: {
    icon: '🏔️',
    shortName: '悬崖',
    name: '10 · 悬崖绝壁停球',
    subtitle: '右端没有库边而是万丈悬崖！离崖边越近名次越高，多滚 1 毫米直接坠崖淘汰！',
    actionHint: '胆大心细！看准本局台呢摩擦力，在绝壁边缘稳稳刹住',
    durationSec: 11,
    slider2: { label: '冒险力度', min: 10, max: 100, step: 1, defaultVal: 54, unit: '%' },
    buttonText: '🏔️ 推向悬崖绝壁！',
  },
};

// Track last picked kind so consecutive random draws never repeat the same game!
let lastRandomPicked: QueueMiniGameKind | null = null;

export function pickMiniGameFromPool(
  mode: QueueMiniGamePoolMode,
  seedNum: number
): QueueMiniGameKind {
  if (mode !== 'random') return mode;
  const candidates = ALL_MINIGAME_KINDS.filter((k) => k !== lastRandomPicked);
  const picked = candidates[Math.abs(Math.floor(seedNum)) % candidates.length];
  lastRandomPicked = picked;
  return picked;
}

// ==================== SEEDED ANTI-MEMORIZATION ROUND PARAMETERS ====================

export interface MiniGameRoundParams {
  /** Cloth friction multiplier [0.78..1.26] for lag / cliff_edge */
  clothFrictionMult: number;
  clothSpeedLabel: string;
  /** Curling / Bank / Curve randomized target Y offset */
  targetY: number;
  targetX: number;
  /** Bullseye randomized center [30..70] and speed [125..185] */
  bullseyeTarget: number;
  bullseyeSpeed: number;
  /** Ghost brake randomized target [52..88] and fill speed [28..46 %/s] */
  ghostTarget: number;
  ghostSpeed: number;
  /** Reflex pot randomized red-to-green delay [1.6..4.4s] */
  reflexGoDelaySec: number;
  /** Pinball jackpot slot index [1..5] */
  pinballJackpotSlot: number;
  /** Cliff edge X coordinate [525..588] */
  cliffX: number;
  /** Curve obstacle center Y offset [-32..+32] */
  curveWallY: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deriveRoundParams(roundSeed: number): MiniGameRoundParams {
  const rng = mulberry32(roundSeed || 1337);
  const clothFrictionMult = 0.80 + rng() * 0.44; // 0.80 (fast) .. 1.24 (slow)
  const clothSpeedLabel =
    clothFrictionMult < 0.94
      ? '⚡ 极速快台'
      : clothFrictionMult > 1.10
        ? '🐢 粘滞慢台'
        : '🎱 标准赛台';
  return {
    clothFrictionMult,
    clothSpeedLabel,
    targetX: 470 + rng() * 68,
    targetY: 96 + rng() * 128,
    bullseyeTarget: Math.round(30 + rng() * 40),
    bullseyeSpeed: 128 + rng() * 56,
    ghostTarget: Math.round(54 + rng() * 34),
    ghostSpeed: 30 + rng() * 16,
    reflexGoDelaySec: 1.7 + rng() * 2.7,
    pinballJackpotSlot: 1 + Math.floor(rng() * 5), // slots 1..5 out of 0..6
    cliffX: Math.round(528 + rng() * 56),
    curveWallY: Math.round(132 + rng() * 56),
  };
}

// ==================== DETERMINISTIC PHYSICS & RANKING ENGINE ====================

interface SimStone {
  avatar?: AvatarEmoji;
  clientId: string;
  name: string;
  color: string;
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spinCurve: number; // lateral curve accel for spin_curve
  hitFarRail: boolean;
  hitTopRail: boolean;
  scratched: boolean;
  fellOff: boolean;
  stopped: boolean;
  pinballSlot: number;
}

const BOARD_W = 640;
const BOARD_H = 320;
const RAIL_PAD = 24;
const BALL_R = 10.5;
const START_X = RAIL_PAD + 64;

interface PinDef {
  x: number;
  y: number;
  r: number;
}

function buildPinballPins(): PinDef[] {
  const pins: PinDef[] = [];
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const y = 74 + r * 38;
    const cols = r % 2 === 0 ? 7 : 6;
    const span = BOARD_W - 140;
    const startX = r % 2 === 0 ? 70 : 70 + span / 12;
    const step = span / 6;
    for (let c = 0; c < cols; c++) {
      pins.push({ x: startX + c * step, y, r: 6.5 });
    }
  }
  return pins;
}

const PINBALL_PINS = buildPinballPins();

function getPinballSlotScores(jackpotSlot: number): number[] {
  const scores: number[] = [];
  for (let i = 0; i < 7; i++) {
    const d = Math.abs(i - jackpotSlot);
    scores.push(d === 0 ? 100 : d === 1 ? 75 : d === 2 ? 45 : 20);
  }
  return scores;
}

function getBankWallRect(_params: MiniGameRoundParams): { x: number; y: number; w: number; h: number } {
  return { x: 285, y: 142, w: 28, h: BOARD_H - RAIL_PAD - 142 };
}

function getCurveWallCircle(params: MiniGameRoundParams): { x: number; y: number; r: number } {
  return { x: 300, y: params.curveWallY, r: 34 };
}

export function resolveMiniGameRankings(
  kind: QueueMiniGameKind,
  participants: MiniGameParticipant[],
  submissions: Map<string, MiniGameSubmission>,
  roundSeed = 1337
): MiniGameRankEntry[] {
  const params = deriveRoundParams(roundSeed);

  if (kind === 'bullseye') {
    const entries: MiniGameRankEntry[] = participants.map((p) => {
      const sub = submissions.get(p.clientId);
      if (!sub || sub.stopPos === undefined) {
        return { clientId: p.clientId, name: p.name, rank: 99, metricLabel: '超时未按', scoreValue: -999, foul: true };
      }
      const err = Math.abs(sub.stopPos - params.bullseyeTarget);
      const acc = Math.max(0, 100 - err * 2.2);
      return {
        clientId: p.clientId,
        name: p.name,
        rank: 1,
        metricLabel: `精准度 ${acc.toFixed(1)}% (偏${err.toFixed(1)})`,
        scoreValue: acc,
      };
    });
    entries.sort((a, b) => b.scoreValue - a.scoreValue);
    entries.forEach((e, i) => (e.rank = i + 1));
    return entries;
  }

  if (kind === 'ghost_brake') {
    const entries: MiniGameRankEntry[] = participants.map((p) => {
      const sub = submissions.get(p.clientId);
      if (!sub || sub.stopPos === undefined) {
        return { clientId: p.clientId, name: p.name, rank: 99, metricLabel: '未刹车(爆表)', scoreValue: -999, foul: true };
      }
      const err = Math.abs(sub.stopPos - params.ghostTarget);
      return {
        clientId: p.clientId,
        name: p.name,
        rank: 1,
        metricLabel: `停在 ${sub.stopPos.toFixed(1)}% (差 ${err.toFixed(1)}%)`,
        scoreValue: 100 - err,
      };
    });
    entries.sort((a, b) => b.scoreValue - a.scoreValue);
    entries.forEach((e, i) => (e.rank = i + 1));
    return entries;
  }

  if (kind === 'speed_mash') {
    const entries: MiniGameRankEntry[] = participants.map((p) => {
      const sub = submissions.get(p.clientId);
      const taps = Math.max(0, Math.round(sub?.stopPos ?? 0));
      const kmh = taps > 0 ? 18 + taps * 1.45 : 0;
      return {
        clientId: p.clientId,
        name: p.name,
        rank: 1,
        metricLabel: taps > 0 ? `💥 ${kmh.toFixed(1)} km/h (${taps}击)` : '未出杆',
        scoreValue: kmh,
        foul: taps === 0,
      };
    });
    entries.sort((a, b) => b.scoreValue - a.scoreValue);
    entries.forEach((e, i) => (e.rank = i + 1));
    return entries;
  }

  if (kind === 'reflex_pot') {
    const entries: MiniGameRankEntry[] = participants.map((p) => {
      const sub = submissions.get(p.clientId);
      if (!sub || sub.stopPos === undefined) {
        return { clientId: p.clientId, name: p.name, rank: 99, metricLabel: '超时未出杆', scoreValue: -8000, foul: true };
      }
      if (sub.stopPos < 0) {
        return { clientId: p.clientId, name: p.name, rank: 99, metricLabel: '🚨 红灯抢跑犯规', scoreValue: -9999, foul: true };
      }
      const ms = Math.max(40, Math.round(sub.stopPos));
      return {
        clientId: p.clientId,
        name: p.name,
        rank: 1,
        metricLabel: `⚡ ${ms} ms`,
        scoreValue: 10000 - ms,
      };
    });
    entries.sort((a, b) => b.scoreValue - a.scoreValue);
    entries.forEach((e, i) => (e.rank = i + 1));
    return entries;
  }

  // Physics-based games: lag, curling, bank_target, pinball_slots, spin_curve, cliff_edge
  const stones = createInitialStones(kind, participants, submissions, params);
  for (let step = 0; step < 440; step++) {
    const moving = stepStones(stones, kind, 1 / 60, params);
    if (!moving) break;
  }

  const slotScores = getPinballSlotScores(params.pinballJackpotSlot);
  const slotW = (BOARD_W - RAIL_PAD * 2) / 7;

  const entries: MiniGameRankEntry[] = stones.map((st) => {
    const sub = submissions.get(st.clientId);
    if (!sub) {
      return { clientId: st.clientId, name: st.name, rank: 99, metricLabel: '超时未出手', scoreValue: -9999, foul: true };
    }

    if (kind === 'lag') {
      if (!st.hitFarRail || st.scratched) {
        return {
          clientId: st.clientId,
          name: st.name,
          rank: 99,
          metricLabel: '未碰对岸反弹库',
          scoreValue: -5000 - st.x,
          foul: true,
        };
      }
      const dist = Math.max(0, st.x - (RAIL_PAD + BALL_R));
      const cm = (dist / (BOARD_W - RAIL_PAD * 2)) * 254;
      return {
        clientId: st.clientId,
        name: st.name,
        rank: 1,
        metricLabel: `距顶库 ${cm.toFixed(1)} cm`,
        scoreValue: 1000 - dist,
      };
    }

    if (kind === 'curling') {
      const distPx = Math.hypot(st.x - params.targetX, st.y - params.targetY);
      const cm = (distPx / (BOARD_W - RAIL_PAD * 2)) * 254;
      return {
        clientId: st.clientId,
        name: st.name,
        rank: 1,
        metricLabel: distPx <= 18 ? `🎯 红心 ${cm.toFixed(1)}cm` : `距圆心 ${cm.toFixed(1)}cm`,
        scoreValue: 1000 - distPx,
      };
    }

    if (kind === 'bank_target') {
      if (st.scratched || !st.hitTopRail) {
        return {
          clientId: st.clientId,
          name: st.name,
          rank: 99,
          metricLabel: st.scratched ? '撞障碍墙犯规' : '未先撞上库',
          scoreValue: -5000,
          foul: true,
        };
      }
      const distPx = Math.hypot(st.x - params.targetX, st.y - Math.max(175, params.targetY));
      const cm = (distPx / (BOARD_W - RAIL_PAD * 2)) * 254;
      return {
        clientId: st.clientId,
        name: st.name,
        rank: 1,
        metricLabel: `翻库距靶 ${cm.toFixed(1)} cm`,
        scoreValue: 1000 - distPx,
      };
    }

    if (kind === 'pinball_slots') {
      const slot = Math.max(0, Math.min(6, Math.floor((st.x - RAIL_PAD) / slotW)));
      const pts = slotScores[slot] ?? 20;
      const jackpotCenterX = RAIL_PAD + (params.pinballJackpotSlot + 0.5) * slotW;
      const tieBonus = Math.max(0, 10 - Math.abs(st.x - jackpotCenterX) * 0.02);
      return {
        clientId: st.clientId,
        name: st.name,
        rank: 1,
        metricLabel: pts === 100 ? '🎰 100分大奖袋！' : `落入 ${pts} 分袋`,
        scoreValue: pts * 10 + tieBonus,
      };
    }

    if (kind === 'spin_curve') {
      if (st.scratched) {
        return {
          clientId: st.clientId,
          name: st.name,
          rank: 99,
          metricLabel: '💥 触碰障碍柱判负',
          scoreValue: -5000,
          foul: true,
        };
      }
      const distPx = Math.hypot(st.x - params.targetX, st.y - params.curveWallY);
      const cm = (distPx / (BOARD_W - RAIL_PAD * 2)) * 254;
      return {
        clientId: st.clientId,
        name: st.name,
        rank: 1,
        metricLabel: `绕障距靶 ${cm.toFixed(1)} cm`,
        scoreValue: 1000 - distPx,
      };
    }

    // cliff_edge!
    if (st.fellOff) {
      return {
        clientId: st.clientId,
        name: st.name,
        rank: 99,
        metricLabel: '💀 坠入悬崖淘汰',
        scoreValue: -9000,
        foul: true,
      };
    }
    const distToCliff = Math.max(0, params.cliffX - st.x);
    const cm = (distToCliff / (BOARD_W - RAIL_PAD * 2)) * 254;
    return {
      clientId: st.clientId,
      name: st.name,
      rank: 1,
      metricLabel: cm < 6 ? `🔥 绝壁极限 ${cm.toFixed(1)}cm` : `距崖边 ${cm.toFixed(1)} cm`,
      scoreValue: 1000 - distToCliff,
    };
  });

  entries.sort((a, b) => b.scoreValue - a.scoreValue);
  entries.forEach((e, i) => (e.rank = i + 1));
  return entries;
}

function createInitialStones(
  kind: QueueMiniGameKind,
  participants: MiniGameParticipant[],
  submissions: Map<string, MiniGameSubmission>,
  params: MiniGameRoundParams
): SimStone[] {
  const n = Math.max(1, participants.length);
  const usableH = BOARD_H - RAIL_PAD * 2 - 44;
  return participants.map((p, idx) => {
    const sub = submissions.get(p.clientId);
    const haloHex = (p.haloColor && AVATAR_HALOS[p.haloColor]?.hex) || '#38bdf8';
    const emoji = (p.avatarEmoji && AVATAR_EMOJIS[p.avatarEmoji]?.icon) || '😃';

    let x = START_X;
    let y = n === 1 ? BOARD_H * 0.5 : RAIL_PAD + 22 + (idx / (n - 1)) * usableH;
    let vx = 0;
    let vy = 0;
    let spinCurve = 0;

    if (kind === 'pinball_slots') {
      const startPct = sub ? sub.power : 0.25 + (idx / Math.max(1, n)) * 0.5;
      x = RAIL_PAD + 36 + Math.max(0.05, Math.min(0.95, startPct)) * (BOARD_W - RAIL_PAD * 2 - 72);
      y = 28;
      if (sub) {
        const clampedAng = Math.max(-0.85, Math.min(0.85, sub.angleRad));
        const launchSpd = 155;
        vx = Math.sin(clampedAng) * launchSpd;
        vy = Math.cos(clampedAng) * launchSpd * 0.55 + 42;
      }
    } else if (kind === 'bank_target') {
      x = START_X + 16;
      y = 224 - (idx % 3) * 8;
      if (sub) {
        const spd = 280 + sub.power * 520;
        vx = Math.cos(sub.angleRad) * spd;
        vy = Math.sin(sub.angleRad) * spd;
      }
    } else if (kind === 'spin_curve') {
      x = START_X + 8;
      y = params.curveWallY + ((idx % 3) - 1) * 10;
      if (sub) {
        const spin = Math.max(-1, Math.min(1, sub.angleRad)); // stored in angleRad
        const spd = 250 + sub.power * 430;
        // Launch initially angled opposite to the curve so it bends dramatically around the center pillar!
        const initAng = -spin * 0.58;
        vx = Math.cos(initAng) * spd;
        vy = Math.sin(initAng) * spd;
        spinCurve = spin * 540;
      }
    } else if (kind === 'cliff_edge') {
      if (sub) {
        const spd = 210 + sub.power * 470;
        vx = spd;
        vy = 0;
      }
    } else if (sub) {
      const spd = kind === 'lag' ? 380 + sub.power * 620 : 220 + sub.power * 520;
      const ang = kind === 'lag' ? 0 : sub.angleRad;
      vx = Math.cos(ang) * spd;
      vy = Math.sin(ang) * spd;
    }

    return {
      clientId: p.clientId,
      name: p.name,
      color: haloHex,
      avatar: p.avatarEmoji,
      emoji,
      x,
      y,
      vx,
      vy,
      spinCurve,
      hitFarRail: false,
      hitTopRail: false,
      scratched: false,
      fellOff: false,
      stopped: !sub,
      pinballSlot: 3,
    };
  });
}

function stepStones(
  stones: SimStone[],
  kind: QueueMiniGameKind,
  dt: number,
  params: MiniGameRoundParams
): boolean {
  const minX = RAIL_PAD + BALL_R;
  const maxX = BOARD_W - RAIL_PAD - BALL_R;
  const minY = RAIL_PAD + BALL_R;
  const maxY = BOARD_H - RAIL_PAD - BALL_R;
  let anyMoving = false;

  if (kind === 'pinball_slots') {
    const slotTopY = BOARD_H - 58;
    const topCeilingY = 12 + BALL_R;
    for (const s of stones) {
      if (s.stopped) continue;
      anyMoving = true;
      s.vy += 430 * dt; // Gravity downward
      s.vx *= 0.995;
      // Cap extreme velocity so high-angle rebounds stay crisp & never tunnel through pins
      const spd = Math.hypot(s.vx, s.vy);
      if (spd > 520) {
        const k = 520 / spd;
        s.vx *= k;
        s.vy *= k;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (s.x < minX) {
        s.x = minX;
        s.vx = Math.abs(s.vx) * 0.78;
      } else if (s.x > maxX) {
        s.x = maxX;
        s.vx = -Math.abs(s.vx) * 0.78;
      }
      if (s.y < topCeilingY) {
        s.y = topCeilingY;
        s.vy = Math.abs(s.vy) * 0.55 + 12;
      }

      // Pin collisions (with dead-center anti-stall nudge so no ball ever balances on a pin)
      for (const pin of PINBALL_PINS) {
        const dx = s.x - pin.x;
        const dy = s.y - pin.y;
        const dist = Math.hypot(dx, dy);
        const minD = BALL_R + pin.r;
        if (dist > 0.001 && dist < minD) {
          const nx = dx / dist;
          const ny = dy / dist;
          s.x = pin.x + nx * minD;
          s.y = pin.y + ny * minD;
          const vn = s.vx * nx + s.vy * ny;
          if (vn < 0) {
            s.vx -= 1.62 * vn * nx;
            s.vy -= 1.62 * vn * ny;
            if (Math.abs(nx) < 0.08 && Math.abs(s.vx) < 22) {
              s.vx += s.x <= BOARD_W * 0.5 ? 28 : -28;
            }
          }
        }
      }

      // Land in bottom scoring pocket!
      if (s.y >= slotTopY + 26) {
        s.y = slotTopY + 26;
        s.vx = 0;
        s.vy = 0;
        s.stopped = true;
      }
    }
    return anyMoving;
  }

  const baseDecel =
    kind === 'lag'
      ? 235 * params.clothFrictionMult
      : kind === 'cliff_edge'
        ? 220 * params.clothFrictionMult
        : kind === 'bank_target'
          ? 205
          : kind === 'spin_curve'
            ? 195
            : 215;

  const bankWall = kind === 'bank_target' ? getBankWallRect(params) : null;
  const curveWall = kind === 'spin_curve' ? getCurveWallCircle(params) : null;

  for (const s of stones) {
    if (s.stopped) continue;
    const spd = Math.hypot(s.vx, s.vy);
    if (spd < 4 && !s.fellOff) {
      s.vx = 0;
      s.vy = 0;
      s.stopped = true;
      continue;
    }
    anyMoving = true;

    if (s.fellOff) {
      s.x += s.vx * dt;
      s.y += 280 * dt;
      if (s.y > BOARD_H + 30 || s.x > BOARD_W + 30) {
        s.stopped = true;
      }
      continue;
    }

    // Apply swerve / curve acceleration in spin_curve mode
    if (kind === 'spin_curve' && Math.abs(s.spinCurve) > 1) {
      s.vy += s.spinCurve * dt;
      s.spinCurve *= Math.exp(-1.55 * dt);
    }

    const nextSpd = Math.max(0, spd - baseDecel * dt);
    const scale = spd > 0.001 ? nextSpd / spd : 0;
    s.vx *= scale;
    s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    // Cliff-Edge abyss check!
    if (kind === 'cliff_edge') {
      if (s.x > params.cliffX) {
        s.fellOff = true;
        s.vx = Math.max(55, s.vx * 0.6);
        continue;
      }
    } else if (s.x > maxX) {
      s.x = maxX;
      s.vx = -Math.abs(s.vx) * 0.80;
      s.hitFarRail = true;
    }

    if (s.x < minX) {
      s.x = minX;
      s.vx = Math.abs(s.vx) * 0.74;
    }
    if (s.y < minY) {
      s.y = minY;
      s.vy = Math.abs(s.vy) * 0.82;
      s.hitTopRail = true;
    } else if (s.y > maxY) {
      s.y = maxY;
      s.vy = -Math.abs(s.vy) * 0.80;
    }

    // Bank target obstacle wall collision -> foul!
    if (bankWall) {
      const nearestX = Math.max(bankWall.x, Math.min(s.x, bankWall.x + bankWall.w));
      const nearestY = Math.max(bankWall.y, Math.min(s.y, bankWall.y + bankWall.h));
      if (Math.hypot(s.x - nearestX, s.y - nearestY) < BALL_R) {
        s.scratched = true;
        s.vx = -s.vx * 0.3;
        s.vy = -s.vy * 0.3;
        s.stopped = true;
      }
    }

    // Curve mode obstacle pillar collision -> foul!
    if (curveWall) {
      if (Math.hypot(s.x - curveWall.x, s.y - curveWall.y) < BALL_R + curveWall.r) {
        s.scratched = true;
        s.vx = 0;
        s.vy = 0;
        s.stopped = true;
      }
    }
  }

  // Mutual elastic stone collisions in Curling mode!
  if (kind === 'curling') {
    const minD = BALL_R * 2;
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i];
        const b = stones[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < minD) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minD - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
          const rvx = a.vx - b.vx;
          const rvy = a.vy - b.vy;
          const relN = rvx * nx + rvy * ny;
          if (relN > 0) {
            const imp = relN * 0.94;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;
            a.stopped = false;
            b.stopped = false;
            anyMoving = true;
          }
        }
      }
    }
  }

  return anyMoving;
}

// ==================== 60FPS INTERACTIVE MULTI-GAME CANVAS CONTROLLER ====================

export class QueueMiniGameController {
  private rafId = 0;
  private lastTs = 0;
  private active = false;
  private kind: QueueMiniGameKind = 'lag';
  private roundSeed = 1337;
  private params: MiniGameRoundParams = deriveRoundParams(1337);
  private participants: MiniGameParticipant[] = [];
  private localClientId = '';
  private submissions = new Map<string, MiniGameSubmission>();
  private phase: 'waiting' | 'input' | 'simulating' | 'results' = 'waiting';
  private countdownSec = 10;
  private elapsedSec = 0;
  private localSubmitted = false;

  // Slider / live game state
  private slider1Val = 0;
  private slider2Val = 55;
  private bullseyePos = 15;
  private bullseyeDir = 1;
  private ghostPos = 0;
  private mashCount = 0;
  private mashPulse = 0;
  private reflexGreen = false;
  private reflexGreenAt = 0;

  private simStones: SimStone[] = [];
  private rankings: MiniGameRankEntry[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: {
      onSubmitLocal: (sub: MiniGameSubmission) => void;
      onCountdownTick: (secLeft: number, submittedCount: number, totalCount: number) => void;
      onSimulationFinished: (payload: MiniGameResolvedPayload) => void;
      onReflexSignal?: (isGreen: boolean) => void;
    }
  ) {}

  public start(
    kind: QueueMiniGameKind,
    participants: MiniGameParticipant[],
    localClientId: string,
    durationSec = 10,
    roundSeed = Date.now(),
    waitForReady = true
  ): void {
    this.stop();
    this.active = true;
    this.kind = kind;
    this.roundSeed = roundSeed;
    this.params = deriveRoundParams(roundSeed);
    this.participants = [...participants];
    this.localClientId = localClientId;
    this.submissions.clear();
    this.rankings = [];
    this.phase = waitForReady ? 'waiting' : 'input';
    this.countdownSec = durationSec;
    this.elapsedSec = 0;
    this.localSubmitted = false;

    const meta = MINIGAME_META[kind];
    this.slider1Val = meta.slider1?.defaultVal ?? 0;
    this.slider2Val = meta.slider2?.defaultVal ?? 55;
    this.bullseyePos = 10 + (roundSeed % 20);
    this.bullseyeDir = 1;
    this.ghostPos = 0;
    this.mashCount = 0;
    this.mashPulse = 0;
    this.reflexGreen = false;
    this.reflexGreenAt = 0;

    this.simStones = createInitialStones(kind, participants, this.submissions, this.params);
    this.lastTs = performance.now();
    if (!waitForReady) {
      this.callbacks.onCountdownTick(Math.ceil(this.countdownSec), 0, participants.length);
      if (kind === 'reflex_pot') {
        this.callbacks.onReflexSignal?.(false);
      }
    }
    this.loop(this.lastTs);
  }

  public beginInputPhase(): void {
    if (!this.active || this.phase !== 'waiting') return;
    this.phase = 'input';
    this.elapsedSec = 0;
    this.lastTs = performance.now();
    this.callbacks.onCountdownTick(Math.ceil(this.countdownSec), this.submissions.size, this.participants.length);
    if (this.kind === 'reflex_pot') {
      this.callbacks.onReflexSignal?.(false);
    }
  }

  public isWaitingForReady(): boolean {
    return this.active && this.phase === 'waiting';
  }

  public stop(): void {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  public getRoundParams(): MiniGameRoundParams {
    return this.params;
  }

  public setSlider1(val: number): void {
    this.slider1Val = val;
  }

  public setSlider2(val: number): void {
    this.slider2Val = val;
  }

  public getMashCount(): number {
    return this.mashCount;
  }

  public submitLocalAction(): MiniGameSubmission | null {
    if (!this.active || this.phase !== 'input') return null;

    // Speed Mash accumulates taps until the 5-second clock finishes!
    if (this.kind === 'speed_mash') {
      if (this.localSubmitted) return null;
      this.mashCount++;
      this.mashPulse = 1.0;
      return null;
    }

    if (this.localSubmitted) return null;
    this.localSubmitted = true;

    let power = this.slider2Val / 100;
    let angleRad = (this.slider1Val * Math.PI) / 180;
    let stopPos: number | undefined;

    if (this.kind === 'bullseye') {
      stopPos = this.bullseyePos;
    } else if (this.kind === 'ghost_brake') {
      stopPos = this.ghostPos;
    } else if (this.kind === 'reflex_pot') {
      stopPos = this.reflexGreen ? Math.max(40, performance.now() - this.reflexGreenAt) : -1;
    } else if (this.kind === 'pinball_slots') {
      power = this.slider1Val / 100; // start X %
      angleRad = (this.slider2Val * Math.PI) / 180; // launch angle
    } else if (this.kind === 'spin_curve') {
      angleRad = this.slider1Val / 100; // curve spin [-1..1]
      power = this.slider2Val / 100;
    } else if (this.kind === 'lag' || this.kind === 'cliff_edge') {
      angleRad = 0;
    }

    const sub: MiniGameSubmission = {
      clientId: this.localClientId,
      power,
      angleRad,
      stopPos,
      submittedAt: Date.now(),
    };
    this.recordSubmission(sub);
    this.callbacks.onSubmitLocal(sub);
    return sub;
  }

  public recordSubmission(sub: MiniGameSubmission): void {
    if (!this.active) return;
    this.submissions.set(sub.clientId, sub);
    if (sub.clientId === this.localClientId) {
      this.localSubmitted = true;
    }
    this.callbacks.onCountdownTick(
      Math.ceil(Math.max(0, this.countdownSec)),
      this.submissions.size,
      this.participants.length
    );
    if (
      this.kind !== 'speed_mash' &&
      this.phase === 'input' &&
      this.submissions.size >= this.participants.length
    ) {
      this.beginSimulation();
    }
  }

  public forceBeginSimulationWith(allSubmissions: MiniGameSubmission[]): void {
    if (!this.active || this.phase !== 'input') return;
    for (const s of allSubmissions) {
      this.submissions.set(s.clientId, s);
    }
    this.beginSimulation();
  }

  private beginSimulation(): void {
    if (this.phase !== 'input') return;
    this.phase = 'simulating';
    this.rankings = resolveMiniGameRankings(
      this.kind,
      this.participants,
      this.submissions,
      this.roundSeed
    );

    // Instant-result games (non-ball-rolling) go straight to podium!
    if (
      this.kind === 'bullseye' ||
      this.kind === 'ghost_brake' ||
      this.kind === 'speed_mash' ||
      this.kind === 'reflex_pot'
    ) {
      this.phase = 'results';
      this.callbacks.onSimulationFinished({ kind: this.kind, rankings: this.rankings });
      return;
    }
    this.simStones = createInitialStones(this.kind, this.participants, this.submissions, this.params);
  }

  private loop = (ts: number): void => {
    if (!this.active) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    if (this.mashPulse > 0) this.mashPulse = Math.max(0, this.mashPulse - dt * 5);

    if (this.phase === 'input') {
      const prevSec = Math.ceil(this.countdownSec);
      this.countdownSec = Math.max(0, this.countdownSec - dt);
      this.elapsedSec += dt;
      const curSec = Math.ceil(this.countdownSec);
      if (curSec !== prevSec) {
        this.callbacks.onCountdownTick(curSec, this.submissions.size, this.participants.length);
      }

      if (this.kind === 'bullseye' && !this.localSubmitted) {
        const wave = 1 + Math.sin(this.elapsedSec * 4.2) * 0.24;
        this.bullseyePos += this.bullseyeDir * this.params.bullseyeSpeed * wave * dt;
        if (this.bullseyePos >= 100) {
          this.bullseyePos = 100;
          this.bullseyeDir = -1;
        } else if (this.bullseyePos <= 0) {
          this.bullseyePos = 0;
          this.bullseyeDir = 1;
        }
      } else if (this.kind === 'ghost_brake' && !this.localSubmitted) {
        this.ghostPos = Math.min(100, this.ghostPos + this.params.ghostSpeed * dt);
        if (this.ghostPos >= 100) {
          this.submitLocalAction();
        }
      } else if (this.kind === 'reflex_pot' && !this.reflexGreen) {
        if (this.elapsedSec >= this.params.reflexGoDelaySec) {
          this.reflexGreen = true;
          this.reflexGreenAt = performance.now();
          this.callbacks.onReflexSignal?.(true);
        }
      }

      if (this.countdownSec <= 0) {
        if (this.kind === 'speed_mash' && !this.localSubmitted) {
          this.localSubmitted = true;
          const sub: MiniGameSubmission = {
            clientId: this.localClientId,
            power: Math.min(1, this.mashCount / 35),
            angleRad: 0,
            stopPos: this.mashCount,
            submittedAt: Date.now(),
          };
          this.recordSubmission(sub);
          this.callbacks.onSubmitLocal(sub);
        }
        this.beginSimulation();
      }
    } else if (this.phase === 'simulating') {
      const m1 = stepStones(this.simStones, this.kind, dt * 0.5, this.params);
      const m2 = stepStones(this.simStones, this.kind, dt * 0.5, this.params);
      if (!m1 && !m2) {
        this.phase = 'results';
        this.callbacks.onSimulationFinished({ kind: this.kind, rankings: this.rankings });
      }
    }

    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  };

  // ==================== RICH 60FPS CANVAS RENDERING FOR ALL 10 GAMES ====================

  private draw(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.kind === 'bullseye') this.drawBullseye(ctx, w, h);
    else if (this.kind === 'ghost_brake') this.drawGhostBrake(ctx, w, h);
    else if (this.kind === 'speed_mash') this.drawSpeedMash(ctx, w, h);
    else if (this.kind === 'reflex_pot') this.drawReflexPot(ctx, w, h);
    else if (this.kind === 'pinball_slots') this.drawPinball(ctx, w, h);
    else this.drawTableGame(ctx, w, h);

    if (this.phase === 'waiting') {
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
      ctx.fillRect(0, 0, w, h);
      const bw = Math.min(w * 0.8, 340);
      const bh = 44;
      const bx = (w - bw) * 0.5;
      const by = (h - bh) * 0.5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚦 等待全员点击「确定开始」…', w * 0.5, h * 0.5);
      ctx.restore();
    }
  }

  private drawTableGame(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    ctx.scale(w / BOARD_W, h / BOARD_H);

    // Frame & Felt
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    ctx.strokeStyle = this.kind === 'cliff_edge' ? '#f43f5e' : '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, BOARD_W - 8, BOARD_H - 8);

    const grad = ctx.createRadialGradient(BOARD_W * 0.5, BOARD_H * 0.5, 40, BOARD_W * 0.5, BOARD_H * 0.5, 340);
    grad.addColorStop(0, this.kind === 'spin_curve' ? '#1e3a5f' : '#0f6a99');
    grad.addColorStop(1, '#082c45');
    ctx.fillStyle = grad;
    const feltW = this.kind === 'cliff_edge' ? this.params.cliffX - RAIL_PAD : BOARD_W - RAIL_PAD * 2;
    ctx.fillRect(RAIL_PAD, RAIL_PAD, feltW, BOARD_H - RAIL_PAD * 2);

    // Head string
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(START_X, RAIL_PAD);
    ctx.lineTo(START_X, BOARD_H - RAIL_PAD);
    ctx.stroke();
    ctx.setLineDash([]);

    if (this.kind === 'lag') {
      ctx.fillStyle = 'rgba(74, 222, 128, 0.24)';
      ctx.fillRect(RAIL_PAD, RAIL_PAD, 36, BOARD_H - RAIL_PAD * 2);
      ctx.fillStyle = '#86efac';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('🎯 贴近左库', RAIL_PAD + 4, RAIL_PAD + 18);
      ctx.fillStyle = '#fde047';
      ctx.fillText(`本局：${this.params.clothSpeedLabel}`, 250, RAIL_PAD + 18);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.fillRect(BOARD_W - RAIL_PAD - 14, RAIL_PAD, 14, BOARD_H - RAIL_PAD * 2);
      ctx.fillStyle = '#fde047';
      ctx.fillText('必碰反弹库 ➔', BOARD_W - RAIL_PAD - 92, RAIL_PAD + 18);
    } else if (this.kind === 'curling') {
      this.drawBullseyeRings(ctx, this.params.targetX, this.params.targetY, '红心靶');
    } else if (this.kind === 'bank_target') {
      // Glowing mandatory top cushion
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.fillRect(RAIL_PAD, RAIL_PAD, BOARD_W - RAIL_PAD * 2, 12);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('✨ 必先撞击此上库反弹 ✨', 235, RAIL_PAD + 24);

      const wall = getBankWallRect(this.params);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.78)';
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('禁碰', wall.x + 4, wall.y + 30);

      this.drawBullseyeRings(ctx, this.params.targetX, Math.max(175, this.params.targetY), '翻库靶');
    } else if (this.kind === 'spin_curve') {
      const cw = getCurveWallCircle(this.params);
      ctx.beginPath();
      ctx.arc(cw.x, cw.y, cw.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.78)';
      ctx.fill();
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('禁碰柱', cw.x, cw.y + 4);
      ctx.textAlign = 'left';

      this.drawBullseyeRings(ctx, this.params.targetX, this.params.curveWallY, '弧线靶');
    } else if (this.kind === 'cliff_edge') {
      // Dark abyss on right!
      const abyssGrad = ctx.createLinearGradient(this.params.cliffX, 0, BOARD_W, 0);
      abyssGrad.addColorStop(0, '#450a0a');
      abyssGrad.addColorStop(1, '#020617');
      ctx.fillStyle = abyssGrad;
      ctx.fillRect(this.params.cliffX, RAIL_PAD, BOARD_W - RAIL_PAD - this.params.cliffX, BOARD_H - RAIL_PAD * 2);

      // Glowing golden danger edge
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.fillRect(this.params.cliffX - 34, RAIL_PAD, 34, BOARD_H - RAIL_PAD * 2);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(this.params.cliffX, RAIL_PAD);
      ctx.lineTo(this.params.cliffX, BOARD_H - RAIL_PAD);
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`本局：${this.params.clothSpeedLabel}`, 210, RAIL_PAD + 18);
      ctx.fillStyle = '#fda4af';
      ctx.fillText('💀 悬崖', this.params.cliffX + 6, BOARD_H * 0.5);
    }

    // Live local aim preview during input phase
    if (this.phase === 'input' && !this.localSubmitted) {
      const me = this.simStones.find((s) => s.clientId === this.localClientId);
      if (me) {
        const p01 = this.slider2Val / 100;
        if (this.kind === 'spin_curve') {
          const spin = this.slider1Val / 100;
          const initAng = -spin * 0.58;
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          let px = me.x;
          let py = me.y;
          let vx = Math.cos(initAng) * (250 + p01 * 430);
          let vy = Math.sin(initAng) * (250 + p01 * 430);
          let sc = spin * 540;
          ctx.moveTo(px, py);
          for (let k = 0; k < 24; k++) {
            vy += sc * 0.025;
            sc *= Math.exp(-1.55 * 0.025);
            px += vx * 0.025;
            py += vy * 0.025;
            ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const ang =
            this.kind === 'curling' || this.kind === 'bank_target'
              ? (this.slider1Val * Math.PI) / 180
              : 0;
          const len = 42 + p01 * 120;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(me.x, me.y);
          ctx.lineTo(me.x + Math.cos(ang) * len, me.y + Math.sin(ang) * len);
          ctx.stroke();
        }
      }
    }

    this.drawStones(ctx);
    ctx.restore();
  }

  private drawBullseyeRings(ctx: CanvasRenderingContext2D, cx: number, cy: number, title: string): void {
    const rings: Array<[number, string, string]> = [
      [82, 'rgba(56, 189, 248, 0.15)', '#38bdf8'],
      [50, 'rgba(250, 204, 21, 0.22)', '#facc15'],
      [22, 'rgba(244, 63, 94, 0.36)', '#fb7185'],
    ];
    for (const [r, fill, stroke] of rings) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, cx, cy + 4);
    ctx.textAlign = 'left';
  }

  private drawPinball(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    ctx.scale(w / BOARD_W, h / BOARD_H);
    ctx.fillStyle = '#090f1c';
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(RAIL_PAD, 10, BOARD_W - RAIL_PAD * 2, BOARD_H - 20);

    // Draw brass pegs
    for (const pin of PINBALL_PINS) {
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, pin.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Bottom 7 scoring pockets
    const slotScores = getPinballSlotScores(this.params.pinballJackpotSlot);
    const slotW = (BOARD_W - RAIL_PAD * 2) / 7;
    const slotY = BOARD_H - 58;
    for (let i = 0; i < 7; i++) {
      const sx = RAIL_PAD + i * slotW;
      const pts = slotScores[i];
      ctx.fillStyle =
        pts === 100
          ? 'rgba(250, 204, 21, 0.32)'
          : pts === 75
            ? 'rgba(56, 189, 248, 0.22)'
            : 'rgba(30, 41, 59, 0.72)';
      ctx.fillRect(sx + 2, slotY, slotW - 4, 46);
      ctx.strokeStyle = pts === 100 ? '#fde047' : 'rgba(148,163,184,0.38)';
      ctx.lineWidth = pts === 100 ? 2.5 : 1.2;
      ctx.strokeRect(sx + 2, slotY, slotW - 4, 46);
      ctx.fillStyle = pts === 100 ? '#fef08a' : '#e2e8f0';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pts === 100 ? '🏆100' : `${pts}`, sx + slotW * 0.5, slotY + 28);
    }

    // Preview launch position & angle during input
    if (this.phase === 'input' && !this.localSubmitted) {
      const lx =
        RAIL_PAD +
        36 +
        Math.max(0.05, Math.min(0.95, this.slider1Val / 100)) * (BOARD_W - RAIL_PAD * 2 - 72);
      const ang = (this.slider2Val * Math.PI) / 180;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx, 28);
      ctx.lineTo(lx + Math.sin(ang) * 44, 28 + Math.cos(ang) * 44);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(lx, 28, BALL_R, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    if (this.phase !== 'input') {
      this.drawStones(ctx);
    }
    ctx.restore();
  }

  private readonly portraits = new Map<AvatarEmoji, HTMLImageElement>();

  private drawStones(ctx: CanvasRenderingContext2D): void {
    for (const s of this.simStones) {
      const isMe = s.clientId === this.localClientId;
      ctx.save();
      ctx.globalAlpha = s.fellOff ? 0.5 : 1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, BALL_R + (isMe ? 3 : 1.5), 0, Math.PI * 2);
      ctx.strokeStyle = s.scratched || s.fellOff ? '#ef4444' : s.color;
      ctx.lineWidth = isMe ? 3 : 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(s.x, s.y, BALL_R, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const key = s.avatar;
      let portrait = key && this.portraits.get(key);
      if (!portrait && key && (key === 'eclipse' || isPlayerSkin(key))) {
        portrait = new Image();
        portrait.src = key === 'eclipse' ? '/eclipse.png' : '/avatars/' + key + '.png';
        this.portraits.set(key, portrait);
      }
      if (portrait?.naturalWidth) ctx.drawImage(portrait, s.x - BALL_R, s.y - BALL_R, BALL_R*2, BALL_R*2);
      else ctx.fillText(s.emoji, s.x, s.y + 1);

      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = isMe ? '#fde047' : '#e2e8f0';
      ctx.fillText(s.name.slice(0, 6), s.x, s.y - BALL_R - 7);
      ctx.restore();
    }
  }

  private drawBullseye(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#090f1c';
    ctx.fillRect(0, 0, w, h);
    const trackX = 36;
    const trackW = w - 72;
    const trackY = h * 0.46;
    const trackH = 44;
    const tFrac = this.params.bullseyeTarget / 100;

    const grad = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
    grad.addColorStop(0, '#ef4444');
    grad.addColorStop(Math.max(0.05, tFrac - 0.16), '#f59e0b');
    grad.addColorStop(Math.max(0.08, tFrac - 0.04), '#22c55e');
    grad.addColorStop(tFrac, '#fde047');
    grad.addColorStop(Math.min(0.92, tFrac + 0.04), '#22c55e');
    grad.addColorStop(Math.min(0.95, tFrac + 0.16), '#f59e0b');
    grad.addColorStop(1, '#ef4444');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, trackW, trackH, 12);
    ctx.fill();

    const cx = trackX + trackW * tFrac;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, trackY - 14);
    ctx.lineTo(cx, trackY + trackH + 14);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🎯 随机金心 (${this.params.bullseyeTarget}%)`, cx, trackY - 22);

    const nx = trackX + (this.bullseyePos / 100) * trackW;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.fillRect(nx - 4, trackY - 10, 8, trackH + 20);
    ctx.shadowBlur = 0;

    const err = Math.abs(this.bullseyePos - this.params.bullseyeTarget);
    const liveAcc = Math.max(0, 100 - err * 2.2);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(
      this.localSubmitted ? `✅ 已锁定 · 精准度 ${liveAcc.toFixed(1)}%` : `实时精准度：${liveAcc.toFixed(1)}%`,
      w * 0.5,
      36
    );
  }

  private drawGhostBrake(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#090f1c';
    ctx.fillRect(0, 0, w, h);

    const tx = 44;
    const tw = w - 88;
    const ty = h * 0.48;
    const th = 48;

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`👻 本局盲刹目标：精准停在 ${this.params.ghostTarget}.0%！`, w * 0.5, 48);

    // Base bar
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, th, 12);
    ctx.fill();

    // Visible portion OR revealed after submit!
    const reveal = this.localSubmitted || this.phase !== 'input' || this.ghostPos <= 35;
    const fillW = (this.ghostPos / 100) * tw;
    if (reveal) {
      ctx.fillStyle = this.localSubmitted ? '#38bdf8' : '#22c55e';
      ctx.beginPath();
      ctx.roundRect(tx, ty, fillW, th, 12);
      ctx.fill();
    } else {
      // Draw only the first 35%, then mysterious dark curtain!
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw * 0.35, th, [12, 0, 0, 12]);
      ctx.fill();
      ctx.fillStyle = 'rgba(139, 92, 246, 0.36)';
      ctx.fillRect(tx + tw * 0.35, ty, tw * 0.65, th);
      ctx.fillStyle = '#e9d5ff';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('👻 已进入隐形盲区 · 心算节奏按下刹车！', tx + tw * 0.675, ty + 30);
    }

    // Target line
    const targetPx = tx + (this.params.ghostTarget / 100) * tw;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(targetPx, ty - 14);
    ctx.lineTo(targetPx, ty + th + 14);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`🎯 ${this.params.ghostTarget}%`, targetPx, ty - 20);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(
      this.localSubmitted
        ? `揭晓！你停在了 ${this.ghostPos.toFixed(1)}%（误差 ${Math.abs(this.ghostPos - this.params.ghostTarget).toFixed(1)}%）`
        : this.ghostPos <= 35
          ? `当前进度：${this.ghostPos.toFixed(1)}%`
          : '当前进度：??.?%（盲区心算中…）',
      w * 0.5,
      ty + th + 42
    );
  }

  private drawSpeedMash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#090f1c';
    ctx.fillRect(0, 0, w, h);

    const kmh = this.mashCount > 0 ? 18 + this.mashCount * 1.45 : 0;
    const pct = Math.min(1, this.mashCount / 36);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = `900 ${46 + Math.round(this.mashPulse * 8)}px system-ui, sans-serif`;
    ctx.fillText(`${kmh.toFixed(1)} km/h`, w * 0.5, 96);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`已猛击 ${this.mashCount} 次 · 倒计时 ${this.countdownSec.toFixed(1)}s`, w * 0.5, 134);

    // Energy gauge bar
    const bx = 56;
    const bw = w - 112;
    const by = 166;
    const bh = 38;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 19);
    ctx.fill();

    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#38bdf8');
    g.addColorStop(0.5, '#facc15');
    g.addColorStop(1, '#ef4444');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(12, bw * pct), bh, 19);
    ctx.fill();

    // Animated cue slamming toward white ball!
    const ballX = w * 0.68;
    const ballY = 258;
    const pull = 28 + this.mashPulse * 38;
    ctx.strokeStyle = '#e2c18f';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(ballX - 240 - pull, ballY);
    ctx.lineTo(ballX - 18 - pull, ballY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ballX, ballY, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  private drawReflexPot(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const isGo = this.reflexGreen;
    const mySub = this.submissions.get(this.localClientId);
    const falseStart = Boolean(mySub && mySub.stopPos !== undefined && mySub.stopPos < 0);

    ctx.fillStyle = falseStart ? '#450a0a' : isGo ? '#052e16' : '#1c0b0e';
    ctx.fillRect(0, 0, w, h);

    // Big signal light
    const cx = w * 0.5;
    const cy = h * 0.44;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fillStyle = falseStart ? '#ef4444' : isGo ? '#22c55e' : '#dc2626';
    ctx.shadowColor = isGo ? '#4ade80' : '#ef4444';
    ctx.shadowBlur = 32;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(
      falseStart ? '抢跑！' : isGo ? '出杆！' : '稳住…',
      cx,
      cy + 10
    );

    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = isGo ? '#bbf7d0' : '#fecdd3';
    if (falseStart) {
      ctx.fillText('🚨 红灯未灭提前出杆，直接判负垫底！', cx, h * 0.80);
    } else if (mySub && mySub.stopPos && mySub.stopPos > 0) {
      ctx.fillText(`⚡ 闪电反应：${Math.round(mySub.stopPos)} ms！等待其他人完成…`, cx, h * 0.80);
    } else {
      ctx.fillText(
        isGo ? '🟢 绿灯已亮！立刻点击按钮或按 Space！' : '🔴 等待绿灯亮起，切勿提前抢跑！',
        cx,
        h * 0.80
      );
    }
  }
}
