import { ArenaTheme, CueSkin } from '../constants';
import { getTotalPuzzleStars, loadPuzzleProgress } from '../puzzle/PuzzleLevels';
import { SecureWallet } from '../wallet/SecureWallet';

export interface CareerStats {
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
  id: string;
  icon: string;
  title: string;
  desc: string;
  rewardText?: string;
  progress: (stats: CareerStats, puzzleStars: number) => { cur: number; target: number };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_win',
    icon: '🏆',
    title: '初露锋芒',
    desc: '赢得首场正规对局（人机 / 联机 / 同屏）',
    rewardText: '解锁「碳纤维球杆」推荐印记',
    progress: (s) => ({ cur: Math.min(1, s.matchesWon), target: 1 }),
  },
  {
    id: 'sharpshooter',
    icon: '🔥',
    title: '连珠箭',
    desc: '单局达成 3 连进及以上',
    progress: (s) => ({ cur: Math.min(3, s.bestStreak), target: 3 }),
  },
  {
    id: 'curve_artist',
    icon: '🌀',
    title: '弧线魔术师',
    desc: '使用扎杆弧线球（抬角 ≥ 20° + 侧旋）打进目标球',
    rewardText: '解锁限定球馆「赛博霓虹球馆」',
    progress: (s) => ({ cur: Math.min(1, s.massePots), target: 1 }),
  },
  {
    id: 'sky_walker',
    icon: '🦘',
    title: '凌空飞跃',
    desc: '使用跳球越障（Jump Shot）打进目标球',
    rewardText: '解锁「玄黑紫金球杆」',
    progress: (s) => ({ cur: Math.min(1, s.jumpPots), target: 1 }),
  },
  {
    id: 'nineball_champ',
    icon: '🟡',
    title: '9 球之王',
    desc: '赢得 1 局美式 9 球比赛',
    rewardText: '解锁限定球馆「复古木屋俱乐部」',
    progress: (s) => ({ cur: Math.min(1, s.nineBallWins), target: 1 }),
  },
  {
    id: 'runout_king',
    icon: '👑',
    title: '清台大师',
    desc: '完成 1 次一杆清台或残局 3 星满分通关',
    rewardText: '解锁「奢华大师球杆」',
    progress: (s) => ({ cur: Math.min(1, s.runOutCount), target: 1 }),
  },
  {
    id: 'puzzle_pro',
    icon: '🧩',
    title: '残局达人',
    desc: '在 15 关残局闯关中累计获得 15 颗星',
    progress: (_s, stars) => ({ cur: Math.min(15, stars), target: 15 }),
  },
  {
    id: 'chalk_ritual',
    icon: '🟦',
    title: '仪式感拉满',
    desc: '出杆前累计轻擦巧粉 5 次',
    progress: (s) => ({ cur: Math.min(5, s.chalkCount), target: 5 }),
  },
  {
    id: 'veteran',
    icon: '🎱',
    title: '百战球手',
    desc: '累计打进 30 颗目标球',
    progress: (s) => ({ cur: Math.min(30, s.totalPottedBalls), target: 30 }),
  },
  {
    id: 'grandmaster',
    icon: '💎',
    title: '传奇大师',
    desc: '累计赢得 5 场正规对局',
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
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements.filter((x): x is string => typeof x === 'string')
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
 * Evaluates all 10 achievements against current career stats & puzzle stars,
 * returning any newly unlocked achievements so the UI can fire celebratory toasts!
 */
export function evaluateCareerAchievements(stats: CareerStats): AchievementDef[] {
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
