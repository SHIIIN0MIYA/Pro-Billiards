import { BilliardsPhysics } from '../physics/BilliardsPhysics';
import { SecureWallet } from '../wallet/SecureWallet';

export type PuzzleCategory = 'basic' | 'bank' | 'masse' | 'jump' | 'runout';

export interface PuzzleBallPlacement {
  id: number; // 0 = cue ball, 1..15 = object balls
  x: number;
  z: number;
}

export interface PuzzleDemoShot {
  aimAngle: number;
  power: number;
  spinX: number;
  spinY: number;
  elevationDeg: number;
  label?: string;
}

export interface PuzzleLevel {
  id: number;
  title: string;
  chapter: string;
  category: PuzzleCategory;
  description: string;
  hint: string;
  maxShots: number;
  parShots: number; // Finishing within parShots awards 3 stars!
  targetIds: number[]; // Balls that MUST be pocketed to clear the level (also defines strict order when strictOrder=true)
  obstacleIds?: number[]; // Obstacle balls (forbidden to touch when forbidObstacleContact=true)
  strictOrder?: boolean; // Must pocket targetIds strictly in listed order (e.g. 1 -> 2 -> 3 -> 8)
  forbidObstacleContact?: boolean; // Touching ANY obstacle ball = instant fail!
  requireBankShot?: boolean; // Target ball must hit a cushion before pocketing (Level 4)
  requireCueRailFirst?: boolean; // Cue ball must hit a cushion before first object-ball contact (Level 5)
  requireComboFirstBallId?: number; // Cue ball must contact this ball first to combo target in (Level 14)
  balls: PuzzleBallPlacement[];
  /** Physics-verified master 1-shot demonstration parameters from initial layout */
  demoShot: PuzzleDemoShot;
  /** Full multi-shot clearing sequence (optional; falls back to [demoShot] for 1-shot levels) */
  demoShots?: PuzzleDemoShot[];
}

export interface PuzzleProgressEntry {
  stars: 1 | 2 | 3;
  bestShots: number;
}

export type PuzzleProgressMap = Record<number, PuzzleProgressEntry>;

const PUZZLE_STORAGE_KEY = 'pro3dbilliards_puzzle_progress_v1';

export const PUZZLE_CATEGORY_LABELS: Record<PuzzleCategory | 'all', string> = {
  all: '全部 15 关',
  basic: '基础走位',
  bank: '翻袋解球',
  masse: '弧线扎杆',
  jump: '跳球越障',
  runout: '清台残局',
};

/**
 * 15 handcrafted, physically calibrated billiard puzzle levels across 5 escalating chapters!
 * Table playing surface: x ∈ [-1.27, +1.27], z ∈ [-0.635, +0.635]
 * Pockets: 0:(-1.24,-0.61), 1:(+1.24,-0.61), 2:(+1.24,+0.61), 3:(-1.24,+0.61), 4:(0,-0.68), 5:(0,+0.68)
 */
export const PUZZLE_LEVELS: PuzzleLevel[] = [
  // ==================== CHAPTER 1: 基础精准与走位 (1-3) ====================
  {
    id: 1,
    title: '一剑封喉',
    chapter: '第 1 章 · 基础走位',
    category: 'basic',
    description: '1 杆将黑 8 稳稳送入右上角袋，熟悉瞄准与发力节奏。',
    hint: '正对 8 号球中低力度（35%–50%）直推入右上角袋即可拿满 3 星！',
    maxShots: 2,
    parShots: 1,
    targetIds: [8],
    balls: [
      { id: 0, x: 0.12, z: -0.04 },
      { id: 8, x: 0.78, z: -0.37 },
    ],
    demoShot: { aimAngle: -0.4676, power: 0.46, spinX: 0, spinY: 0, elevationDeg: 5, label: '直推黑八入右上角袋' },
  },
  {
    id: 2,
    title: '低杆拉回连收',
    chapter: '第 1 章 · 基础走位',
    category: 'basic',
    description: '按顺序依次打进 1 号 ➔ 黑 8（限 3 杆，2 杆内收台 3 星）！',
    hint: '先用低杆打进 1 号球进中上袋，拉回母球后再把黑 8 送入左上角袋（不可先打进黑 8）。',
    maxShots: 3,
    parShots: 2,
    targetIds: [1, 8],
    strictOrder: true,
    balls: [
      { id: 0, x: 0.0, z: 0.14 },
      { id: 1, x: 0.0, z: -0.44 },
      { id: 8, x: -0.68, z: -0.28 },
    ],
    demoShot: { aimAngle: -1.5868, power: 0.46, spinX: 0, spinY: -0.35, elevationDeg: 5, label: '低杆打进 1 号并走位黑 8' },
    demoShots: [
      { aimAngle: -1.5868, power: 0.46, spinX: 0, spinY: -0.35, elevationDeg: 5, label: '低杆打进 1 号并走位黑 8' },
      { aimAngle: -2.9361, power: 0.46, spinX: 0, spinY: 0, elevationDeg: 5, label: '稳收黑 8 入左上角袋' },
    ],
  },
  {
    id: 3,
    title: '高杆跟进三连收',
    chapter: '第 1 章 · 基础走位',
    category: 'basic',
    description: '按顺序依次打进 1 ➔ 2 ➔ 黑 8（限 4 杆，3 杆连收 3 星）！',
    hint: '第一杆顺推 1 号进右上角袋，再借高杆跟进依次将 2 号与黑 8 按序送入袋中。',
    maxShots: 4,
    parShots: 3,
    targetIds: [1, 2, 8],
    strictOrder: true,
    balls: [
      { id: 0, x: -0.62, z: -0.20 },
      { id: 1, x: 0.25, z: -0.38 },
      { id: 2, x: 0.68, z: 0.28 },
      { id: 8, x: 0.96, z: 0.44 },
    ],
    demoShot: { aimAngle: -0.048, power: 0.55, spinX: 0, spinY: 0, elevationDeg: 5, label: '顺推 1 号进右上角袋' },
    demoShots: [
      { aimAngle: -0.048, power: 0.55, spinX: 0, spinY: 0, elevationDeg: 5, label: '顺推 1 号进右上角袋' },
      { aimAngle: -0.0222, power: 0.58, spinX: 0, spinY: 0.35, elevationDeg: 5, label: '高杆连收 2 号与黑 8 清台' },
    ],
  },

  // ==================== CHAPTER 2: 翻袋与库边解球 (4-6) ====================
  {
    id: 4,
    title: '中台一库翻袋',
    chapter: '第 2 章 · 翻袋解球',
    category: 'bank',
    description: '必须将黑 8 撞击上库反弹翻进中下袋（直接进袋无效，限 2 杆）！',
    hint: '瞄准黑 8 偏右侧击向上库，借反射角将黑 8 稳稳翻进正对面的中下袋（力度约 62%）。',
    maxShots: 2,
    parShots: 1,
    targetIds: [8],
    requireBankShot: true,
    balls: [
      { id: 0, x: -0.08, z: -0.02 },
      { id: 8, x: 0.14, z: -0.52 },
    ],
    demoShot: { aimAngle: -1.087, power: 0.62, spinX: 0, spinY: 0, elevationDeg: 5, label: '撞上库反弹翻进中下袋' },
  },
  {
    id: 5,
    title: '上库解球绝杀',
    chapter: '第 2 章 · 翻袋解球',
    category: 'bank',
    description: '红 3 号障碍球绝对禁碰！白球须先击上库反弹绕过 3 号，将袋口黑 8 解进。',
    hint: '向上库中偏右位置击出 75% 力度一库解球，绕过红 3 号精准撞进右上袋口黑 8（碰到 3 号直接判负）！',
    maxShots: 3,
    parShots: 1,
    targetIds: [8],
    obstacleIds: [3],
    forbidObstacleContact: true,
    requireCueRailFirst: true,
    balls: [
      { id: 0, x: -0.38, z: 0.08 },
      { id: 3, x: 0.28, z: -0.16 },
      { id: 8, x: 1.06, z: -0.50 },
    ],
    demoShot: { aimAngle: -0.53, power: 0.75, spinX: 0, spinY: 0, elevationDeg: 5, label: '上库一库解球绕过 3 号绝杀' },
  },
  {
    id: 6,
    title: '双角大薄球',
    chapter: '第 2 章 · 翻袋解球',
    category: 'bank',
    description: '按顺序依次打进 2 号 ➔ 黑 8，挑战大角度薄切与走位衔接（限 3 杆）。',
    hint: '先薄切进 2 号球，再利用自然分离角滑向台面衔接黑 8，不可先打进黑 8。',
    maxShots: 3,
    parShots: 2,
    targetIds: [2, 8],
    strictOrder: true,
    balls: [
      { id: 0, x: -0.32, z: 0.16 },
      { id: 2, x: 0.72, z: -0.26 },
      { id: 8, x: 0.64, z: 0.34 },
    ],
    demoShot: { aimAngle: 0.6834, power: 0.68, spinX: 0, spinY: 0, elevationDeg: 5, label: '大薄切精准入袋' },
    demoShots: [
      { aimAngle: 0.6834, power: 0.68, spinX: 0, spinY: 0, elevationDeg: 5, label: '大薄切打进 2 号球' },
      { aimAngle: 2.5177, power: 0.58, spinX: 0, spinY: 0, elevationDeg: 5, label: '顺势收下黑 8 清台' },
    ],
  },

  // ==================== CHAPTER 3: 扎杆弧线球特训 (7-9) ====================
  {
    id: 7,
    title: '初试小弧线（Masse）',
    chapter: '第 3 章 · 弧线扎杆',
    category: 'masse',
    description: '紫 4 号障碍球绝对禁碰！用扎杆弧线绕过 4 号直接打进袋口黑 8。',
    hint: '点开右侧击球点：抬杆 45° + 强左塞（约 82%）+ 52% 力度，观察实时弧线绕过 4 号球（碰到 4 号直接判负）！',
    maxShots: 3,
    parShots: 1,
    targetIds: [8],
    obstacleIds: [4],
    forbidObstacleContact: true,
    balls: [
      { id: 0, x: -0.34, z: -0.18 },
      { id: 4, x: 0.26, z: -0.31 },
      { id: 8, x: 1.02, z: -0.49 },
    ],
    demoShot: { aimAngle: 0.0059, power: 0.52, spinX: -0.82, spinY: -0.1, elevationDeg: 45, label: '45° 强左塞弧线绕过 4 号球' },
  },
  {
    id: 8,
    title: '极限香蕉球绕障',
    chapter: '第 3 章 · 弧线扎杆',
    category: 'masse',
    description: '4、5 号双障碍墙绝对禁碰！用大香蕉球绕过屏障绝杀黑 8。',
    hint: '抬角 45° + 强左塞（82%）+ 82% 力度，开启「锁力微调」精准绕过 4、5 号双球墙！',
    maxShots: 3,
    parShots: 1,
    targetIds: [8],
    obstacleIds: [4, 5],
    forbidObstacleContact: true,
    balls: [
      { id: 0, x: -0.46, z: 0.02 },
      { id: 4, x: 0.12, z: -0.05 },
      { id: 5, x: 0.20, z: -0.15 },
      { id: 8, x: 1.06, z: -0.48 },
    ],
    demoShot: { aimAngle: -0.3578, power: 0.82, spinX: -0.82, spinY: -0.1, elevationDeg: 45, label: '极限左塞香蕉球绕过双球墙' },
  },
  {
    id: 9,
    title: '弧线破阵清双球',
    chapter: '第 3 章 · 弧线扎杆',
    category: 'masse',
    description: '禁碰 3 号障碍球！按顺序先弧线绕障进 1 号，再收左下黑 8（1 ➔ 8）。',
    hint: '第一杆用 45° 强左塞弧线绕过 3 号打进 1 号，第二杆稳收黑 8（触碰 3 号或先打进黑 8 均判负）。',
    maxShots: 3,
    parShots: 2,
    targetIds: [1, 8],
    obstacleIds: [3],
    strictOrder: true,
    forbidObstacleContact: true,
    balls: [
      { id: 0, x: -0.18, z: -0.12 },
      { id: 3, x: 0.36, z: -0.28 },
      { id: 1, x: 1.02, z: -0.48 },
      { id: 8, x: -0.84, z: 0.36 },
    ],
    demoShot: { aimAngle: 0.0585, power: 0.52, spinX: -0.82, spinY: -0.1, elevationDeg: 45, label: '45° 弧线绕过 3 号打进 1 号' },
    demoShots: [
      { aimAngle: 0.0585, power: 0.52, spinX: -0.82, spinY: -0.1, elevationDeg: 45, label: '45° 弧线绕过 3 号打进 1 号' },
      { aimAngle: 1.8388, power: 0.58, spinX: 0, spinY: 0, elevationDeg: 5, label: '精准收进左下黑 8 清台' },
    ],
  },

  // ==================== CHAPTER 4: 跳球越障绝技 (10-12) ====================
  {
    id: 10,
    title: '凌空一跃（Jump Shot）',
    chapter: '第 4 章 · 跳球越障',
    category: 'jump',
    description: '红 3 号障碍球绝对禁碰！用跳球干净飞越 3 号球，将正前方袋口黑 8 击入。',
    hint: '打开击球点：中心击球 + 抬杆 50°（跳球越障）+ 70% 力度，母球凌空越过 3 号球直击黑 8！',
    maxShots: 3,
    parShots: 1,
    targetIds: [8],
    obstacleIds: [3],
    forbidObstacleContact: true,
    balls: [
      { id: 0, x: -0.28, z: -0.02 },
      { id: 3, x: -0.05, z: -0.12 },
      { id: 8, x: 1.00, z: -0.49 },
    ],
    demoShot: { aimAngle: -0.3519, power: 0.70, spinX: 0, spinY: 0, elevationDeg: 50, label: '50° 中心跳球腾空跃过 3 号绝杀' },
  },
  {
    id: 11,
    title: '飞越双人墙',
    chapter: '第 4 章 · 跳球越障',
    category: 'jump',
    description: '3、4 号双球人墙绝对禁碰！唯有高弧跳球才能正面零触碰翻越城墙绝杀黑 8。',
    hint: '中心击球 + 50° 抬杆 + 78% 力度直瞄黑 8，母球凌空飞越双球人墙！',
    maxShots: 3,
    parShots: 1,
    targetIds: [8],
    obstacleIds: [3, 4],
    forbidObstacleContact: true,
    balls: [
      { id: 0, x: -0.34, z: 0.04 },
      { id: 3, x: -0.10, z: -0.02 },
      { id: 4, x: -0.06, z: -0.10 },
      { id: 8, x: 1.04, z: -0.48 },
    ],
    demoShot: { aimAngle: -0.3904, power: 0.78, spinX: 0, spinY: 0, elevationDeg: 50, label: '50° 高弧跳球飞越双人墙' },
  },
  {
    id: 12,
    title: '腾空斩将再清黑八',
    chapter: '第 4 章 · 跳球越障',
    category: 'jump',
    description: '禁碰 3 号障碍球！按顺序先跳球越障进 2 号，再收黑 8（2 ➔ 8，限 3 杆）。',
    hint: '第一杆 50° 中心跳球（62% 力度）零触碰跃过 3 号打进 2 号，第 2 杆再收右下角黑 8！',
    maxShots: 3,
    parShots: 2,
    targetIds: [2, 8],
    obstacleIds: [3],
    strictOrder: true,
    forbidObstacleContact: true,
    balls: [
      { id: 0, x: -0.32, z: 0.02 },
      { id: 3, x: -0.08, z: -0.09 },
      { id: 2, x: 0.98, z: -0.48 },
      { id: 8, x: 0.88, z: 0.40 },
    ],
    demoShot: { aimAngle: -0.5472, power: 0.62, spinX: 0, spinY: 0, elevationDeg: 50, label: '50° 跳球越过 3 号打进 2 号' },
    demoShots: [
      { aimAngle: -0.5472, power: 0.62, spinX: 0, spinY: 0, elevationDeg: 50, label: '50° 跳球越过 3 号打进 2 号' },
      { aimAngle: 1.4377, power: 0.72, spinX: 0, spinY: 0, elevationDeg: 5, label: '稳收右下角黑 8 清台' },
    ],
  },

  // ==================== CHAPTER 5: 职业清台残局 (13-15) ====================
  {
    id: 13,
    title: '三球蛇形清台',
    chapter: '第 5 章 · 清台残局',
    category: 'runout',
    description: '按顺序依次打进 1 ➔ 2 ➔ 黑 8（限 4 杆，3 杆一气呵成 3 星）！',
    hint: '先收中上袋 1 号，再切左上 2 号走位下方，最后稳稳收下黑 8（不可乱序进袋）。',
    maxShots: 4,
    parShots: 3,
    targetIds: [1, 2, 8],
    strictOrder: true,
    balls: [
      { id: 0, x: -0.22, z: 0.24 },
      { id: 1, x: -0.02, z: -0.36 },
      { id: 2, x: -0.82, z: -0.34 },
      { id: 8, x: 0.76, z: 0.34 },
    ],
    demoShot: { aimAngle: -1.222, power: 0.48, spinX: 0, spinY: 0, elevationDeg: 5, label: '轻推中上袋 1 号定杆走位' },
    demoShots: [
      { aimAngle: -1.222, power: 0.48, spinX: 0, spinY: 0, elevationDeg: 5, label: '轻推中上袋 1 号定杆走位' },
      { aimAngle: 3.0548, power: 0.72, spinX: 0, spinY: 0, elevationDeg: 5, label: '切进左上 2 号走位下方' },
      { aimAngle: 1.9858, power: 0.58, spinX: 0, spinY: 0, elevationDeg: 5, label: '收进黑 8 完美三连清台' },
    ],
  },
  {
    id: 14,
    title: '9 球传球一杆绝杀',
    chapter: '第 5 章 · 清台残局',
    category: 'runout',
    description: '经典 9 球 Combo 传球绝杀！白球必须先碰 1 号球，由 1 号球将 9 号球撞入袋中。',
    hint: '白球正对 1 号球中心微调，借力由 1 号球将正前方的 9 号球直接传进右上角袋（直接打 9 号无效）！',
    maxShots: 2,
    parShots: 1,
    targetIds: [9],
    requireComboFirstBallId: 1,
    balls: [
      { id: 0, x: 0.26, z: -0.14 },
      { id: 1, x: 0.86, z: -0.425 },
      { id: 9, x: 1.07, z: -0.525 },
    ],
    demoShot: { aimAngle: -0.4455, power: 0.52, spinX: 0, spinY: 0, elevationDeg: 5, label: '白球击打 1 号传进 9 号绝杀' },
  },
  {
    id: 15,
    title: '大师终极残局',
    chapter: '第 5 章 · 清台残局',
    category: 'runout',
    description: '终极毕业考核：绝对禁碰 4 号障碍球，严格按序清光 1 ➔ 2 ➔ 3 ➔ 黑 8（限 5 杆，4 杆满星）！',
    hint: '按序先收中上 1 号，再高杆切进 2 号、轻推 3 号，最后低杆绝杀左下黑 8，全程切勿触碰 4 号障碍球！',
    maxShots: 5,
    parShots: 4,
    targetIds: [1, 2, 3, 8],
    obstacleIds: [4],
    strictOrder: true,
    forbidObstacleContact: true,
    balls: [
      { id: 0, x: -0.35, z: 0.18 },
      { id: 1, x: 0.02, z: -0.38 },
      { id: 2, x: 0.84, z: -0.36 },
      { id: 3, x: 0.82, z: 0.38 },
      { id: 4, x: 0.22, z: 0.12 },
      { id: 8, x: -0.88, z: 0.40 },
    ],
    demoShot: { aimAngle: -0.9309, power: 0.34, spinX: 0, spinY: 0, elevationDeg: 5, label: '稳收中上 1 号开启清台' },
    demoShots: [
      { aimAngle: -0.9309, power: 0.34, spinX: 0, spinY: 0, elevationDeg: 5, label: '稳收中上 1 号开启清台' },
      { aimAngle: 2.912, power: 0.62, spinX: 0, spinY: 0, elevationDeg: 5, label: '精准切进 2 号顺势走位' },
      { aimAngle: 0.739773, power: 0.48, spinX: 0, spinY: 0, elevationDeg: 5, label: '轻推 3 号入右下角袋' },
      { aimAngle: -3.135403, power: 0.48, spinX: 0, spinY: -0.2, elevationDeg: 5, label: '精准低杆绝杀左下黑 8 完美通关' },
    ],
  },
];

/**
 * Fast live deterministic 1-shot solver for when the player requests a Computer Demo
 * AFTER already taking 1+ shots in a multi-shot puzzle!
 */
export function solveLivePuzzleDemoShot(
  livePhysics: BilliardsPhysics,
  level: PuzzleLevel
): PuzzleDemoShot {
  const cue = livePhysics.getCueBall();
  const remainingTargets = level.targetIds
    .map((id) => livePhysics.balls[id])
    .filter((b) => b && !b.pocketed && !b.pocketing);
  if (!cue || cue.pocketed || remainingTargets.length === 0) {
    return level.demoShot;
  }

  const placed: PuzzleBallPlacement[] = [];
  for (const b of livePhysics.balls) {
    if (!b.pocketed && !b.pocketing) {
      placed.push({ id: b.id, x: b.x, z: b.z });
    }
  }

  const obs = level.obstacleIds ?? [];
  const sim = new BilliardsPhysics();

  const tryCand = (cand: PuzzleDemoShot): boolean => {
    sim.setupCustomLayout(placed);
    sim.strikeCueBall(
      Math.cos(cand.aimAngle),
      Math.sin(cand.aimAngle),
      cand.power,
      cand.spinX,
      cand.spinY,
      cand.elevationDeg
    );
    for (let i = 0; i < 420; i++) {
      sim.step(1 / 60);
      if (!sim.isMoving()) break;
    }
    const potted = sim.telemetry.pocketedBallIds;
    if (potted.includes(0)) return false;
    if (obs.some((id) => potted.includes(id))) return false;
    return level.targetIds.some((id) => potted.includes(id));
  };

  // 1. Try direct / ghost-ball cut shots toward every pocket for each remaining target
  const R = 0.028575;
  for (const t of remainingTargets) {
    for (const pk of livePhysics.pockets) {
      const ptx = pk.x - t.x;
      const ptz = pk.z - t.z;
      const dist = Math.hypot(ptx, ptz);
      if (dist < 0.04) continue;
      const gx = t.x - (ptx / dist) * (R * 2);
      const gz = t.z - (ptz / dist) * (R * 2);
      const baseA = Math.atan2(gz - cue.z, gx - cue.x);
      for (const da of [0, -0.02, 0.02, -0.04, 0.04]) {
        for (const p of [0.48, 0.62, 0.36]) {
          const cand: PuzzleDemoShot = {
            aimAngle: baseA + da,
            power: p,
            spinX: 0,
            spinY: 0,
            elevationDeg: 5,
            label: `精准切进 ${t.id} 号球`,
          };
          if (tryCand(cand)) return cand;
        }
      }
    }
  }

  // 2. Fallback: quick Jump Shot sweep toward primary target
  const primary = remainingTargets[0];
  const baseA = Math.atan2(primary.z - cue.z, primary.x - cue.x);
  for (const da of [0, -0.04, 0.04, -0.08, 0.08]) {
    const cand: PuzzleDemoShot = {
      aimAngle: baseA + da,
      power: 0.68,
      spinX: 0,
      spinY: 0,
      elevationDeg: 50,
      label: `跳球攻打 ${primary.id} 号球`,
    };
    if (tryCand(cand)) return cand;
  }

  return {
    aimAngle: baseA,
    power: 0.52,
    spinX: 0,
    spinY: 0,
    elevationDeg: 5,
    label: `瞄准 ${primary.id} 号球`,
  };
}

export function loadPuzzleProgress(): PuzzleProgressMap {
  try {
    const raw = localStorage.getItem(PUZZLE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as PuzzleProgressMap;
  } catch {
    return {};
  }
}

export function savePuzzleResult(levelId: number, stars: 1 | 2 | 3, shots: number): PuzzleProgressMap {
  const map = loadPuzzleProgress();
  const prev = map[levelId];
  if (!prev || stars > prev.stars || (stars === prev.stars && shots < prev.bestShots)) {
    map[levelId] = { stars, bestShots: shots };
    if (!SecureWallet.isTestMode()) {
      try {
        localStorage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(map));
      } catch {}
    }
  }
  return map;
}

export function getTotalPuzzleStars(map?: PuzzleProgressMap): number {
  const prog = map ?? loadPuzzleProgress();
  let sum = 0;
  for (const lvl of PUZZLE_LEVELS) {
    sum += prog[lvl.id]?.stars ?? 0;
  }
  return sum;
}
