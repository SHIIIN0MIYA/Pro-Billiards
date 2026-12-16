import { TABLE } from '../constants';
import type { BilliardsPhysics } from '../physics/BilliardsPhysics';
import type { ShotOutcome } from '../rules/EightBallRules';

export const surfaces = {
  ice: ['冰面', '极滑冰面 · 滚动阻力 −78%'],
  sand: ['沙漠', '粘滞流沙 · 滚动阻力 +220%'],
  spring: ['弹力库边', '超级蹦床 · 撞库加速 1.26×'],
  wide: ['大袋口', '黑洞袋口 · 扩大 65%'],
  narrow: ['小袋口', '魔鬼针眼 · 缩小 32%'],
  dark: ['暗夜', '极黑母球追光（俯视同黑）'],
  mirror: ['镜像', '反转旋转、切角与库边物理'],
  blind: ['神秘球桌', '全盲打 · 隐藏辅助与球面'],
} as const;
export type Surface = keyof typeof surfaces;
export const pool = Object.keys(surfaces) as Surface[];
export const cards = {
  eye: ['洞察之眼', '高亮可进袋口与最佳目标球', '◎', '#5cf5ff'],
  power: ['超级力度', '炮弹爆裂 · 击球速度 +85%', 'ϟ', '#ffd370'],
  shield: ['绝对防御', '抵消一次干扰', '♢', '#c699ff'],
  time: ['时间延长', '本杆增加 5 秒', '◴', '#96efc3'],
  precision: ['精准打击', '±10° 实时磁吸锁袋与宽容进袋', '✧', '#62aeff'],
  dark: ['黑暗降临', '对手陷入极黑窄光圈（俯视同黑）', '☾', '#928fff'],
  retry: ['再来一次', '合法空杆可再击一次', '↻', '#ffab70'],
  mirror: ['镜像诅咒', '反转对手旋转、切角与撞库物理', '⇄', '#ff81a8'],
  fake: ['虚张声势', '偏移对手的辅助线', '≋', '#ef94ff'],
  smoke: ['烟雾障碍', '浓密翻涌烟幕大幅遮挡桌面', '☁', '#8dddd7'],
} as const;
export type Card = keyof typeof cards;
export type Config = {
  rules: Surface[];
  seconds: 0 | 5 | 10 | 15;
  cards: boolean;
  rounds: 0 | 3 | 5 | 10;
  solo?: boolean;
};
export function describe(c?: Config) {
  if (!c) return '常规球房';
  return [
    c.rounds ? '保龄球 · ' + c.rounds + ' 轮' : '',
    c.rules.length > 1 ? '随机乱斗' : c.rules.length ? surfaces[c.rules[0]][0] : '',
    c.cards ? '道具台球' : '',
    c.seconds ? c.seconds + ' 秒/杆' : '',
  ]
    .filter(Boolean)
    .join(' × ');
}
export function rng(key: string) {
  let seed = 2166136261;
  for (let i = 0; i < key.length; i++) seed = Math.imul(seed ^ key.charCodeAt(i), 16777619);
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function draw<T>(values: T[], key: string) {
  const items = values.slice(),
    random = rng(key);
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
export function fresh(config: Config, id: string, rack: number) {
  const available = (Object.keys(cards) as Card[]).filter((k) => config.seconds || k !== 'time');
  const order = draw(config.rules, id),
    surface: Surface | '' = order[(rack - 1) % order.length] || '';
  return {
    surface,
    frozen: false,
    seq: 0,
    ms: config.seconds * 1000,
    placing: false,
    used: false,
    hands: [0, 1].map((i) => (config.cards ? draw(available, id + '/' + rack + '/' + i).slice(0, 3) : [])),
    shield: [false, false],
    effects: [[], []] as Card[][],
    bowling: { round: 1, tries: 0, down: 0, scores: [0, 0], combo: [0, 0], last: '' },
    stage: (surface ? 'wheel' : config.cards ? 'deal' : '') as '' | 'wheel' | 'deal' | 'use',
    elapsed: 0,
    card: null as Card | null,
    owner: 0,
  };
}
export type State = ReturnType<typeof fresh>;
export function resolveCard(d: State, key: Card, who: number) {
  const enemy = 1 - who;
  if (key === 'shield') d.shield[who] = true;
  else if (key === 'time') d.ms += 5000;
  else if (['dark', 'mirror', 'smoke', 'fake'].includes(key)) {
    if (d.shield[enemy]) {
      d.shield[enemy] = false;
      return '绝对防御 · 干扰已抵消';
    }
    d.effects[enemy].push(key);
  } else d.effects[who].push(key);
  return cards[key][0] + ' · 已生效';
}
export function rackPins(p: BilliardsPhysics) {
  p.setupRack('8ball', rng('bowling'));
  let n = 0;
  for (let row = 0; row < 4; row++)
    for (let j = 0; j <= row; j++) {
      const b = p.balls[++n];
      b.x = TABLE.FOOT_SPOT_X + row * TABLE.BALL_RADIUS * 2.24;
      b.z = (j - row / 2) * TABLE.BALL_RADIUS * 2.6;
    }
  for (const b of p.balls.slice(11)) {
    b.pocketed = true;
    b.pocketIndex = -1;
    b.y = -2;
  }
}
export function bowl(s: State['bowling'], who: number, n: number, scratch: boolean, c: Config) {
  s.down += n;
  s.tries++;
  const cleared = s.down === 10,
    strike = cleared && s.tries === 1,
    reset = cleared || s.tries >= 2;
  let points = 10 * n - (scratch ? 20 : 0);
  if (reset) {
    s.combo[who] = strike ? s.combo[who] + 1 : 0;
    points += strike ? 50 + (s.combo[who] > 1 ? 30 : 0) : cleared ? 25 : 0;
  }
  s.scores[who] += points;
  let next = who,
    winner: number | null = null;
  s.last =
    (strike ? '全中' : cleared ? '补中' : '倒 ' + n + ' 球') +
    (scratch ? ' · 洗袋 −20' : '') +
    '　' +
    (points >= 0 ? '+' : '') +
    points;
  if (reset) {
    s.down = s.tries = 0;
    next = c.solo ? 0 : 1 - who;
    if (!next) {
      if (s.round >= c.rounds && (c.solo || s.scores[0] !== s.scores[1]))
        winner = s.scores[1] > s.scores[0] && !c.solo ? 1 : 0;
      else {
        s.round++;
        if (s.round > c.rounds) s.last += ' · 平分加赛';
      }
    }
  }
  const reason = c.solo ? '挑战结束 · ' + s.scores[0] + ' 分' : '保龄球 ' + s.scores.join(' ∶ ');
  const result: ShotOutcome = {
    foul: scratch,
    foulReason: scratch ? '洗袋' : null,
    ballInHand: false,
    behindHeadString: false,
    continueTurn: who === next,
    groupAssigned: null,
    winner,
    winReason: winner === null ? null : reason,
    message: s.last,
    pottedOwnCount: n,
  };
  return { result, reset: reset && winner === null, next, strike };
}
export type Result = {
  pot: number;
  bank: boolean;
  scratch: boolean;
  zone: number;
  pocket: number;
  power: number;
  shooter: number;
  winner: number | null;
  chain: number;
  runout: boolean;
};
export function observe(p: BilliardsPhysics, shooter: number, power: number) {
  const t = p.telemetry,
    ids = t.pocketedBallIds.filter((i) => i !== 0),
    cue = p.getCueBall();
  const cell = (x: number, w: number) => Math.max(0, Math.min(2, Math.floor((x / w + 0.5) * 3)));
  const scratch = t.pocketedBallIds.includes(0);
  return {
    pot: ids.length,
    bank: ids.some((id) => t.cushionHitBallIds.has(id)),
    scratch,
    zone: scratch ? -1 : cell(cue.z, TABLE.WIDTH) * 3 + cell(cue.x, TABLE.LENGTH),
    pocket: p.balls[ids[0]]?.pocketIndex ?? -1,
    power,
    shooter,
    winner: null,
    chain: 0,
    runout: false,
  } as Result;
}
