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
  // Pocket drop geometry (recessed behind slate undercut so balls must pass jaws cleanly)
  CORNER_POCKET_OFFSET: 0.028,
  CORNER_DROP_RADIUS: 0.044,
  SIDE_POCKET_OFFSET: 0.049,
  SIDE_DROP_RADIUS: 0.043,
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
  // Thresholds
  STOP_SPEED: 0.008,
  STOP_SPIN: 0.08,
  SLIP_EPSILON: 0.012,
  // Max cue strike speed (m/s) - realistic pro break ~9.5 m/s
  MIN_SHOT_SPEED: 0.35,
  MAX_SHOT_SPEED: 8.6,
  // Sub-stepping for zero tunneling
  SUBSTEPS: 8,
} as const;

export type BallGroup = 'solid' | 'stripe' | 'eight' | 'cue';

export interface BallSpec {
  id: number; // 0 = cue, 1-7 = solids, 8 = eight, 9-15 = stripes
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
];

export type FeltTheme = 'tournament-blue' | 'classic-emerald' | 'royal-burgundy';
export type CueSkin = 'classic-maple' | 'carbon-pro' | 'royal-master' | 'obsidian-violet';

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
};

export const FELT_THEMES: Record<
  FeltTheme,
  { name: string; base: string; edge: string; railCloth: string; accent: string; underglow: string }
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
};

export type AvatarEmoji = 'smile' | 'cool' | 'devil' | 'cowboy' | 'robot' | 'cat';
export type AvatarMood = 'base' | 'charge' | 'happy' | 'shock' | 'win';
export type AvatarHaloColor = 'gold' | 'emerald' | 'cyan' | 'violet' | 'crimson';
export type MatchFormat = 1 | 3 | 5;
export type CallPocketMode = 'off' | 'eight-only' | 'all';
export type RuleVariant = '8ball' | '9ball';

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
};

export const AVATAR_HALOS: Record<AvatarHaloColor, { hex: string; name: string }> = {
  gold: { hex: '#facc15', name: '锦标金' },
  emerald: { hex: '#4ade80', name: '翡翠绿' },
  cyan: { hex: '#38bdf8', name: '赛博青' },
  violet: { hex: '#c084fc', name: '霓虹紫' },
  crimson: { hex: '#f87171', name: '烈焰红' },
};
