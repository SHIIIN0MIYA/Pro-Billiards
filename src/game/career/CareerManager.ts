import { ArenaTheme, CueSkin } from '../constants';
import { getTotalPuzzleStars, loadPuzzleProgress } from '../puzzle/PuzzleLevels';
import { SecureWallet } from '../wallet/SecureWallet';
import type { AIDifficulty } from '../rules/EightBallRules';

export const ACHIEVEMENT_CATEGORIES = ['AI 挑战', '生涯', '球局规则', '击球技巧', '残局', '竞技'] as const;
export type AchievementCategory = typeof ACHIEVEMENT_CATEGORIES[number];

export interface CareerStats {
  extremeWins: number;
  defeatedAI: AIDifficulty[];
  slayerFrame: boolean;
  bestSingleShot: number;
  calledWins: number;
  dailyClears: number;
  lanWins: number;
  bestOfFiveWins: number;
  sweeps: number;
  matchesPlayed: number;
  matchesWon: number;
  eightBallWins: number;
  nineBallWins: number;
  snookerWins: number;
  snookerBestBreak: number;
  totalPottedBalls: number;
  bestStreak: number;
  runOutCount: number;
  massePots: number;
  jumpPots: number;
  bankPots: number;
  goldenBreaks: number;
  chalkCount: number;
  unlockedAchievements: string[];
  /** When true (default), all cue skins & limited arenas can be freely switched without waiting for unlocks */
  freeUnlockAll: boolean;
}

export interface AchievementDef {
  category: AchievementCategory;
  id: string;
  icon: string;
  title: string;
  desc: string;
  rewardText?: string;
  progress: (stats: CareerStats, puzzleStars: number) => { cur: number; target: number };
}

function milestone(
  category: AchievementCategory, id: string, icon: string, title: string, desc: string,
  target: number, value: (s: CareerStats, stars: number) => number, rewardText?: string
): AchievementDef {
  return { category, id, icon, title, desc, rewardText,
    progress: (s, stars) => ({ cur: Math.min(target, value(s, stars)), target }) };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  milestone('AI 挑战', 'god_slayer', '⚡', '弑神者 · God Slayer', '首次赢下对阵极限大师的整场比赛', 1,
    s => s.extremeWins, '首胜额外 1000 金币 · 动态头像框 · 曜蚀帝君皮肤'),
  milestone('AI 挑战', 'beat_easy', '🌱', '初试球杆', '战胜新手 AI', 1, s => +s.defeatedAI.includes('easy')),
  milestone('AI 挑战', 'beat_normal', '🛡️', '站稳脚跟', '战胜进阶 AI', 1, s => +s.defeatedAI.includes('normal')),
  milestone('AI 挑战', 'beat_pro', '🎯', '出师之战', '战胜大师 AI', 1, s => +s.defeatedAI.includes('pro')),
  milestone('AI 挑战', 'beat_grandmaster', '👑', '夺冠之夜', '战胜超级大师 AI', 1, s => +s.defeatedAI.includes('grandmaster')),
  milestone('AI 挑战', 'slayer_three', '🌩️', '再破极限', '累计战胜极限大师 3 场', 3, s => s.extremeWins),
  milestone('AI 挑战', 'all_rivals', '🏔️', '登顶', '五档 AI 各战胜至少一次', 5, s => s.defeatedAI.length),
  milestone('生涯', 'ten_racks', '📅', '常客', '完成 10 局正规比赛', 10, s => s.matchesPlayed),
  milestone('生涯', 'wins_25', '🏅', '胜局收藏家', '累计赢得 25 局正规比赛', 25, s => s.matchesWon),
  milestone('生涯', 'pots_300', '🌌', '满天星', '累计打进 300 颗目标球', 300, s => s.totalPottedBalls),
  milestone('竞技', 'bo5', '🥇', '长局之王', '赢下一场五局三胜的比赛', 1, s => s.bestOfFiveWins),
  milestone('球局规则', 'eight_win', '🎱', '黑八定局', '赢得 1 局美式 8 球', 1, s => s.eightBallWins),
  milestone('球局规则', 'called_win', '📍', '说到做到', '全程开启每球指袋，赢得 1 局美式台球', 1, s => s.calledWins),
  milestone('球局规则', 'gold_break', '🌠', '黄金开球', '开球直接打进 9 号球并获胜', 1, s => s.goldenBreaks),
  milestone('球局规则', 'snooker_win', '🔴', '红与彩', '赢得 1 局斯诺克', 1, s => s.snookerWins),
  milestone('球局规则', 'break_30', '📈', '渐入佳境', '斯诺克单杆拿下 30 分', 30, s => s.snookerBestBreak),
  milestone('球局规则', 'century', '💯', '单杆破百', '斯诺克单杆拿下 100 分', 100, s => s.snookerBestBreak),
  milestone('球局规则', 'all_rules', '🔱', '三冠球王', '8 球、9 球和斯诺克各赢至少一局', 3,
    s => [s.eightBallWins, s.nineBallWins, s.snookerWins].filter(n => n > 0).length),
  milestone('击球技巧', 'bank', '↪️', '借库入袋', '打进一颗碰过库边的目标球', 1, s => s.bankPots),
  milestone('击球技巧', 'double', '✌️', '一箭双雕', '一杆打进 2 颗目标球且不犯规', 2, s => s.bestSingleShot),
  milestone('击球技巧', 'triple', '💥', '三连响', '一杆打进 3 颗目标球且不犯规', 3, s => s.bestSingleShot),
  milestone('击球技巧', 'streak_6', '☄️', '势不可挡', '单局达成 6 连进', 6, s => s.bestStreak),
  milestone('击球技巧', 'trick_set', '🪄', '特技全能', '分别通过跳球、扎杆和翻袋进球', 3,
    s => [s.jumpPots, s.massePots, s.bankPots].filter(n => n > 0).length),
  milestone('残局', 'first_star', '⭐', '解题新手', '在残局闯关中获得第一颗星', 1, (_, stars) => stars),
  milestone('残局', 'stars_30', '🌟', '摘星高手', '残局闯关累计获得 30 颗星', 30, (_, stars) => stars),
  milestone('残局', 'perfect_puzzles', '✨', '满星毕业', '15 关残局全部三星通关', 45, (_, stars) => stars),
  milestone('残局', 'daily_3', '🗓️', '每日赴约', '在 3 个不同日期通关每日挑战', 3, s => s.dailyClears),
  milestone('竞技', 'lan_first', '📡', '隔桌交锋', '赢得首场局域网真人对战', 1, s => s.lanWins),
  milestone('竞技', 'lan_10', '⚔️', '联机常胜客', '累计赢得 10 场局域网真人对战', 10, s => s.lanWins),
  milestone('竞技', 'sweep', '🧹', '横扫', '在三局两胜或五局三胜中零封对手', 1, s => s.sweeps),
  {
    id: 'first_win',
    category: '生涯',
    icon: '🏆',
    title: '初露锋芒',
    desc: '赢得首局正规比赛（人机 / 联机 / 同屏）',
    rewardText: '解锁「碳纤维球杆」推荐印记',
    progress: (s) => ({ cur: Math.min(1, s.matchesWon), target: 1 }),
  },
  {
    id: 'sharpshooter',
    category: '击球技巧',
    icon: '🔥',
    title: '连珠箭',
    desc: '单局达成 3 连进及以上',
    progress: (s) => ({ cur: Math.min(3, s.bestStreak), target: 3 }),
  },
  {
    id: 'curve_artist',
    category: '击球技巧',
    icon: '🌀',
    title: '弧线魔术师',
    desc: '使用扎杆弧线球（抬角 ≥ 20° + 侧旋）打进目标球',
    rewardText: '解锁限定球馆「赛博霓虹球馆」',
    progress: (s) => ({ cur: Math.min(1, s.massePots), target: 1 }),
  },
  {
    id: 'sky_walker',
    category: '击球技巧',
    icon: '🦘',
    title: '凌空飞跃',
    desc: '使用跳球越障（Jump Shot）打进目标球',
    rewardText: '解锁「玄黑紫金球杆」',
    progress: (s) => ({ cur: Math.min(1, s.jumpPots), target: 1 }),
  },
  {
    id: 'nineball_champ',
    category: '球局规则',
    icon: '🟡',
    title: '9 球之王',
    desc: '赢得 1 局美式 9 球比赛',
    rewardText: '解锁限定球馆「复古木屋俱乐部」',
    progress: (s) => ({ cur: Math.min(1, s.nineBallWins), target: 1 }),
  },
  {
    id: 'runout_king',
    category: '击球技巧',
    icon: '👑',
    title: '清台大师',
    desc: '完成 1 次一杆清台或残局 3 星满分通关',
    rewardText: '解锁「奢华大师球杆」',
    progress: (s) => ({ cur: Math.min(1, s.runOutCount), target: 1 }),
  },
  {
    id: 'puzzle_pro',
    category: '残局',
    icon: '🧩',
    title: '残局达人',
    desc: '在 15 关残局闯关中累计获得 15 颗星',
    progress: (_s, stars) => ({ cur: Math.min(15, stars), target: 15 }),
  },
  {
    id: 'chalk_ritual',
    category: '击球技巧',
    icon: '🟦',
    title: '仪式感拉满',
    desc: '出杆前累计轻擦巧粉 5 次',
    progress: (s) => ({ cur: Math.min(5, s.chalkCount), target: 5 }),
  },
  {
    id: 'veteran',
    category: '生涯',
    icon: '🎱',
    title: '百战球手',
    desc: '累计打进 30 颗目标球',
    progress: (s) => ({ cur: Math.min(30, s.totalPottedBalls), target: 30 }),
  },
  {
    id: 'grandmaster',
    category: '生涯',
    icon: '💎',
    title: '传奇大师',
    desc: '累计赢得 5 局正规比赛',
    progress: (s) => ({ cur: Math.min(5, s.matchesWon), target: 5 }),
  },
];

export const CUE_UNLOCK_REQUIREMENT: Record<CueSkin, { achievementId?: string; shopItemId?: string; label: string }> = {
  'classic-maple': { label: '默认拥有' },
  'carbon-pro': { achievementId: 'first_win', label: '成就「初露锋芒」' },
  'royal-master': { achievementId: 'runout_king', label: '成就「清台大师」' },
  'obsidian-violet': { achievementId: 'sky_walker', label: '成就「凌空飞跃」' },
  'frost-dragon': { shopItemId: 'cue:frost-dragon', label: '精品商店兑换 (260🪙)' },
  'magma-ember': { shopItemId: 'cue:magma-ember', label: '精品商店兑换 (360🪙)' },
  'nebula-aurora': { shopItemId: 'cue:nebula-aurora', label: '精品商店兑换 (480🪙)' },
  'imperial-jade': { shopItemId: 'cue:imperial-jade', label: '精品商店兑换 (620🪙)' },
  'jade-bamboo': { shopItemId: 'cue:jade-bamboo', label: '精品商店兑换 (280🪙)' },
  'redline-engine': { shopItemId: 'cue:redline-engine', label: '精品商店兑换 (340🪙)' },
  'opal-butterfly': { shopItemId: 'cue:opal-butterfly', label: '精品商店兑换 (400🪙)' },
  'seraph-plume': { shopItemId: 'cue:seraph-plume', label: '精品商店兑换 (480🪙)' },
  'panda-dumpling': { shopItemId: 'cue:panda-dumpling', label: '精品商店兑换 (280🪙)' },
  'maple-lacquer': { shopItemId: 'cue:maple-lacquer', label: '精品商店兑换 (340🪙)' },
  'reactor-core': { shopItemId: 'cue:reactor-core', label: '精品商店兑换 (400🪙)' },
  'solar-scepter': { shopItemId: 'cue:solar-scepter', label: '精品商店兑换 (480🪙)' },
};

export const ARENA_UNLOCK_REQUIREMENT: Record<ArenaTheme, { achievementId?: string; label: string }> = {
  tournament: { label: '默认拥有' },
  'cyber-neon': { achievementId: 'curve_artist', label: '成就「弧线魔术师」' },
  'vintage-lodge': { achievementId: 'nineball_champ', label: '成就「9 球之王」' },
};

const CAREER_STORAGE_KEY = 'pro3dbilliards_career_v1';

function createDefaultCareer(): CareerStats {
  return {
    extremeWins: 0,
    defeatedAI: [],
    slayerFrame: true,
    bestSingleShot: 0,
    calledWins: 0,
    dailyClears: 0,
    lanWins: 0,
    bestOfFiveWins: 0,
    sweeps: 0,
    matchesPlayed: 0,
    matchesWon: 0,
    eightBallWins: 0,
    nineBallWins: 0,
    snookerWins: 0,
    snookerBestBreak: 0,
    totalPottedBalls: 0,
    bestStreak: 0,
    runOutCount: 0,
    massePots: 0,
    jumpPots: 0,
    bankPots: 0,
    goldenBreaks: 0,
    chalkCount: 0,
    unlockedAchievements: [],
    freeUnlockAll: true,
  };
}

export function loadCareerStats(): CareerStats {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return createDefaultCareer();
    const parsed = JSON.parse(raw) as Partial<CareerStats>;
    return {
      ...createDefaultCareer(),
      ...parsed,
      defeatedAI: Array.isArray(parsed.defeatedAI) ? [...new Set(parsed.defeatedAI)] : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? [...new Set(parsed.unlockedAchievements.filter((x): x is string => typeof x === 'string'))]
        : [],
    };
  } catch {
    return createDefaultCareer();
  }
}

export function saveCareerStats(stats: CareerStats): void {
  if (SecureWallet.isTestMode()) return;
  try {
    localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(stats));
  } catch {}
}

/**
 * Evaluates achievements against current career stats & puzzle stars,
 * returning any newly unlocked achievements so the UI can fire celebratory toasts!
 */
export function evaluateCareerAchievements(stats: CareerStats): AchievementDef[] {
  const wallet = SecureWallet.getCachedSummary();
  if (!wallet.testMode) {
    stats.dailyClears = Math.max(stats.dailyClears, Object.keys(wallet.claimedDailyStars).length);
    stats.extremeWins = Math.max(stats.extremeWins, wallet.extremeWins ?? 0);
    if (stats.extremeWins > 0 && !stats.defeatedAI.includes('extreme')) {
      stats.defeatedAI = [...stats.defeatedAI, 'extreme'];
    }
  }
  const puzzleStars = getTotalPuzzleStars(loadPuzzleProgress());
  const unlockedSet = new Set(stats.unlockedAchievements);
  const newlyUnlocked: AchievementDef[] = [];

  for (const ach of ACHIEVEMENTS) {
    if (unlockedSet.has(ach.id)) continue;
    const { cur, target } = ach.progress(stats, puzzleStars);
    if (cur >= target) {
      stats.unlockedAchievements.push(ach.id);
      unlockedSet.add(ach.id);
      newlyUnlocked.push(ach);
    }
  }
  saveCareerStats(stats);
  return newlyUnlocked;
}

export function isCueSkinUnlocked(
  skin: CueSkin,
  stats: CareerStats,
  ownedSkins: readonly string[] = []
): boolean {
  if (SecureWallet.isTestMode()) return true;
  const req = CUE_UNLOCK_REQUIREMENT[skin];
  // Shop-exclusive skins ALWAYS require verified coin purchase in SecureWallet (never bypassed by freeUnlockAll)
  if (req?.shopItemId) {
    return ownedSkins.includes(req.shopItemId);
  }
  if (stats.freeUnlockAll) return true;
  if (!req?.achievementId) return true;
  return stats.unlockedAchievements.includes(req.achievementId);
}

export function isArenaThemeUnlocked(theme: ArenaTheme, stats: CareerStats): boolean {
  if (SecureWallet.isTestMode()) return true;
  if (stats.freeUnlockAll) return true;
  const req = ARENA_UNLOCK_REQUIREMENT[theme];
  if (!req?.achievementId) return true;
  return stats.unlockedAchievements.includes(req.achievementId);
}
