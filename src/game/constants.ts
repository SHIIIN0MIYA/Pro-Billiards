import { PLAYER_SKINS, PlayerSkin } from './shop/PlayerSkins';

export const TABLE = {
  // Standard 9-foot WPA tournament playing surface (meters)
  LENGTH: 2.54,
  WIDTH: 1.27,
  HALF_LENGTH: 1.27,
  HALF_WIDTH: 0.635,
  // Ball dimensions (57.15mm diameter)
  BALL_RADIUS: 0.028575,
  BALL_MASS: 0.17, // kg (standard Aramith phenolic ball)
  // Cushion mouth openings (meters from corner / center) - crisp WPA tournament spec
  CORNER_GAP: 0.075,
  SIDE_GAP: 0.058,
  // Pocket drop geometry (crisp tournament feel: zero invisible wall, authentic jaw rejection on sloppy hits)
  CORNER_POCKET_OFFSET: 0.028,
  CORNER_DROP_RADIUS: 0.045,
  SIDE_POCKET_OFFSET: 0.049,
  SIDE_DROP_RADIUS: 0.044,
  // Lines & spots
  HEAD_STRING_X: -0.635,
  FOOT_SPOT_X: 0.635,
  // Rail frame visual dimensions
  RAIL_WIDTH: 0.115,
  RAIL_HEIGHT: 0.044,
  SLATE_THICKNESS: 0.12,
  TABLE_HEIGHT: 0.80,
} as const;

export const PHYSICS = {
  GRAVITY: 9.81,
  // Simonis 860 worsted tournament cloth friction
  MU_SLIDE: 0.21,
  MU_ROLL: 0.0125,
  MU_SPIN: 0.044,
  // Ball-ball restitution & throw
  BALL_RESTITUTION: 0.945,
  BALL_FRICTION: 0.065,
  // Cushion restitution & grip
  CUSHION_RESTITUTION: 0.81,
  CUSHION_FRICTION: 0.18,
  // Thresholds (fine stop cutoffs so slow rolling balls glide smoothly to a natural rest)
  STOP_SPEED: 0.0025,
  STOP_SPIN: 0.04,
  SLIP_EPSILON: 0.012,
  // Max cue strike speed (m/s) - realistic pro break ~9.5 m/s
  MIN_SHOT_SPEED: 0.35,
  MAX_SHOT_SPEED: 8.6,
  // Sub-stepping for zero tunneling
  SUBSTEPS: 8,
} as const;

export type BallGroup = 'solid' | 'stripe' | 'eight' | 'cue' | 'snooker-red' | 'snooker-color';

export interface BallSpec {
  id: number; // 0 = cue, 1-7 = solids, 8 = eight, 9-15 = stripes, 16-21 = snooker colors
  group: BallGroup;
  color: string;
  label: string;
}

export const BALL_SPECS: BallSpec[] = [
  { id: 0, group: 'cue', color: '#f7f4ec', label: '母球' },
  { id: 1, group: 'solid', color: '#f2c12e', label: '1' },
  { id: 2, group: 'solid', color: '#1b4fb8', label: '2' },
  { id: 3, group: 'solid', color: '#d42b2b', label: '3' },
  { id: 4, group: 'solid', color: '#582587', label: '4' },
  { id: 5, group: 'solid', color: '#ea5c1f', label: '5' },
  { id: 6, group: 'solid', color: '#136b3b', label: '6' },
  { id: 7, group: 'solid', color: '#7a1c24', label: '7' },
  { id: 8, group: 'eight', color: '#141518', label: '8' },
  { id: 9, group: 'stripe', color: '#f2c12e', label: '9' },
  { id: 10, group: 'stripe', color: '#1b4fb8', label: '10' },
  { id: 11, group: 'stripe', color: '#d42b2b', label: '11' },
  { id: 12, group: 'stripe', color: '#582587', label: '12' },
  { id: 13, group: 'stripe', color: '#ea5c1f', label: '13' },
  { id: 14, group: 'stripe', color: '#136b3b', label: '14' },
  { id: 15, group: 'stripe', color: '#7a1c24', label: '15' },
  { id: 16, group: 'snooker-color', color: '#eab308', label: '黄' },
  { id: 17, group: 'snooker-color', color: '#15803d', label: '绿' },
  { id: 18, group: 'snooker-color', color: '#7c3a1d', label: '棕' },
  { id: 19, group: 'snooker-color', color: '#1d4ed8', label: '蓝' },
  { id: 20, group: 'snooker-color', color: '#ec4899', label: '粉' },
  { id: 21, group: 'snooker-color', color: '#141518', label: '黑' },
];

export const SNOOKER = {
  BAULK_X: -0.749,
  D_RADIUS: 0.208,
  YELLOW_SPOT: { x: -0.749, z: 0.208 },
  GREEN_SPOT: { x: -0.749, z: -0.208 },
  BROWN_SPOT: { x: -0.749, z: 0 },
  BLUE_SPOT: { x: 0, z: 0 },
  PINK_SPOT: { x: 0.635, z: 0 },
  BLACK_SPOT: { x: 1.036, z: 0 },
  RED_IDS: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as readonly number[],
  COLOR_IDS: [16, 17, 18, 19, 20, 21] as readonly number[],
  TOTAL_BALLS: 22,
} as const;

export interface SnookerBallInfo {
  id: number;
  points: number;
  name: string;
  shortName: string;
  color: string;
  isRed: boolean;
  isColor: boolean;
}

export const SNOOKER_BALLS: SnookerBallInfo[] = [
  { id: 0, points: 0, name: '母球', shortName: '白', color: '#f7f4ec', isRed: false, isColor: false },
  ...Array.from({ length: 15 }, (_, i) => ({
    id: i + 1,
    points: 1,
    name: '红球',
    shortName: '红',
    color: '#c41e24',
    isRed: true,
    isColor: false,
  })),
  { id: 16, points: 2, name: '黄球', shortName: '黄', color: '#eab308', isRed: false, isColor: true },
  { id: 17, points: 3, name: '绿球', shortName: '绿', color: '#15803d', isRed: false, isColor: true },
  { id: 18, points: 4, name: '棕球', shortName: '棕', color: '#7c3a1d', isRed: false, isColor: true },
  { id: 19, points: 5, name: '蓝球', shortName: '蓝', color: '#1d4ed8', isRed: false, isColor: true },
  { id: 20, points: 6, name: '粉球', shortName: '粉', color: '#ec4899', isRed: false, isColor: true },
  { id: 21, points: 7, name: '黑球', shortName: '黑', color: '#141518', isRed: false, isColor: true },
];

export function getSnookerBallValue(id: number): number {
  return SNOOKER_BALLS[id]?.points ?? 0;
}

export function getSnookerBallName(id: number): string {
  return SNOOKER_BALLS[id]?.name ?? `${id}号球`;
}

export function getSnookerColorSpot(id: number): { x: number; z: number } | null {
  switch (id) {
    case 16: return SNOOKER.YELLOW_SPOT;
    case 17: return SNOOKER.GREEN_SPOT;
    case 18: return SNOOKER.BROWN_SPOT;
    case 19: return SNOOKER.BLUE_SPOT;
    case 20: return SNOOKER.PINK_SPOT;
    case 21: return SNOOKER.BLACK_SPOT;
    default: return null;
  }
}

export type FeltTheme =
  | 'tournament-blue'
  | 'classic-emerald'
  | 'royal-burgundy'
  | 'sakura-zen'
  | 'ocean-wave'
  | 'starlight-cosmos'
  | 'obsidian-dragon'
  | 'mist-bamboo'
  | 'apex-circuit'
  | 'lunar-butterfly'
  | 'sky-chapel'
  | 'panda-court'
  | 'maple-garden'
  | 'zone-zero'
  | 'pharaoh-temple';

export type CueSkin =
  | 'classic-maple'
  | 'carbon-pro'
  | 'royal-master'
  | 'obsidian-violet'
  | 'frost-dragon'
  | 'magma-ember'
  | 'nebula-aurora'
  | 'imperial-jade'
  | 'jade-bamboo'
  | 'redline-engine'
  | 'opal-butterfly'
  | 'seraph-plume'
  | 'panda-dumpling'
  | 'maple-lacquer'
  | 'reactor-core'
  | 'solar-scepter';

export type CuePatternKind = Exclude<CueSkin, 'classic-maple' | 'carbon-pro' | 'royal-master' | 'obsidian-violet'>;
export type FeltPatternKind = Exclude<FeltTheme, 'tournament-blue' | 'classic-emerald' | 'royal-burgundy'>;

export const CUE_SKINS: Record<
  CueSkin,
  {
    name: string;
    tip: string;
    ferrule: string;
    shaft: string;
    collar: string;
    forearm: string;
    accent: string;
    wrap: string;
    butt: string;
    carbonShaft?: boolean;
    pattern?: CuePatternKind;
    emissiveGlow?: number;
    shopItemId?: string;
  }
> = {
  'classic-maple': {
    name: '枫木经典',
    tip: '#1c5db5',
    ferrule: '#f3efe4',
    shaft: '#e2c18f',
    collar: '#d8b25a',
    forearm: '#1b1414',
    accent: '#38bdf8',
    wrap: '#272a30',
    butt: '#181414',
  },
  'carbon-pro': {
    name: '碳纤维黑科技',
    tip: '#0ea5e9',
    ferrule: '#cbd5e1',
    shaft: '#1c2028',
    collar: '#94a3b8',
    forearm: '#0f131a',
    accent: '#22d3ee',
    wrap: '#11161f',
    butt: '#171c26',
    carbonShaft: true,
  },
  'royal-master': {
    name: '奢华大师杆',
    tip: '#1d4ed8',
    ferrule: '#faf6ee',
    shaft: '#ebd2a4',
    collar: '#f5c542',
    forearm: '#4d141d',
    accent: '#fbbf24',
    wrap: '#3b2824',
    butt: '#3d0f17',
  },
  'obsidian-violet': {
    name: '玄黑紫金',
    tip: '#6366f1',
    ferrule: '#e2e8f0',
    shaft: '#4a3d35',
    collar: '#e0a96d',
    forearm: '#12101a',
    accent: '#a855f7',
    wrap: '#1d192b',
    butt: '#0e0c15',
  },
  'frost-dragon': {
    name: '❄️ 霜龙琉璃',
    tip: '#38bdf8',
    ferrule: '#e0f2fe',
    shaft: '#cfe9fb',
    collar: '#bae6fd',
    forearm: '#0c4a6e',
    accent: '#7dd3fc',
    wrap: '#082f49',
    butt: '#0e7490',
    pattern: 'frost-dragon',
    emissiveGlow: 0.55,
    shopItemId: 'cue:frost-dragon',
  },
  'magma-ember': {
    name: '🔥 熔岩赤焰',
    tip: '#f97316',
    ferrule: '#fed7aa',
    shaft: '#291c1a',
    collar: '#fb923c',
    forearm: '#2a0f0a',
    accent: '#ff5722',
    wrap: '#1c0c09',
    butt: '#3b120b',
    carbonShaft: true,
    pattern: 'magma-ember',
    emissiveGlow: 0.72,
    shopItemId: 'cue:magma-ember',
  },
  'nebula-aurora': {
    name: '🌌 星云极光',
    tip: '#a855f7',
    ferrule: '#f5f3ff',
    shaft: '#2a2244',
    collar: '#38bdf8',
    forearm: '#1e1042',
    accent: '#e879f9',
    wrap: '#140b2d',
    butt: '#26144d',
    carbonShaft: true,
    pattern: 'nebula-aurora',
    emissiveGlow: 0.65,
    shopItemId: 'cue:nebula-aurora',
  },
  'imperial-jade': {
    name: '👑 帝王翡翠金',
    tip: '#10b981',
    ferrule: '#fffbeb',
    shaft: '#f5ebd6',
    collar: '#facc15',
    forearm: '#065f46',
    accent: '#fde047',
    wrap: '#064e3b',
    butt: '#047857',
    pattern: 'imperial-jade',
    emissiveGlow: 0.45,
    shopItemId: 'cue:imperial-jade',
  },
  'jade-bamboo': {
    name: '🎋 翠竹君子',
    tip: '#237d70',
    ferrule: '#faf6dd',
    shaft: '#f7eaca',
    collar: '#a1efc5',
    forearm: '#32845c',
    accent: '#87ebbd',
    wrap: '#104638',
    butt: '#1a694d',
    emissiveGlow: 0.26,
    pattern: 'jade-bamboo',
    shopItemId: 'cue:jade-bamboo',
  },
  'redline-engine': {
    name: '🏎️ 极速引擎',
    tip: '#e93a38',
    ferrule: '#c3ced9',
    shaft: '#58616e',
    collar: '#dce5f2',
    forearm: '#e81f30',
    accent: '#ff343b',
    wrap: '#161c26',
    butt: '#b70919',
    emissiveGlow: 0.5,
    carbonShaft: true,
    pattern: 'redline-engine',
    shopItemId: 'cue:redline-engine',
  },
  'opal-butterfly': {
    name: '🦋 幻蝶琉璃',
    tip: '#a172e2',
    ferrule: '#fff1fa',
    shaft: '#c9bded',
    collar: '#ffbeaa',
    forearm: '#8056dd',
    accent: '#ffafe0',
    wrap: '#342150',
    butt: '#6451dc',
    emissiveGlow: 0.48,
    pattern: 'opal-butterfly',
    shopItemId: 'cue:opal-butterfly',
  },
  'seraph-plume': {
    name: '🪽 天使之羽',
    tip: '#6b91a5',
    ferrule: '#fff9dc',
    shaft: '#f4eedf',
    collar: '#ffcc66',
    forearm: '#fff4db',
    accent: '#ffdb81',
    wrap: '#94acbf',
    butt: '#f5e4ba',
    emissiveGlow: 0.42,
    pattern: 'seraph-plume',
    shopItemId: 'cue:seraph-plume',
  },
  'panda-dumpling': {
    name: '🐼 团子熊猫',
    tip: '#387961',
    ferrule: '#fff7e9',
    shaft: '#f7efd9',
    collar: '#83e3a7',
    forearm: '#f9efd8',
    accent: '#7eedab',
    wrap: '#172523',
    butt: '#161f24',
    emissiveGlow: 0.24,
    pattern: 'panda-dumpling',
    shopItemId: 'cue:panda-dumpling',
  },
  'maple-lacquer': {
    name: '🍁 赤枫朱漆',
    tip: '#90372b',
    ferrule: '#ffebcd',
    shaft: '#d98f5b',
    collar: '#e9af50',
    forearm: '#ad211a',
    accent: '#ffb43e',
    wrap: '#42251e',
    butt: '#74180f',
    emissiveGlow: 0.31,
    pattern: 'maple-lacquer',
    shopItemId: 'cue:maple-lacquer',
  },
  'reactor-core': {
    name: '☢️ 反应核心',
    tip: '#9ae33a',
    ferrule: '#a2afb4',
    shaft: '#646e71',
    collar: '#a2ada8',
    forearm: '#525d63',
    accent: '#afff2d',
    wrap: '#181f21',
    butt: '#2f393c',
    emissiveGlow: 0.8,
    pattern: 'reactor-core',
    shopItemId: 'cue:reactor-core',
  },
  'solar-scepter': {
    name: '☀️ 太阳神权杖',
    tip: '#157b9c',
    ferrule: '#ffedab',
    shaft: '#edcb86',
    collar: '#ffc94b',
    forearm: '#11397e',
    accent: '#ffd75b',
    wrap: '#171721',
    butt: '#0e2657',
    emissiveGlow: 0.46,
    pattern: 'solar-scepter',
    shopItemId: 'cue:solar-scepter',
  },
};

export const FELT_THEMES: Record<
  FeltTheme,
  {
    name: string;
    base: string;
    edge: string;
    railCloth: string;
    accent: string;
    underglow: string;
    pattern?: FeltPatternKind;
    shopItemId?: string;
  }
> = {
  'tournament-blue': {
    name: '锦标赛蓝',
    base: '#125a8c',
    edge: '#0a395c',
    railCloth: '#104e7a',
    accent: '#38bdf8',
    underglow: '#38bdf8',
  },
  'classic-emerald': {
    name: '经典赛绿',
    base: '#0f5c3e',
    edge: '#083b27',
    railCloth: '#0c4d33',
    accent: '#4ade80',
    underglow: '#f59e0b',
  },
  'royal-burgundy': {
    name: '皇家酒红',
    base: '#6b1929',
    edge: '#420c17',
    railCloth: '#591422',
    accent: '#fb7185',
    underglow: '#fb7185',
  },
  'sakura-zen': {
    name: '🌸 绯樱和风',
    base: '#5c2444',
    edge: '#341126',
    railCloth: '#4c1d38',
    accent: '#f472b6',
    underglow: '#f472b6',
    pattern: 'sakura-zen',
    shopItemId: 'felt:sakura-zen',
  },
  'ocean-wave': {
    name: '🌊 浮世碧波',
    base: '#0b5c6e',
    edge: '#053542',
    railCloth: '#084b5a',
    accent: '#22d3ee',
    underglow: '#22d3ee',
    pattern: 'ocean-wave',
    shopItemId: 'felt:ocean-wave',
  },
  'starlight-cosmos': {
    name: '🌌 银河星图',
    base: '#1f1d59',
    edge: '#0f0e33',
    railCloth: '#181647',
    accent: '#a78bfa',
    underglow: '#818cf8',
    pattern: 'starlight-cosmos',
    shopItemId: 'felt:starlight-cosmos',
  },
  'obsidian-dragon': {
    name: '🐉 黑金龙纹',
    base: '#1a1b22',
    edge: '#0b0c10',
    railCloth: '#15161c',
    accent: '#facc15',
    underglow: '#facc15',
    pattern: 'obsidian-dragon',
    shopItemId: 'felt:obsidian-dragon',
  },
  'mist-bamboo': {
    name: '🎋 烟雨竹林',
    base: '#215f53',
    edge: '#0d352c',
    railCloth: '#17483e',
    accent: '#74e8b0',
    underglow: '#43d99e',
    pattern: 'mist-bamboo',
    shopItemId: 'felt:mist-bamboo',
  },
  'apex-circuit': {
    name: '🏁 巅峰赛道',
    base: '#414955',
    edge: '#202632',
    railCloth: '#2a303b',
    accent: '#ff6666',
    underglow: '#ff353e',
    pattern: 'apex-circuit',
    shopItemId: 'felt:apex-circuit',
  },
  'lunar-butterfly': {
    name: '🦋 幽蝶幻境',
    base: '#392763',
    edge: '#231447',
    railCloth: '#281b52',
    accent: '#cd97ff',
    underglow: '#ad70ff',
    pattern: 'lunar-butterfly',
    shopItemId: 'felt:lunar-butterfly',
  },
  'sky-chapel': {
    name: '🪽 云端圣殿',
    base: '#45627c',
    edge: '#253b55',
    railCloth: '#304c67',
    accent: '#ffdd91',
    underglow: '#fff1c9',
    pattern: 'sky-chapel',
    shopItemId: 'felt:sky-chapel',
  },
  'panda-court': {
    name: '🐼 熊猫小院',
    base: '#428878',
    edge: '#1c514b',
    railCloth: '#32695f',
    accent: '#a8f8d2',
    underglow: '#68f2b2',
    pattern: 'panda-court',
    shopItemId: 'felt:panda-court',
  },
  'maple-garden': {
    name: '🍁 秋枫庭院',
    base: '#773334',
    edge: '#431d29',
    railCloth: '#5d2529',
    accent: '#ffb45e',
    underglow: '#ff793d',
    pattern: 'maple-garden',
    shopItemId: 'felt:maple-garden',
  },
  'zone-zero': {
    name: '☢️ 禁区零号',
    base: '#394c41',
    edge: '#192c27',
    railCloth: '#283934',
    accent: '#d4fc63',
    underglow: '#86fb24',
    pattern: 'zone-zero',
    shopItemId: 'felt:zone-zero',
  },
  'pharaoh-temple': {
    name: '🏺 法老神殿',
    base: '#174577',
    edge: '#0b2145',
    railCloth: '#0d3458',
    accent: '#ffd16d',
    underglow: '#eba632',
    pattern: 'pharaoh-temple',
    shopItemId: 'felt:pharaoh-temple',
  },
};

export type AvatarEmoji = PlayerSkin | 'smile' | 'cool' | 'devil' | 'cowboy' | 'robot' | 'cat' | 'eclipse';
export type AvatarMood = 'base' | 'charge' | 'happy' | 'shock' | 'win';
export type AvatarHaloColor = 'gold' | 'emerald' | 'cyan' | 'violet' | 'crimson';
export type MatchFormat = 1 | 3 | 5;
export type CallPocketMode = 'off' | 'eight-only' | 'all';
export type RuleVariant = '8ball' | '9ball' | 'snooker';

export const POCKET_NAMES: string[] = [
  '左上角袋',
  '右上角袋',
  '右下角袋',
  '左下角袋',
  '中上袋',
  '中下袋',
];

export const AVATAR_EMOJIS: Record<AvatarEmoji, { icon: string; name: string }> = {
  smile: { icon: '😃', name: '笑脸' },
  cool: { icon: '😎', name: '墨镜' },
  devil: { icon: '😈', name: '恶魔' },
  cowboy: { icon: '🤠', name: '牛仔' },
  robot: { icon: '🤖', name: '机甲' },
  cat: { icon: '🐱', name: '橘猫' },
  ...PLAYER_SKINS,
  eclipse: { icon: '🌘', name: '曜蚀帝君' },
};

export const AVATAR_HALOS: Record<AvatarHaloColor, { hex: string; name: string }> = {
  gold: { hex: '#facc15', name: '锦标金' },
  emerald: { hex: '#4ade80', name: '翡翠绿' },
  cyan: { hex: '#38bdf8', name: '赛博青' },
  violet: { hex: '#c084fc', name: '霓虹紫' },
  crimson: { hex: '#f87171', name: '烈焰红' },
};

export type ArenaTheme = 'tournament' | 'cyber-neon' | 'vintage-lodge';
export type GraphicsQuality = 'ultra' | 'balanced' | 'saver';

export const ARENA_THEMES: Record<
  ArenaTheme,
  {
    name: string;
    subtitle: string;
    bgHex: string;
    fogHex: string;
    fogNear: number;
    fogFar: number;
    ambientHex: string;
    ambientIntensity: number;
    spotHex: string;
    spotIntensity: number;
    trimHex: string;
    accentHex: string;
    floorHex: string;
    wallHex: string;
    lampGlowHex: string;
  }
> = {
  tournament: {
    name: '冠军赛事馆',
    subtitle: '世界锦标赛标准暗调灯光',
    bgHex: '#060a13',
    fogHex: '#060a13',
    fogNear: 7.5,
    fogFar: 22,
    ambientHex: '#dbeafe',
    ambientIntensity: 0.72,
    spotHex: '#fff9ed',
    spotIntensity: 5.0,
    trimHex: '#38bdf8',
    accentHex: '#0ea5e9',
    floorHex: '#0c1322',
    wallHex: '#0d1626',
    lampGlowHex: '#fef3c7',
  },
  'cyber-neon': {
    name: '赛博霓虹球馆',
    subtitle: '霓虹紫青流光与未来电子氛围',
    bgHex: '#090418',
    fogHex: '#0c0520',
    fogNear: 6.8,
    fogFar: 20,
    ambientHex: '#e0e7ff',
    ambientIntensity: 0.78,
    spotHex: '#e0f2fe',
    spotIntensity: 5.2,
    trimHex: '#e879f9',
    accentHex: '#22d3ee',
    floorHex: '#100826',
    wallHex: '#150b30',
    lampGlowHex: '#67e8f9',
  },
  'vintage-lodge': {
    name: '复古木屋俱乐部',
    subtitle: '胡桃木暖灯与私享绅士俱乐部',
    bgHex: '#160d07',
    fogHex: '#1a1009',
    fogNear: 7.0,
    fogFar: 21,
    ambientHex: '#fde68a',
    ambientIntensity: 0.82,
    spotHex: '#ffedd5',
    spotIntensity: 5.3,
    trimHex: '#f59e0b',
    accentHex: '#d97706',
    floorHex: '#24140b',
    wallHex: '#2b180e',
    lampGlowHex: '#fcd34d',
  },
};

export const GRAPHICS_QUALITIES: Record<
  GraphicsQuality,
  { name: string; desc: string; maxDpr: number; shadows: boolean }
> = {
  ultra: { name: '极致', desc: '满分辨率 + 动态软阴影', maxDpr: 2.0, shadows: true },
  balanced: { name: '均衡', desc: '1.5× 清晰度 + 稳 60 帧', maxDpr: 1.5, shadows: true },
  saver: { name: '省电', desc: '1.0× 极速渲染（老机型推荐）', maxDpr: 1.0, shadows: false },
};
