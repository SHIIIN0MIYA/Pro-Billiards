import type { CareerStats } from './CareerManager';
import { type ShotRow, summarize } from '../Honors';
import { zero, collect, add } from './Ability';
import { getLocalDateKey } from '../wallet/SecureWallet';
import type { RuleVariant } from '../constants';
export const ranks = [
  '球房新人',
  '街头球手',
  '球房常客',
  '精英球手',
  '地区冠军',
  '职业选手',
  '台球大师',
  '国际名将',
  '世界冠军',
  '传奇球王',
  '台坛之神',
];
export const colors = [
  '#b4c4d9',
  '#40dcaa',
  '#54d5ff',
  '#6b9fff',
  '#ba8bff',
  '#ffda73',
  '#ff983e',
  '#ff596f',
  '#ebfaff',
  '#efbe57',
  '#96fff5',
];
export function threshold(l: number) {
  if (l <= 1) return 0;
  return Math.round(94 * (l - 1) + 9.7 * (l - 1) ** 2 + 0.026 * (l - 1) ** 3);
}
export function level(xp: number) {
  let l = 1;
  while (l < 100 && xp >= threshold(l + 1)) l++;
  return l;
}
export function legacy(s: CareerStats) {
  const scaled = (x: number, v: number) => Math.max(0, Math.round((Number(x) || 0) * v));
  return {
    历史小局: scaled(s.matchesPlayed, 18),
    获胜小局: scaled(s.matchesWon, 15),
    进球: scaled(s.totalPottedBalls, 2),
    成就: s.unlockedAchievements.length * 50,
    极限胜场: scaled(s.extremeWins, 100),
    清台及三星: scaled(s.runOutCount, 30),
    每日挑战: scaled(s.dailyClears, 30),
  };
}
type Row = { played: number; won: number; run: number; best: number; recent: boolean[] };
const pair = (): Row => ({ played: 0, won: 0, run: 0, best: 0, recent: [] });
export interface Rival {
  name: string;
  total: Row;
  rules: Partial<Record<RuleVariant, Row>>;
}
function duel(r: Row, win: boolean) {
  r.played++;
  r.won += +win;
  r.run = win ? Math.max(0, r.run) + 1 : Math.min(0, r.run) - 1;
  r.best = Math.max(r.best, r.run);
  r.recent = [...r.recent, win].slice(-10);
}
export function relationship(r: Row) {
  if (r.run === 1 && r.recent.slice(-6).join() === 'false,false,false,false,false,true') return '复仇成功';
  if (r.played >= 100) return '百战挚友';
  if (r.played >= 50) return '宿敌';
  if (r.played >= 20 && Math.abs(r.won / r.played - 0.5) <= 0.08) return '一生之敌';
  if (r.played >= 10) return r.won / r.played <= 0.2 ? '天生克星' : '老对手';
  return r.played === 1 ? '初次交锋' : '球友';
}
type Metrics = Record<string, number>;
type Spec = [string, string, number];
const pools: Spec[][] = [
  [
    ['完成比赛', 'played', 2],
    ['合法进球', 'pots', 12],
    ['不犯规出杆', 'clean', 10],
    ['完成比赛', 'played', 3],
    ['赢得一场比赛', 'won', 1],
    ['进攻得手', 'success', 8],
  ],
  [
    ['合法进球', 'pots', 20],
    ['打出两连进', 'chain2', 3],
    ['合法打进制胜球', 'keys', 1],
    ['完成远台进球', 'long', 1],
    ['完成三连进', 'chain3', 1],
    ['进攻得手', 'success', 12],
  ],
  [
    ['翻袋进球', 'bank', 1],
    ['战胜普通及以上 AI', 'normal', 1],
    ['完成三连进', 'chain3', 2],
    ['完成四连进', 'chain4', 1],
    ['获胜', 'won', 2],
    ['合法解球', 'escape', 1],
  ],
  [
    ['战胜专业及以上 AI', 'pro', 1],
    ['完成每日一题', 'daily', 1],
    ['完成内置残局', 'puzzle', 1],
    ['赢得九球比赛', '9ball', 1],
    ['赢得八球比赛', '8ball', 1],
    ['完成斯诺克比赛', 'snooker', 1],
    ['参与真人联机', 'lan', 1],
  ],
  [
    ['完成比赛', 'played', 20],
    ['合法进球', 'pots', 150],
    ['赢得比赛', 'won', 10],
    ['完成三连进', 'chain3', 12],
    ['完成内置残局', 'puzzle', 5],
  ],
  [
    ['打出五连进', 'chain5', 5],
    ['战胜大师及以上 AI', 'master', 3],
    ['翻袋进球', 'bank', 8],
    ['合法打进制胜球', 'keys', 8],
    ['完成四连进', 'chain4', 8],
  ],
];
export const poolSize = pools.reduce((n, p) => n + p.length, 0);
function hash(s: string) {
  let x = 2166136261;
  for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return x >>> 0;
}
export function cycle(now = new Date()) {
  const week = new Date(now);
  week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
  return { day: getLocalDateKey(now), week: getLocalDateKey(week) };
}
const period = (key: string) => ({ key, metrics: {} as Metrics, taken: [] as string[], swap: -1 });
export function create(s: CareerStats, now = new Date()) {
  const { day, week } = cycle(now),
    inherit = legacy(s);
  return {
    v: 1,
    inherit,
    xp: Object.values(inherit).reduce((a, b) => a + b, 0),
    selected: '',
    show: true,
    share: false,
    day: period(day),
    week: period(week),
    milestones: [] as string[],
    seen: [] as string[],
    rivals: {} as Record<string, Rival>,
    recent: [] as number[][],
    aggregate: zero(),
    partial: zero(),
    partyGames: 0, partyWins: 0, partyBest: 0,
    played: 0,
    won: 0,
    watch: 0,
    signs: 0,
    scratch: 0,
    high: 0,
    long: 0,
    aim: 0,
    losses: 0,
    rebound: false,
    clear: 0,
    first: '',
    daily: '',
    lastXp: 0,
  };
}
export type Profile = ReturnType<typeof create>;
export function rotate(g: Profile, now = new Date()) {
  const { day, week } = cycle(now);
  if (day < g.day.key || week < g.week.key) return false;
  if (day > g.day.key) g.day = period(day);
  if (week > g.week.key) g.week = period(week);
  return true;
}
export function tasks(g: Profile, id: string) {
  const used = new Set<string>();
  const indices = pools.map((pool, i) => {
    const weekly = i >= 4,
      slot = weekly ? 'W' + (i - 4) : 'D' + i,
      c = weekly ? g.week : g.day;
    let j = hash(id + slot + c.key) % pool.length;

    while (!weekly && used.has(pool[j][1])) j = (j + 1) % pool.length;
    if (!weekly) used.add(pool[j][1]);
    return j;
  });
  return pools.map((pool, i) => {
    const weekly = i >= 4,
      slot = weekly ? 'W' + (i - 4) : 'D' + i,
      c = weekly ? g.week : g.day;
    let j = indices[i];
    if (!weekly && c.swap === i) {
      const before = j;
      do {
        j = (j + 1) % pool.length;
      } while (j !== before && (used.has(pool[j][1]) || pool[j][1] === pool[before][1]));
    }
    const [label, metric, target] = pool[j];
    const done = Math.min(c.metrics[metric] || 0, target);
    return {
      slot,
      period: c.key,
      label,
      metric,
      target,
      done,
      taken: c.taken.includes(slot),
      coins: [25, 30, 35, 40, 150, 200][i],
      xp: [30, 40, 50, 60, 200, 300][i],
      weekly,
    };
  });
}
export function progress(g: Profile, counts: Metrics) {
  for (const c of [g.day, g.week])
    for (const [k, n] of Object.entries(counts)) c.metrics[k] = (c.metrics[k] || 0) + n;
}
export function puzzle(g: Profile, day: string | null, id: number, now = new Date()) {
  if (!rotate(g, now)) return 0;
  if (day) {
    if (day !== g.day.key || day <= g.daily) return 0;
    g.daily = day;
    progress(g, { daily: 1 });
    g.xp += 30;
    return 30;
  }
  if (!g.day.metrics['puzzle' + id]) progress(g, { puzzle: 1, ['puzzle' + id]: 1 });
  return 0;
}
export type Match = {
  id: string;
  rows: ShotRow[];
  side: number;
  winner: number;
  rule: RuleVariant;
  ai?: string;
  lan: boolean;
  opponent?: { id: string; name: string };
  conceded: boolean;
  sandbox: boolean;
  watch?: boolean;
};
export function settle(g: Profile, m: Match, now = new Date()) {
  if (!m.id || m.sandbox || g.seen.includes(m.id)) return null;
  g.seen = [...g.seen.slice(-399), m.id];
  g.lastXp = 0;
  if (m.conceded || !m.rows.length) return null;
  if (m.side < 0) {
    if (m.watch) g.watch++;
    return null;
  }
  const win = m.winner === m.side;
  if (m.lan && !m.ai && m.opponent && /^[0-9a-f]{32}$/.test(m.opponent.id)) {
    const { name, id } = m.opponent;
    const rival = (g.rivals[id] ??= { name, total: pair(), rules: {} });
    rival.name = name;
    duel(rival.total, win);
    duel((rival.rules[m.rule] ??= pair()), win);
  }
  const own = m.rows.filter((r) => r.who === m.side);
  if (!own.length) return null;
  const p = summarize(m.rows),
    me = p[m.side];
  const pots = (r: ShotRow) => r.skill?.pots ?? (r.value ? 1 : 0);
  let run = 0,
    prev = -1,
    best = 0,
    clear = 0,
    unopposed = true;
  const counts: Metrics = {
    played: 1,
    won: +win,
    pots: 0,
    clean: 0,
    success: 0,
    long: 0,
    keys: 0,
    escape: 0,
    bank: 0,
    lan: +(m.lan && !m.ai),
  };
  for (const r of m.rows) {
    if (r.rack !== prev) {
      unopposed = true;
      run = 0;
      prev = r.rack;
    }
    if (r.who !== m.side) {
      run = 0;
      unopposed = false;
      continue;
    }
    const n = pots(r);
    counts.pots += n;
    counts.clean += +!r.foul;
    counts.success += +(n > 0);
    counts.long += r.skill?.long || 0;
    counts.bank += r.skill?.bank || 0;
    counts.keys += +!!r.key;
    counts.escape += +(!!r.skill?.blocked && !r.foul);
    if (n && r.power >= 0.9) g.high += n;
    if (r.key && unopposed) clear++;
    const was = run;
    run = n ? run + n : 0;
    best = Math.max(run, best);
    for (let i = 2; i <= 5; i++) if (was < i && run >= i) counts['chain' + i] = (counts['chain' + i] || 0) + 1;
  }
  const tier = ['easy', 'normal', 'pro', 'grandmaster', 'extreme'].indexOf(m.ai || '');
  counts[m.rule] = +(win || m.rule === 'snooker');
  if (win) {
    counts.normal = +(tier >= 1);
    counts.pro = +(tier >= 2);
    counts.master = +(tier >= 3);
  }
  g.played++;
  g.won += +win;
  g.clear += clear;
  g.long += counts.long;
  g.scratch += me.scratch;
  g.aim = Math.max(g.aim, me.maxAim);
  if (win && g.losses >= 5) g.rebound = true;
  g.losses = win ? 0 : g.losses + 1;
  const data = collect(own, g.partial);
  add(g.aggregate, data);
  g.recent = [...g.recent.slice(-99), data];
  const valid = rotate(g, now);
  if (valid) progress(g, counts);
  const bonus = valid && win && g.first < g.day.key ? 50 : 0;
  if (bonus) g.first = g.day.key;
  const mult = tier >= 0 ? [0.7, 1, 1.2, 1.5, 2][tier] : m.lan ? 1.4 : 1;
  const xp =
    Math.round((20 + 25 * +win) * mult) +
    Math.min(60, counts.pots * 3) +
    (best >= 5 ? 20 : best >= 3 ? 10 : 0) +
    (clear ? 60 : 0) +
    (me.score > 0 && me.score >= p[1 - m.side].score ? 20 : 0) +
    (win && tier === 4 ? 100 : 0) +
    bonus;
  g.lastXp = xp;
  g.xp += xp;
  return xp;
}
export function titles(g: Profile, s: CareerStats) {
  const lv = level(g.xp);
  const items = ranks.map((name, i) => ({
    name,
    goal: '达到 Lv.' + (i * 10 || 1),
    ok: lv >= (i * 10 || 1),
    rarity: Math.min(4, Math.floor(i / 2.5)),
  }));
  function push(name: string, goal: string, n: number, target: number, rarity = 2) {
    items.push({ name, goal: goal + ' · ' + Math.min(n, target) + '/' + target, ok: n >= target, rarity });
  }
  push('初露锋芒', '胜利', s.matchesWon, 1, 0);
  push('常胜将军', '胜利', s.matchesWon, 100);
  push('横扫千军', '多局零封', s.sweeps, 10);
  push('九球霸主', '九球胜局', s.nineBallWins, 100, 3);
  push('黑八终结者', '八球胜局', s.eightBallWins, 100, 3);
  push('弑神者', '极限大师胜场', s.extremeWins, 1, 4);
  push('诸神黄昏', '极限大师胜场', s.extremeWins, 30, 4);
  push('一杆超人', '一杆清台', g.clear, 1, 3);
  push('几何学博士', '翻袋进球', s.bankPots, 50);
  push('台球艺术家', '弧线进球', s.massePots, 20, 3);
  push('黄金九号', '黄金开球', s.goldenBreaks, 1);
  push('空中飞人', '跳球进球', s.jumpPots, 20);
  push('百步穿杨', '远台进球', g.long, 30);
  push('白球杀手', '洗袋', g.scratch, 100, 1);
  push('大力出奇迹', '九成以上力度进球', g.high, 100, 1);
  push('思考人生', '有效瞄准秒数', Math.floor(g.aim), 60, 1);
  push('观众席常客', '完整观战', g.watch, 30, 1);
  push('气氛组组长', '有效举牌', g.signs, 100, 2);
  push('永不言弃', '五连败后获胜', +g.rebound, 1, 3);
  return items;
}
