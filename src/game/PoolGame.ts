import {
  ARENA_THEMES,
  ArenaTheme,
  AvatarEmoji,
  AvatarHaloColor,
  AvatarMood,
  CallPocketMode,
  CUE_SKINS,
  CueSkin,
  FELT_THEMES,
  FeltTheme,
  GRAPHICS_QUALITIES,
  GraphicsQuality,
  MatchFormat,
  POCKET_NAMES,
  RuleVariant,
  SNOOKER,
  TABLE,
} from './constants';
import {
  ACHIEVEMENTS,
  ARENA_UNLOCK_REQUIREMENT,
  CareerStats,
  CUE_UNLOCK_REQUIREMENT,
  evaluateCareerAchievements,
  isArenaThemeUnlocked,
  isCueSkinUnlocked,
  loadCareerStats,
  saveCareerStats,
} from './career/CareerManager';
import type { AIWorkerRequest, AIWorkerResponse } from './ai/aiWorker';
import { BilliardsAI, AIShotDecision } from './ai/BilliardsAI';
import { SoundEngine } from './audio/SoundEngine';
import { BGM_TRACK_LABELS, BgmTrack, restoreBgmTrack } from './audio/BgmEngine';
import { AimGuideMode, CameraMode, PoolScene } from './graphics/PoolScene';
import { isRefereeStyle, type RefereeStyle } from './graphics/RefereeStyles';
import { hapticImpact, initMobileNativeUI } from './native/MobileBridge';
import { LanClient, LanMessage, LanSeatRole, SyncedBallData } from './net/LanClient';
import { BallState, BilliardsPhysics } from './physics/BilliardsPhysics';
import {
  getTotalPuzzleStars,
  loadPuzzleProgress,
  PUZZLE_LEVELS,
  PuzzleDemoShot,
  PuzzleLevel,
  PuzzleProgressMap,
  savePuzzleResult,
  solveLivePuzzleDemoShot,
} from './puzzle/PuzzleLevels';
import { getDailyChallenge } from './puzzle/DailyChallenge';
import {
  createEmptyCustomPuzzle,
  CustomPuzzleDef,
  customPuzzleToLevel,
  recordCustomPuzzleClear,
  validateCustomPuzzle,
} from './puzzle/CustomPuzzleCodec';
import {
  computePositionCoachZone,
  PositionCoachZone,
  PRACTICE_DRILLS,
  PracticeDrillId,
} from './practice/PracticeDrills';
import { getLocalDateKey, SecureWallet, WalletSummary } from './wallet/SecureWallet';
import { Equipment, EquipmentKind, EquipmentMastery, EquipmentShowcase, INTRO, localShowcase } from './career/EquipmentMastery';
import { isPlayerSkin } from './shop/PlayerSkins';
import { getShopItemById } from './shop/ShopCatalog';
import { DanmakuSkinId, getActiveDanmakuSkinId, restoreOwnedDanmakuSkin, setActiveDanmakuSkin } from './ui/DanmakuEngine';
import {
  applyBakedTimelineToBalls,
  BakedPotEvent,
  BakedReplayTimeline,
  BakedShotSegment,
  bakeReplayTimeline,
  captureBallsSnapshot,
  deleteReplayRecord,
  exportReplayToJsonFile,
  loadReplayHistory,
  MatchReplayRecord,
  parseImportedReplayJson,
  RecordedShot,
  ReplayBallSnapshot,
  SampledReplayState,
  saveReplayRecord,
} from './replay/ReplayManager';
import {
  AI_LABELS,
  AIDifficulty,
  EightBallRules,
  GameMode,
  PlayerGroup,
  ShotOutcome,
  SnookerTargetPhase,
} from './rules/EightBallRules';

export type TurnPhase =
  | 'aiming'
  | 'ball-in-hand'
  | 'push-out-decision'
  | 'shooting'
  | 'ai-thinking'
  | 'remote-turn'
  | 'game-over';
export type SpectatorViewMode = 'follow' | 'freeroam';

export interface HudSnapshot {
  inMenu: boolean;
  ruleVariant: RuleVariant;
  mode: GameMode;
  difficulty: AIDifficulty;
  phase: TurnPhase;
  currentPlayer: number;
  localPlayerIndex: number;
  isSpectator: boolean;
  spectatorViewMode: SpectatorViewMode;
  playerNames: [string, string];
  playerGroups: [PlayerGroup, PlayerGroup];
  remainingSolids: number[];
  remainingStripes: number[];
  remainingNineBalls: number[];
  lowestBallId: number | null;
  consecutiveFouls: [number, number];
  pushOutAvailable: boolean;
  pushOutActive: boolean;
  awaitingPushOutDecision: boolean;
  pushOutShooter: number;
  eightAlive: boolean;
  streaks: [number, number];
  isBreakShot: boolean;
  cameraMode: CameraMode;
  aimGuideMode: AimGuideMode;
  feltTheme: FeltTheme;
  cueSkin: CueSkin;
  arenaTheme: ArenaTheme;
  refereeStyle: RefereeStyle;
  graphicsQuality: GraphicsQuality;
  careerStats: CareerStats;
  unlockedAchievementCount: number;
  totalAchievementCount: number;
  avatarEmoji: AvatarEmoji;
  avatarHalo: AvatarHaloColor;
  matchFormat: MatchFormat;
  matchScores: [number, number];
  rackNumber: number;
  rackWinner: number | null;
  matchWinner: number | null;
  reconnectNotice: string | null;
  callPocketMode: CallPocketMode;
  calledPocket: number | null;
  needsCallPocket: boolean;
  canReplay: boolean;
  isReplaying: boolean;
  replayPaused: boolean;
  replaySpeed: number;
  replayFinished: boolean;
  replayShooterName: string | null;
  replayTime: number;
  replayDuration: number;
  replayShotIndex: number;
  replayShotCount: number;
  replayTitle: string | null;
  replayPots: BakedPotEvent[];
  replayShots: BakedShotSegment[];
  savedReplayCount: number;
  muted: boolean;
  bgmTrack: BgmTrack;
  bgmVolume: number;
  openingApplause: boolean;
  judgeSounds: boolean;
  spinX: number;
  spinY: number;
  elevationDeg: number;
  power: number;
  lastShotPower: number | null;
  powerLockMode: boolean;
  cueLocked: boolean;
  placementValid: boolean;
  behindHeadString: boolean;
  inSnookerD: boolean;
  // Snooker (v1.6.0)
  snookerScores: [number, number];
  snookerBreak: number;
  snookerTargetPhase: SnookerTargetPhase;
  snookerRedsRemaining: number;
  snookerRemainingPoints: number;
  snookerTargetLabel: string;
  snookerColorsAlive: number[];
  slowMoLabel: string | null;
  winner: number | null;
  winReason: string | null;
  // Puzzle Mode (v1.4.0)
  activePuzzle: PuzzleLevel | null;
  puzzleShotsTaken: number;
  puzzleRemainingTargetIds: number[];
  puzzleResult: 'playing' | 'won' | 'failed';
  puzzleStarsEarned: number;
  puzzleTotalStars: number;
  puzzleMaxStars: number;
  isPuzzleDemo: boolean;
  puzzleDemoStage: 'idle' | 'aim' | 'pull' | 'rolling' | 'between' | 'done';
  puzzleDemoSummary: string | null;
  // Tamper-resistant Coin Wallet + Offline Daily Challenge + Practice Sandbox (v1.7.0)
  walletBalance: number;
  walletSummary: WalletSummary;
  testModeActive: boolean;
  equipment: Equipment;
  lastMatchCoinReward: { delta: number; balance: number; reason: string; isTestMode?: boolean } | null;
  isDailyChallenge: boolean;
  dailyChallengeDateKey: string | null;
  dailyChallengeTitle: string;
  dailyChallengeTheme: string;
  dailyClearedTodayStars: number;
  // v1.2.1 Custom 3D Puzzle Editor + Share Codes
  puzzleEditorActive: boolean;
  puzzleEditorDraft: CustomPuzzleDef | null;
  isCustomPuzzle: boolean;
  customPuzzleDef: CustomPuzzleDef | null;
  customPuzzleFromEditor: boolean;
  practiceCanUndo: boolean;
  practiceEditMode: boolean;
  practiceSelectedBallId: number | null;
  positionCoachEnabled: boolean;
  positionCoachLabel: string | null;
  positionCoachInZone: boolean;
  practiceFromReplay: boolean;
  // Spectator Judge Cards & Broadcast Director Close-Up (v1.7.0 Phase 2)
  judgeAverageText: string | null;
  directorCloseUpLabel: string | null;
  spectatorJudgeHot: boolean;
  judgeLimitPerMatch: number;
  localJudgesRemaining: number;
  canJudgeNow: boolean;
  judgeBlockedReason: string | null;
  judgeFreezeActive: boolean;
  judgeFreezeRemainingSec: number;
  judgeFreezeText: string | null;
  judgeHeldPower: boolean;
  localJudgePickerOpen: boolean;
  // Offline King of the Hill Arena & AI-vs-AI VIP Spectate
  arenaModeActive: boolean;
  spectateFastForward: boolean;
  isAiVsAiMatch: boolean;
}

export interface ArenaContestant {
  id: string;
  name: string;
  isAI: boolean;
  difficulty: AIDifficulty;
  avatarEmoji: AvatarEmoji;
  haloColor: AvatarHaloColor;
}

export interface CoinGainEvent {
  delta: number;
  balance: number;
  reason: string;
  isTestMode?: boolean;
}

export interface GameCallbacks {
  selectShowcase: (rack: number) => EquipmentShowcase | undefined;
  onShowcase: (awards: EquipmentShowcase | null, seconds: number) => void;
  onEquipmentChanged: (equipment: Equipment) => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (message: string, variant?: 'info' | 'good' | 'foul' | 'win') => void;
  onCoinGain?: (event: CoinGainEvent) => void;
  onEmote: (playerIndex: number, text: string, senderName?: string, danmakuSkin?: string) => void;
  onReplayTick?: (timeSec: number, totalSec: number, shotIdx: number, shotCount: number, shooterName: string) => void;
  onLanSeriesFinished?: (matchId: string, winnerIndex: 0 | 1) => void;
  onArenaMatchFinished?: (matchId: string, winnerIndex: 0 | 1) => void;
}

import {Life} from './career/Life';
import {measure} from './career/Ability';
import { Scorebook } from './Honors';
import { signGroup } from './net/RoomOptions';
import {Party} from './party/Party'
import {observe} from './party/Rules'
export class PoolGame {
  readonly party = new Party(this);
  get tableAway(){return this.lanAway}
  get watchWaiting(){return this.lanWaitingForSync||this.waitingForHost}
  get lanPlacing(){return this.lanBallInHand}
  get partyPaused(){return !!(this.intro||this.lanAway||this.waitingForHost||this.reconnectNotice||this.votePending||this.isJudgeFreezeActive()||this.lanWaitingForSync)}
  partyStrike(...args:[number,number,number,number,number,number]){
    this.executeStrike(...args)
  }
  partyExpired(){
    this.cancelAISearch();
    this.power=0;this.spaceCharging=this.judgeHeldPower=false;this.scene.setCuePullBack(0);
    this.shotEquipment=null;this.physics.resetTelemetry();this.handleShotFinished(true)
  }
  private partyFoul():ShotOutcome{
    const r=this.rules,who=r.currentPlayer;
    r.currentPlayer=1-who;r.turnCount++;r.streaks[who]=0;r.pushOutActive=r.pushOutAvailable=false
    return {foul:true,foulReason:'超时',ballInHand:true,behindHeadString:r.isBreakShot,continueTurn:false,groupAssigned:null,winner:null,winReason:null,message:'超时犯规 · 对方获得'+(r.isBreakShot?'开球线后自由球':'自由球'),pottedOwnCount:0}
  }
  readonly book=new Scorebook();
  private legalBefore:number[]=[];
  private aimSeconds=0;
  private rackMotionSeconds=0;
  get finaleAlreadySeen(){return this.resultKey===this.currentMatchId}
  get portraits(){return [...this.playerAvatars]}
  onScore?: (who:number)=>void;
  private clip?:{timeline:BakedReplayTimeline;sim:BilliardsPhysics;target:number;end:number;start:number;angle:number};
  startClip(){
    if(!this.clip)return false;
    this.clip.start=performance.now();return true
  }
  stopFinale(){
    if(this.clip?.start){this.scene.aimAngle=this.clip.angle;this.scene.setCuePullBack(0)}
    this.clip=undefined;this.resultStarted=0;this.resultKey=this.currentMatchId;
    document.body.classList.remove('match-finale')
  }
  private sampleClip(now:number){
    const c=this.clip;
    if(!c?.start)return;
    const time=Math.max(0,(now-c.start)/1000);
    if(this.phase!=='game-over'||this.isReplaying||this.inMenu||time>=4.2){
      this.scene.aimAngle=c.angle;this.scene.setCuePullBack(0);this.clip=undefined;return
    }
    const strike=c.timeline.shots[0].strikeSec;
    const f=Math.min(1,Math.max(0,(time-1.05)/2.68));
    const sample=applyBakedTimelineToBalls(c.timeline,time<1.05?strike*time/1.05:
      strike+(c.end-strike)*(1-(1-f)**1.6)+Math.max(0,time-3.73)*.6,c.sim.balls);
    this.scene.aimAngle=sample.cueAimAngle;
    return sample
  }
  private clipCamera(now:number){
    const c=this.clip;if(!c?.start)return;
    const a=c.timeline.record.shots[0],cue=c.sim.balls[0],b=c.sim.balls[c.target];
    const f=Math.min(1,Math.max(0,((now-c.start)/1000-.7)/1.17)),blend=f*f*(3-2*f);
    const x=cue.x*(1-blend)+b.x*blend,z=cue.z*(1-blend)+b.z*blend;
    const angle=a.aimAngle+blend*.57,dist=.58-blend*.21;
    const cam=this.scene.camera;
    cam.position.set(x-Math.cos(angle)*dist,.22+blend*.17,z-Math.sin(angle)*dist);
    cam.lookAt(x,.03,z)
  }
  public readonly physics: BilliardsPhysics;
  public readonly rules: EightBallRules;
  public readonly ai: BilliardsAI;
  public readonly scene: PoolScene;
  public readonly sound: SoundEngine;

  public inMenu = true;
  public phase: TurnPhase = 'aiming';
  public localPlayerIndex = 0; // 0 = Host / Local P1, 1 = LAN P2, -1 = Spectator
  public lanSeat: LanSeatRole = 'player0';
  public spectatorViewMode: SpectatorViewMode = 'follow';
  public playerNickname = '球手';
  public spinX = 0; // [-1..1] + right english
  public spinY = 0; // [-1..1] + topspin, - backspin
  public elevationDeg = 5; // 5° level .. 65° steep masse (扎杆)
  public power = 0;
  public lastShotPower: number | null = null;
  public powerLockMode = false;
  public cueLocked = false;
  public feltTheme: FeltTheme = 'tournament-blue';
  public cueSkin: CueSkin = 'classic-maple';
  public arenaTheme: ArenaTheme = 'tournament';
  public refereeStyle: RefereeStyle = 'tournament';
  public graphicsQuality: GraphicsQuality = 'ultra';
  public careerStats: CareerStats = loadCareerStats();
  readonly life=new Life(this.careerStats)
  joinedLate=false
  concededSeries=false
  get lifeAI(){
    const i=this.localPlayerIndex===0?1:0
    return this.playerIsAI[i]?this.playerAiDifficulty[i]:undefined
  }
  private lastChalkAt = 0;
  private lastStrikeMeta: {
    elevationDeg: number;
    spinX: number;
    power: number;
    shooterIndex: number;
    wasBreak: boolean;
  } | null = null;
  private rackHadOtherPlayerShot = false;
  private allShotsCalled = true;
  private lastCareerRack = '';
  public aimGuideMode: AimGuideMode = 'full';
  public avatarEmoji: AvatarEmoji = 'smile';
  public avatarHalo: AvatarHaloColor = 'gold';
  public matchFormat: MatchFormat = 1;
  public matchScores: [number, number] = [0, 0];
  public rackNumber = 1;
  public rackWinner: number | null = null;
  public matchWinner: number | null = null;
  public reconnectNotice: string | null = null;
  public callPocketMode: CallPocketMode = 'off';
  public calledPocket: number | null = null;
  public ruleVariant: RuleVariant = '8ball';
  private lowestBallBeforeShot: number | null = null;
  public activePuzzle: PuzzleLevel | null = null;
  public isDailyChallenge = false;
  public dailyChallengeDateKey: string | null = null;
  public isCustomPuzzle = false;
  public customPuzzleDef: CustomPuzzleDef | null = null;
  public customPuzzleFromEditor = false;
  public puzzleEditorActive = false;
  private editorDraft: CustomPuzzleDef | null = null;
  private editorSelectedBallId: number | null = null;
  public puzzleShotsTaken = 0;

  // Tamper-resistant Secure Wallet & Match ID
  private walletSummary: WalletSummary = SecureWallet.getCachedSummary();
  private walletUnsub: (() => void) | null = null;
  private lastMatchCoinReward: CoinGainEvent | null = null;
  private preTestSnapshot: {
    avatarEmoji: AvatarEmoji;
    feltTheme: FeltTheme;
    preSnookerFelt: FeltTheme | null;
    cueSkin: CueSkin;
    arenaTheme: ArenaTheme;
    danmakuSkin: DanmakuSkinId;
    careerStats: CareerStats;
  } | null = null;
  public currentMatchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // Practice Sandbox (Undo/Retry, Drag-Place Edit Mode, Drills, 3D Position Coaching)
  private practiceUndoStack: Array<{
    balls: ReplayBallSnapshot[];
    aimAngle: number;
    spinX: number;
    spinY: number;
    elevationDeg: number;
    isBreakShot: boolean;
  }> = [];
  public practiceEditMode = false;
  public practiceSelectedBallId: number | null = null;
  public positionCoachEnabled = false;
  private activeCoachZone: PositionCoachZone | null = null;
  private coachZonePredictedInside = false;
  public practiceFromReplay = false;
  private puzzleExpectedOrderIndex = 0;
  public puzzleResult: 'playing' | 'won' | 'failed' = 'playing';
  public puzzleStarsEarned = 0;
  public isPuzzleDemo = false;
  public puzzleDemoStage: 'idle' | 'aim' | 'pull' | 'rolling' | 'between' | 'done' = 'idle';
  private puzzleDemoShot: PuzzleDemoShot | null = null;
  private puzzleDemoQueue: PuzzleDemoShot[] = [];
  private puzzleDemoIndex = 0;
  private puzzleDemoPotsCount = 0;
  private puzzleDemoTimer = 0;
  private puzzleDemoStartAngle = 0;
  private puzzleDemoStartElev = 5;
  private puzzleDemoStartSpinX = 0;
  private puzzleDemoStartSpinY = 0;
  private puzzleDemoSnapshot: {
    balls: ReplayBallSnapshot[];
    returnTransits: ReturnType<PoolScene['snapshotReturnTransits']>;
    shotsTaken: number;
    aimAngle: number;
    spinX: number;
    spinY: number;
    elevationDeg: number;
  } | null = null;

  // Full-Match Deterministic Replay & Timeline Player state (auto-saves last 10 racks!)
  public isReplaying = false;
  public replayPaused = false;
  public replaySpeed = 1.0;
  public replayFinished = false;
  public replayTime = 0;
  public replayBarCollapsed = false;
  public replayTimeline: BakedReplayTimeline | null = null;
  private replaySample: SampledReplayState | null = null;
  private replayNextAudioIdx = 0;
  private currentRackId = `rack_${Date.now()}`;
  private currentRackShots: RecordedShot[] = [];
  private currentRackSaved = false;
  private savedLiveState: {
    wasInMenu: boolean;
    feltTheme: FeltTheme;
    cueSkin: CueSkin;
    balls: Array<{
      id: number;
      x: number;
      y: number;
      z: number;
      qx: number;
      qy: number;
      qz: number;
      qw: number;
      pocketed: boolean;
      pocketing: boolean;
      pocketIndex: number;
      pocketTime: number;
    }>;
    returnTransits: ReturnType<PoolScene['snapshotReturnTransits']>;
    aimAngle: number;
    cameraMode: CameraMode;
  } | null = null;

  // Dynamic per-player avatar profiles & timed mood reactions (😤 / 🤩 / 😱 / 🥳)
  private playerAvatars: [AvatarEmoji, AvatarEmoji] = ['smile', 'robot'];
  private playerHalos: [AvatarHaloColor, AvatarHaloColor] = ['gold', 'emerald'];
  private playerMoodTimers: [{ mood: AvatarMood; timer: number }, { mood: AvatarMood; timer: number }] = [
    { mood: 'base', timer: 0 },
    { mood: 'base', timer: 0 },
  ];
  private aiPullPower = 0;

  // LAN multiplayer state
  private lanClient: LanClient | null = null;
  private lanP0ClientId = '';
  private lanP1ClientId = '';
  private lanWaitingForSync = false;
  private pendingRemoteSync: Extract<LanMessage, { type: 'state-sync' }> | null = null;
  private remoteTargetAngle = 0;
  private lastBihSentAt = 0;
  private readonly mastery = new EquipmentMastery();
  private shotEquipment: Equipment | null = null;
  private waitingForHost=false;
  private resultStarted=0;
  private resultKey='';
  private intro: { awards: EquipmentShowcase; primed?: boolean; start: number | null; restored: boolean; announce?: () => void } | null = null;
  private lanAway = false;
  private lanBallInHand = false;
  private remotePlayerFreePoses = new Map<
    number,
    { x: number; y: number; z: number; yaw: number; pitch: number; freeroam: boolean }
  >();

  // Virtual joystick walk input (mobile first-person free-roam)
  private joyForward = 0;
  private joyRight = 0;
  private joyVertical = 0;

  private behindHeadString = false;
  private inSnookerD = false;
  private preSnookerFelt: FeltTheme | null = null;
  private placementValid = true;
  private hadClearedGroupBeforeShot = false;
  private winReason: string | null = null;
  private potCountThisShot = 0;

  // Cinematic 0.62s slow-motion highlight state
  private shotStartCueX = 0;
  private shotStartCueZ = 0;
  private slowMoTimer = 0;
  private slowMoFocus: { x: number; z: number } | null = null;
  private slowMoLabel: string | null = null;
  private slowMoTriggeredThisShot = false;
  private lastPocketedIndex = 1;

  // Spectator Judge Scoreboard & Broadcast Director Close-Up state
  private recentJudgeScores: Array<{
    clientId: string;
    name: string;
    score: number;
    tag: string;
    ts: number;
  }> = [];
  private spectatorJudgeHotTimer = 0;
  private lastCloseUpVisible = false;
  public judgeLimitPerMatch = 3;
  private localJudgesUsed = 0;
  private aiJudgesUsedByClient = new Map<string, number>();
  private judgeWindowOpen = false;
  private judgedThisShot = false;
  private judgeShowcaseTimer = 0;
  private judgeShowcaseText: string | null = null;
  private judgeHeldPower = false;
  private lastJudgeFreezeTenths = -1;
  private activeJudgePickers = new Map<string, { name: string; remainingSec: number }>();
  private static readonly JUDGE_PICK_FREEZE_SEC = 10.0;

  // Offline King of the Hill Arena & AI-vs-AI VIP Spectate state
  private playerIsAI: [boolean, boolean] = [false, true];
  private playerAiDifficulty: [AIDifficulty, AIDifficulty] = ['normal', 'normal'];
  public arenaModeActive = false;
  public spectateFastForward = false;
  private arenaAiSpectators: Array<{
    clientId: string;
    name: string;
    avatarEmoji: AvatarEmoji;
    haloColor: AvatarHaloColor;
    x: number;
    y: number;
    z: number;
  }> = [];

  // AI animation & non-blocking Web Worker state
  private aiPendingDecision: AIShotDecision | null = null;
  private aiStage: 'thinking' | 'wait' | 'aim' | 'pull' = 'wait';
  private aiTimer = 0;
  private aiStartAngle = 0;
  private aiTargetAngle = 0;
  private aiWorker: Worker | null = null;
  private aiRequestId = 0;
  private aiWatchdog?: number;

  // Keyboard charging state
  private keysHeld = new Set<string>();
  private spaceCharging = false;
  private spaceChargeDir = 1;

  // Animation loop
  private rafId = 0;
  private lastTimestamp = 0;

  constructor(container: HTMLElement, private readonly callbacks: GameCallbacks) {
    this.physics = new BilliardsPhysics();
    this.rules = new EightBallRules();
    this.ai = new BilliardsAI();
    this.sound = new SoundEngine();
    this.scene = new PoolScene(container, this.feltTheme);

    this.physics.events = {
      onBallCollision: (_a, _b, speed) => {
        this.sound.playBallClack(speed);
        if (speed > 2.4) hapticImpact('cushion');
      },
      onCushionHit: (_id, speed, isJaw) => {
        this.sound.playCushionHit(speed, isJaw);
        if(speed>.85)hapticImpact('cushion');
      },
      onBallPocketed: (ballId, pocketId) => {
        this.lastPocketedIndex = pocketId;
        this.sound.playPocketDrop(ballId === 0);
        hapticImpact(ballId===0?'scratch':'pot');
        if (ballId !== 0) {
          if (this.isPuzzleDemo) {
            this.puzzleDemoPotsCount++;
            this.sound.playPotChime(this.puzzleDemoPotsCount);
          } else {
            this.potCountThisShot++;
            const baseStreak = this.rules.streaks[this.rules.currentPlayer] || 0;
            const totalCombo = baseStreak + this.potCountThisShot;
            this.sound.playPotChime(totalCombo);
          }
        }

        // Only trigger slow-motion close-up for money ball (8 in 8-ball, 9 in 9-ball, final Black 21 in Snooker) or cue scratch!
        const isSnookerFinalBlack =
          this.rules.ruleVariant === 'snooker' &&
          ballId === 21 &&
          (this.rules.snookerTargetPhase === 'colors-order' ||
            this.rules.snookerTargetPhase === 'respotted-black');
        const moneyBallId = this.rules.ruleVariant === '9ball' ? 9 : 8;
        const isHighlightBall =
          ballId === 0 ||
          (this.rules.ruleVariant === 'snooker' ? isSnookerFinalBlack : ballId === moneyBallId);
        if (
          !this.isReplaying &&
          isHighlightBall &&
          !this.slowMoTriggeredThisShot &&
          this.scene.cameraMode === 'orbit3d'
        ) {
          const pk = this.physics.pockets[pocketId];
          if (pk) {
            this.slowMoTriggeredThisShot = true;
            this.slowMoTimer = 0.62;
            this.slowMoFocus = { x: pk.x, z: pk.z };
            this.slowMoLabel =
              ballId === 0
                ? '✦ 母球洗袋特写'
                : this.rules.ruleVariant === 'snooker'
                  ? '✦ 决胜黑球特写'
                  : this.rules.ruleVariant === '9ball'
                    ? '✦ 九号绝杀特写'
                    : '✦ 黑八绝杀特写';
            this.emitHud();
          }
        }
      },
    };

    initMobileNativeUI();
    evaluateCareerAchievements(this.careerStats);
    this.loadSavedNickname();
    this.bindKeyboard();
    this.walletUnsub = SecureWallet.subscribe((summary) => {
      this.walletSummary = summary;
      this.emitHud();
    });
    SecureWallet.init()
      .then(async (summary) => {
        this.walletSummary = summary;
        // Paid skins and the first-win trophy require the signed wallet.
        try {
          const saved = localStorage.getItem('pro3dbilliards_avatar_emoji');
          if (saved && (saved === 'eclipse' || isPlayerSkin(saved))) this.setAvatarEmoji(saved);
        } catch {}
        // Backfill milestones from existing progress without a wall of toasts on upgrade.
        evaluateCareerAchievements(this.careerStats);
        this.life.initialize(summary,this.careerStats);
        if (summary.tamperDetected) {
          this.callbacks.onToast('🛡️ 钱包校验异常，已使用验证通过的备份。', 'foul');
        }
        // Automatically detect already-cleared 15-level puzzle progress & backfill earned non-linear coins!
        await this.backfillClearedPuzzleRewards(summary);
        this.restoreOwnedShopSkins();
        this.emitHud();
      })
      .catch(() => this.callbacks.onToast('钱包读取失败，已保留原文件，请勿卸载应用。','foul'));
    this.rules.ruleVariant = this.ruleVariant;
    this.physics.setupRack(this.ruleVariant);
    this.scene.syncBalls(this.physics.balls, 0);
    this.emitHud();
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private loadSavedNickname(): void {
    try {
      const saved = localStorage.getItem('pro3dbilliards_nickname');
      if (saved && saved.trim()) {
        this.playerNickname = saved.trim().slice(0, 12);
      }
      const savedEmoji = localStorage.getItem('pro3dbilliards_avatar_emoji') as AvatarEmoji | null;
      if (savedEmoji && ['smile', 'cool', 'devil', 'cowboy', 'robot', 'cat'].includes(savedEmoji)) {
        this.avatarEmoji = savedEmoji;
      }
      const savedHalo = localStorage.getItem('pro3dbilliards_avatar_halo') as AvatarHaloColor | null;
      if (savedHalo && ['gold', 'emerald', 'cyan', 'violet', 'crimson'].includes(savedHalo)) {
        this.avatarHalo = savedHalo;
      }
      const savedDifficulty = localStorage.getItem('pro3dbilliards_ai_difficulty');
      if (savedDifficulty && Object.prototype.hasOwnProperty.call(AI_LABELS, savedDifficulty)) {
        this.ai.difficulty = savedDifficulty as AIDifficulty;
      }
      const savedFmt = Number(localStorage.getItem('pro3dbilliards_match_format'));
      if (savedFmt === 1 || savedFmt === 3 || savedFmt === 5) {
        this.matchFormat = savedFmt;
      }
      const savedCp = localStorage.getItem('pro3dbilliards_call_pocket') as CallPocketMode | null;
      if (savedCp === 'off' || savedCp === 'eight-only' || savedCp === 'all') {
        this.callPocketMode = savedCp;
      }
      const savedRule = localStorage.getItem('pro3dbilliards_rule_variant') as RuleVariant | null;
      if (savedRule === '8ball' || savedRule === '9ball' || savedRule === 'snooker') {
        this.ruleVariant = savedRule;
      }
      const savedFelt = localStorage.getItem('pro3dbilliards_felt_theme') as FeltTheme | null;
      if (savedFelt && ['tournament-blue', 'classic-emerald', 'royal-burgundy'].includes(savedFelt)) {
        this.feltTheme = savedFelt;
      }
      const savedCue = localStorage.getItem('pro3dbilliards_cue_skin') as CueSkin | null;
      if (savedCue && ['classic-maple', 'carbon-pro', 'royal-master', 'obsidian-violet'].includes(savedCue)) {
        if (isCueSkinUnlocked(savedCue, this.careerStats)) {
          this.cueSkin = savedCue;
        }
      }
      const savedArena = localStorage.getItem('pro3dbilliards_arena_theme') as ArenaTheme | null;
      if (savedArena && ['tournament', 'cyber-neon', 'vintage-lodge'].includes(savedArena)) {
        if (isArenaThemeUnlocked(savedArena, this.careerStats)) {
          this.arenaTheme = savedArena;
        }
      }
      const savedReferee = localStorage.getItem('pro3dbilliards_referee_style');
      if (isRefereeStyle(savedReferee)) this.refereeStyle = savedReferee;
      const savedQuality = localStorage.getItem('pro3dbilliards_graphics_quality') as GraphicsQuality | null;
      if (savedQuality === 'ultra' || savedQuality === 'balanced' || savedQuality === 'saver') {
        this.graphicsQuality = savedQuality;
      } else {
        const isTouchMobile = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
        this.graphicsQuality = isTouchMobile ? 'balanced' : 'ultra';
      }
      this.sound.openingApplause = localStorage.getItem('pro3dbilliards_opening_applause') !== 'off';
      this.sound.judgeSounds = localStorage.getItem('pro3dbilliards_judge_sounds') !== 'off';
      this.sound.bgm.track = restoreBgmTrack(localStorage.getItem('pro3dbilliards_bgm_track'));
      const savedBgmVol = localStorage.getItem('pro3dbilliards_bgm_volume');
      if (savedBgmVol !== null) {
        const parsed = Number(savedBgmVol);
        if (Number.isFinite(parsed)) {
          this.sound.bgm.volume = Math.max(0, Math.min(1, parsed));
        }
      }
    } catch {}
    this.playerAvatars[0] = this.avatarEmoji;
    this.playerHalos[0] = this.avatarHalo;
    this.scene.setFeltTheme(this.feltTheme);
    this.scene.setSnookerMode(this.ruleVariant === 'snooker');
    this.scene.setCueSkin(this.cueSkin);
    this.scene.setArenaTheme(this.arenaTheme);
    this.scene.setRefereeStyle(this.refereeStyle);
    this.scene.setGraphicsQuality(this.graphicsQuality);
  }

  private restoreOwnedShopSkins(): void {
    const owned = this.walletSummary.ownedSkins ?? [];
    restoreOwnedDanmakuSkin(owned);
    try {
      const savedFelt = localStorage.getItem('pro3dbilliards_felt_theme') as FeltTheme | null;
      if (savedFelt && FELT_THEMES[savedFelt]) {
        const reqId = FELT_THEMES[savedFelt].shopItemId;
        if (!reqId || owned.includes(reqId)) {
          if (this.feltTheme !== savedFelt && !(this.ruleVariant === 'snooker' && this.feltTheme === 'classic-emerald')) {
            this.feltTheme = savedFelt;
            this.scene.setFeltTheme(savedFelt);
          }
        }
      }
      const savedCue = localStorage.getItem('pro3dbilliards_cue_skin') as CueSkin | null;
      if (savedCue && CUE_SKINS[savedCue] && isCueSkinUnlocked(savedCue, this.careerStats, owned)) {
        if (this.cueSkin !== savedCue) {
          this.cueSkin = savedCue;
          this.scene.setCueSkin(savedCue);
        }
      }
    } catch {}
  }

  private applyVisualModeForRule(variant: RuleVariant, autoGreen = false): void {
    const isSnooker = variant === 'snooker';
    if (autoGreen) {
      if (isSnooker && this.feltTheme !== 'classic-emerald') {
        this.preSnookerFelt = this.feltTheme;
        this.feltTheme = 'classic-emerald';
        this.scene.setFeltTheme('classic-emerald');
      } else if (!isSnooker && this.preSnookerFelt) {
        this.feltTheme = this.preSnookerFelt;
        this.preSnookerFelt = null;
        this.scene.setFeltTheme(this.feltTheme);
      }
    }
    this.scene.setSnookerMode(isSnooker);
  }

  public setPlayerNickname(name: string): void {
    const clean = name.trim().slice(0, 12) || '球手';
    this.playerNickname = clean;
    try {
      localStorage.setItem('pro3dbilliards_nickname', clean);
    } catch {}
    if (this.rules.mode !== 'lan') {
      this.rules.customNames[0] = clean;
    }
    this.emitHud();
  }

  public setAvatarEmoji(emoji: AvatarEmoji): void {
    if (emoji === 'eclipse' && !SecureWallet.hasMasterSkin()) return;
    if (isPlayerSkin(emoji) && !this.isTestMode() && !this.walletSummary.ownedSkins?.includes('avatar:' + emoji)) return;
    this.avatarEmoji = emoji;
    try {
      if (!this.isTestMode()) localStorage.setItem('pro3dbilliards_avatar_emoji', emoji);
    } catch {}
    if (this.localPlayerIndex === 0 || this.localPlayerIndex === 1) {
      this.playerAvatars[this.localPlayerIndex] = emoji;
    }
    if (this.lanClient) {
      this.lanClient.setLocalAvatarProfile(this.avatarEmoji, this.avatarHalo);
      this.lanClient.send({
        type: 'update-avatar',
        clientId: this.lanClient.clientId,
        avatarEmoji: this.avatarEmoji,
        haloColor: this.avatarHalo,
      });
    }
    this.emitHud();
  }

  public setAvatarHalo(halo: AvatarHaloColor): void {
    this.avatarHalo = halo;
    try {
      localStorage.setItem('pro3dbilliards_avatar_halo', halo);
    } catch {}
    if (this.localPlayerIndex === 0 || this.localPlayerIndex === 1) {
      this.playerHalos[this.localPlayerIndex] = halo;
    }
    if (this.lanClient) {
      this.lanClient.setLocalAvatarProfile(this.avatarEmoji, this.avatarHalo);
      this.lanClient.send({
        type: 'update-avatar',
        clientId: this.lanClient.clientId,
        avatarEmoji: this.avatarEmoji,
        haloColor: this.avatarHalo,
      });
    }
    this.emitHud();
  }

  public setMatchFormat(format: MatchFormat): void {
    this.matchFormat = format;
    try {
      localStorage.setItem('pro3dbilliards_match_format', String(format));
    } catch {}
    this.emitHud();
  }

  public setRuleVariant(variant: RuleVariant, restartIfInGame = false, autoGreen = true): void {
    this.ruleVariant = variant;
    try {
      localStorage.setItem('pro3dbilliards_rule_variant', variant);
    } catch {}
    this.applyVisualModeForRule(variant, autoGreen);
    if (this.inMenu) {
      this.rules.ruleVariant = variant;
      this.physics.setupRack(variant);
      this.scene.resetBallReturnTray();
      this.scene.syncBalls(this.physics.balls, 0);
      this.emitHud();
    } else if (restartIfInGame && this.rules.mode !== 'lan') {
      this.startNewMatch(this.rules.mode, this.ai.difficulty);
    } else {
      this.emitHud();
    }
  }

  public declarePushOut(fromRemote = false): void {
    if (this.isReplaying || this.phase !== 'aiming') return;
    if (!fromRemote && !this.isHumanTurn()) return;
    if (!this.rules.declarePushOut()) return;
    this.calledPocket = null;
    if (!fromRemote && this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({ type: 'push-out-declare' });
    }
    this.callbacks.onToast(
      `🚀 ${this.rules.getPlayerName(this.rules.currentPlayer)} 声明 Push Out 推杆：本杆可自由击打至任意位置（仅母球洗袋算犯规）`,
      'info'
    );
    this.emitHud();
  }

  public resolvePushOutDecision(action: 'shoot' | 'pass', fromRemote = false): void {
    if (!this.rules.awaitingPushOutDecision) return;
    if (!fromRemote && this.rules.mode === 'lan' && !this.isCurrentPlayerAI() && this.rules.currentPlayer !== this.localPlayerIndex) {
      return;
    }
    const deciderName = this.rules.getPlayerName(this.rules.currentPlayer);
    const nextPlayer = this.rules.resolvePushOutDecision(action);
    const nextName = this.rules.getPlayerName(nextPlayer);

    if (!fromRemote && this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({ type: 'push-out-decision', action });
    }

    const msg =
      action === 'shoot'
        ? `🎯 ${deciderName} 选择接受局面，亲自击球！`
        : `↩ ${deciderName} 选择把球权交还给 ${nextName}！`;
    this.callbacks.onToast(msg, 'info');

    if (this.isCurrentPlayerAI()) {
      this.beginAITurn(false, false);
    } else if (this.rules.mode === 'lan' && nextPlayer !== this.localPlayerIndex) {
      this.phase = 'remote-turn';
    } else {
      this.phase = 'aiming';
      this.pointAimAtNearestLegalBall();
      this.broadcastAimIfLan();
    }
    this.emitHud();
  }

  public setCallPocketMode(mode: CallPocketMode): void {
    this.callPocketMode = mode;
    if (mode === 'off') this.calledPocket = null;
    try {
      localStorage.setItem('pro3dbilliards_call_pocket', mode);
    } catch {}
    this.emitHud();
  }

  public needsCallPocket(): boolean {
    if(this.party.active&&this.party.plan?.rounds)return false;
    if (
      this.inMenu ||
      this.isReplaying ||
      this.rules.ruleVariant === 'snooker' ||
      this.rules.mode === 'practice' ||
      this.rules.mode === 'puzzle' ||
      this.rules.isBreakShot ||
      this.rules.pushOutActive
    ) {
      return false;
    }
    if (this.callPocketMode === 'off') return false;
    if (this.callPocketMode === 'all') return true;
    return this.rules.isPlayerOnEightBall(this.rules.currentPlayer, this.physics.balls);
  }

  public setCalledPocket(pocketIndex: number): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming' || this.isReplaying) return;
    if (pocketIndex < 0 || pocketIndex > 5) return;
    this.calledPocket = pocketIndex;
    if (this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({ type: 'call-pocket', pocketIndex });
    }
    this.callbacks.onToast(`🎯 已指定目标袋：${POCKET_NAMES[pocketIndex]}`, 'info');
    this.emitHud();
  }

  // ==================== FULL-MATCH REPLAY & 10-RACK HISTORY ====================

  public getReplayHistory(): MatchReplayRecord[] {
    return loadReplayHistory();
  }

  public deleteSavedReplay(id: string): MatchReplayRecord[] {
    const next = deleteReplayRecord(id);
    this.emitHud();
    return next;
  }

  public exportSavedReplay(id: string): { filename: string; json: string } | null {
    const found = loadReplayHistory().find((r) => r.id === id);
    if (!found) return null;
    return exportReplayToJsonFile(found);
  }

  public exportActiveReplay(): { filename: string; json: string } | null {
    const rec = this.replayTimeline?.record ?? (this.currentRackShots.length > 0 ? this.buildCurrentRackRecord() : null);
    if (!rec) return null;
    return exportReplayToJsonFile(rec);
  }

  public importReplayJson(rawText: string): MatchReplayRecord | null {
    const parsed = parseImportedReplayJson(rawText);
    if (!parsed) return null;
    saveReplayRecord(parsed);
    this.emitHud();
    return parsed;
  }

  private resetRackRecording(restart=false): void {
    if(this.book.id!==this.currentMatchId){this.joinedLate=false;this.concededSeries=false}
    this.book.begin(this.currentMatchId,this.rackNumber,restart);
    this.aimSeconds=0;this.rackMotionSeconds=0;this.clip=undefined;
    this.currentRackId = `rack_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.currentRackShots = [];
    this.currentRackSaved = false;
    this.lastStrikeMeta = null;
    this.rackHadOtherPlayerShot = false;
    this.allShotsCalled = true;
  }

  private buildCurrentRackRecord(): MatchReplayRecord {
    const winnerName =
      this.rackWinner !== null ? this.rules.getPlayerName(this.rackWinner) : null;
    return {
      id: this.currentRackId,
      version: 1,
      createdAt: Date.now(),
      mode: this.rules.mode,
      ruleVariant: this.rules.ruleVariant,
      playerNames: [this.rules.getPlayerName(0), this.rules.getPlayerName(1)],
      winnerName,
      winReason: this.winReason || (winnerName ? `${winnerName} 获胜` : '进行中球局'),
      matchFormat: this.matchFormat,
      rackNumber: this.rackNumber,
      matchScores: [this.matchScores[0], this.matchScores[1]],
      feltTheme: this.feltTheme,
      cueSkin: this.cueSkin,
      callPocketMode: this.callPocketMode,
      shots: this.currentRackShots.map((s) => ({ ...s })),
    };
  }

  private persistCurrentRackReplay(forceUpdate = false): void {
    if (this.currentRackShots.length === 0) return;
    if (this.currentRackSaved && !forceUpdate) return;
    const record = this.buildCurrentRackRecord();
    // Only the deciding stroke needs a timeline now. Full replays bake on demand.
    if(this.rackMotionSeconds>0)record.durationSec=Math.round((this.rackMotionSeconds+record.shots.length*1.70)*10)/10;
    const last=this.book.rows[this.book.rows.length-1];
    if(this.matchWinner!==null && last?.key && last.rack===this.rackNumber && this.rules.mode!=='practice' &&
       this.phase==='game-over' && this.resultKey!==this.currentMatchId){
      const timeline=bakeReplayTimeline({...record,shots:record.shots.slice(-1)});
      const pot=timeline.pots.find(e=>e.ballId===last.key);
      if(pot){
        const sim=Object.create(this.physics) as BilliardsPhysics;
        Object.defineProperty(sim,'balls',{value:this.physics.balls.map(b=>({...b,quaternion:b.quaternion.clone()}))});
        this.clip={timeline,sim,target:last.key,end:pot.timeSec,start:0,angle:this.scene.aimAngle}
      }
    }
    saveReplayRecord(record);
    this.currentRackSaved = true;
  }

  /**
   * Launches full-rack deterministic Cinema Replay!
   * - `focusLastShot = true`: jumps directly to the final/previous shot WITH its 1.25s pre-strike aiming & pull-back buffer!
   * - `focusLastShot = false`: plays the entire rack from shot 1!
   */
  public startInstantReplay(focusLastShot = true): void {
    if (this.currentRackShots.length === 0 || this.inMenu || this.phase === 'shooting' || this.phase === 'ai-thinking') {
      return;
    }
    const record = this.buildCurrentRackRecord();
    this.startSavedReplay(record, focusLastShot);
  }

  public startSavedReplay(record: MatchReplayRecord, startAtLastShot = false): void {
    if (!record.shots || record.shots.length === 0) {
      this.callbacks.onToast('该回放暂无有效击球记录', 'foul');
      return;
    }

    if (!this.isReplaying) {
      this.savedLiveState = {
        wasInMenu: this.inMenu,
        feltTheme: this.feltTheme,
        cueSkin: this.cueSkin,
        balls: this.physics.balls.map((b) => ({
          id: b.id,
          x: b.x,
          y: b.y,
          z: b.z,
          qx: b.quaternion.x,
          qy: b.quaternion.y,
          qz: b.quaternion.z,
          qw: b.quaternion.w,
          pocketed: b.pocketed,
          pocketing: b.pocketing,
          pocketIndex: b.pocketIndex,
          pocketTime: b.pocketTime,
        })),
        returnTransits: this.scene.snapshotReturnTransits(),
        aimAngle: this.scene.aimAngle,
        cameraMode: this.scene.cameraMode,
      };
    }

    this.inMenu = false;
    this.isReplaying = true;
    this.replayPaused = false;
    this.replayFinished = false;
    if (this.replaySpeed < 0.05 || this.replaySpeed > 2) {
      this.replaySpeed = 1.0;
    }

    // Apply recorded table theme, Snooker visuals & cue skin cleanly during replay
    if (record.feltTheme && record.feltTheme !== this.feltTheme) {
      this.scene.setFeltTheme(record.feltTheme);
    }
    this.scene.setPartyPockets(record.shots[0]?.surface);
    this.scene.setSnookerMode(record.ruleVariant === 'snooker');
    if (record.cueSkin && record.cueSkin !== this.cueSkin) {
      this.scene.setCueSkin(record.cueSkin);
    }

    this.scene.resetBallReturnTray();
    this.replayTimeline = bakeReplayTimeline(record);

    const lastSeg = this.replayTimeline.shots[this.replayTimeline.shots.length - 1];
    const startT = startAtLastShot && lastSeg ? lastSeg.startSec : 0;
    this.seekReplay(startT, false);
    this.replayPaused = false;
    this.emitHud();
  }

  public toggleReplayPause(): void {
    if (!this.isReplaying || !this.replayTimeline) return;
    if (this.replayFinished) {
      this.seekReplay(0, false);
      this.replayPaused = false;
      this.replayFinished = false;
    } else {
      this.replayPaused = !this.replayPaused;
    }
    this.emitHud();
  }

  public setReplaySpeed(speed: number): void {
    const clamped = Math.max(0.05, Math.min(2.0, Math.round(speed * 20) / 20));
    this.replaySpeed = clamped;
    this.emitHud();
  }

  public toggleReplaySpeed(): void {
    if (!this.isReplaying) return;
    this.setReplaySpeed(this.replaySpeed < 0.75 ? 1.0 : 0.45);
  }

  public seekReplay(timeSec: number, emitFullHud = true): void {
    if (!this.isReplaying || !this.replayTimeline) return;
    const clamped = Math.max(0, Math.min(this.replayTimeline.totalDuration, timeSec));
    this.replayTime = clamped;
    this.replayFinished = clamped >= this.replayTimeline.totalDuration - 0.001;

    // Advance audio event pointer past current time so scrubbing never bursts old sounds
    const evs = this.replayTimeline.audioEvents;
    let idx = 0;
    while (idx < evs.length && evs[idx].timeSec <= clamped + 0.0001) {
      idx++;
    }
    this.replayNextAudioIdx = idx;

    this.replaySample = applyBakedTimelineToBalls(this.replayTimeline, clamped, this.physics.balls);
    // Always sync 3D cue stick angle to the recorded shot direction (even in Free-Roam walking view,
    // because Free-Roam camera uses freeYaw/freePitch independently of aimAngle!).
    if (this.replaySample.activeShot) {
      this.scene.aimAngle = this.replaySample.cueAimAngle;
    }
    this.scene.syncBalls(this.physics.balls, 0);

    this.callbacks.onReplayTick?.(
      this.replayTime,
      this.replayTimeline.totalDuration,
      this.replaySample.activeShot?.shotIndex ?? 0,
      this.replayTimeline.shots.length,
      this.replaySample.activeShot?.shooterName ?? ''
    );
    if (emitFullHud) {
      this.emitHud();
    }
  }

  public nudgeReplay(deltaSec: number): void {
    if (!this.isReplaying || !this.replayTimeline) return;
    this.seekReplay(this.replayTime + deltaSec, true);
  }

  public jumpToReplayShot(shotIndex: number): void {
    if (!this.isReplaying || !this.replayTimeline) return;
    const clampedIdx = Math.max(0, Math.min(this.replayTimeline.shots.length - 1, shotIndex));
    const seg = this.replayTimeline.shots[clampedIdx];
    if (!seg) return;
    this.replayPaused = false;
    this.seekReplay(seg.startSec, true);
  }

  public jumpToReplayPot(potIndex: number): void {
    if (!this.isReplaying || !this.replayTimeline) return;
    const pot = this.replayTimeline.pots[potIndex];
    if (!pot) return;
    const seg = this.replayTimeline.shots[pot.shotIndex];
    // Start slightly before the pot (or right at shot pre-strike buffer) so user sees the full buildup!
    const targetT = seg ? Math.max(seg.startSec, pot.timeSec - 1.75) : Math.max(0, pot.timeSec - 1.75);
    this.replayPaused = false;
    this.seekReplay(targetT, true);
  }

  public restartCurrentReplay(): void {
    if (!this.isReplaying || !this.replayTimeline) return;
    this.replayPaused = false;
    this.replayFinished = false;
    this.seekReplay(0, true);
  }

  public setReplayBarCollapsed(collapsed: boolean): void {
    this.replayBarCollapsed = collapsed;
  }

  public exitInstantReplay(): void {
    if (!this.isReplaying) return;
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayFinished = false;
    this.replayBarCollapsed = false;
    this.replayTimeline = null;
    this.replaySample = null;
    this.replayTime = 0;
    this.replayNextAudioIdx = 0;
    if (this.savedLiveState) {
      this.inMenu = this.savedLiveState.wasInMenu;
      this.scene.setPartyPockets(this.physics.surface);
      this.scene.setFeltTheme(this.savedLiveState.feltTheme);
      this.scene.setSnookerMode(this.rules.ruleVariant === 'snooker' && this.rules.mode !== 'puzzle');
      this.scene.setCueSkin(this.savedLiveState.cueSkin);
      for (const sb of this.savedLiveState.balls) {
        const b = this.physics.balls[sb.id];
        if (!b) continue;
        b.x = sb.x;
        b.y = sb.y;
        b.z = sb.z;
        b.vx = b.vy = b.vz = 0;
        b.wx = b.wy = b.wz = 0;
        b.quaternion.set(sb.qx, sb.qy, sb.qz, sb.qw);
        b.pocketed = sb.pocketed;
        b.pocketing = sb.pocketing;
        b.pocketIndex = sb.pocketIndex;
        b.pocketTime = sb.pocketTime;
      }
      this.scene.restoreReturnTransits(this.savedLiveState.returnTransits);
      this.scene.aimAngle = this.savedLiveState.aimAngle;
      this.scene.cameraMode = this.savedLiveState.cameraMode;
      this.savedLiveState = null;
      this.scene.syncBalls(this.physics.balls, 0);
    }
    this.emitHud();
  }

  /**
   * Seamless "Take Over This Shot" from Replay Studio!
   * Drops the player directly into Practice Sandbox at the exact pre-shot table layout of the
   * currently viewed replay shot, with infinite Undo/Retry & Position Coaching ready!
   */
  public takeOverFromReplay(): boolean {
    if (!this.isReplaying || !this.replayTimeline) return false;
    const record = this.replayTimeline.record;
    const shotIdx = Math.max(
      0,
      Math.min(record.shots.length - 1, this.replaySample?.activeShot?.shotIndex ?? 0)
    );
    const shot = record.shots[shotIdx];
    if (!shot) return false;

    const variant: RuleVariant = record.ruleVariant ?? '8ball';

    this.party.stop();
    // Exit replay cleanly without restoring old live state
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayFinished = false;
    this.replayBarCollapsed = false;
    this.replayTimeline = null;
    this.replaySample = null;
    this.replayTime = 0;
    this.replayNextAudioIdx = 0;
    this.savedLiveState = null;

    if (this.lanClient) {
      this.lanClient.disconnect().catch(() => {});
      this.lanClient = null;
    }

    this.inMenu = false;
    this.lastMatchCoinReward = null;
    this.lanSeat = 'player0';
    this.localPlayerIndex = 0;
    this.activePuzzle = null;
    this.isDailyChallenge = false;
    this.dailyChallengeDateKey = null;
    this.isPuzzleDemo = false;
    this.puzzleDemoStage = 'idle';
    this.ruleVariant = variant;
    this.scene.setSnookerMode(variant === 'snooker');
    this.scene.setFeltTheme(this.feltTheme);
    this.scene.setCueSkin(this.cueSkin);
    this.scene.resetBallReturnTray();
    this.scene.clearAllSpectatorAvatars();
    this.scene.cameraMode = 'orbit3d';
    this.cueLocked = false;
    this.scene.viewYawOffset = 0;

    // Reset all balls off-table then restore exact recorded ballsBefore snapshot
    for (const b of this.physics.balls) {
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
    for (const sb of shot.ballsBefore) {
      const b = this.physics.balls[sb.id];
      if (!b) continue;
      b.x = sb.x;
      b.y = sb.y;
      b.z = sb.z;
      b.vx = b.vy = b.vz = 0;
      b.wx = b.wy = b.wz = 0;
      b.quaternion.set(sb.qx, sb.qy, sb.qz, sb.qw).normalize();
      b.pocketed = sb.pocketed;
      b.pocketing = false;
      b.pocketIndex = sb.pocketIndex;
      b.pocketTime = 0;
    }

    this.rules.reset('practice', [this.playerNickname, null], variant);
    this.rules.isBreakShot = false;
    this.phase = 'aiming';
    this.scene.aimAngle = shot.aimAngle;
    this.spinX = shot.spinX;
    this.spinY = shot.spinY;
    this.elevationDeg = shot.elevationDeg;
    this.power = 0;
    this.lastShotPower = shot.power;
    this.calledPocket = null;
    this.winReason = null;
    this.rackWinner = null;
    this.matchWinner = null;
    this.practiceEditMode = false;
    this.practiceSelectedBallId = null;
    this.practiceFromReplay = true;
    this.practiceUndoStack = [
      {
        balls: captureBallsSnapshot(this.physics.balls),
        aimAngle: shot.aimAngle,
        spinX: shot.spinX,
        spinY: shot.spinY,
        elevationDeg: shot.elevationDeg,
        isBreakShot: false,
      },
    ];
    this.resetRackRecording();
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);

    this.callbacks.onToast(
      `🎯 已接管第 ${shotIdx + 1} 杆球型！出杆后可随时点「重打上杆」无限复盘`,
      'good'
    );
    this.emitHud();
    return true;
  }

  public get equipment(): Equipment {
    return {
      ...this.mastery.profile(this.feltTheme, this.cueSkin),
      badge:this.life.badge,
      slayerFrame: this.careerStats.slayerFrame && this.careerStats.unlockedAchievements.includes('god_slayer'),
    };
  }

  public toggleSlayerFrame(): void {
    if (!this.careerStats.unlockedAchievements.includes('god_slayer')) return;
    this.careerStats.slayerFrame = !this.careerStats.slayerFrame;
    saveCareerStats(this.careerStats);
    this.callbacks.onEquipmentChanged(this.equipment);
    this.emitHud();
  }

  public setTestMastery(kind: EquipmentKind, value: number): void {
    if (!this.isTestMode()) return;
    this.mastery.adjust(kind, this.equipment[kind], value);
    this.callbacks.onEquipmentChanged(this.equipment);
    this.emitHud();
  }

  public get showingIntro(): boolean { return this.intro !== null; }

  private startIntro(awards?: EquipmentShowcase): void {
    this.stopIntro();
    if (!awards || !Object.prototype.hasOwnProperty.call(FELT_THEMES, awards.felt?.id) ||
        !Object.prototype.hasOwnProperty.call(CUE_SKINS, awards.cue?.id)) {
      awards = localShowcase(this.equipment, this.playerNickname);
    }
    this.waitingForHost=this.rules.mode==='lan' && this.lanClient?.role==='guest' && this.lanClient.syncedIntro;
    this.scene.matchStage.prepare(this.scene.renderer,this.playerAvatars);
    this.scene.beginShowcase(awards.felt.id, awards.cue.id);
    this.intro = { awards, start: null, restored: false };
    this.callbacks.onShowcase(awards, 0);
  }

  private announceBreak(message: string, variant: 'good' | 'info'): void {
    const announce = () => this.callbacks.onToast(message, variant);
    if (this.intro) this.intro.announce = announce;
    else announce();
  }

  public skipIntro():void {
    if(!this.intro)return;
    if(this.rules.mode==='lan'&&this.lanClient?.role==='guest'&&this.lanClient.syncedIntro){
      this.lanClient.send({type:'intro-skip',matchId:this.currentMatchId,rackNumber:this.rackNumber});
      return;
    }
    this.finishIntro();
  }

  private finishIntro():void {
    const pending=this.intro;
    this.waitingForHost=false;
    if(!pending){this.emitHud();return;}
    if(this.rules.mode==='lan'&&this.lanClient?.role==='host'){
      this.lanClient.send({type:'intro-end',matchId:this.currentMatchId,rackNumber:this.rackNumber});
    }
    this.stopIntro();
    this.emitHud();
    pending.announce?.();
  }

  private stopIntro(): void {
    if (!this.intro) return;
    if (!this.intro.restored) this.scene.endShowcase(this.cueSkin);
    this.intro = null;
    this.sound.stopShowcaseCheer();
    this.callbacks.onShowcase(null, 0);
  }

  private updateIntro(now: number): void {
    const intro = this.intro;
    if (!intro) return;
    // Submit one full frame under the opening blackout. First-use shader compilation
    // must not eat into the camera motion, cheer or either player's turn.
    if (!intro.primed) {
      intro.primed=true;
      this.scene.poseShowcase(0);
      return;
    }
    if (intro.start === null) {
      intro.start = now;
      this.sound.playShowcaseCheer();
    }
    const t = Math.max(0, (now - intro.start) / 1000);
    if (t >= INTRO.end) {
      if(this.waitingForHost){
        this.stopIntro();
        this.emitHud();
        intro.announce?.();
        return;
      }
      this.finishIntro();
      return;
    }
    if (t >= INTRO.black && !intro.restored) {
      this.scene.endShowcase(this.cueSkin);
      intro.restored = true;
    }
    this.callbacks.onShowcase(intro.awards, t);
    if (!intro.restored) this.scene.poseShowcase(t);
  }

  public setLanAway(away: boolean): void {
    if (away) {
      this.sound.stopJudgeReaction();
      if (this.lanClient?.role==='host')this.finishIntro();
      else this.stopIntro();
      this.setLocalJudgePickerOpen(false);
    }
    this.lanAway = away;
    if(away)this.sound.stopParty();
    this.spaceCharging = false;
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.emitHud();
  }

  public setExternalReconnectNotice(text: string | null): void {
    if (text === this.reconnectNotice) return;
    this.reconnectNotice = text;
    this.emitHud();
  }

  public triggerPlayerMood(playerIndex: number, mood: AvatarMood, durationSec: number): void {
    if (playerIndex !== 0 && playerIndex !== 1) return;
    this.playerMoodTimers[playerIndex] = { mood, timer: durationSec };
  }

  private getEffectivePlayerMood(playerIndex: 0 | 1): AvatarMood {
    // Live heavy power charging triggers 😤 immediately!
    if (playerIndex === this.rules.currentPlayer) {
      if (this.phase === 'aiming' && this.power >= 0.72) return 'charge';
      if (this.phase === 'remote-turn' && this.power >= 0.72) return 'charge';
      if (this.phase === 'ai-thinking' && this.aiStage === 'pull' && this.aiPullPower >= 0.68) {
        return 'charge';
      }
    }
    if (this.playerMoodTimers[playerIndex].timer > 0) {
      return this.playerMoodTimers[playerIndex].mood;
    }
    return 'base';
  }

  public returnToMenu(): void {
    this.cancelAISearch();
    this.stopIntro();
    this.setLocalJudgePickerOpen(false);
    this.activeJudgePickers.clear();
    this.shotEquipment = null;
    if (this.isReplaying) {
      this.exitInstantReplay();
    }
    this.persistCurrentRackReplay();
    this.party.stop();
    this.lastMatchCoinReward = null;
    this.inMenu = true;
    this.scene.matchStage.clear();
    this.waitingForHost=false;
    this.lanSeat = 'player0';
    this.localPlayerIndex = 0;
    this.spectatorViewMode = 'follow';
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    this.lanAway = false;
    this.lanBallInHand = false;
    this.reconnectNotice = null;
    this.matchScores = [0, 0];
    this.rackNumber = 1;
    this.isDailyChallenge = false;
    this.dailyChallengeDateKey = null;
    this.isCustomPuzzle = false;
    this.customPuzzleDef = null;
    this.customPuzzleFromEditor = false;
    this.puzzleEditorActive = false;
    this.editorSelectedBallId = null;
    this.practiceEditMode = false;
    this.practiceSelectedBallId = null;
    this.practiceUndoStack = [];
    this.practiceFromReplay = false;
    this.arenaModeActive = false;
    this.spectateFastForward = false;
    this.arenaAiSpectators = [];
    this.playerIsAI = [false, true];
    this.activeCoachZone = null;
    this.scene.setPositionCoachZone(null);
    this.scene.setSelectedEditBall(null);
    this.rackWinner = null;
    this.matchWinner = null;
    this.calledPocket = null;
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayFinished = false;
    this.replayTimeline = null;
    this.replaySample = null;
    this.savedLiveState = null;
    this.activePuzzle = null;
    this.puzzleShotsTaken = 0;
    this.puzzleResult = 'playing';
    this.puzzleStarsEarned = 0;
    this.isPuzzleDemo = false;
    this.puzzleDemoStage = 'idle';
    this.puzzleDemoShot = null;
    this.puzzleDemoSnapshot = null;
    this.resetRackRecording();
    this.resetMatchJudgeState();
    this.playerMoodTimers = [
      { mood: 'base', timer: 0 },
      { mood: 'base', timer: 0 },
    ];
    this.remotePlayerFreePoses.clear();
    if (this.lanClient) {
      this.lanClient.disconnect().catch(() => {});
      this.lanClient = null;
    }
    this.scene.cameraMode = 'orbit3d';
    this.scene.clearAllSpectatorAvatars();
    this.inSnookerD = false;
    this.rules.ruleVariant = this.ruleVariant;
    this.scene.setSnookerMode(this.ruleVariant === 'snooker');
    this.physics.setupRack(this.ruleVariant);
    this.scene.resetBallReturnTray();
    this.scene.syncBalls(this.physics.balls, 0);
    this.emitHud();
  }

  public dispose(): void {
    this.cancelAISearch();
    this.stopIntro();
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    if (this.aiWorker) {
      this.aiWorker.terminate();
      this.aiWorker = null;
    }
    if (this.walletUnsub) {
      this.walletUnsub();
      this.walletUnsub = null;
    }
    this.sound.dispose();
    this.scene.dispose();
  }

  public startNewMatch(mode: GameMode, difficulty?: AIDifficulty): void {
    if(mode==='practice'&&this.party.active)this.party.stop();
    if (this.isReplaying) this.exitInstantReplay();
    this.cancelAISearch();
    this.lastMatchCoinReward = null;
    this.currentMatchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.isDailyChallenge = false;
    this.dailyChallengeDateKey = null;
    this.isCustomPuzzle = false;
    this.customPuzzleDef = null;
    this.customPuzzleFromEditor = false;
    this.puzzleEditorActive = false;
    this.editorSelectedBallId = null;
    this.practiceUndoStack = [];
    this.practiceEditMode = false;
    this.practiceSelectedBallId = null;
    this.practiceFromReplay = false;
    this.arenaModeActive = false;
    this.spectateFastForward = false;
    this.arenaAiSpectators = [];
    this.playerIsAI = [false, mode === 'ai'];
    if (difficulty) this.ai.difficulty = difficulty;
    if (mode === 'ai' && this.ai.difficulty === 'extreme') this.ensureAIWorker();
    this.playerAiDifficulty = [this.ai.difficulty, this.ai.difficulty];
    this.activeCoachZone = null;
    this.scene.setPositionCoachZone(null);
    this.scene.setSelectedEditBall(null);
    this.cueLocked = false;
    this.scene.viewYawOffset = 0;
    this.persistCurrentRackReplay();
    if (mode !== 'lan' && this.lanClient) {
      this.lanClient.disconnect().catch(() => {});
      this.lanClient = null;
    }
    this.inMenu = false;
    this.lastMatchCoinReward = null;
    this.lanSeat = 'player0';
    this.localPlayerIndex = 0;
    this.spectatorViewMode = 'follow';
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    this.lanAway = false;
    this.lanBallInHand = false;
    this.reconnectNotice = null;
    this.matchScores = [0, 0];
    this.rackNumber = 1;
    this.rackWinner = null;
    this.matchWinner = null;
    this.calledPocket = null;
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayFinished = false;
    this.replayTimeline = null;
    this.replaySample = null;
    this.savedLiveState = null;
    this.activePuzzle = null;
    this.puzzleShotsTaken = 0;
    this.puzzleResult = 'playing';
    this.puzzleStarsEarned = 0;
    this.isPuzzleDemo = false;
    this.puzzleDemoStage = 'idle';
    this.puzzleDemoShot = null;
    this.puzzleDemoSnapshot = null;
    this.resetRackRecording();
    this.resetMatchJudgeState();
    this.playerMoodTimers = [
      { mood: 'base', timer: 0 },
      { mood: 'base', timer: 0 },
    ];
    this.playerAvatars = [
      this.avatarEmoji,
      mode === 'ai' ? this.aiAvatar() : 'cool',
    ];
    this.playerHalos = [
      this.avatarHalo,
      mode === 'ai' ? this.aiHalo() : this.avatarHalo === 'emerald' ? 'cyan' : 'emerald',
    ];
    this.remotePlayerFreePoses.clear();
    this.activePuzzle = null;
    this.puzzleShotsTaken = 0;
    this.puzzleResult = 'playing';
    this.puzzleStarsEarned = 0;
    this.scene.cameraMode = 'orbit3d';
    this.scene.clearAllSpectatorAvatars();
    this.inSnookerD = false;
    this.scene.setSnookerMode(this.ruleVariant === 'snooker');
    this.physics.setupRack(this.ruleVariant);

    const names: [string | null, string | null] =
      mode === 'ai'
        ? [this.playerNickname, 'AI 对手']
        : mode === 'pvp'
          ? [this.playerNickname, '玩家 2']
          : [this.playerNickname, null];
    this.rules.reset(mode, names, this.ruleVariant);
    this.party.start(null);
    this.phase = 'aiming';
    this.spinX = 0;
    this.spinY = 0;
    this.elevationDeg = 5;
    this.power = 0;
    this.lastShotPower = null;
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.behindHeadString = this.ruleVariant !== 'snooker';
    this.placementValid = true;
    this.winReason = null;
    this.aiPendingDecision = null;
    this.scene.resetBallReturnTray();
    this.scene.aimAngle = 0; // In Snooker: grazes red pack edge cleanly past Blue & Pink; in Pool: aims straight at rack apex
    this.scene.camElevation = 0.42;
    this.scene.camDistance = 1.38;
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);

    const fmtLabel = this.matchFormat > 1 ? ` · Bo${this.matchFormat} 抢${Math.ceil(this.matchFormat / 2)}` : '';
    const ruleLabel =
      this.ruleVariant === 'snooker'
        ? '斯诺克 (15红)'
        : this.ruleVariant === '9ball'
          ? '美式 9 球'
          : '美式 8 球';
    const modeTitle =
      mode === 'ai'
        ? `${ruleLabel} · 人机对战 (${this.getDifficultyLabel()}${fmtLabel}) · ${this.playerNickname} 先开球！`
        : mode === 'pvp'
          ? `${ruleLabel} · 双人同屏${fmtLabel} · ${this.playerNickname} 开球！`
          : `${ruleLabel} · 自由练习模式`;
    this.callbacks.onToast(this.party.plan?.rounds?'保龄球 · 每轮两杆，击落十球':modeTitle, 'info');
    this.emitHud();
  }

  private async backfillClearedPuzzleRewards(initialSummary: WalletSummary): Promise<void> {
    const prog = loadPuzzleProgress();
    let totalBackfilled = 0;
    let latest = initialSummary;
    for (const lvl of PUZZLE_LEVELS) {
      const entry = prog[lvl.id];
      if (!entry || entry.stars < 1) continue;
      const clampedStars = Math.max(1, Math.min(3, entry.stars)) as 1 | 2 | 3;
      const alreadyClaimed = latest.claimedPuzzleStars[String(lvl.id)] ?? 0;
      if (clampedStars > alreadyClaimed) {
        try {
          const res = await SecureWallet.claimPuzzleReward(lvl.id, clampedStars);
          latest = res;
          if (res.delta > 0) totalBackfilled += res.delta;
        } catch {}
      }
    }
    this.walletSummary = latest;
    if (totalBackfilled > 0) {
      this.notifyCoinGain(
        totalBackfilled,
        latest.balance,
        '历史通关残局奖励补发',
        Boolean(latest.testMode),
        false
      );
    }
    this.emitHud();
  }

  private notifyCoinGain(
    delta: number,
    balance: number,
    reason: string,
    isTestMode = false,
    attachToGameover = true
  ): void {
    if (delta <= 0) return;
    const evt: CoinGainEvent = { delta, balance, reason, isTestMode };
    if (attachToGameover) {
      this.lastMatchCoinReward = evt;
    }
    this.sound.playCoinReward(delta);

    this.callbacks.onCoinGain?.(evt);
    this.emitHud();
  }

  public setJudgeLimitPerMatch(limit: number): void {
    this.judgeLimitPerMatch = Math.max(1, Math.min(10, Math.round(limit)));
    this.emitHud();
  }

  private resetMatchJudgeState(limit?: number): void {
    this.sound.stopJudgeReaction();
    if (limit !== undefined) {
      this.judgeLimitPerMatch = Math.max(1, Math.min(10, Math.round(limit)));
    }
    this.localJudgesUsed = 0;
    this.aiJudgesUsedByClient.clear();
    this.judgeWindowOpen = false;
    this.judgedThisShot = false;
    this.judgeShowcaseTimer = 0;
    this.judgeShowcaseText = null;
    this.judgeHeldPower = false;
    this.lastJudgeFreezeTenths = -1;
    this.activeJudgePickers.clear();
    this.recentJudgeScores = [];
    this.scene.clearDirectorCloseUp();
  }

  /**
   * Starts an Offline King of the Hill Arena match:
   * - Human vs AI (with waiting AI contestants floating in the 3D VIP spectator gallery & raising Judge Cards!)
   * - OR AI vs AI Exhibition (local user enters 3D VIP Spectator mode with free-roam, Judge Cards, Director Close-Up & 2× speed!)
   */
  public startArenaMatch(opts: {
    p0: ArenaContestant;
    p1: ArenaContestant;
    spectators: ArenaContestant[];
    matchId: string;
    ruleVariant?: RuleVariant;
    matchFormat?: MatchFormat;
    judgeLimitPerMatch?: number;
  }): void {
    if (this.isReplaying) this.exitInstantReplay();
    this.cancelAISearch();
    if (this.lanClient) {
      this.lanClient.disconnect().catch(() => {});
      this.lanClient = null;
    }

    this.inMenu = false;
    this.lastMatchCoinReward = null;
    this.arenaModeActive = true;
    this.spectateFastForward = false;
    this.currentMatchId = opts.matchId;
    if (opts.ruleVariant) this.ruleVariant = opts.ruleVariant;
    if (opts.matchFormat) this.matchFormat = opts.matchFormat;
    this.isDailyChallenge = false;
    this.dailyChallengeDateKey = null;
    this.isCustomPuzzle = false;
    this.customPuzzleDef = null;
    this.customPuzzleFromEditor = false;
    this.puzzleEditorActive = false;
    this.editorSelectedBallId = null;
    this.activePuzzle = null;
    this.isPuzzleDemo = false;
    this.puzzleDemoStage = 'idle';
    this.practiceUndoStack = [];
    this.practiceEditMode = false;
    this.practiceSelectedBallId = null;
    this.practiceFromReplay = false;
    this.activeCoachZone = null;
    this.scene.setPositionCoachZone(null);
    this.scene.setSelectedEditBall(null);
    this.cueLocked = false;
    this.scene.viewYawOffset = 0;

    this.playerIsAI = [opts.p0.isAI, opts.p1.isAI];
    this.playerAiDifficulty = [opts.p0.difficulty, opts.p1.difficulty];
    if (this.playerAiDifficulty.includes('extreme')) this.ensureAIWorker();
    this.localPlayerIndex = !opts.p0.isAI ? 0 : !opts.p1.isAI ? 1 : -1;
    this.lanSeat = this.localPlayerIndex === 0 ? 'player0' : this.localPlayerIndex === 1 ? 'player1' : 'spectator';
    this.spectatorViewMode = 'follow';
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.matchScores = [0, 0];
    this.rackNumber = 1;
    this.rackWinner = null;
    this.matchWinner = null;
    this.calledPocket = null;
    this.resetRackRecording();
    this.resetMatchJudgeState(opts.judgeLimitPerMatch);

    this.playerAvatars = [opts.p0.avatarEmoji, opts.p1.avatarEmoji];
    this.playerHalos = [opts.p0.haloColor, opts.p1.haloColor];
    this.playerMoodTimers = [
      { mood: 'base', timer: 0 },
      { mood: 'base', timer: 0 },
    ];

    this.scene.cameraMode = 'orbit3d';
    this.scene.clearAllSpectatorAvatars();

    // Place waiting AI VIP spectators along the front ringside gallery watching the table!
    this.arenaAiSpectators = opts.spectators
      .filter((s) => s.isAI)
      .map((s, idx, arr) => {
        const spread = arr.length === 1 ? 0 : (idx - (arr.length - 1) * 0.5) * 0.92;
        return {
          clientId: `arena_spec_${s.id}`,
          name: s.name,
          avatarEmoji: s.avatarEmoji,
          haloColor: s.haloColor,
          x: spread,
          y: 0.56,
          z: 1.62,
        };
      });
    for (const sp of this.arenaAiSpectators) {
      this.scene.upsertSmileyAvatar({
        clientId: sp.clientId,
        name: sp.name,
        role: 'spectator',
        x: sp.x,
        y: sp.y,
        z: sp.z,
        yaw: Math.atan2(-sp.z, -sp.x),
        pitch: -0.22,
        active: true,
        baseEmoji: sp.avatarEmoji,
        haloColor: sp.haloColor,
        mood: 'base',
        bobAmp: 0.02,
        isLocalPlayer: false,
        hideLocally: false,
      });
    }

    this.inSnookerD = false;
    this.scene.setSnookerMode(this.ruleVariant === 'snooker');
    this.physics.setupRack(this.ruleVariant);
    this.rules.reset('ai', [opts.p0.name, opts.p1.name], this.ruleVariant);
    this.party.start(null);
    this.spinX = 0;
    this.spinY = 0;
    this.elevationDeg = 5;
    this.power = 0;
    this.lastShotPower = null;
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.behindHeadString = this.ruleVariant !== 'snooker';
    this.placementValid = true;
    this.winReason = null;
    this.aiPendingDecision = null;
    this.scene.resetBallReturnTray();
    this.scene.aimAngle = 0;
    this.scene.camElevation = 0.42;
    this.scene.camDistance = 1.38;
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);

    this.startIntro(this.callbacks.selectShowcase(1));
    if (this.playerIsAI[0]) {
      this.announceBreak(
        this.lanSeat === 'spectator'
          ? `👀 VIP 观战席就位！${opts.p0.name} vs ${opts.p1.name} 开球（每杆结束后可举牌打分 · 2×加速）`
          : `👑 擂台赛开战！擂主 ${opts.p0.name} 先手开球`,
        'info'
      );
      this.beginAITurn(false, false);
    } else {
      this.phase = 'aiming';
      this.announceBreak(`👑 擂台赛开战！${opts.p0.name} 对阵 ${opts.p1.name} · 请你开球！`, 'good');
    }
    this.emitHud();
  }

  public toggleSpectateFastForward(): void {
    if (this.inMenu || !this.arenaModeActive || this.lanSeat !== 'spectator') return;
    this.spectateFastForward = !this.spectateFastForward;
    this.callbacks.onToast(
      this.spectateFastForward ? '⏩ 已开启 2.2× 观战快进加速' : '▶️ 已恢复 1.0× 标准观战速率',
      'info'
    );
    this.emitHud();
  }

  private isCurrentPlayerAI(): boolean {
    if (this.rules.mode !== 'ai' && !(this.rules.mode === 'lan' && this.lanClient?.role === 'host')) return false;
    return this.playerIsAI[this.rules.currentPlayer === 1 ? 1 : 0];
  }

  private triggerArenaAiSpectatorJudges(outcome: ShotOutcome, pottedCount: number): void {
    if (!this.arenaModeActive || this.arenaAiSpectators.length === 0) return;
    if (!outcome.foul && pottedCount === 0 && outcome.winner === null) return;

    // Pick 1 AI VIP spectator on regular highlight shots (or all on match-winning shot) so gameplay stays crisp!
    const pickCount = outcome.winner !== null ? this.arenaAiSpectators.length : 1;
    for (let i = 0; i < pickCount; i++) {
      const sp = this.arenaAiSpectators[(this.rules.turnCount + i) % this.arenaAiSpectators.length];
      const used = this.aiJudgesUsedByClient.get(sp.clientId) ?? 0;
      if (used >= this.judgeLimitPerMatch) continue;
      this.aiJudgesUsedByClient.set(sp.clientId, used + 1);
      let score = 8.0;
      let tag = '👍稳健';
      // Shot has completely settled -> open Judge Scoreboard window until the next strike begins!
      this.judgeWindowOpen = true;
      this.judgedThisShot = false;

      if (outcome.winner !== null) {
        score = 10.0;
        tag = '🔥绝杀';
      } else if (outcome.foul) {
        score = Math.floor(Math.random() * 3) * 3;
        tag = score === 0 ? '😂抽象' : score === 3 ? '😬离谱' : '🤔失误';
      } else if (pottedCount >= 2 || (this.rules.streaks[this.rules.currentPlayer] || 0) >= 3) {
        score = 10.0;
        tag = '🔥神仙球';
      } else {
        score = Math.random() < 0.55 ? 9.5 : 8.0;
        tag = score >= 9.5 ? '👏漂亮' : '👍稳健';
      }
      window.setTimeout(() => {
        if (this.inMenu || !this.arenaModeActive || !this.judgeWindowOpen) return;
        // Everyone smoothly pans over to watch the AI judge holding up their score card!
        this.applyIncomingSpectatorJudge(sp.clientId, sp.name, score, tag, true, false);
      }, 380 + i * 540);
    }
  }

  // ==================== PUZZLE MODE (15-LEVEL CHALLENGE) ====================

  public getPuzzleProgress(): PuzzleProgressMap {
    return loadPuzzleProgress();
  }

  public startPuzzleLevel(levelId: number): void {
    const level = PUZZLE_LEVELS.find((l) => l.id === levelId) ?? PUZZLE_LEVELS[0];
    if (!level) return;
    this.isCustomPuzzle = false;
    this.customPuzzleDef = null;
    this.customPuzzleFromEditor = false;
    this.puzzleEditorActive = false;
    this.startPuzzleWithDef(level, false, null, false);
  }

  public startDailyChallenge(): void {
    const daily = getDailyChallenge(getLocalDateKey());
    this.isCustomPuzzle = false;
    this.customPuzzleDef = null;
    this.customPuzzleFromEditor = false;
    this.puzzleEditorActive = false;
    this.startPuzzleWithDef(daily.level, true, daily.dateKey, false);
  }

  public startCustomPuzzle(def: CustomPuzzleDef, fromEditor = false): void {
    const clone: CustomPuzzleDef = {
      ...def,
      rules: { ...def.rules },
      balls: def.balls.map((b) => ({ ...b })),
    };
    this.isCustomPuzzle = true;
    this.customPuzzleDef = clone;
    this.customPuzzleFromEditor = fromEditor;
    this.puzzleEditorActive = false;
    this.editorSelectedBallId = null;
    const level = customPuzzleToLevel(clone);
    this.startPuzzleWithDef(level, false, null, true);
  }

  public openPuzzleEditor(initialDef?: CustomPuzzleDef): void {
    if (this.isReplaying) this.exitInstantReplay();
    if (this.lanClient) {
      this.lanClient.disconnect().catch(() => {});
      this.lanClient = null;
    }
    this.inMenu = false;
    this.lastMatchCoinReward = null;
    this.practiceEditMode = false;
    this.practiceSelectedBallId = null;
    this.isDailyChallenge = false;
    this.dailyChallengeDateKey = null;
    this.isCustomPuzzle = false;
    this.customPuzzleFromEditor = false;
    this.activePuzzle = null;
    this.arenaModeActive = false;
    this.puzzleEditorActive = true;
    this.editorSelectedBallId = null;
    this.cueLocked = false;
    this.scene.viewYawOffset = 0;
    this.scene.setPositionCoachZone(null);
    this.scene.setSelectedEditBall(null);
    this.scene.clearAllSpectatorAvatars();
    this.inSnookerD = false;
    this.scene.setSnookerMode(false);
    this.scene.cameraMode = 'topdown';

    const base = initialDef
      ? {
          ...initialDef,
          rules: { ...initialDef.rules },
          balls: initialDef.balls.map((b) => ({ ...b })),
        }
      : createEmptyCustomPuzzle(this.playerNickname || '球手');

    this.editorDraft = base;
    this.rules.reset('practice', [this.playerNickname, null], '8ball');
    this.rules.isBreakShot = false;
    this.phase = 'aiming';
    this.physics.setupCustomLayout(base.balls.map((b) => ({ id: b.id, x: b.x, z: b.z })));
    this.scene.resetBallReturnTray();
    this.scene.syncBalls(this.physics.balls, 0);
    this.callbacks.onToast('✏️ 残局编辑器：拖拽球调整位置 · 点击底部球号切换目标/障碍/移除', 'info');
    this.emitHud();
  }

  public exitPuzzleEditor(): void {
    this.puzzleEditorActive = false;
    this.editorSelectedBallId = null;
    this.scene.setSelectedEditBall(null);
    this.returnToMenu();
  }

  public resetEditorLayout(): void {
    if (!this.puzzleEditorActive) return;
    this.editorDraft = createEmptyCustomPuzzle(this.playerNickname || '球手');
    this.editorSelectedBallId = null;
    this.scene.setSelectedEditBall(null);
    this.physics.setupCustomLayout(this.editorDraft.balls.map((b) => ({ id: b.id, x: b.x, z: b.z })));
    this.scene.syncBalls(this.physics.balls, 0);
    this.emitHud();
  }

  public updateEditorMeta(
    patch: Partial<Pick<CustomPuzzleDef, 'title' | 'hint' | 'maxShots' | 'parShots' | 'rules'>>
  ): void {
    if (!this.editorDraft) return;
    if (patch.title !== undefined) this.editorDraft.title = patch.title.slice(0, 16);
    if (patch.hint !== undefined) this.editorDraft.hint = patch.hint.slice(0, 48);
    if (patch.maxShots !== undefined) {
      this.editorDraft.maxShots = Math.max(1, Math.min(12, Math.round(patch.maxShots)));
      if (this.editorDraft.parShots > this.editorDraft.maxShots) {
        this.editorDraft.parShots = this.editorDraft.maxShots;
      }
      this.editorDraft.verifiedClear = false;
    }
    if (patch.parShots !== undefined) {
      this.editorDraft.parShots = Math.max(1, Math.min(this.editorDraft.maxShots, Math.round(patch.parShots)));
    }
    if (patch.rules !== undefined) {
      this.editorDraft.rules = { ...patch.rules };
      this.editorDraft.verifiedClear = false;
    }
    this.emitHud();
  }

  private findFreeEditorSpot(excludeId: number): { x: number; z: number } {
    const R = TABLE.BALL_RADIUS;
    for (let r = 0; r <= 0.85; r += 0.068) {
      const steps = r === 0 ? 1 : 12;
      for (let k = 0; k < steps; k++) {
        const ang = (k / steps) * Math.PI * 2;
        const tx = Math.cos(ang) * r;
        const tz = Math.sin(ang) * r;
        if (Math.abs(tx) > TABLE.HALF_LENGTH - R - 0.045 || Math.abs(tz) > TABLE.HALF_WIDTH - R - 0.045) {
          continue;
        }
        const overlaps = this.physics.balls.some(
          (o) => !o.pocketed && o.id !== excludeId && Math.hypot(o.x - tx, o.z - tz) < R * 2.2
        );
        if (!overlaps) return { x: tx, z: tz };
      }
    }
    return { x: 0.2, z: 0.1 };
  }

  public cycleEditorBall(ballId: number): void {
    if (!this.puzzleEditorActive || !this.editorDraft || ballId <= 0 || ballId > 15) return;
    const idx = this.editorDraft.balls.findIndex((b) => b.id === ballId);
    const physBall = this.physics.balls[ballId];
    if (!physBall) return;

    if (idx < 0) {
      const spot = this.findFreeEditorSpot(ballId);
      this.editorDraft.balls.push({ id: ballId, x: spot.x, z: spot.z, role: 'target' });
      physBall.x = spot.x;
      physBall.y = TABLE.BALL_RADIUS;
      physBall.z = spot.z;
      physBall.vx = physBall.vy = physBall.vz = 0;
      physBall.wx = physBall.wy = physBall.wz = 0;
      physBall.pocketed = false;
      physBall.pocketing = false;
      physBall.pocketIndex = -1;
      this.callbacks.onToast(`🎯 已放置 ${ballId} 号目标球（可拖拽调整位置）`, 'info');
    } else if (this.editorDraft.balls[idx].role === 'target') {
      this.editorDraft.balls[idx].role = 'obstacle';
      this.callbacks.onToast(`🚧 已将 ${ballId} 号设为障碍球（再点一次移出台面）`, 'info');
    } else {
      this.editorDraft.balls.splice(idx, 1);
      physBall.pocketed = true;
      physBall.pocketing = false;
      physBall.y = -2;
      if (this.editorSelectedBallId === ballId) {
        this.editorSelectedBallId = null;
        this.scene.setSelectedEditBall(null);
      }
      this.callbacks.onToast(`✕ 已将 ${ballId} 号球移出台面`, 'info');
    }
    this.editorDraft.verifiedClear = false;
    this.scene.syncBalls(this.physics.balls, 0);
    this.emitHud();
  }

  public selectEditorBallAtScreen(clientX: number, clientY: number): number | null {
    if (!this.puzzleEditorActive) return null;
    const id = this.scene.pickBallAtScreen(clientX, clientY, this.physics.balls);
    this.editorSelectedBallId = id;
    if (id !== null) {
      const b = this.physics.balls[id];
      this.scene.setSelectedEditBall(b ? { x: b.x, z: b.z } : null);
    } else {
      this.scene.setSelectedEditBall(null);
    }
    return id;
  }

  public dragEditorBallTo(worldX: number, worldZ: number): void {
    if (!this.puzzleEditorActive || this.editorSelectedBallId === null || !this.editorDraft) return;
    const b = this.physics.balls[this.editorSelectedBallId];
    if (!b) return;
    const R = TABLE.BALL_RADIUS;
    const maxX = TABLE.HALF_LENGTH - R - 0.008;
    const maxZ = TABLE.HALF_WIDTH - R - 0.008;
    const cx = Math.max(-maxX, Math.min(maxX, worldX));
    const cz = Math.max(-maxZ, Math.min(maxZ, worldZ));

    const minDistSq = (R * 2.04) * (R * 2.04);
    for (const other of this.physics.balls) {
      if (other.id === b.id || other.pocketed || other.pocketing) continue;
      const dx = other.x - cx;
      const dz = other.z - cz;
      if (dx * dx + dz * dz < minDistSq) return;
    }

    b.x = cx;
    b.y = R;
    b.z = cz;
    b.vx = b.vy = b.vz = 0;
    b.wx = b.wy = b.wz = 0;
    b.pocketed = false;
    b.pocketing = false;
    const draftBall = this.editorDraft.balls.find((item) => item.id === b.id);
    if (draftBall) {
      draftBall.x = cx;
      draftBall.z = cz;
    }
    this.editorDraft.verifiedClear = false;
    this.scene.setSelectedEditBall({ x: b.x, z: b.z });
    this.scene.syncBalls(this.physics.balls, 0);
  }

  public releaseEditorBall(): void {
    if (this.editorSelectedBallId !== null) {
      this.editorSelectedBallId = null;
      this.scene.setSelectedEditBall(null);
      this.emitHud();
    }
  }

  public getEditorDraftSnapshot(): CustomPuzzleDef | null {
    if (!this.editorDraft) return null;
    const syncedBalls = this.editorDraft.balls.map((entry) => {
      const pb = this.physics.balls[entry.id];
      return pb && !pb.pocketed
        ? { ...entry, x: pb.x, z: pb.z }
        : { ...entry };
    });
    return {
      ...this.editorDraft,
      author: this.playerNickname || this.editorDraft.author || '球手',
      rules: { ...this.editorDraft.rules },
      balls: syncedBalls,
    };
  }

  public testPlayEditorDraft(): boolean {
    const draft = this.getEditorDraftSnapshot();
    if (!draft) return false;
    const err = validateCustomPuzzle(draft);
    if (err) {
      this.callbacks.onToast(`⚠️ ${err}`, 'foul');
      return false;
    }
    this.editorDraft = draft;
    this.startCustomPuzzle(draft, true);
    return true;
  }

  public returnToPuzzleEditorFromTest(): void {
    const source = this.customPuzzleDef ?? this.editorDraft;
    this.openPuzzleEditor(source ?? undefined);
  }

  private startPuzzleWithDef(
    level: PuzzleLevel,
    isDaily: boolean,
    dailyDateKey: string | null,
    isCustom = false
  ): void {
    if (this.isReplaying) this.exitInstantReplay();
    if (this.lanClient) {
      this.lanClient.disconnect().catch(() => {});
      this.lanClient = null;
    }

    this.inMenu = false;
    this.lastMatchCoinReward = null;
    this.lanSeat = 'player0';
    this.localPlayerIndex = 0;
    this.spectatorViewMode = 'follow';
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    this.lanAway = false;
    this.lanBallInHand = false;
    this.reconnectNotice = null;
    this.matchScores = [0, 0];
    this.rackNumber = level.id;
    this.rackWinner = null;
    this.matchWinner = null;
    this.calledPocket = null;
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayFinished = false;
    this.replayTimeline = null;
    this.replaySample = null;
    this.savedLiveState = null;
    this.practiceUndoStack = [];
    this.practiceEditMode = false;
    this.practiceSelectedBallId = null;
    this.practiceFromReplay = false;
    this.arenaModeActive = false;
    this.spectateFastForward = false;
    this.arenaAiSpectators = [];
    this.playerIsAI = [false, false];
    this.playerAiDifficulty = [this.ai.difficulty, this.ai.difficulty];
    this.activeCoachZone = null;
    this.scene.setPositionCoachZone(null);
    this.scene.setSelectedEditBall(null);
    this.resetRackRecording();

    this.activePuzzle = level;
    this.isDailyChallenge = isDaily;
    this.dailyChallengeDateKey = dailyDateKey;
    this.puzzleShotsTaken = 0;
    this.puzzleExpectedOrderIndex = 0;
    this.puzzleResult = 'playing';
    this.puzzleStarsEarned = 0;
    this.isPuzzleDemo = false;
    this.puzzleDemoStage = 'idle';
    this.puzzleDemoShot = null;
    this.puzzleDemoSnapshot = null;
    this.playerAvatars = [this.avatarEmoji, 'robot'];
    this.playerHalos = [this.avatarHalo, 'cyan'];
    this.playerMoodTimers = [
      { mood: 'base', timer: 0 },
      { mood: 'base', timer: 0 },
    ];
    this.remotePlayerFreePoses.clear();
    this.scene.cameraMode = 'orbit3d';
    this.scene.clearAllSpectatorAvatars();
    this.inSnookerD = false;
    this.scene.setSnookerMode(false);

    this.physics.setupCustomLayout(level.balls);
    this.rules.reset('puzzle', [this.playerNickname, null], '8ball');
    this.rules.isBreakShot = false;
    this.phase = 'aiming';
    this.spinX = 0;
    this.spinY = 0;
    this.elevationDeg = 5;
    this.power = 0;
    this.lastShotPower = null;
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.behindHeadString = false;
    this.placementValid = true;
    this.winReason = null;
    this.aiPendingDecision = null;
    this.scene.resetBallReturnTray();
    this.scene.camElevation = 0.44;
    this.scene.camDistance = 1.42;
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);

    // Point aim cleanly at the first target ball!
    const cue = this.physics.getCueBall();
    const firstTarget = this.physics.balls[level.targetIds[0]];
    if (firstTarget && !firstTarget.pocketed) {
      this.scene.aimAngle = Math.atan2(firstTarget.z - cue.z, firstTarget.x - cue.x);
    } else {
      this.scene.aimAngle = 0;
    }

    this.callbacks.onToast(
      isDaily
        ? `📅 ${level.chapter} · ${level.title}（限 ${level.maxShots} 杆）`
        : isCustom
          ? `🛠️ ${level.chapter} · ${level.title}（限 ${level.maxShots} 杆）`
          : `🧩 第 ${level.id} 关 · ${level.title}（限 ${level.maxShots} 杆）`,
      'info'
    );
    this.emitHud();
  }

  public retryPuzzleLevel(): void {
    if (!this.activePuzzle) return;
    if (this.isDailyChallenge) {
      this.startDailyChallenge();
    } else if (this.isCustomPuzzle && this.customPuzzleDef) {
      this.startCustomPuzzle(this.customPuzzleDef, this.customPuzzleFromEditor);
    } else {
      this.startPuzzleLevel(this.activePuzzle.id);
    }
  }

  // ==================== PRACTICE SANDBOX & POSITION COACHING ====================

  public undoPracticeShot(): boolean {
    if (
      this.inMenu ||
      this.isReplaying ||
      this.rules.mode !== 'practice' ||
      this.phase === 'shooting' ||
      this.practiceUndoStack.length === 0
    ) {
      return false;
    }
    // Keep the initial takeover/baseline snapshot available if only 1 item remains
    const snap =
      this.practiceUndoStack.length > 1
        ? this.practiceUndoStack.pop()!
        : this.practiceUndoStack[0];

    for (const sb of snap.balls) {
      const b = this.physics.balls[sb.id];
      if (!b) continue;
      b.x = sb.x;
      b.y = sb.y;
      b.z = sb.z;
      b.vx = b.vy = b.vz = 0;
      b.wx = b.wy = b.wz = 0;
      b.quaternion.set(sb.qx, sb.qy, sb.qz, sb.qw).normalize();
      b.pocketed = sb.pocketed;
      b.pocketing = false;
      b.pocketIndex = sb.pocketIndex;
      b.pocketTime = 0;
    }
    this.rules.isBreakShot = snap.isBreakShot;
    this.phase = 'aiming';
    this.scene.aimAngle = snap.aimAngle;
    this.spinX = snap.spinX;
    this.spinY = snap.spinY;
    this.elevationDeg = snap.elevationDeg;
    this.power = 0;
    this.scene.resetBallReturnTray();
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);
    this.callbacks.onToast('↺ 已还原上一杆球型，继续练习！', 'info');
    this.emitHud();
    return true;
  }

  public togglePracticeEditMode(): void {
    if (this.inMenu || this.isReplaying || this.rules.mode !== 'practice' || this.phase === 'shooting') {
      return;
    }
    this.practiceEditMode = !this.practiceEditMode;
    this.practiceSelectedBallId = null;
    this.scene.setSelectedEditBall(null);
    if (this.practiceEditMode) {
      this.cueLocked = false;
      this.scene.viewYawOffset = 0;
      this.scene.cameraMode = 'topdown';
      this.callbacks.onToast('✋ 自由摆球模式：拖拽台面任意球调整位置，点底部球号可放回/移除', 'info');
    } else {
      this.scene.cameraMode = 'orbit3d';
      this.pointAimAtNearestLegalBall();
      this.callbacks.onToast('🎯 已完成摆球，回到出杆视角！', 'good');
    }
    this.emitHud();
  }

  public selectPracticeEditBallAtScreen(clientX: number, clientY: number): number | null {
    if (!this.practiceEditMode || this.rules.mode !== 'practice') return null;
    const id = this.scene.pickBallAtScreen(clientX, clientY, this.physics.balls);
    this.practiceSelectedBallId = id;
    if (id !== null) {
      const b = this.physics.balls[id];
      this.scene.setSelectedEditBall(b ? { x: b.x, z: b.z } : null);
    } else {
      this.scene.setSelectedEditBall(null);
    }
    this.emitHud();
    return id;
  }

  public dragPracticeEditBallTo(worldX: number, worldZ: number): void {
    if (!this.practiceEditMode || this.practiceSelectedBallId === null) return;
    const b = this.physics.balls[this.practiceSelectedBallId];
    if (!b) return;
    const R = TABLE.BALL_RADIUS;
    const maxX = TABLE.HALF_LENGTH - R - 0.008;
    const maxZ = TABLE.HALF_WIDTH - R - 0.008;
    const cx = Math.max(-maxX, Math.min(maxX, worldX));
    const cz = Math.max(-maxZ, Math.min(maxZ, worldZ));

    // Reject overlap with any other active ball
    const minDistSq = (R * 2.04) * (R * 2.04);
    for (const other of this.physics.balls) {
      if (other.id === b.id || other.pocketed || other.pocketing) continue;
      const dx = other.x - cx;
      const dz = other.z - cz;
      if (dx * dx + dz * dz < minDistSq) return;
    }

    b.x = cx;
    b.y = R;
    b.z = cz;
    b.vx = b.vy = b.vz = 0;
    b.wx = b.wy = b.wz = 0;
    b.pocketed = false;
    b.pocketing = false;
    b.pocketIndex = -1;
    this.scene.setSelectedEditBall({ x: b.x, z: b.z });
    this.scene.syncBalls(this.physics.balls, 0);
  }

  public releasePracticeEditBall(): void {
    if (this.practiceSelectedBallId !== null) {
      this.practiceSelectedBallId = null;
      this.scene.setSelectedEditBall(null);
      this.emitHud();
    }
  }

  public togglePracticeBallOnTable(ballId: number): void {
    if (!this.practiceEditMode || this.rules.mode !== 'practice' || ballId === 0) return;
    const b = this.physics.balls[ballId];
    if (!b) return;
    if (!b.pocketed) {
      b.pocketed = true;
      b.pocketing = false;
      b.y = -2;
      b.vx = b.vy = b.vz = 0;
      if (this.practiceSelectedBallId === ballId) {
        this.practiceSelectedBallId = null;
        this.scene.setSelectedEditBall(null);
      }
    } else {
      // Find a clean free spot near center/foot spot
      const R = TABLE.BALL_RADIUS;
      let sx = 0;
      let sz = 0;
      let found = false;
      for (let r = 0; r <= 0.75 && !found; r += 0.065) {
        const steps = r === 0 ? 1 : 12;
        for (let k = 0; k < steps; k++) {
          const ang = (k / steps) * Math.PI * 2;
          const tx = Math.cos(ang) * r;
          const tz = Math.sin(ang) * r;
          if (Math.abs(tx) > TABLE.HALF_LENGTH - R - 0.04 || Math.abs(tz) > TABLE.HALF_WIDTH - R - 0.04) {
            continue;
          }
          const overlaps = this.physics.balls.some(
            (o) => !o.pocketed && o.id !== ballId && Math.hypot(o.x - tx, o.z - tz) < R * 2.15
          );
          if (!overlaps) {
            sx = tx;
            sz = tz;
            found = true;
            break;
          }
        }
      }
      b.x = sx;
      b.y = R;
      b.z = sz;
      b.vx = b.vy = b.vz = 0;
      b.wx = b.wy = b.wz = 0;
      b.pocketed = false;
      b.pocketing = false;
      b.pocketIndex = -1;
    }
    this.scene.syncBalls(this.physics.balls, 0);
    this.emitHud();
  }

  public togglePositionCoach(): void {
    if (this.inMenu || this.rules.mode !== 'practice') return;
    this.positionCoachEnabled = !this.positionCoachEnabled;
    if (!this.positionCoachEnabled) {
      this.activeCoachZone = null;
      this.coachZonePredictedInside = false;
      this.scene.setPositionCoachZone(null);
      this.callbacks.onToast('已关闭走位绿区教练', 'info');
    } else {
      this.callbacks.onToast('🎯 走位教练已开启：台面绿圈标示下一杆理想叫位区，停入变金！', 'good');
    }
    this.emitHud();
  }

  public loadPracticeDrill(drillId: PracticeDrillId): void {
    const drill = PRACTICE_DRILLS.find((d) => d.id === drillId);
    if (!drill) return;
    if (this.isReplaying) this.exitInstantReplay();
    this.inMenu = false;
    this.activePuzzle = null;
    this.isDailyChallenge = false;
    this.dailyChallengeDateKey = null;
    this.isCustomPuzzle = false;
    this.customPuzzleDef = null;
    this.customPuzzleFromEditor = false;
    this.puzzleEditorActive = false;
    this.editorSelectedBallId = null;
    this.practiceEditMode = false;
    this.practiceSelectedBallId = null;
    this.practiceFromReplay = false;
    this.scene.setSelectedEditBall(null);
    this.ruleVariant = drill.ruleVariant;
    this.scene.setSnookerMode(drill.ruleVariant === 'snooker');
    this.physics.setupCustomLayout(drill.balls);
    this.rules.reset('practice', [this.playerNickname, null], drill.ruleVariant);
    this.rules.isBreakShot = false;
    this.phase = 'aiming';
    this.spinX = 0;
    this.spinY = 0;
    this.elevationDeg = 5;
    this.power = 0;
    this.scene.cameraMode = 'orbit3d';
    this.scene.resetBallReturnTray();
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);

    const cue = this.physics.getCueBall();
    const target = this.physics.balls[drill.defaultAimTargetId];
    if (target && !target.pocketed) {
      this.scene.aimAngle = Math.atan2(target.z - cue.z, target.x - cue.x);
    } else {
      this.pointAimAtNearestLegalBall();
    }

    // Automatically turn on Position Coach for multi-ball drills!
    this.positionCoachEnabled = drill.balls.length >= 3;
    this.practiceUndoStack = [
      {
        balls: captureBallsSnapshot(this.physics.balls),
        aimAngle: this.scene.aimAngle,
        spinX: 0,
        spinY: 0,
        elevationDeg: 5,
        isBreakShot: false,
      },
    ];
    this.callbacks.onToast(`${drill.icon} 已摆好「${drill.name}」：${drill.desc}`, 'good');
    this.emitHud();
  }

  public nextPuzzleLevel(): void {
    if (!this.activePuzzle) return;
    const nextId = Math.min(PUZZLE_LEVELS.length, this.activePuzzle.id + 1);
    this.startPuzzleLevel(nextId);
  }

  private formatDemoParamsText(shot: PuzzleDemoShot): string {
    const parts: string[] = [];
    if (shot.elevationDeg > 10) parts.push(`抬角 ${shot.elevationDeg}°`);
    if (Math.abs(shot.spinX) > 0.08) {
      parts.push(`${shot.spinX < 0 ? '左塞' : '右塞'} ${Math.round(Math.abs(shot.spinX) * 100)}%`);
    }
    if (Math.abs(shot.spinY) > 0.08) {
      parts.push(`${shot.spinY > 0 ? '高杆' : '低杆'} ${Math.round(Math.abs(shot.spinY) * 100)}%`);
    }
    if (parts.length === 0) parts.push('中心击球');
    parts.push(`力度 ${Math.round(shot.power * 100)}%`);
    return parts.join(' · ');
  }

  /**
   * Launches an animated live Computer Demo Shot right on the 3D table!
   * Smoothly sets cue elevation, spin offset, aim angle, and pull-back power so the player
   * sees the exact solution technique (Jump / Masse / Bank / Combo), without spending their own shots!
   */
  public startPuzzleDemo(): void {
    if (
      this.inMenu ||
      this.isReplaying ||
      this.rules.mode !== 'puzzle' ||
      !this.activePuzzle ||
      this.phase === 'shooting'
    ) {
      return;
    }

    if (!this.isPuzzleDemo) {
      this.puzzleDemoSnapshot = {
        balls: captureBallsSnapshot(this.physics.balls),
        returnTransits: this.scene.snapshotReturnTransits(),
        shotsTaken: this.puzzleShotsTaken,
        aimAngle: this.scene.aimAngle,
        spinX: this.spinX,
        spinY: this.spinY,
        elevationDeg: this.elevationDeg,
      };
    }

    // Always reset the demo table cleanly to the level's INITIAL starting layout so the
    // 100%-verified full-clear master sequence plays accurately even if player already took 1+ shots!
    // (Player's current pre-demo state is safely preserved in `puzzleDemoSnapshot` and restored on exit!)
    this.scene.resetBallReturnTray();
    this.physics.setupCustomLayout(this.activePuzzle.balls);
    this.scene.syncBalls(this.physics.balls, 0);

    const cue = this.physics.getCueBall();
    const firstTarget = this.physics.balls[this.activePuzzle.targetIds[0]];
    if (firstTarget && !firstTarget.pocketed) {
      this.scene.aimAngle = Math.atan2(firstTarget.z - cue.z, firstTarget.x - cue.x);
    }
    this.spinX = 0;
    this.spinY = 0;
    this.elevationDeg = 5;

    this.puzzleDemoQueue = [...(this.activePuzzle.demoShots ?? [this.activePuzzle.demoShot])];
    this.puzzleDemoIndex = 0;
    this.puzzleDemoPotsCount = 0;
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.isPuzzleDemo = true;
    this.scene.cameraMode = 'orbit3d';
    this.beginPuzzleDemoStep(this.puzzleDemoQueue[0]);
  }

  private beginPuzzleDemoStep(shot: PuzzleDemoShot): void {
    this.puzzleDemoShot = shot;
    this.puzzleDemoStage = 'aim';
    this.puzzleDemoTimer = 0.85;
    this.puzzleDemoStartAngle = this.scene.aimAngle;
    this.puzzleDemoStartElev = this.elevationDeg;
    this.puzzleDemoStartSpinX = this.spinX;
    this.puzzleDemoStartSpinY = this.spinY;
    this.phase = 'ai-thinking';
    this.power = 0;
    this.scene.setCuePullBack(0);
    // Remote shot settled -> open post-shot Judge Scoreboard window until the next strike!
    this.judgeWindowOpen = true;
    this.judgedThisShot = false;
    const stepPrefix =
      this.puzzleDemoQueue.length > 1
        ? `第 ${this.puzzleDemoIndex + 1}/${this.puzzleDemoQueue.length} 杆：`
        : '';
    this.callbacks.onToast(
      `🤖 电脑演示${stepPrefix}${shot.label || '标准解法'}（${this.formatDemoParamsText(shot)}）`,
      'info'
    );
    this.emitHud();
  }

  public exitPuzzleDemo(): void {
    if (!this.isPuzzleDemo) return;
    this.isPuzzleDemo = false;
    this.puzzleDemoStage = 'idle';
    this.puzzleDemoShot = null;
    this.puzzleDemoQueue = [];
    this.puzzleDemoIndex = 0;
    this.puzzleDemoPotsCount = 0;
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.power = 0;
    this.scene.setCuePullBack(0);
    // Remote shot settled -> open post-shot Judge Scoreboard window until the next strike!
    this.judgeWindowOpen = true;
    this.judgedThisShot = false;
    if (this.puzzleDemoSnapshot) {
      for (const sb of this.puzzleDemoSnapshot.balls) {
        const b = this.physics.balls[sb.id];
        if (!b) continue;
        b.x = sb.x;
        b.y = sb.y;
        b.z = sb.z;
        b.vx = b.vy = b.vz = 0;
        b.wx = b.wy = b.wz = 0;
        b.quaternion.set(sb.qx, sb.qy, sb.qz, sb.qw);
        b.pocketed = sb.pocketed;
        b.pocketing = false;
        b.pocketIndex = sb.pocketIndex;
        b.pocketTime = 0;
      }
      this.scene.restoreReturnTransits(this.puzzleDemoSnapshot.returnTransits);
      this.puzzleShotsTaken = this.puzzleDemoSnapshot.shotsTaken;
      this.scene.aimAngle = this.puzzleDemoSnapshot.aimAngle;
      this.spinX = this.puzzleDemoSnapshot.spinX;
      this.spinY = this.puzzleDemoSnapshot.spinY;
      this.elevationDeg = this.puzzleDemoSnapshot.elevationDeg;
      this.puzzleDemoSnapshot = null;
      this.scene.syncBalls(this.physics.balls, 0);
    }
    this.phase = 'aiming';
    this.callbacks.onToast('🎯 台面已还原，现在轮到你亲自挑战！', 'info');
    this.emitHud();
  }

  private updatePuzzleDemo(dt: number): void {
    if (!this.isPuzzleDemo) return;

    if (this.puzzleDemoStage === 'between') {
      this.puzzleDemoTimer -= dt;
      if (this.puzzleDemoTimer <= 0) {
        const nextShot = this.puzzleDemoQueue[this.puzzleDemoIndex];
        if (nextShot) {
          this.beginPuzzleDemoStep(nextShot);
        } else {
          this.puzzleDemoStage = 'done';
          this.phase = 'aiming';
          this.emitHud();
        }
      }
      return;
    }

    if (!this.puzzleDemoShot) return;
    const shot = this.puzzleDemoShot;

    if (this.puzzleDemoStage === 'aim') {
      this.puzzleDemoTimer -= dt;
      const t = 1 - Math.max(0, this.puzzleDemoTimer) / 0.85;
      const eased = 1 - Math.pow(1 - t, 3);
      const diff = this.shortestAngleDiff(this.puzzleDemoStartAngle, shot.aimAngle);
      this.scene.aimAngle = this.normalizeAngle(this.puzzleDemoStartAngle + diff * eased);
      this.elevationDeg = Math.round(
        this.puzzleDemoStartElev + (shot.elevationDeg - this.puzzleDemoStartElev) * eased
      );
      this.spinX = this.puzzleDemoStartSpinX + (shot.spinX - this.puzzleDemoStartSpinX) * eased;
      this.spinY = this.puzzleDemoStartSpinY + (shot.spinY - this.puzzleDemoStartSpinY) * eased;
      if (this.puzzleDemoTimer <= 0) {
        this.scene.aimAngle = shot.aimAngle;
        this.elevationDeg = shot.elevationDeg;
        this.spinX = shot.spinX;
        this.spinY = shot.spinY;
        this.puzzleDemoStage = 'pull';
        this.puzzleDemoTimer = 0.65;
        this.emitHud();
      }
    } else if (this.puzzleDemoStage === 'pull') {
      this.puzzleDemoTimer -= dt;
      const t = 1 - Math.max(0, this.puzzleDemoTimer) / 0.65;
      const pull = shot.power * Math.sin(t * Math.PI * 0.5);
      this.power = pull;
      this.scene.setCuePullBack(pull);
      if (this.puzzleDemoTimer <= 0) {
        this.puzzleDemoStage = 'rolling';
        this.power = 0;
        this.potCountThisShot = 0;
        this.slowMoTriggeredThisShot = false;
        const cue = this.physics.getCueBall();
        this.scene.triggerStrikeAnimation(shot.power, cue.x, cue.z);
        this.sound.playCueStrike(shot.power);
        this.physics.strikeCueBall(
          Math.cos(shot.aimAngle),
          Math.sin(shot.aimAngle),
          shot.power,
          shot.spinX,
          shot.spinY,
          shot.elevationDeg
        );
        this.phase = 'shooting';
        this.emitHud();
      }
    }
  }

  /**
   * Rapid custom 1-2 ball table loader for fast automated testing & scenario verification!
   */
  public loadCustomTestLayout(
    balls: Array<{ id: number; x: number; z: number }>,
    opts?: {
      isBreakShot?: boolean;
      aimAngle?: number;
      spinX?: number;
      spinY?: number;
      elevationDeg?: number;
      snookerPhase?: SnookerTargetPhase;
      snookerScores?: [number, number];
    }
  ): void {
    const isSnooker = this.rules.ruleVariant === 'snooker';
    this.physics.setupCustomLayout(balls, isSnooker);
    this.scene.resetBallReturnTray();
    this.scene.syncBalls(this.physics.balls, 0);
    if (opts?.isBreakShot !== undefined) this.rules.isBreakShot = opts.isBreakShot;
    if (opts?.aimAngle !== undefined) this.scene.aimAngle = opts.aimAngle;
    if (opts?.spinX !== undefined) this.spinX = opts.spinX;
    if (opts?.spinY !== undefined) this.spinY = opts.spinY;
    if (opts?.elevationDeg !== undefined) this.elevationDeg = opts.elevationDeg;
    if (opts?.snookerPhase) this.rules.snookerTargetPhase = opts.snookerPhase;
    if (opts?.snookerScores) this.rules.snookerScores = [opts.snookerScores[0], opts.snookerScores[1]];
    this.phase = 'aiming';
    this.emitHud();
  }

  /**
   * Starts the next rack in a Bo3 / Bo5 series while preserving cumulative match score & avatars!
   */
  public votePending = false;
  public get canResetTable(): boolean {
    return !this.party.blocked && !this.inMenu && !this.showingIntro && !this.waitingForHost && !this.reconnectNotice &&
      !this.isJudgeFreezeActive() && !this.lanAway && !this.lanWaitingForSync && this.phase !== 'shooting' && !this.isReplaying;
  }

  public startNextRack(restart = false, showcase?: EquipmentShowcase): void {
    if (this.intro) return;
    this.cancelAISearch();
    this.lastMatchCoinReward = null;
    const nextRack = this.rackNumber + (restart ? 0 : 1);
    const breaker = (nextRack - 1) % 2;
    if (this.isReplaying) this.exitInstantReplay();
    if (!restart) this.persistCurrentRackReplay();
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    this.shotEquipment = null;
    this.lanBallInHand = false;
    this.cueLocked = false;
    this.spaceCharging = false;
    this.scene.viewYawOffset = 0;
    this.rackNumber = nextRack;
    this.rackWinner = null;
    this.matchWinner = null;
    this.winReason = null;
    this.calledPocket = null;
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayFinished = false;
    this.replayTimeline = null;
    this.replaySample = null;
    this.savedLiveState = null;
    this.resetRackRecording(restart);
    this.resetMatchJudgeState();
    this.inSnookerD = false;
    this.scene.setSnookerMode(this.ruleVariant === 'snooker');
    this.physics.setupRack(this.ruleVariant);
    this.rules.reset(
      this.rules.mode,
      [this.rules.getPlayerName(0), this.rules.getPlayerName(1)],
      this.ruleVariant
    );
    this.rules.currentPlayer = breaker;
    this.party.start(this.rules.mode==='lan'?this.lanClient:null);

    this.spinX = 0;
    this.spinY = 0;
    this.elevationDeg = 5;
    this.power = 0;
    this.lastShotPower = null;
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.behindHeadString = true;
    this.placementValid = true;
    this.aiPendingDecision = null;
    this.remoteTargetAngle = 0;
    this.playerMoodTimers = [
      { mood: 'base', timer: 0 },
      { mood: 'base', timer: 0 },
    ];
    this.scene.resetBallReturnTray();
    this.scene.aimAngle = 0;
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);

    if (this.rules.mode === 'lan' || this.arenaModeActive) this.startIntro(showcase);
    const breakerName = this.rules.getPlayerName(breaker);
    if (this.isCurrentPlayerAI()) {
      this.announceBreak(`第 ${this.rackNumber} 局开始（${this.matchScores[0]}:${this.matchScores[1]}）· ${breakerName} 开球！`, 'info');
      this.beginAITurn(false, false);
    } else if (this.rules.mode === 'lan' && breaker !== this.localPlayerIndex) {
      this.phase = 'remote-turn';
      this.announceBreak(`第 ${this.rackNumber} 局开始（${this.matchScores[0]}:${this.matchScores[1]}）· 等待 ${breakerName} 开球…`, 'info');
    } else {
      this.phase = 'aiming';
      this.announceBreak(`第 ${this.rackNumber} 局开始（${this.matchScores[0]}:${this.matchScores[1]}）· ${breakerName} 开球！`, 'good');
      this.broadcastAimIfLan();
    }
    this.emitHud();
  }

  /**
   * Starts a synchronized LAN multiplayer match for Player 0, Player 1, OR Spectator!
   */
  public startLanMatch(
    seat: LanSeatRole,
    p0Name: string,
    p1Name: string,
    client: LanClient,
    p0ClientId = '',
    p1ClientId = '',
    opts?: {
      p0Avatar?: AvatarEmoji;
      p1Avatar?: AvatarEmoji;
      p0Halo?: AvatarHaloColor;
      p1Halo?: AvatarHaloColor;
      matchFormat?: MatchFormat;
      callPocketMode?: CallPocketMode;
      ruleVariant?: RuleVariant;
      matchId?: string;
      showcase?: EquipmentShowcase;
      joiningMidgame?: boolean;
      aiSeats?: [AIDifficulty | undefined, AIDifficulty | undefined];
      judgeLimitPerMatch?: number;
    }
  ): void {
    this.stopIntro();
    this.lanClient = client;
    this.cancelAISearch();
    this.inMenu = false;
    this.lastMatchCoinReward = null;
    this.resetMatchJudgeState(opts?.judgeLimitPerMatch);
    this.currentMatchId = opts?.matchId ?? `lan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.isDailyChallenge = false;
    this.dailyChallengeDateKey = null;
    this.isCustomPuzzle = false;
    this.customPuzzleDef = null;
    this.customPuzzleFromEditor = false;
    this.puzzleEditorActive = false;
    this.editorSelectedBallId = null;
    this.practiceEditMode = false;
    this.practiceSelectedBallId = null;
    this.practiceUndoStack = [];
    this.practiceFromReplay = false;
    this.arenaModeActive = false;
    this.spectateFastForward = false;
    this.arenaAiSpectators = [];
    // Guests need seat metadata for rewards. Only the host runs the bots (isCurrentPlayerAI).
    const [ai0, ai1] = opts?.aiSeats ?? [];
    this.playerIsAI = [Boolean(ai0), Boolean(ai1)];
    this.playerAiDifficulty = [ai0 ?? 'normal', ai1 ?? 'normal'];
    if (client.role === 'host' && this.playerAiDifficulty.includes('extreme')) this.ensureAIWorker();
    this.activeCoachZone = null;
    this.scene.setPositionCoachZone(null);
    this.scene.setSelectedEditBall(null);
    this.lanSeat = seat;
    this.localPlayerIndex = seat === 'player0' ? 0 : seat === 'player1' ? 1 : -1;
    this.lanP0ClientId = p0ClientId;
    this.lanP1ClientId = p1ClientId;
    this.spectatorViewMode = 'follow';
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    this.lanAway = false;
    this.lanBallInHand = false;
    this.reconnectNotice = null;
    if (this.isReplaying) this.exitInstantReplay();
    this.persistCurrentRackReplay();
    this.matchFormat = opts?.matchFormat ?? this.matchFormat;
    this.callPocketMode = opts?.callPocketMode ?? this.callPocketMode;
    this.ruleVariant = opts?.ruleVariant ?? this.ruleVariant;
    this.matchScores = [0, 0];
    this.rackNumber = 1;
    this.rackWinner = null;
    this.matchWinner = null;
    this.calledPocket = null;
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayFinished = false;
    this.replayTimeline = null;
    this.replaySample = null;
    this.savedLiveState = null;
    this.resetRackRecording();
    this.playerAvatars = [
      opts?.p0Avatar ?? (seat === 'player0' ? this.avatarEmoji : 'smile'),
      opts?.p1Avatar ?? (seat === 'player1' ? this.avatarEmoji : 'cool'),
    ];
    this.playerHalos = [
      opts?.p0Halo ?? (seat === 'player0' ? this.avatarHalo : 'gold'),
      opts?.p1Halo ?? (seat === 'player1' ? this.avatarHalo : 'emerald'),
    ];
    this.playerMoodTimers = [
      { mood: 'base', timer: 0 },
      { mood: 'base', timer: 0 },
    ];
    this.remotePlayerFreePoses.clear();
    this.inSnookerD = false;
    this.scene.setSnookerMode(this.ruleVariant === 'snooker');

    this.physics.setupRack(this.ruleVariant);
    this.rules.reset('lan', [p0Name || '选手 1', p1Name || '选手 2'], this.ruleVariant);
    this.party.start(this.lanClient);
    this.phase = this.localPlayerIndex === 0 ? 'aiming' : 'remote-turn';
    this.spinX = 0;
    this.spinY = 0;
    this.elevationDeg = 5;
    this.power = 0;
    this.lastShotPower = null;
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.behindHeadString = true;
    this.placementValid = true;
    this.winReason = null;
    this.aiPendingDecision = null;
    this.remoteTargetAngle = 0;

    this.scene.cameraMode = 'orbit3d';
    this.scene.clearAllSpectatorAvatars();
    this.scene.resetBallReturnTray();
    this.scene.aimAngle = 0;
    this.scene.camElevation = 0.42;
    this.scene.camDistance = 1.38;
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);

    const fmtText = this.matchFormat > 1 ? `（Bo${this.matchFormat} 抢${Math.ceil(this.matchFormat / 2)}）` : '';
    const welcomeMsg =
      seat === 'spectator'
        ? `已进入观战模式${fmtText}：${p0Name} VS ${p1Name}`
        : seat === 'player0'
          ? `联机开始${fmtText}！你先开球（对手：${p1Name}）`
          : `联机开始${fmtText}！等待 ${p0Name} 开球…`;
    this.joinedLate=!!opts?.joiningMidgame;
    if (!opts?.joiningMidgame) this.startIntro(opts?.showcase);
    if (this.isCurrentPlayerAI()) this.beginAITurn(false, false);
    this.announceBreak(welcomeMsg, 'good');
    this.emitHud();
  }

  public applyLanMidgameSync(
    msg: Extract<LanMessage, { type: 'midgame-sync' }>,
    client: LanClient
  ): void {
    if (msg.targetClientId && msg.targetClientId !== client.clientId) return;
    // A resync before the first strike should not cancel a still-playing opening.
    if (msg.opening===false || !msg.isBreakShot || msg.shotInProgress || msg.matchId !== this.currentMatchId || msg.rackNumber !== this.rackNumber) {
      this.stopIntro();
    }

    const mySeat: LanSeatRole =
      msg.p0ClientId === client.clientId
        ? 'player0'
        : msg.p1ClientId === client.clientId
          ? 'player1'
          : 'spectator';

    if (this.inMenu) {
      this.startLanMatch(mySeat, msg.p0Name, msg.p1Name, client, msg.p0ClientId, msg.p1ClientId, {
        joiningMidgame: true,
        aiSeats: msg.aiSeats,
        p0Avatar: msg.p0Avatar,
        p1Avatar: msg.p1Avatar,
        p0Halo: msg.p0Halo,
        p1Halo: msg.p1Halo,
        matchFormat: msg.matchFormat,
        ruleVariant: msg.ruleVariant,
        callPocketMode: msg.callPocketMode,
        matchId: msg.matchId,
        judgeLimitPerMatch: msg.judgeLimitPerMatch,
      });
    } else {
      this.lanClient = client;
      this.lanSeat = mySeat;
      this.localPlayerIndex = mySeat === 'player0' ? 0 : mySeat === 'player1' ? 1 : -1;
      if (msg.p0Avatar) this.playerAvatars[0] = msg.p0Avatar;
      if (msg.p1Avatar) this.playerAvatars[1] = msg.p1Avatar;
      if (msg.p0Halo) this.playerHalos[0] = msg.p0Halo;
      if (msg.p1Halo) this.playerHalos[1] = msg.p1Halo;
    }

    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    if (msg.matchId) this.currentMatchId = msg.matchId;
    this.party.restore(msg.party);
    if (msg.turnCount) this.rules.turnCount = msg.turnCount;
    if (msg.matchFormat) this.matchFormat = msg.matchFormat;
    if (msg.callPocketMode) this.callPocketMode = msg.callPocketMode;
    if (msg.ruleVariant) {
      this.ruleVariant = msg.ruleVariant;
      this.rules.ruleVariant = msg.ruleVariant;
      this.scene.setSnookerMode(msg.ruleVariant === 'snooker');
    }
    if (msg.calledPocket !== undefined) this.calledPocket = msg.calledPocket;
    if (msg.matchScores) this.matchScores = [msg.matchScores[0], msg.matchScores[1]];
    if (msg.rackNumber) this.rackNumber = msg.rackNumber;
    this.book.begin(this.currentMatchId,this.rackNumber);
    if(msg.book){this.book.rev=msg.book.rev;this.book.rows=msg.book.rows.slice()}
    if(msg.shotInProgress&&msg.activeStroke){
      // A spectator joining mid-stroke also needs the pre-strike layout for the final cut.
      const stroke=msg.activeStroke;
      const prev=this.currentRackShots[this.currentRackShots.length-1];
      if(!prev||prev.shotIndex!==stroke.shotIndex)this.currentRackShots.push({...stroke});
      this.currentRackSaved=false;
    }
    if(msg.matchWinner!=null)this.stopFinale();

    for (const sb of msg.balls) {
      const b = this.physics.balls[sb.id];
      if (!b) continue;
      b.x = sb.x;
      b.y = sb.y;
      b.z = sb.z;
      b.vx = b.vy = b.vz = 0;
      b.wx = b.wy = b.wz = 0;
      b.pocketed = sb.pocketed;
      b.pocketing = false;
      b.pocketIndex = sb.pocketIndex;
    }
    this.rules.currentPlayer = msg.currentPlayer;
    this.rules.playerGroups = [msg.playerGroups[0], msg.playerGroups[1]];
    this.rules.isBreakShot = msg.isBreakShot;
    this.rules.streaks = [msg.streaks[0], msg.streaks[1]];
    if (msg.consecutiveFouls) this.rules.consecutiveFouls = [msg.consecutiveFouls[0], msg.consecutiveFouls[1]];
    this.rules.pushOutAvailable = Boolean(msg.pushOutAvailable);
    this.rules.pushOutActive = Boolean(msg.pushOutActive);
    this.rules.awaitingPushOutDecision = Boolean(msg.awaitingPushOutDecision);
    if (msg.pushOutShooter !== undefined) this.rules.pushOutShooter = msg.pushOutShooter;
    if (msg.snookerScores) this.rules.snookerScores = [msg.snookerScores[0], msg.snookerScores[1]];
    if (msg.snookerBreak !== undefined) this.rules.snookerBreak = msg.snookerBreak;
    if (msg.snookerTargetPhase) this.rules.snookerTargetPhase = msg.snookerTargetPhase;
    this.behindHeadString = Boolean(msg.behindHeadString);
    this.inSnookerD = Boolean(msg.inSnookerD);
    this.reconnectNotice = null;
    this.waitingForHost=!!msg.opening && client.role==='guest';
    this.lanBallInHand = Boolean(msg.ballInHand);
    this.rules.winner = this.rackWinner = msg.winner ?? null;
    this.matchWinner = msg.matchWinner ?? null;
    this.winReason = msg.winReason ?? null;

    const isMyTurn = this.localPlayerIndex === this.rules.currentPlayer;
    if (this.rackWinner !== null) {
      this.phase = 'game-over';
    } else if (msg.shotInProgress) {
      this.phase = 'remote-turn';
      this.lanWaitingForSync=true;
    } else if (msg.awaitingPushOutDecision) {
      this.phase = isMyTurn ? 'push-out-decision' : 'remote-turn';
    } else if (msg.ballInHand) {
      this.phase = isMyTurn ? 'ball-in-hand' : 'remote-turn';
    } else {
      this.phase = isMyTurn ? 'aiming' : 'remote-turn';
    }

    this.scene.syncBalls(this.physics.balls, 0);
    this.callbacks.onToast('✅ 已无缝恢复当前球局！', 'good');
    this.emitHud();
  }

  public joinLanMidgameAsSpectator(
    msg: Extract<LanMessage, { type: 'midgame-sync' }>,
    client: LanClient
  ): void {
    this.applyLanMidgameSync(msg, client);
  }

  public createMidgameSyncPacket(
    targetClientId?: string
  ): Extract<LanMessage, { type: 'midgame-sync' }> {
    return {
      type: 'midgame-sync', plan:this.party.plan,party:this.party.active?this.party.d:undefined,
      book:this.book.snapshot(),opening:this.showingIntro,
      activeStroke:this.phase==='shooting'||this.lanWaitingForSync?this.currentRackShots[this.currentRackShots.length-1]:undefined,
      aiSeats: [this.playerIsAI[0] ? this.playerAiDifficulty[0] : undefined, this.playerIsAI[1] ? this.playerAiDifficulty[1] : undefined],
      shotInProgress: this.phase === 'shooting' || this.lanWaitingForSync,
      matchId: this.currentMatchId,
      judgeLimitPerMatch: this.judgeLimitPerMatch,
      turnCount: this.rules.turnCount,
      winner: this.rackWinner,
      matchWinner: this.matchWinner,
      winReason: this.winReason,
      targetClientId,
      p0ClientId: this.lanP0ClientId,
      p1ClientId: this.lanP1ClientId,
      p0Name: this.rules.getPlayerName(0),
      p1Name: this.rules.getPlayerName(1),
      p0Avatar: this.playerAvatars[0],
      p1Avatar: this.playerAvatars[1],
      p0Halo: this.playerHalos[0],
      p1Halo: this.playerHalos[1],
      matchFormat: this.matchFormat,
      callPocketMode: this.callPocketMode,
      ruleVariant: this.rules.ruleVariant,
      calledPocket: this.calledPocket,
      matchScores: [this.matchScores[0], this.matchScores[1]],
      rackNumber: this.rackNumber,
      balls: this.physics.balls.map((b) => ({
        id: b.id,
        x: b.x,
        y: b.y,
        z: b.z,
        pocketed: b.pocketed,
        pocketIndex: b.pocketIndex,
      })),
      currentPlayer: this.rules.currentPlayer,
      playerGroups: [this.rules.playerGroups[0], this.rules.playerGroups[1]],
      isBreakShot: this.rules.isBreakShot,
      streaks: [this.rules.streaks[0], this.rules.streaks[1]],
      consecutiveFouls: [this.rules.consecutiveFouls[0], this.rules.consecutiveFouls[1]],
      pushOutAvailable: this.rules.pushOutAvailable,
      pushOutActive: this.rules.pushOutActive,
      awaitingPushOutDecision: this.rules.awaitingPushOutDecision,
      pushOutShooter: this.rules.pushOutShooter,
      ballInHand: this.lanBallInHand || this.phase === 'ball-in-hand',
      behindHeadString: this.behindHeadString,
      inSnookerD: this.inSnookerD,
      snookerScores: [this.rules.snookerScores[0], this.rules.snookerScores[1]],
      snookerBreak: this.rules.snookerBreak,
      snookerTargetPhase: this.rules.snookerTargetPhase,
    };
  }

  /**
   * Concedes the current Snooker frame (authentic pro courtesy when trailing beyond remaining points).
   */
  public concedeSnookerFrame(fromRemote = false, remotePlayerIdx?: number): void {
    if (!fromRemote && this.votePending) return;
    if (this.inMenu || this.isReplaying || this.rules.ruleVariant !== 'snooker' || this.rules.mode === 'practice') {
      return;
    }
    if (this.phase === 'game-over' || (!fromRemote && this.localPlayerIndex < 0)) return;
    const conceder =
      fromRemote && remotePlayerIdx !== undefined
        ? remotePlayerIdx
        : this.rules.mode === 'lan'
          ? Math.max(0, this.localPlayerIndex)
          : this.rules.mode === 'ai'
            ? this.localPlayerIndex
            : this.rules.currentPlayer;
    const winner = 1 - conceder;

    if (!fromRemote && this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({ type: 'snooker-concede', playerIndex: conceder });
    }

    this.concededSeries=true;
    this.rules.winner = winner;
    this.rackWinner = winner;
    this.matchScores[winner]++;
    const winsNeeded = Math.ceil(this.matchFormat / 2);
    this.matchWinner = this.matchScores[winner] >= winsNeeded ? winner : null;
    this.judgeWindowOpen = true;
    this.judgedThisShot = false;
    this.phase = 'game-over';
    this.winReason = `${this.rules.getPlayerName(conceder)} 主动认输（比分 ${this.rules.snookerScores[0]} : ${this.rules.snookerScores[1]}），${this.rules.getPlayerName(winner)} 拿下本局！`;
    this.persistCurrentRackReplay(true);
    this.scene.triggerArenaReaction('win');
    this.triggerPlayerMood(winner, 'win', 4.5);
    this.callbacks.onToast(`🏳️ ${this.rules.getPlayerName(conceder)} 认输，${this.rules.getPlayerName(winner)} 赢得本局！`, 'win');
    this.settleCareerRack(winner, true);
    if (this.matchWinner !== null) {
      const wIdx = this.matchWinner === 1 ? 1 : 0;
      if (this.arenaModeActive) this.callbacks.onArenaMatchFinished?.(this.currentMatchId,wIdx);
      else if (this.rules.mode === 'lan') this.callbacks.onLanSeriesFinished?.(this.currentMatchId, wIdx);
    }
    this.emitHud();
  }

  /**
   * Returns whether the local spectator can currently raise a Judge Scoreboard Card:
   * - Requires remaining per-match quota (configured by Room Host)
   * - Strictly open ONLY after a player finishes a shot and before the next strike begins
   */
  public getJudgeAvailability(): { canJudge: boolean; remaining: number; reason: string | null } {
    const remaining = Math.max(0, this.judgeLimitPerMatch - this.localJudgesUsed);
    if (this.inMenu || this.isReplaying) {
      return { canJudge: false, remaining, reason: '当前不可举牌' };
    }
    if (remaining <= 0) {
      return { canJudge: false, remaining: 0, reason: `本局 ${this.judgeLimitPerMatch} 次举牌机会已用完` };
    }
    if (this.phase === 'shooting') {
      return { canJudge: false, remaining, reason: '球未停稳，等待本杆结束后举牌' };
    }
    if (!this.judgeWindowOpen) {
      return { canJudge: false, remaining, reason: '等待选手完成击球后即可举牌' };
    }
    if (this.judgedThisShot) {
      return { canJudge: false, remaining, reason: '本杆已举过牌，等待下一杆' };
    }
    return { canJudge: true, remaining, reason: null };
  }

  private getLocalJudgeClientId(): string {
    return this.lanClient?.clientId || '__local_judge__';
  }

  private isLocalJudgePickerOpen(): boolean {
    return this.activeJudgePickers.has(this.getLocalJudgeClientId());
  }

  private isJudgeFreezeActive(): boolean {
    return this.judgeShowcaseTimer > 0 || this.activeJudgePickers.size > 0;
  }

  private getJudgeFreezeRemainingSec(): number {
    let maxSec = this.judgeShowcaseTimer;
    for (const picker of this.activeJudgePickers.values()) {
      if (picker.remainingSec > maxSec) maxSec = picker.remainingSec;
    }
    return maxSec;
  }

  private getJudgeFreezeText(): string | null {
    if (this.judgeShowcaseTimer > 0 && this.judgeShowcaseText) {
      return this.judgeShowcaseText;
    }
    if (this.activeJudgePickers.size > 0) {
      const first = this.activeJudgePickers.values().next().value as
        | { name: string; remainingSec: number }
        | undefined;
      if (!first) return '观战者正在举牌打分';
      if (this.activeJudgePickers.size > 1) {
        return `${first.name} 等 ${this.activeJudgePickers.size} 人正在举牌打分`;
      }
      return `${first.name} 正在举牌打分`;
    }
    return null;
  }

  /**
   * Called when the local spectator opens or closes the Judge Scoreboard picker:
   * - Opening IMMEDIATELY freezes the active shooter (human + AI, locally & across LAN)
   *   so the shooter cannot strike while the spectator is choosing a score!
   * - Closing/cancelling releases the lock immediately (or auto-releases after JUDGE_PICK_FREEZE_SEC).
   */
  public setLocalJudgePickerOpen(open: boolean): boolean {
    const cid = this.getLocalJudgeClientId();
    const name = this.playerNickname || '观战者';
    if (open) {
      const avail = this.getJudgeAvailability();
      if (!avail.canJudge) {
        return false;
      }
      this.applyIncomingSpectatorJudgeIntent(cid, name, true, true);
      if (this.rules.mode === 'lan' && this.lanClient && this.phase !== 'game-over') {
        this.lanClient.send({
          type: 'spectator-judge-intent',
          clientId: cid,
          name,
          open: true,
        });
      }
      return true;
    }
    if (!this.activeJudgePickers.has(cid)) {
      return false;
    }
    this.applyIncomingSpectatorJudgeIntent(cid, name, false, true);
    if (this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({
        type: 'spectator-judge-intent',
        clientId: cid,
        name,
        open: false,
      });
    }
    return true;
  }

  public clearRemoteJudgePicker(clientId: string): void {
    if (!clientId || !this.activeJudgePickers.has(clientId)) return;
    this.applyIncomingSpectatorJudgeIntent(clientId, '', false, false);
  }

  private applyIncomingSpectatorJudgeIntent(
    clientId: string,
    name: string,
    open: boolean,
    isLocal: boolean
  ): void {
    const wasFrozen = this.isJudgeFreezeActive();
    const hadPicker = this.activeJudgePickers.has(clientId);
    if (open) {
      if (this.inMenu || this.phase === 'shooting') {
        return;
      }
      this.activeJudgePickers.set(clientId, {
        name: name || '观战者',
        remainingSec: PoolGame.JUDGE_PICK_FREEZE_SEC,
      });
      this.lastJudgeFreezeTenths = Math.ceil(this.getJudgeFreezeRemainingSec() * 10);
      if (!hadPicker && this.isLocalActiveShooter()) {
        this.callbacks.onToast(
          `🪧 ${name || '观战者'} 点开了举牌按钮，正在打分 · 暂不能出杆（可继续调方向与力度）`,
          'info'
        );
      }
    } else {
      this.activeJudgePickers.delete(clientId);
      if (wasFrozen && !this.isJudgeFreezeActive()) {
        this.lastJudgeFreezeTenths = -1;
        if (this.isLocalActiveShooter()) {
          this.callbacks.onToast('✅ 举牌已结束，现在可以出杆！', 'good');
        }
      }
    }
    void isLocal;
    this.emitHud();
  }

  /**
   * Spectator Judge Scoreboard Card (10.0 / 9.5 / 8.0 / 6.0 / 3.0 / 0.0):
   * - Only allowed AFTER a shot settles and BEFORE the next strike begins!
   * - Consumes 1 of the Host-configured per-match quota!
   * - Preserves exact Free-Roam avatar pose (never snaps back to origin or exits free-roam)!
   * - Smoothly pans EVERYONE'S camera over at a comfortable mid-wide distance to see the score!
   */
  public submitSpectatorJudge(score: number, tag: string): boolean {
    const avail = this.getJudgeAvailability();
    if (!avail.canJudge) {
      if (avail.reason) this.callbacks.onToast(`🪧 ${avail.reason}`, 'info');
      return false;
    }

    this.localJudgesUsed++;
    this.judgedThisShot = true;
    const clamped = score<0 && signGroup(tag)>=0?-1-signGroup(tag):Math.max(0, Math.min(10, Math.round(score * 10) / 10));
    const cid = this.lanClient?.clientId || '__local_judge__';
    const name = this.playerNickname || '观战者';
    const livePose =
      this.scene.cameraMode === 'freeroam'
        ? {
            x: this.scene.freePos.x,
            y: this.scene.freePos.y,
            z: this.scene.freePos.z,
            yaw: this.scene.freeYaw,
            pitch: this.scene.freePitch,
            isLocal: true,
          }
        : undefined;

    this.applyIncomingSpectatorJudge(cid, name, clamped, tag, true, true, livePose);

    if (this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({
        type: 'spectator-judge',matchId:this.currentMatchId,
        clientId: cid,
        name,
        score: clamped,
        tag,
        requestCloseUp: true,
        pose: livePose
          ? {
              x: livePose.x,
              y: livePose.y,
              z: livePose.z,
              yaw: livePose.yaw,
              pitch: livePose.pitch,
            }
          : undefined,
      });
    }
    return true;
  }

  private applyIncomingSpectatorJudge(
    clientId: string,
    name: string,
    score: number,
    tag: string,
    panCamera: boolean,
    isLocal: boolean,
    livePose?: { x: number; y: number; z: number; yaw: number; pitch: number; isLocal?: boolean }
  ): void {
    const now = Date.now();
    const text=score<0;
    const caption=text?tag:score.toFixed(1)+' '+tag;
    if(!text){
    this.recentJudgeScores = this.recentJudgeScores.filter(
      (j) => now - j.ts < 8500 && j.clientId !== clientId
    );
    this.recentJudgeScores.push({ clientId, name, score, tag, ts: now });
    }

    this.scene.showAvatarJudgeCard(
      clientId,
      name,
      score,
      tag,
      this.avatarEmoji,
      this.avatarHalo,
      livePose
    );
    if (!this.inMenu && !this.lanAway && !this.isReplaying) this.sound.playJudgeReaction(!text?score:score===-1?9.5:score===-2?0:6);

    const avg =
      this.recentJudgeScores.reduce((acc, j) => acc + j.score, 0) / Math.max(1,this.recentJudgeScores.length);
    const showcaseSec = 2.4;
    const localShooter = this.phase!=='game-over' && this.isLocalActiveShooter();

    // Freeze table strikes (human + AI) while judge camera pan plays so shots never rush past the showcase,
    // while NEVER interrupting the active shooter's aim direction, spin, or power adjustment!
    // Atomically hand off from picker-open freeze into showcase freeze with zero unfreeze gap!
    this.activeJudgePickers.delete(clientId);
    if (this.phase !== 'game-over') {
      this.judgeShowcaseTimer = Math.max(this.judgeShowcaseTimer, showcaseSec);
      this.judgeShowcaseText = `${name} 举牌 ${caption}`;
      this.lastJudgeFreezeTenths = Math.ceil(this.getJudgeFreezeRemainingSec() * 10);
    }

    if (localShooter) {
      // Active shooter keeps their exact cue camera untouched — only receives a gentle non-disruptive notice!
      this.callbacks.onToast(
        `🪧 ${name} 正在举牌 ${caption} · 暂不能出杆，等待举牌完毕（可继续调方向与力度）`,
        'info'
      );
    } else {
      this.callbacks.onToast(
        `🪧 ${name} 举牌 ${caption}${text?"":"（均分 "+avg.toFixed(1)+"）"}`,
        score >= 9.0 ? 'good' : 'info'
      );
      // Everyone except the active shooter smoothly pans over at comfortable mid-wide distance!
      if (panCamera && !this.isReplaying) {
        const label = `🪧 观众席 · ${name} 举牌 ${caption}`;
        this.scene.triggerDirectorCloseUp({
          kind: 'judge',
          clientId,
          label,
          durationSec: showcaseSec,
        });
      }
    }
    void isLocal;
    this.emitHud();
  }

  private isLocalActiveShooter(): boolean {
    if (this.inMenu || this.isReplaying || this.lanSeat === 'spectator') return false;
    if (this.phase === 'game-over' || this.phase === 'shooting') return false;
    if (this.rules.mode === 'ai' && this.isCurrentPlayerAI()) return false;
    if (this.rules.mode === 'lan' && this.rules.currentPlayer !== this.localPlayerIndex) return false;
    return true;
  }

  public sendEmote(text: string, danmakuSkin?: string): void {
    const senderIdx =
      this.rules.mode === 'lan' || this.arenaModeActive
        ? this.localPlayerIndex
        : this.rules.currentPlayer;
    const senderName =
      senderIdx === -1 ? this.playerNickname : this.rules.getPlayerName(senderIdx);
    this.callbacks.onEmote(senderIdx, text, senderName, danmakuSkin);
    if (this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({
        type: 'emote',
        playerIndex: senderIdx,
        text,
        senderName,
        danmakuSkin,
      });
    }
  }

  public setSpectatorViewMode(mode: SpectatorViewMode): void {
    if (this.lanSeat !== 'spectator') return;
    this.spectatorViewMode = mode;
    if (mode === 'freeroam') {
      this.scene.enterFreeRoam(true);
      this.callbacks.onToast('已切换自由漫游视角：你在场内显示为悬浮 😃', 'info');
      this.broadcastSpectatorPose(true);
    } else {
      this.joyForward = this.joyRight = this.joyVertical = 0;
      this.scene.cameraMode = 'orbit3d';
      this.broadcastSpectatorPose(true);
      this.callbacks.onToast('已切换跟随选手视角', 'info');
    }
    this.emitHud();
  }

  private broadcastSpectatorPose(force = false): void {
    if (this.rules.mode !== 'lan' || !this.lanClient) return;
    if (this.lanSeat === 'spectator') {
      const active = this.spectatorViewMode === 'freeroam' && !this.inMenu;
      this.lanClient.sendSpectatorPoseThrottled(
        this.playerNickname,
        this.scene.freePos.x,
        this.scene.freePos.y,
        this.scene.freePos.z,
        this.scene.freeYaw,
        this.scene.freePitch,
        active,
        force,
        'spectator',
        active ? 'freeroam' : 'idle',
        this.avatarEmoji,
        this.avatarHalo,
        'base'
      );
      return;
    }

    // Participating LAN players broadcast their live pose when in Free-Roam and notify immediately when returning to cue!
    const inFree = this.scene.cameraMode === 'freeroam' && !this.inMenu;
    const isMyTurn = this.rules.currentPlayer === this.localPlayerIndex;
    const mode: 'cue' | 'freeroam' | 'idle' = inFree ? 'freeroam' : isMyTurn ? 'cue' : 'idle';
    const myMood =
      this.localPlayerIndex === 0 || this.localPlayerIndex === 1
        ? this.getEffectivePlayerMood(this.localPlayerIndex)
        : 'base';
    this.lanClient.sendSpectatorPoseThrottled(
      this.playerNickname,
      this.scene.freePos.x,
      this.scene.freePos.y,
      this.scene.freePos.z,
      this.scene.freeYaw,
      this.scene.freePitch,
      true,
      force,
      this.lanSeat,
      mode,
      this.avatarEmoji,
      this.avatarHalo,
      myMood
    );
  }

  public toggleFreeRoam(): void {
    if (this.inMenu || (!this.isReplaying && this.phase === 'ball-in-hand')) return;
    if (this.lanSeat === 'spectator') {
      this.setSpectatorViewMode(this.spectatorViewMode === 'freeroam' ? 'follow' : 'freeroam');
      return;
    }
    if (this.scene.cameraMode === 'freeroam') {
      this.joyForward = this.joyRight = this.joyVertical = 0;
      this.scene.cameraMode = 'orbit3d';
      this.broadcastSpectatorPose(true);
      this.callbacks.onToast('已回到球杆瞄准视角', 'info');
    } else {
      this.scene.enterFreeRoam(false);
      this.broadcastSpectatorPose(true);
      this.callbacks.onToast('第一人称自由走位：可在围挡内绕球桌观察球局', 'info');
    }
    this.emitHud();
  }

  public setWalkInput(forward: number, right: number, vertical = 0): void {
    this.joyForward = forward;
    this.joyRight = right;
    this.joyVertical = vertical;
  }

  public rotateFreeRoam(deltaYaw: number, deltaPitch: number): void {
    this.scene.rotateFreeRoam(deltaYaw, deltaPitch);
  }

  public handleLanMessage(msg: LanMessage): void {
    if (this.rules.mode !== 'lan') return;

    switch (msg.type) {
      case 'party':
      case 'party-action':
        this.party.receive(msg,this.rules.currentPlayer?this.lanP1ClientId:this.lanP0ClientId)
        return;
      case 'aim': {
        if (this.phase !== 'remote-turn') return;
        this.remoteTargetAngle = msg.angle;
        this.spinX = msg.spinX;
        this.spinY = msg.spinY;
        this.elevationDeg = msg.elevationDeg;
        this.power = msg.power;
        this.scene.setCuePullBack(msg.power);
        break;
      }
      case 'bih-move': {
        if (this.phase !== 'remote-turn') return;
        const cue = this.physics.getCueBall();
        cue.x = msg.x;
        cue.z = msg.z;
        cue.y = TABLE.BALL_RADIUS;
        cue.pocketed = false;
        cue.pocketing = false;
        break;
      }
      case 'bih-confirm': {
        this.lanBallInHand = false;
        if (this.phase !== 'remote-turn') return;
        this.physics.placeCueBall(msg.x, msg.z);
        break;
      }
      case 'call-pocket': {
        this.calledPocket = msg.pocketIndex;
        if (msg.pocketIndex !== null && POCKET_NAMES[msg.pocketIndex]) {
          this.callbacks.onToast(`🎯 对手指定目标袋：${POCKET_NAMES[msg.pocketIndex]}`, 'info');
        }
        this.emitHud();
        break;
      }
      case 'push-out-declare': {
        this.rules.declarePushOut();
        this.callbacks.onToast(
          `🚀 ${this.rules.getPlayerName(this.rules.currentPlayer)} 声明了 Push Out 推杆！`,
          'info'
        );
        this.emitHud();
        break;
      }
      case 'push-out-decision': {
        this.resolvePushOutDecision(msg.action, true);
        break;
      }
      case 'snooker-concede': {
        this.concedeSnookerFrame(true, msg.playerIndex);
        break;
      }
      case 'strike': {
        if(this.party.active&&(!this.party.guest||msg.partySeq!==(this.pendingRemoteSync?.party?.seq??this.party.d.seq)))return;
        if(this.party.active&&this.phase==='shooting'){
          if(!this.pendingRemoteSync)return;
          this.applyRemoteStateSync(this.pendingRemoteSync);
        }
        this.waitingForHost=false;
        this.stopIntro();
        if (this.isReplaying) this.exitInstantReplay();
        this.physics.placeCueBall(msg.cueX, msg.cueZ);
        this.scene.aimAngle = Math.atan2(msg.dirZ, msg.dirX);
        this.spinX = msg.spinX;
        this.spinY = msg.spinY;
        this.elevationDeg = msg.elevationDeg;
        this.lanWaitingForSync = true;
        this.pendingRemoteSync = null;
        this.executeStrike(
          msg.dirX,
          msg.dirZ,
          msg.power,
          msg.spinX,
          msg.spinY,
          msg.elevationDeg,
          true
        );
        break;
      }
      case 'state-sync': {
        if(this.party.active&&(!this.party.guest||!msg.party||msg.party.seq<=this.party.d.seq))return;
        if((msg.matchId && msg.matchId!==this.currentMatchId) ||
            (msg.rackNumber && msg.rackNumber!==this.rackNumber) ||
            (msg.report && (msg.report.rev!==this.book.rev || msg.report.seq<this.book.rows.length)) ||
            (this.phase==='game-over' && this.rackWinner!==null))break;
        if (this.phase === 'shooting' && this.physics.isMoving()) {
          this.pendingRemoteSync = msg;
        } else {
          this.applyRemoteStateSync(msg);
        }
        break;
      }
      case 'spectator-pose': {
        const isP0 = msg.role === 'player0' || (this.lanP0ClientId && msg.clientId === this.lanP0ClientId);
        const isP1 = msg.role === 'player1' || (this.lanP1ClientId && msg.clientId === this.lanP1ClientId);
        if (isP0 || isP1) {
          const pIdx = isP0 ? 0 : 1;
          if (msg.avatarEmoji) this.playerAvatars[pIdx] = msg.avatarEmoji;
          if (msg.haloColor) this.playerHalos[pIdx] = msg.haloColor;
          if (msg.mode === 'freeroam' && msg.active) {
            this.remotePlayerFreePoses.set(pIdx, {
              x: msg.x,
              y: msg.y,
              z: msg.z,
              yaw: msg.yaw,
              pitch: msg.pitch,
              freeroam: true,
            });
          } else {
            this.remotePlayerFreePoses.delete(pIdx);
          }
          break;
        }
        this.scene.upsertSpectatorAvatar(
          msg.clientId,
          msg.name,
          msg.x,
          msg.y,
          msg.z,
          msg.yaw,
          msg.pitch,
          msg.active,
          'spectator',
          msg.avatarEmoji || 'smile',
          msg.haloColor,
          msg.mood || 'base'
        );
        break;
      }
      case 'update-avatar': {
        if (msg.clientId === this.lanP0ClientId) {
          this.playerAvatars[0] = msg.avatarEmoji;
          this.playerHalos[0] = msg.haloColor;
        } else if (msg.clientId === this.lanP1ClientId) {
          this.playerAvatars[1] = msg.avatarEmoji;
          this.playerHalos[1] = msg.haloColor;
        }
        break;
      }
      case 'intro-skip':
      case 'intro-end': {
        if(msg.matchId!==this.currentMatchId || msg.rackNumber!==this.rackNumber)break;
        if(this.lanClient?.role===(msg.type==='intro-skip'?'host':'guest'))this.finishIntro();
        break;
      }
      case 'emote': {
        const sender =
          msg.senderName ||
          (msg.playerIndex === -1 ? '观战者' : this.rules.getPlayerName(msg.playerIndex));
        this.callbacks.onEmote(msg.playerIndex, msg.text, sender, msg.danmakuSkin);
        break;
      }
      case 'spectator-judge-intent': {
        this.applyIncomingSpectatorJudgeIntent(msg.clientId, msg.name, msg.open, false);
        break;
      }
      case 'spectator-judge': {
        this.applyIncomingSpectatorJudge(
          msg.clientId,
          msg.name,
          msg.score,
          msg.tag,
          true,
          false,
          msg.pose ? { ...msg.pose, isLocal: false } : undefined
        );
        break;
      }
      case 'director-closeup': {
        const localMidAim = this.isHumanTurn() && this.phase === 'aiming';
        if (!localMidAim && !this.isReplaying) {
          this.scene.triggerDirectorCloseUp({
            kind: msg.targetKind,
            clientId: msg.targetClientId,
            pocketIndex: msg.pocketIndex ?? this.lastPocketedIndex,
            shooterIndex: this.rules.currentPlayer === 1 ? 1 : 0,
            label: msg.label,
            durationSec: msg.durationSec ?? 2.3,
          });
          this.emitHud();
        } else {
          this.callbacks.onToast(msg.label, 'info');
        }
        break;
      }
      case 'peer-left': {
        if (msg.clientId) this.scene.removeSpectatorAvatar(msg.clientId);
        if (msg.clientId) this.clearRemoteJudgePicker(msg.clientId);
        if (msg.clientId) this.recoverInterruptedShot(msg.clientId);
        break;
      }
    }
  }

  // The host already simulated this shot. Finish it if the shooter lost the socket before sending the result.
  public recoverInterruptedShot(clientId: string): void {
    const shooter = this.rules.currentPlayer === 0 ? this.lanP0ClientId : this.lanP1ClientId;
    if (this.lanClient?.role !== 'host' || clientId !== shooter || !this.lanWaitingForSync || this.pendingRemoteSync) return;
    this.lanWaitingForSync = false;
    if (this.phase !== 'shooting') this.handleShotFinished();
  }

  private applyRemoteStateSync(msg: Extract<LanMessage, { type: 'state-sync' }>): void {
    if(msg.report&&!this.book.accept(msg.report))return;
    this.party.restore(msg.party);
    if(msg.result)this.party.result(msg.result);
    if(this.party.active&&this.party.plan?.rounds&&this.party.d.bowling.last.startsWith('全中'))this.sound.party(6);
    if(this.party.active&&this.rules.currentPlayer===this.localPlayerIndex&&!msg.foul&&msg.result){
      this.mastery.record(this.equipment.felt,this.equipment.cue,msg.pottedOwnCount>0);this.callbacks.onEquipmentChanged(this.equipment)
    }
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    if(msg.report?.value)this.onScore?.(msg.report.who);
    this.aimSeconds=0;
    // Reconcile all 16 ball positions authoritatively to eliminate any floating-point drift
    for (const sb of msg.balls) {
      const b = this.physics.balls[sb.id];
      if (!b) continue;
      b.x = sb.x;
      b.y = sb.y;
      b.z = sb.z;
      b.vx = b.vy = b.vz = 0;
      b.wx = b.wy = b.wz = 0;
      b.pocketed = sb.pocketed;
      b.pocketing = false;
      b.pocketIndex = sb.pocketIndex;
    }

    const prevShooter = this.rules.currentPlayer;
    this.rules.currentPlayer = msg.currentPlayer;
    this.rules.playerGroups = [msg.playerGroups[0], msg.playerGroups[1]];
    this.rules.isBreakShot = msg.isBreakShot;
    this.rules.streaks = [msg.streaks[0], msg.streaks[1]];
    if (msg.consecutiveFouls) {
      this.rules.consecutiveFouls = [msg.consecutiveFouls[0], msg.consecutiveFouls[1]];
    }
    this.rules.pushOutAvailable = Boolean(msg.pushOutAvailable);
    this.rules.pushOutActive = false;
    this.rules.awaitingPushOutDecision = Boolean(msg.awaitingPushOutDecision);
    if (msg.pushOutShooter !== undefined) {
      this.rules.pushOutShooter = msg.pushOutShooter;
    }
    if (msg.snookerScores) this.rules.snookerScores = [msg.snookerScores[0], msg.snookerScores[1]];
    if (msg.snookerBreak !== undefined) this.rules.snookerBreak = msg.snookerBreak;
    if (msg.snookerTargetPhase) this.rules.snookerTargetPhase = msg.snookerTargetPhase;
    this.rules.winner = msg.winner;
    this.winReason = msg.winReason;
    if (msg.matchScores) this.matchScores = [msg.matchScores[0], msg.matchScores[1]];
    if (msg.rackNumber) this.rackNumber = msg.rackNumber;
    this.rackWinner = msg.winner;
    this.matchWinner = msg.matchWinner ?? (msg.winner !== null && this.matchFormat === 1 ? msg.winner : null);
    this.calledPocket = null;
    this.elevationDeg = 5;
    this.spinX = 0;
    this.spinY = 0;
    this.power = 0;
    this.scene.setCuePullBack(0);
    // Remote shot settled -> open post-shot Judge Scoreboard window until the next strike!
    this.judgeWindowOpen = true;
    this.judgedThisShot = false;

    if (msg.foul) {
      this.sound.playFoulTone();
      this.scene.triggerArenaReaction('foul');
      this.triggerPlayerMood(prevShooter, 'shock', 2.4);
    } else if (msg.winner !== null) {
      this.scene.triggerArenaReaction('win');
      this.triggerPlayerMood(msg.winner, 'win', 4.5);
      this.triggerPlayerMood(1 - msg.winner, 'shock', 2.8);
    } else if (msg.pottedOwnCount > 0) {
      this.scene.triggerArenaReaction('pot');
      this.triggerPlayerMood(prevShooter, 'happy', 2.2);
    }

    if (msg.winner !== null) {
      this.phase = 'game-over';
      this.persistCurrentRackReplay(true);
      this.callbacks.onToast(msg.message, 'win');
      this.settleCareerRack(msg.winner);
      if (this.matchWinner !== null) {
        const wIdx = this.matchWinner === 1 ? 1 : 0;
        this.callbacks.onLanSeriesFinished?.(this.currentMatchId, wIdx);
      }
      this.emitHud();
      return;
    }

    if (msg.foul || msg.pottedOwnCount > 0) {
      this.spectatorJudgeHotTimer = 6.5;
    }

    const isMyTurn = this.rules.currentPlayer === this.localPlayerIndex;
    const variant = msg.foul ? 'foul' : msg.pottedOwnCount > 0 ? 'good' : 'info';
    this.callbacks.onToast(msg.message, variant);

    this.lanBallInHand = msg.ballInHand;
    if (this.isCurrentPlayerAI()) {
      if (msg.awaitingPushOutDecision) {
        this.resolvePushOutDecision(this.currentAI().decidePushOutResponse(this.physics, this.rules));
      } else {
        this.beginAITurn(msg.ballInHand, msg.behindHeadString);
      }
      return;
    }
    if (msg.awaitingPushOutDecision) {
      this.phase = isMyTurn ? 'push-out-decision' : 'remote-turn';
    } else if (msg.ballInHand) {
      this.behindHeadString = msg.behindHeadString;
      this.inSnookerD = Boolean(msg.inSnookerD);
      this.placementValid = true;
      this.phase = isMyTurn ? 'ball-in-hand' : 'remote-turn';
    } else if (isMyTurn) {
      this.phase = 'aiming';
      this.pointAimAtNearestLegalBall();
      this.broadcastAimIfLan();
    } else {
      this.phase = 'remote-turn';
    }
    this.emitHud();
  }

  private broadcastAimIfLan(): void {
    if (this.rules.mode === 'lan' && this.lanClient && this.isHumanTurn() && this.phase === 'aiming') {
      this.lanClient.sendAimThrottled(
        this.scene.aimAngle,
        this.spinX,
        this.spinY,
        this.elevationDeg,
        this.power
      );
    }
  }

  private getDifficultyLabel(): string {
    return AI_LABELS[this.ai.difficulty] + ' AI';
  }

  private aiAvatar(): AvatarEmoji {
    return this.ai.difficulty === 'extreme' ? 'eclipse' : this.ai.difficulty === 'grandmaster' ? 'devil' : 'robot';
  }

  private aiHalo(): AvatarHaloColor {
    if (this.ai.difficulty === 'extreme') return 'gold';
    if (this.ai.difficulty === 'grandmaster') return 'crimson';
    return this.avatarHalo === 'emerald' ? 'cyan' : 'emerald';
  }

  public setDifficulty(diff: AIDifficulty): void {
    this.ai.difficulty = diff;
    try {
      localStorage.setItem('pro3dbilliards_ai_difficulty', diff);
    } catch {}
    if (diff === 'extreme') this.ensureAIWorker();
    if (this.rules.mode === 'ai' && !this.arenaModeActive) {
      // A last-shot difficulty change must not upgrade a win to a higher tier.
      const beforeBreak = this.rackNumber === 1 && !this.currentRackShots.length;
      const tiers = Object.keys(AI_LABELS);
      if (beforeBreak || tiers.indexOf(diff) < tiers.indexOf(this.playerAiDifficulty[1])) {
        this.playerAiDifficulty[1] = diff;
      }
      this.playerAvatars[1] = this.aiAvatar();
      this.playerHalos[1] = this.aiHalo();
    }
    this.emitHud();
  }

  public isTestMode(): boolean {
    return SecureWallet.isTestMode();
  }

  /**
   * Enter pure RAM-only Creator / QA Sandbox Test Mode:
   * - Infinite reward coins (never touches real encrypted vault)
   * - Every cue, table felt, arena, and danmaku skin freely testable
   * - Snapshots current cosmetics & career state so exiting restores 100% original state
   */
  public enterTestMode(): boolean {
    if (SecureWallet.isTestMode() || this.life.busy) return false;
    this.preTestSnapshot = {
      avatarEmoji: this.avatarEmoji,
      feltTheme: this.feltTheme,
      preSnookerFelt: this.preSnookerFelt,
      cueSkin: this.cueSkin,
      arenaTheme: this.arenaTheme,
      danmakuSkin: getActiveDanmakuSkinId(),
      careerStats: {
        ...this.careerStats,
        defeatedAI:[...this.careerStats.defeatedAI],
        unlockedAchievements: [...this.careerStats.unlockedAchievements],
      },
    };
    this.shotEquipment = null;
    this.mastery.setSandbox(true);
    this.walletSummary = SecureWallet.enterTestMode();
    this.sound.playPotChime(5);
    this.callbacks.onToast('🧪 已进入测试体验模式：无限奖励币 + 全皮肤畅玩，退出后将完整还原原状态！', 'win');
    this.emitHud();
    return true;
  }

  /**
   * Exit Sandbox Test Mode and restore exact pre-test wallet, owned skins, cosmetics & career stats.
   */
  public async exitTestMode(): Promise<boolean> {
    if (!SecureWallet.isTestMode()) return false;
    const snap = this.preTestSnapshot;
    this.preTestSnapshot = null;
    this.shotEquipment = null;
    this.walletSummary = await SecureWallet.exitTestMode();
    this.mastery.setSandbox(false);
    if (snap) {
      this.setAvatarEmoji(snap.avatarEmoji);
      this.feltTheme = snap.feltTheme;
      this.preSnookerFelt = snap.preSnookerFelt;
      this.cueSkin = snap.cueSkin;
      this.arenaTheme = snap.arenaTheme;
      this.careerStats = {
        ...snap.careerStats,
        unlockedAchievements: [...snap.careerStats.unlockedAchievements],
      };
      setActiveDanmakuSkin(snap.danmakuSkin, false);
      this.scene.setFeltTheme(this.feltTheme);
      this.scene.setCueSkin(this.cueSkin);
      this.scene.setArenaTheme(this.arenaTheme);
    } else {
      this.restoreOwnedShopSkins();
    }
    this.callbacks.onEquipmentChanged(this.equipment);
    this.callbacks.onToast(
      `✅ 已退出测试模式，余额（${this.walletSummary.balance} 🪙）与原皮肤装扮已完整还原！`,
      'good'
    );
    this.emitHud();
    return true;
  }

  public isFeltThemeOwned(theme: FeltTheme): boolean {
    if (SecureWallet.isTestMode()) return true;
    const reqId = FELT_THEMES[theme]?.shopItemId;
    if (!reqId) return true;
    return (this.walletSummary.ownedSkins ?? []).includes(reqId);
  }

  public setFeltTheme(theme: FeltTheme): boolean {
    if (!this.isFeltThemeOwned(theme)) {
      const reqId = FELT_THEMES[theme]?.shopItemId;
      const item = reqId ? getShopItemById(reqId) : undefined;
      const priceHint = item ? `（需 ${item.price} 🪙）` : '';
      this.callbacks.onToast(`🔒 「${FELT_THEMES[theme].name}」尚未解锁${priceHint}，请前往主页「🛒 商店」使用奖励币兑换`, 'info');
      return false;
    }
    this.feltTheme = theme;
    if (!SecureWallet.isTestMode()) {
      try {
        localStorage.setItem('pro3dbilliards_felt_theme', theme);
      } catch {}
    }
    this.scene.setFeltTheme(theme);
    this.callbacks.onEquipmentChanged(this.equipment);
    this.emitHud();
    return true;
  }

  public setCueSkin(skin: CueSkin): boolean {
    if (!isCueSkinUnlocked(skin, this.careerStats, this.walletSummary.ownedSkins ?? [])) {
      const req = CUE_UNLOCK_REQUIREMENT[skin];
      const item = req?.shopItemId ? getShopItemById(req.shopItemId) : undefined;
      const priceHint = item ? `（需 ${item.price} 🪙）` : '';
      const msg = req?.shopItemId
        ? `🔒 「${CUE_SKINS[skin].name}」尚未解锁${priceHint}，请前往主页「🛒 商店」使用奖励币兑换`
        : `🔒 「${CUE_SKINS[skin].name}」尚未解锁，需达成 ${req.label}（或前往「生涯成就」开启自由切换）`;
      this.callbacks.onToast(msg, 'info');
      return false;
    }
    this.cueSkin = skin;
    if (!SecureWallet.isTestMode()) {
      try {
        localStorage.setItem('pro3dbilliards_cue_skin', skin);
      } catch {}
    }
    this.scene.setCueSkin(skin);
    this.callbacks.onEquipmentChanged(this.equipment);
    this.emitHud();
    return true;
  }

  public setArenaTheme(theme: ArenaTheme): boolean {
    if (!isArenaThemeUnlocked(theme, this.careerStats)) {
      const req = ARENA_UNLOCK_REQUIREMENT[theme];
      this.callbacks.onToast(`🔒 需达成 ${req.label} 解锁「${ARENA_THEMES[theme].name}」（可在生涯面板开启自由切换）`, 'info');
      return false;
    }
    this.arenaTheme = theme;
    if (!SecureWallet.isTestMode()) {
      try {
        localStorage.setItem('pro3dbilliards_arena_theme', theme);
      } catch {}
    }
    this.scene.setArenaTheme(theme);
    this.callbacks.onToast(`🏛 已切换球馆：${ARENA_THEMES[theme].name}`, 'info');
    this.emitHud();
    return true;
  }

  public setRefereeStyle(style: RefereeStyle): void {
    if (this.refereeStyle === style) return;
    this.scene.setRefereeStyle(style);
    this.refereeStyle = style;
    try {
      localStorage.setItem('pro3dbilliards_referee_style', style);
    } catch {}
    this.emitHud();
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    try {
      localStorage.setItem('pro3dbilliards_graphics_quality', quality);
    } catch {}
    this.scene.setGraphicsQuality(quality);
    const info = GRAPHICS_QUALITIES[quality];
    this.callbacks.onToast(`🎞 画质已切至「${info.name}」：${info.desc}`, 'info');
    this.emitHud();
  }

  public setFreeUnlockAll(enabled: boolean): void {
    this.careerStats.freeUnlockAll = enabled;
    saveCareerStats(this.careerStats);
    this.callbacks.onToast(
      enabled
        ? '🔓 已开启自由装扮模式：所有球杆与限定球馆均可直接切换'
        : '🏆 已开启成就解锁模式：完成对应生涯成就即可解锁限定装扮',
      'info'
    );
    this.emitHud();
  }

  /**
   * Interactive Cue Chalking Ritual (button or X hotkey): dry chalk sound, 3D blue chalk dust & cue rub!
   */
  public applyChalk(): boolean {
    if (this.inMenu || this.isReplaying || this.isPuzzleDemo) return false;
    const now = performance.now();
    if (now - this.lastChalkAt < 950) return false;
    this.lastChalkAt = now;

    const cue = this.physics.getCueBall();
    this.sound.playChalkRub();
    this.scene.triggerChalkEffect(cue.x, cue.z);
    hapticImpact('tap');

    this.careerStats.chalkCount++;
    const newlyUnlocked = this.checkAndToastAchievements();
    if (newlyUnlocked === 0) {
      this.callbacks.onToast('🟦 已为皮头轻擦巧粉 · 抓球感拉满！', 'info');
    }
    this.emitHud();
    return true;
  }

  private checkAndToastAchievements(): number {
    const unlocked = evaluateCareerAchievements(this.careerStats);
    if (unlocked.length > 0) {
      this.sound.playPotChime(6);
      for (const ach of unlocked) {
        const reward = ach.rewardText ? ` · ${ach.rewardText}` : '';
        this.callbacks.onToast(`🏆 成就解锁：${ach.icon} ${ach.title}${reward}`, 'win');
      }
    }
    return unlocked.length;
  }

  public setAimGuideMode(mode: AimGuideMode): void {
    this.aimGuideMode = mode;
    this.scene.setAimGuideMode(mode);
    this.emitHud();
  }

  public toggleCameraMode(): void {
    const wasFree = this.scene.cameraMode === 'freeroam';
    this.scene.cameraMode = this.scene.cameraMode === 'orbit3d' ? 'topdown' : 'orbit3d';
    if (wasFree) this.broadcastSpectatorPose(true);
    this.emitHud();
  }

  public resetCameraView(): void {
    const wasFree = this.scene.cameraMode === 'freeroam';
    this.scene.cameraMode = 'orbit3d';
    this.scene.camElevation = 0.42;
    this.scene.camDistance = 1.38;
    this.scene.viewYawOffset = 0;
    this.cueLocked = false;
    if (wasFree) this.broadcastSpectatorPose(true);
    this.emitHud();
  }

  public toggleCueLock(): void {
    if (this.inMenu || this.isReplaying || this.isPuzzleDemo || this.lanSeat === 'spectator') return;
    this.cueLocked = !this.cueLocked;
    if (!this.cueLocked) {
      this.scene.viewYawOffset = 0;
      this.callbacks.onToast('🔓 已解锁球杆 · 视角回到球杆后方', 'info');
    } else {
      if (this.scene.cameraMode === 'freeroam') {
        this.scene.cameraMode = 'orbit3d';
      }
      this.callbacks.onToast('🔒 球杆已锁定 · 拖屏自由环视，左侧微调轮仍可调角', 'info');
    }
    this.emitHud();
  }

  public adjustCameraOrbitYaw(deltaRad: number): void {
    this.scene.viewYawOffset = this.normalizeAngle(this.scene.viewYawOffset + deltaRad);
  }

  public toggleMute(): void {
    this.sound.muted = !this.sound.muted;
    this.emitHud();
  }

  public setOpeningApplause(enabled: boolean): void {
    this.sound.openingApplause = enabled;
    if (!enabled) this.sound.stopShowcaseCheer();
    try {
      localStorage.setItem('pro3dbilliards_opening_applause', enabled ? 'on' : 'off');
    } catch {}
    this.emitHud();
  }

  public setJudgeSounds(enabled: boolean): void {
    this.sound.judgeSounds = enabled;
    if (!enabled) this.sound.stopJudgeReaction();
    try {
      localStorage.setItem('pro3dbilliards_judge_sounds', enabled ? 'on' : 'off');
    } catch {}
    this.emitHud();
  }

  public setBgmTrack(track: BgmTrack): void {
    this.sound.setBgmTrack(track);
    try {
      localStorage.setItem('pro3dbilliards_bgm_track', track);
    } catch {}
    this.callbacks.onToast(
      track === 'off' ? '🔇 已关闭背景音乐' : `🎵 背景音乐已切换：${BGM_TRACK_LABELS[track]}`,
      'info'
    );
    this.emitHud();
  }

  public setBgmVolume(vol01: number): void {
    const clamped = Math.max(0, Math.min(1, vol01));
    this.sound.setBgmVolume(clamped);
    try {
      localStorage.setItem('pro3dbilliards_bgm_volume', clamped.toFixed(2));
    } catch {}
    this.emitHud();
  }

  public setSpin(sx: number, sy: number, emitFullHud = true): { x: number; y: number } {
    const mag = Math.hypot(sx, sy);
    if (mag > 0.88) {
      sx = (sx / mag) * 0.88;
      sy = (sy / mag) * 0.88;
    }
    this.spinX = sx;
    this.spinY = sy;
    this.broadcastAimIfLan();
    if (emitFullHud) {
      this.emitHud();
    }
    return { x: sx, y: sy };
  }

  public resetSpin(): void {
    this.spinX = 0;
    this.spinY = 0;
    this.elevationDeg = 5;
    this.broadcastAimIfLan();
    this.emitHud();
  }

  public setElevation(deg: number): void {
    this.elevationDeg = Math.max(5, Math.min(65, Math.round(deg)));
    this.broadcastAimIfLan();
    this.emitHud();
  }

  public togglePowerLock(): void {
    this.powerLockMode = !this.powerLockMode;
    if (!this.powerLockMode && this.power > 0) {
      this.power = 0;
      this.scene.setCuePullBack(0);
    }
    this.callbacks.onToast(
      this.powerLockMode ? '已开启锁力微调：拉杆锁定力度后点击击球' : '已切换自由拉杆：松手即击球',
      'info'
    );
    this.emitHud();
  }

  public nudgeLockedPower(delta01: number): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    const next = Math.max(0.05, Math.min(1, (this.power || 0.25) + delta01));
    this.setChargingPower(next);
  }

  public cancelLockedPower(): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    this.power = 0;
    this.judgeHeldPower = false;
    this.scene.setCuePullBack(0);
    this.emitHud();
  }

  public fireLockedShot(): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    if (this.power < 0.04) return;
    if (this.isJudgeFreezeActive()) {
      const sec = Math.max(0.1, this.getJudgeFreezeRemainingSec()).toFixed(1);
      const who = this.getJudgeFreezeText();
      this.callbacks.onToast(
        `🪧 ${who ? `${who} · ` : ''}暂不能出杆，等待举牌完毕（${sec}s）· 可继续调整方向与力度`,
        'info'
      );
      this.emitHud();
      return;
    }
    if (this.needsCallPocket() && this.calledPocket === null) {
      this.callbacks.onToast('🎯 请先点击球桌袋口或下方按钮指定目标袋！', 'foul');
      return;
    }
    this.judgeHeldPower = false;
    const p = this.power;
    this.lastShotPower = p;
    this.executeStrike(
      Math.cos(this.scene.aimAngle),
      Math.sin(this.scene.aimAngle),
      p,
      this.spinX,
      this.spinY,
      this.elevationDeg
    );
  }

  public isHumanTurn(): boolean {
    if(this.party.blocked)return false;
    if (this.votePending) return false;
    if (this.intro) return false;
    if (this.rules.mode === 'lan' && (this.lanAway || this.reconnectNotice || this.waitingForHost)) return false;
    if (
      this.inMenu ||
      this.isReplaying ||
      this.isPuzzleDemo ||
      this.practiceEditMode ||
      this.puzzleEditorActive ||
      this.lanSeat === 'spectator' ||
      this.phase === 'game-over' ||
      this.phase === 'shooting' ||
      this.phase === 'ai-thinking' ||
      this.phase === 'remote-turn'
    ) {
      return false;
    }
    if (this.rules.mode === 'ai' && this.isCurrentPlayerAI()) {
      return false;
    }
    if (this.rules.mode === 'lan' && this.rules.currentPlayer !== this.localPlayerIndex) {
      return false;
    }
    return true;
  }

  public adjustAimAngle(deltaRad: number): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    this.scene.aimAngle = this.normalizeAngle(this.scene.aimAngle + (this.party.mirror?-deltaRad:deltaRad));
    this.broadcastAimIfLan();
  }

  public aimTowardTablePoint(worldX: number, worldZ: number): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    const cue = this.physics.getCueBall();
    const dx = (worldX - cue.x)*(this.party.mirror?-1:1);
    const dz = worldZ - cue.z;
    if (dx * dx + dz * dz > 0.0004) {
      this.scene.aimAngle = Math.atan2(dz, dx);
      this.broadcastAimIfLan();
    }
  }

  public adjustCameraElevation(deltaRad: number): void {
    // Allow tilting down to -0.34 rad so players can peek underneath at the motorized ball return!
    this.scene.camElevation = Math.max(-0.34, Math.min(1.18, this.scene.camElevation + deltaRad));
  }

  public adjustCameraZoom(delta: number): void {
    this.scene.camDistance = Math.max(0.75, Math.min(2.35, this.scene.camDistance + delta));
  }

  public setChargingPower(power01: number): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    this.power = Math.max(0, Math.min(1, power01));
    this.scene.setCuePullBack(this.power);
    this.broadcastAimIfLan();
    this.emitHud();
  }

  public releaseShot(): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    if (this.power < 0.04) {
      // Cancelled in safe top zone
      this.power = 0;
      this.judgeHeldPower = false;
      this.scene.setCuePullBack(0);
      this.emitHud();
      return;
    }
    // In Power-Lock mode, lifting pointer keeps power locked for fine tuning instead of firing!
    if (this.powerLockMode) {
      this.emitHud();
      return;
    }
    // Table is briefly frozen while a spectator has the judge picker open or showcase pan is playing:
    // Preserve the shooter's dialed aim & power cleanly instead of discarding their effort!
    if (this.isJudgeFreezeActive()) {
      this.judgeHeldPower = true;
      const sec = Math.max(0.1, this.getJudgeFreezeRemainingSec()).toFixed(1);
      const who = this.getJudgeFreezeText();
      this.callbacks.onToast(
        `🪧 ${who ? `${who} · ` : ''}暂不能出杆，等待举牌完毕（${sec}s）· 已保留当前方向与力度`,
        'info'
      );
      this.emitHud();
      return;
    }
    if (this.needsCallPocket() && this.calledPocket === null) {
      this.power = 0;
      this.judgeHeldPower = false;
      this.scene.setCuePullBack(0);
      this.callbacks.onToast('🎯 请先点击球桌袋口或下方按钮指定目标袋！', 'foul');
      this.emitHud();
      return;
    }
    this.judgeHeldPower = false;
    const p = this.power;
    this.lastShotPower = p;
    this.executeStrike(
      Math.cos(this.scene.aimAngle),
      Math.sin(this.scene.aimAngle),
      p,
      this.spinX,
      this.spinY,
      this.elevationDeg
    );
  }

  public moveBallInHandByDelta(deltaX: number, deltaZ: number): void {
    if (!this.isHumanTurn() || this.phase !== 'ball-in-hand') return;
    const cue = this.physics.getCueBall();
    this.moveBallInHand(cue.x + deltaX, cue.z + deltaZ);
  }

  public moveBallInHand(worldX: number, worldZ: number): void {
    if (!this.isHumanTurn() || this.phase !== 'ball-in-hand') return;
    const margin = TABLE.BALL_RADIUS + 0.005;
    let x: number;
    let z: number;
    if (this.inSnookerD) {
      // Clamp cleanly inside the Snooker Baulk D-Zone semicircle!
      x = Math.min(SNOOKER.BAULK_X, worldX);
      z = worldZ;
      const dx = x - SNOOKER.BAULK_X;
      const dist = Math.hypot(dx, z);
      if (dist > SNOOKER.D_RADIUS) {
        const scale = SNOOKER.D_RADIUS / dist;
        x = SNOOKER.BAULK_X + dx * scale;
        z = z * scale;
      }
    } else {
      const maxX = this.behindHeadString ? TABLE.HEAD_STRING_X : TABLE.HALF_LENGTH - margin;
      x = Math.max(-TABLE.HALF_LENGTH + margin, Math.min(maxX, worldX));
      z = Math.max(-TABLE.HALF_WIDTH + margin, Math.min(TABLE.HALF_WIDTH - margin, worldZ));
    }

    const cue = this.physics.getCueBall();
    cue.x = x;
    cue.z = z;
    cue.y = TABLE.BALL_RADIUS;
    cue.pocketed = false;
    cue.pocketing = false;

    this.placementValid = this.physics.isValidCuePlacement(x, z, this.behindHeadString, this.inSnookerD);
    if (this.rules.mode === 'lan' && this.lanClient) {
      const now = performance.now();
      if (now - this.lastBihSentAt > 50) {
        this.lastBihSentAt = now;
        this.lanClient.send({ type: 'bih-move', x, z });
      }
    }
    this.emitHud();
  }

  public confirmBallInHand(): boolean {
    if (!this.isHumanTurn() || this.phase !== 'ball-in-hand') return false;
    const cue = this.physics.getCueBall();
    if (!this.physics.isValidCuePlacement(cue.x, cue.z, this.behindHeadString, this.inSnookerD)) {
      this.callbacks.onToast(
        this.inSnookerD ? '请将母球摆放在 D 区内且不与其他球重叠的位置' : '该位置与其他球重叠，请挪动到绿色有效区',
        'foul'
      );
      return false;
    }
    this.physics.placeCueBall(cue.x, cue.z);
    this.lanBallInHand=false;
    if (this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({ type: 'bih-confirm', x: cue.x, z: cue.z });
    }
    this.phase = 'aiming';
    this.behindHeadString = false;
    this.inSnookerD = false;
    this.pointAimAtNearestLegalBall();
    this.broadcastAimIfLan();
    this.callbacks.onToast('母球已放好，请瞄准击球', 'info');
    this.emitHud();
    return true;
  }

  private executeStrike(
    dirX: number,
    dirZ: number,
    power01: number,
    spinX: number,
    spinY: number,
    elevationDeg = 5,
    fromRemote = false
  ): void {
    this.sound.unlock();
    if(!this.party.strike([dirX,dirZ,power01,spinX,spinY,elevationDeg],fromRemote))return;
    if(!fromRemote&&this.party.active){
      [dirX,dirZ]=this.party.corrected(dirX,dirZ);
      if(this.isCurrentPlayerAI()){
        const error=this.party.has('fake')?.074:this.party.has('smoke')?.031:this.party.has('dark')?.018:this.party.has('mirror')?-.035:0;
        if(error){const a=Math.atan2(dirZ,dirX)+error;dirX=Math.cos(a);dirZ=Math.sin(a)}
      }
    }
    // Next shot has started -> immediately close the post-shot judge window & finish any pan!
    this.judgeWindowOpen = false;
    this.judgedThisShot = false;
    this.judgeShowcaseTimer = 0;
    this.judgeShowcaseText = null;
    this.judgeHeldPower = false;
    this.lastJudgeFreezeTenths = -1;
    this.activeJudgePickers.clear();
    this.scene.clearDirectorCloseUp();
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.hadClearedGroupBeforeShot = this.rules.isPlayerOnEightBall(
      this.rules.currentPlayer,
      this.physics.balls
    );
    this.lowestBallBeforeShot = this.rules.getLowestBallId(this.physics.balls);
    this.legalBefore=this.rules.getLegalTargetBallIds(this.rules.currentPlayer,this.physics.balls);

    const cue = this.physics.getCueBall();

    // Natural high-power break-shot micro-dispersion (only on opening break, non-puzzle, local shot).
    // Applied BEFORE LAN broadcast & replay recording so replays and LAN peers stay 100% deterministic!
    if (!fromRemote && !this.party.plan?.rounds && this.rules.isBreakShot && this.rules.mode !== 'puzzle' && power01 >= 0.45) {
      const angJitter = (Math.random() - 0.5) * 0.0098; // ±0.28°
      const c = Math.cos(angJitter);
      const s = Math.sin(angJitter);
      const nx = dirX * c - dirZ * s;
      const nz = dirX * s + dirZ * c;
      dirX = nx;
      dirZ = nz;
      power01 = Math.max(0.45, Math.min(1, power01 * (1 + (Math.random() - 0.5) * 0.03)));
      spinX = Math.max(-0.88, Math.min(0.88, spinX + (Math.random() - 0.5) * 0.05));
    }

    if (!fromRemote && this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({
        type: 'strike', partySeq:this.party.active?this.party.d.seq:undefined,
        dirX,
        dirZ,
        power: power01,
        spinX,
        spinY,
        elevationDeg,
        cueX: cue.x,
        cueZ: cue.z,
      });
    }

    this.shotEquipment = !fromRemote && this.isHumanTurn() ? this.equipment : null;
    this.shotStartCueX = cue.x;
    this.shotStartCueZ = cue.z;

    // Capture undo snapshot for Practice Sandbox infinite retry!
    if (this.rules.mode === 'practice') {
      this.practiceUndoStack.push({
        balls: captureBallsSnapshot(this.physics.balls),
        aimAngle: Math.atan2(dirZ, dirX),
        spinX,
        spinY,
        elevationDeg,
        isBreakShot: this.rules.isBreakShot,
      });
      if (this.practiceUndoStack.length > 30) {
        this.practiceUndoStack.shift();
      }
    }

    // Capture lightweight deterministic snapshot BEFORE strike into full-rack replay history!
    const shooterIdx: 0 | 1 = this.rules.currentPlayer === 1 ? 1 : 0;
    this.lastStrikeMeta = {
      elevationDeg,
      spinX,
      power: power01,
      shooterIndex: shooterIdx,
      wasBreak: this.rules.isBreakShot,
    };
    if (this.callPocketMode !== 'all') this.allShotsCalled = false;
    const runOutShooter = this.rules.mode === 'pvp'
      ? (this.currentRackShots[0]?.shooterIndex ?? shooterIdx) : this.localPlayerIndex;
    if (shooterIdx !== runOutShooter) {
      this.rackHadOtherPlayerShot = true;
    }
    this.currentRackShots.push({
      surface:this.physics.surface||undefined,boost:this.physics.boost||undefined,
      mirror:this.physics.isMirrorPhysics()||undefined,precision:this.physics.precision||undefined,
      shotIndex: this.currentRackShots.length,
      shooterIndex: shooterIdx,
      shooterName: this.rules.getPlayerName(shooterIdx),
      ballsBefore: captureBallsSnapshot(this.physics.balls),
      dirX,
      dirZ,
      power: power01,
      spinX,
      spinY,
      elevationDeg,
      aimAngle: Math.atan2(dirZ, dirX),
      calledPocket: this.calledPocket,
      pottedBallIds: [],
    });
    this.currentRackSaved = false;

    this.scene.triggerStrikeAnimation(power01, cue.x, cue.z);
    if (this.physics.boost) {
      this.scene.spawnBoostBurst(cue.x, cue.z);
      this.sound.playCueStrike(Math.min(1.45, Math.max(0.95, power01 * 1.45)));
      hapticImpact('break');
    } else {
      this.sound.playCueStrike(power01);
      hapticImpact(power01 > 0.65 ? 'break' : power01 > 0.25 ? 'shot' : 'tap');
    }

    this.physics.strikeCueBall(dirX, dirZ, power01, spinX, spinY, elevationDeg);
    this.lanBallInHand = false;
    this.phase = 'shooting';
    this.power = 0;
    this.spaceCharging = false;
    this.cueLocked = false;
    this.scene.viewYawOffset = 0;
    this.emitHud();
  }

  /** Both local decisions and remote state sync can close a rack. Record it only once. */
  private settleCareerRack(winner: number, conceded = false): void {
    const { mode, ruleVariant } = this.rules;
    const key = this.currentMatchId + '/' + this.rackNumber;
    if (mode === 'practice' || mode === 'puzzle' || this.isReplaying || this.localPlayerIndex < 0 ||
        this.playerIsAI[this.localPlayerIndex] || this.lastCareerRack === key) return;
    this.lastCareerRack = key;
    const localWon = mode === 'pvp' || winner === this.localPlayerIndex;
    const vsAI = mode !== 'pvp' && this.playerIsAI[1 - winner];
    if(this.party.active){
      if(localWon && this.matchWinner===winner && !conceded && !this.party.plan?.solo && !SecureWallet.isTestMode() && this.book.rows.some(row=>row.who===winner)){
        const id=this.currentMatchId;
        void SecureWallet.claimParty(id,vsAI?this.playerAiDifficulty[1-winner]:mode==='lan'?'lan':'pvp',this.matchFormat)
          .then(res=>{if(res.delta)this.notifyCoinGain(res.delta,res.balance,'疯狂球房',false,id===this.currentMatchId);
           else if(this.currentMatchId===id)this.callbacks.onToast('今日娱乐奖励已结算或已达上限','info')})
          .catch(()=>this.callbacks.onToast('娱乐赛奖励结算失败','foul'))
      }
      return
    }
    const stats = this.careerStats;
    stats.matchesPlayed++;
    if (localWon) {
      stats.matchesWon++;
      if (ruleVariant === 'snooker') stats.snookerWins++;
      else {
        if (ruleVariant === '9ball') {
          stats.nineBallWins++;
          if (this.lastStrikeMeta?.wasBreak && this.lastStrikeMeta.shooterIndex === winner &&
              this.physics.telemetry.pocketedBallIds.includes(9)) stats.goldenBreaks++;
        } else stats.eightBallWins++;
        if (this.allShotsCalled && this.callPocketMode === 'all' && this.currentRackShots.length) stats.calledWins++;
      }
      if (!conceded && !this.rackHadOtherPlayerShot && this.lastStrikeMeta?.shooterIndex === winner) stats.runOutCount++;
      if (this.matchWinner === winner) {
        if (mode === 'lan' && !vsAI) stats.lanWins++;
        if (this.matchFormat === 5) stats.bestOfFiveWins++;
        if (this.matchFormat > 1 && this.matchScores[1 - winner] === 0) stats.sweeps++;
      }
    }
    this.checkAndToastAchievements();
    if (!localWon || this.matchWinner !== winner) return;

    const id = this.currentMatchId;
    const format = this.matchFormat;
    const tier = this.playerAiDifficulty[1 - winner];
    const label = vsAI ? `击败${AI_LABELS[tier]} AI` : mode === 'lan' ? '局域网联机夺冠' : '双人同屏对局奖励';
    const reward = vsAI
      ? SecureWallet.claimAiWinReward(tier, format, id)
      : SecureWallet.claimPvpWinReward(mode === 'lan' ? 'lan' : 'pvp', format, id);
    reward.then(res => {
      if (!res.delta) {
        if (res.message) this.callbacks.onToast(res.message, 'info');
        return;
      }
      if (vsAI && !res.testMode) {
        if (!stats.defeatedAI.includes(tier)) stats.defeatedAI = [...stats.defeatedAI, tier];
        this.checkAndToastAchievements();
      }
      const bonus = vsAI && tier === 'extreme' && !res.testMode && res.extremeWins === 1;
      const note = label + (format > 1 ? ' · Bo' + format : '') + (bonus ? ' · 首胜 1000 · 解锁曜蚀帝君' : '');
      this.notifyCoinGain(res.delta, res.balance, note, Boolean(res.testMode), id === this.currentMatchId);
    }).catch(() => this.callbacks.onToast('比赛奖励结算失败，请检查本机存储', 'foul'));
  }

  private handleShotFinished(timedOut=false): void {
    // In LAN mode, if this was the opponent's shot, wait for (or immediately apply) their authoritative state-sync
    if (this.rules.mode === 'lan' && this.lanWaitingForSync) {
      if (this.pendingRemoteSync) {
        this.applyRemoteStateSync(this.pendingRemoteSync);
      } else {
        this.phase = 'remote-turn';
        this.emitHud();
      }
      return;
    }

    const prevShooter = this.rules.currentPlayer;
    if (!timedOut&&this.currentRackShots.length > 0) {
      this.currentRackShots[this.currentRackShots.length - 1].pottedBallIds = [
        ...this.physics.telemetry.pocketedBallIds,
      ];
    }

    const used = this.shotEquipment;
    this.shotEquipment = null;
    // Dedicated Puzzle Mode evaluation!
    if (this.rules.mode === 'puzzle' && this.activePuzzle) {
      this.handlePuzzleShotFinished();
      return;
    }

    const result=observe(this.physics,prevShooter,this.lastStrikeMeta?.power??0);
    const outcome: ShotOutcome = timedOut?this.partyFoul():this.party.active&&this.party.plan?.rounds?this.party.bowling(prevShooter,result):this.rules.evaluateShot(
      this.physics.telemetry,
      this.physics.balls,
      this.hadClearedGroupBeforeShot,
      this.callPocketMode,
      this.calledPocket,
      this.lowestBallBeforeShot
    );
    this.calledPocket = null;

    this.party.finish(prevShooter,outcome);
    result.winner=outcome.winner;
    result.chain=this.rules.streaks[prevShooter];
    result.runout=outcome.winner===prevShooter&&this.currentRackShots.every(s=>s.shooterIndex===prevShooter);
    if(!timedOut)this.party.result(result);
    if (used && !outcome.foul && !this.inMenu) {
      this.mastery.record(used.felt, used.cue, outcome.pottedOwnCount > 0);
      this.callbacks.onEquipmentChanged(this.equipment);
    }

    if (outcome.respotBallIds && outcome.respotBallIds.length > 0) {
      for (const id of outcome.respotBallIds) {
        this.physics.respotBall(id);
      }
      this.scene.syncBalls(this.physics.balls, 0);
    }

    // Shot has completely settled -> open Judge Scoreboard window until the next strike begins!
    this.judgeWindowOpen = true;
    this.judgedThisShot = false;

    if (outcome.winner !== null) {
      this.rackWinner = outcome.winner;
      if (this.rules.mode !== 'practice') {
        this.matchScores[outcome.winner]++;
        const winsNeeded = Math.ceil(this.matchFormat / 2);
        this.matchWinner = this.matchScores[outcome.winner] >= winsNeeded ? outcome.winner : null;
      } else {
        this.matchWinner = outcome.winner;
      }
      this.scene.triggerArenaReaction('win');
      this.triggerPlayerMood(outcome.winner, 'win', 4.5);
      this.triggerPlayerMood(1 - outcome.winner, 'shock', 2.8);
    } else if (outcome.foul) {
      this.sound.playFoulTone();
      this.scene.triggerArenaReaction('foul');
      this.triggerPlayerMood(prevShooter, 'shock', 2.4);
    } else if (outcome.pottedOwnCount > 0) {
      this.scene.triggerArenaReaction('pot');
      this.triggerPlayerMood(prevShooter, 'happy', 2.2);
    }

    const isLocalHumanShot =
      this.rules.mode === 'pvp' || this.rules.mode === 'practice' ||
      (prevShooter === this.localPlayerIndex && !this.playerIsAI[prevShooter]);
    const pottedObjIds = this.physics.telemetry.pocketedBallIds.filter((id) => id !== 0);
    let careerDirty = false;
    if (!this.party.active && isLocalHumanShot && !outcome.foul && pottedObjIds.length > 0) {
      this.careerStats.totalPottedBalls += pottedObjIds.length;
      this.careerStats.bestSingleShot = Math.max(this.careerStats.bestSingleShot, pottedObjIds.length);
      const curStreak = this.rules.streaks[prevShooter] || 0;
      if (curStreak > this.careerStats.bestStreak) {
        this.careerStats.bestStreak = curStreak;
      }
      if (this.rules.ruleVariant === 'snooker' && this.rules.snookerBreak > this.careerStats.snookerBestBreak) {
        this.careerStats.snookerBestBreak = this.rules.snookerBreak;
      }
      if (this.lastStrikeMeta) {
        if (this.lastStrikeMeta.elevationDeg >= 20 && Math.abs(this.lastStrikeMeta.spinX) >= 0.25) {
          this.careerStats.massePots++;
        }
        if (
          this.lastStrikeMeta.elevationDeg >= 35 &&
          Math.abs(this.lastStrikeMeta.spinX) < 0.38 &&
          this.lastStrikeMeta.power >= 0.4
        ) {
          this.careerStats.jumpPots++;
        }
      }
      if (pottedObjIds.some((id) => this.physics.telemetry.cushionHitBallIds.has(id))) {
        this.careerStats.bankPots++;
      }
      careerDirty = true;
    }
    if (outcome.winner !== null && this.rules.mode !== 'practice') {
      this.settleCareerRack(outcome.winner);
    } else if (careerDirty) {
      this.checkAndToastAchievements();
    }

    this.elevationDeg = 5;
    if (!outcome.continueTurn) {
      this.spinX = 0;
      this.spinY = 0;
    }

    const cue = this.physics.getCueBall();
    const needsBallInHand =
      outcome.winner === null && (outcome.ballInHand || cue.pocketed || cue.pocketing);
    this.lanBallInHand = Boolean(needsBallInHand);
    if (needsBallInHand) {
      this.behindHeadString = outcome.behindHeadString;
      this.inSnookerD = Boolean(outcome.inSnookerD) || this.rules.ruleVariant === 'snooker';
      const safe = this.physics.findSafeCueSpot(this.behindHeadString, this.inSnookerD);
      this.physics.placeCueBall(safe.x, safe.z);
      this.placementValid = true;
    } else {
      this.inSnookerD = false;
    }

    const ids=this.physics.telemetry.pocketedBallIds;
    const target=this.party.plan?.rounds?-1:this.ruleVariant==='snooker'?21:this.ruleVariant==='9ball'?9:8;
    const key=!outcome.foul&&outcome.winner===prevShooter&&ids.includes(target)?target:0;
    const stroke=this.currentRackShots[this.currentRackShots.length-1]
    const skill=!timedOut&&!this.party.active&&stroke&&this.rules.mode!=='practice'?measure(stroke,this.legalBefore,
      this.rules.getLegalTargetBallIds(this.rules.currentPlayer,this.physics.balls),this.physics.balls,this.physics.pockets,
      this.physics.telemetry.firstContactBallId,this.physics.telemetry.cushionHitBallIds,
      outcome.foul?0:Math.max(key?1:0,outcome.pottedOwnCount),outcome.foul,outcome.winner!==null,
      outcome.continueTurn,!!this.lastStrikeMeta?.wasBreak):undefined
    const report=this.book.add({skill,who:prevShooter,foul:outcome.foul,scratch:ids.includes(0),hand:needsBallInHand,
      value:outcome.foul?0:this.ruleVariant==='snooker'?(outcome.snookerPointsAwarded??0):Math.max(key?1:0,outcome.pottedOwnCount),
      aim:!this.aimSeconds?null:Math.round(this.aimSeconds*100)/100,power:this.currentRackShots[this.currentRackShots.length-1]?.power??0,key});
    this.aimSeconds=0;
    if(report.value)this.onScore?.(prevShooter);
    // If I am the shooter in LAN mode, broadcast authoritative final positions & rules state to opponent!
    if (this.rules.mode === 'lan' && this.lanClient) {
      const syncedBalls: SyncedBallData[] = this.physics.balls.map((b) => ({
        id: b.id,
        x: b.x,
        y: b.y,
        z: b.z,
        pocketed: b.pocketed,
        pocketIndex: b.pocketIndex,
      }));
      this.lanClient.send({
        type: 'state-sync', party:this.party.active?this.party.d:undefined,result:timedOut?undefined:result, report, matchId:this.currentMatchId,
        balls: syncedBalls,
        currentPlayer: this.rules.currentPlayer,
        playerGroups: [this.rules.playerGroups[0], this.rules.playerGroups[1]],
        isBreakShot: this.rules.isBreakShot,
        streaks: [this.rules.streaks[0], this.rules.streaks[1]],
        winner: outcome.winner,
        winReason: outcome.winReason,
        matchScores: [this.matchScores[0], this.matchScores[1]],
        matchWinner: this.matchWinner,
        rackNumber: this.rackNumber,
        ballInHand: needsBallInHand,
        behindHeadString: outcome.behindHeadString,
        inSnookerD: this.inSnookerD,
        snookerScores: [this.rules.snookerScores[0], this.rules.snookerScores[1]],
        snookerBreak: this.rules.snookerBreak,
        snookerTargetPhase: this.rules.snookerTargetPhase,
        consecutiveFouls: [this.rules.consecutiveFouls[0], this.rules.consecutiveFouls[1]],
        pushOutAvailable: this.rules.pushOutAvailable,
        awaitingPushOutDecision: this.rules.awaitingPushOutDecision,
        pushOutShooter: this.rules.pushOutShooter,
        message: outcome.message,
        foul: outcome.foul,
        pottedOwnCount: outcome.pottedOwnCount,
      });
    }

    // Shot has completely settled -> open Judge Scoreboard window until the next strike begins!
    this.judgeWindowOpen = true;
    this.judgedThisShot = false;

    if (outcome.winner !== null) {
      this.phase = 'game-over';
      this.winReason = outcome.winReason;
      this.persistCurrentRackReplay(true);
      this.callbacks.onToast(outcome.message, 'win');
      if (this.matchWinner !== null) {
        const wIdx = this.matchWinner === 1 ? 1 : 0;
        if (this.arenaModeActive) {
          this.triggerArenaAiSpectatorJudges(outcome, pottedObjIds.length);
          this.callbacks.onArenaMatchFinished?.(this.currentMatchId, wIdx);
        } else if (this.rules.mode === 'lan') {
          this.callbacks.onLanSeriesFinished?.(this.currentMatchId, wIdx);
        }
      }
      this.emitHud();
      return;
    }

    // Practice Sandbox Position Coach landing evaluation!
    if (
      this.rules.mode === 'practice' &&
      this.positionCoachEnabled &&
      this.activeCoachZone &&
      !outcome.foul &&
      pottedObjIds.length > 0 &&
      !cue.pocketed
    ) {
      const distToZone = Math.hypot(cue.x - this.activeCoachZone.x, cue.z - this.activeCoachZone.z);
      if (distToZone <= this.activeCoachZone.radius + TABLE.BALL_RADIUS * 0.6) {
        this.sound.playPotChime(5);
        this.callbacks.onToast(
          `🎯 完美走位！母球精准落入叫位绿区（${this.activeCoachZone.label}）`,
          'win'
        );
      }
    }

    // Nine-Ball Push Out decision phase!
    if (outcome.awaitPushOutDecision) {
      const isAITurn = this.isCurrentPlayerAI();
      const isRemoteTurn =
        this.rules.mode === 'lan' && this.rules.currentPlayer !== this.localPlayerIndex;
      this.callbacks.onToast(outcome.message, 'info');
      if (isAITurn) {
        this.phase = 'ai-thinking';
        this.emitHud();
        setTimeout(() => {
          if (this.inMenu || !this.rules.awaitingPushOutDecision) return;
          const choice = this.currentAI().decidePushOutResponse(this.physics, this.rules);
          this.resolvePushOutDecision(choice);
        }, 900);
      } else if (isRemoteTurn) {
        this.phase = 'remote-turn';
        this.emitHud();
      } else {
        this.phase = 'push-out-decision';
        this.emitHud();
      }
      return;
    }

    if (needsBallInHand) {
      const isAITurn = this.isCurrentPlayerAI();
      const isRemoteTurn =
        this.rules.mode === 'lan' && this.rules.currentPlayer !== this.localPlayerIndex;
      if (outcome.foul) {
        this.spectatorJudgeHotTimer = 6.5;
        this.triggerArenaAiSpectatorJudges(outcome, 0);
      }
      if (isAITurn) {
        this.callbacks.onToast(outcome.message, outcome.foul ? 'foul' : 'info');
        this.beginAITurn(true, this.behindHeadString);
      } else if (isRemoteTurn) {
        this.phase = 'remote-turn';
        this.callbacks.onToast(outcome.message, outcome.foul ? 'foul' : 'info');
      } else {
        this.phase = 'ball-in-hand';
        this.callbacks.onToast(outcome.message, outcome.foul ? 'foul' : 'info');
      }
      this.emitHud();
      return;
    }

    const variant = outcome.foul ? 'foul' : outcome.pottedOwnCount > 0 ? 'good' : 'info';
    if (outcome.foul || outcome.pottedOwnCount > 0) {
      this.spectatorJudgeHotTimer = 6.5;
      this.triggerArenaAiSpectatorJudges(outcome, outcome.pottedOwnCount);
    }
    this.callbacks.onToast(outcome.message, variant);

    if (this.isCurrentPlayerAI()) {
      this.beginAITurn(false, false);
    } else if (this.rules.mode === 'lan' && this.rules.currentPlayer !== this.localPlayerIndex) {
      this.phase = 'remote-turn';
    } else {
      this.phase = 'aiming';
      this.pointAimAtNearestLegalBall();
      this.broadcastAimIfLan();
    }
    this.emitHud();
  }

  private handlePuzzleShotFinished(): void {
    const level = this.activePuzzle!;
    if (this.isPuzzleDemo) {
      const remaining = level.targetIds.filter((id) => {
        const b = this.physics.balls[id];
        return Boolean(b && !b.pocketed);
      });
      const cueScratched = this.physics.telemetry.pocketedBallIds.includes(0);

      // Multi-shot puzzle demo: automatically chain the next shot until ALL target balls are cleared!
      if (!cueScratched && remaining.length > 0 && this.puzzleDemoIndex + 1 < level.maxShots) {
        this.puzzleDemoIndex++;
        if (this.puzzleDemoIndex >= this.puzzleDemoQueue.length) {
          this.puzzleDemoQueue.push(solveLivePuzzleDemoShot(this.physics, level));
        }
        this.puzzleDemoStage = 'between';
        this.puzzleDemoTimer = 0.52;
        this.phase = 'ai-thinking';
        this.emitHud();
        return;
      }

      this.puzzleDemoStage = 'done';
      this.phase = 'aiming';
      if (remaining.length === 0) {
        this.scene.triggerArenaReaction('win');
      }
      const totalUsed = this.puzzleDemoIndex + 1;
      const paramText = this.puzzleDemoShot ? this.formatDemoParamsText(this.puzzleDemoShot) : '';
      this.callbacks.onToast(
        totalUsed > 1
          ? `🎬 整关清台演示完成（共 ${totalUsed} 杆）· 点击「我来试试」还原台面挑战！`
          : `🎬 演示完成（${paramText}）· 点击「我来试试」还原台面挑战！`,
        'good'
      );
      this.emitHud();
      return;
    }
    this.puzzleShotsTaken++;
    this.elevationDeg = 5;
    this.calledPocket = null;

    const failPuzzle = (reason: string, toastText: string): void => {
      this.puzzleResult = 'failed';
      this.puzzleStarsEarned = 0;
      this.phase = 'game-over';
      this.rackWinner = null;
      this.winReason = reason;
      this.sound.playFoulTone();
      this.scene.triggerArenaReaction('foul');
      this.triggerPlayerMood(0, 'shock', 2.6);
      this.callbacks.onToast(toastText, 'foul');
      this.emitHud();
    };

    const tel = this.physics.telemetry;
    const potted = tel.pocketedBallIds;
    const cueScratched = potted.includes(0);
    const obstaclePotted = (level.obstacleIds ?? []).find((id) => potted.includes(id));
    const obstacleTouched = (level.obstacleIds ?? []).find((id) => tel.contactedBallIds.has(id));

    if (cueScratched) {
      failPuzzle('母球洗袋，残局挑战失败！点击「重试本关」立刻再来。', '❌ 母球洗袋，挑战失败！');
      return;
    }

    if (level.forbidObstacleContact && obstacleTouched !== undefined) {
      failPuzzle(
        `触碰到了禁碰障碍球（${obstacleTouched} 号球），挑战直接判负！`,
        `❌ 碰到禁碰障碍 ${obstacleTouched} 号球，判负！`
      );
      return;
    }

    if (obstaclePotted !== undefined) {
      failPuzzle(
        `误将障碍球（${obstaclePotted} 号球）打入袋中，挑战失败！`,
        `❌ 误碰障碍 ${obstaclePotted} 号球入袋，挑战失败！`
      );
      return;
    }

    // Strict chronological potting order validation (e.g. 1 -> 2 -> 3 -> 8)
    if (level.strictOrder) {
      for (const pid of potted) {
        if (!level.targetIds.includes(pid)) continue;
        const expected = level.targetIds[this.puzzleExpectedOrderIndex];
        if (pid !== expected) {
          failPuzzle(
            `进袋顺序错误！误先打进了 ${pid} 号球，本关须按顺序先打进 ${expected} 号球（${level.targetIds.join(' ➔ ')}）。`,
            `❌ 进袋顺序错误！应先打进 ${expected} 号球`
          );
          return;
        }
        this.puzzleExpectedOrderIndex++;
      }
    }

    // Special trick-shot rule constraints (Bank / Rail Kick / 1-to-9 Combo)
    const pottedTargetsThisShot = potted.filter((id) => level.targetIds.includes(id));
    if (level.requireBankShot && pottedTargetsThisShot.length > 0) {
      const bankedOk = pottedTargetsThisShot.every((id) => tel.cushionHitBallIds.has(id));
      if (!bankedOk) {
        failPuzzle(
          '本关要求「一库翻袋」！目标球进袋前必须先碰撞库边反弹，直接进袋无效。',
          '❌ 未经库边反弹直接进袋，挑战失败！'
        );
        return;
      }
    }

    if (level.requireCueRailFirst && pottedTargetsThisShot.length > 0 && !tel.cueHitCushionBeforeContact) {
      failPuzzle(
        '本关要求「库边解球」！白球必须先碰撞库边反弹后再击打目标球。',
        '❌ 未先击库边直接击球，挑战失败！'
      );
      return;
    }

    if (
      level.requireComboFirstBallId !== undefined &&
      pottedTargetsThisShot.length > 0 &&
      tel.firstContactBallId !== level.requireComboFirstBallId
    ) {
      failPuzzle(
        `本关要求「传球绝杀」！白球必须先碰 ${level.requireComboFirstBallId} 号球，再由其撞进目标球。`,
        `❌ 未先碰 ${level.requireComboFirstBallId} 号球传球，挑战失败！`
      );
      return;
    }

    // Record Career stats for legal Puzzle pots (Masse / Jump / Bank / Total Pots)
    if (pottedTargetsThisShot.length > 0) {
      this.careerStats.totalPottedBalls += pottedTargetsThisShot.length;
      this.careerStats.bestSingleShot = Math.max(this.careerStats.bestSingleShot, pottedTargetsThisShot.length);
      if (this.lastStrikeMeta) {
        if (this.lastStrikeMeta.elevationDeg >= 20 && Math.abs(this.lastStrikeMeta.spinX) >= 0.25) {
          this.careerStats.massePots++;
        }
        if (
          this.lastStrikeMeta.elevationDeg >= 35 &&
          Math.abs(this.lastStrikeMeta.spinX) < 0.38 &&
          this.lastStrikeMeta.power >= 0.4
        ) {
          this.careerStats.jumpPots++;
        }
      }
      if (pottedTargetsThisShot.some((id) => tel.cushionHitBallIds.has(id))) {
        this.careerStats.bankPots++;
      }
    }

    const allTargetsCleared = level.targetIds.every((id) => {
      const b = this.physics.balls[id];
      return !b || b.pocketed;
    });

    if (allTargetsCleared) {
      const stars: 1 | 2 | 3 =
        this.puzzleShotsTaken <= level.parShots
          ? 3
          : this.puzzleShotsTaken <= level.parShots + 1 && this.puzzleShotsTaken < level.maxShots
            ? 2
            : this.puzzleShotsTaken <= level.parShots + 1
              ? 2
              : 1;
      this.puzzleResult = 'won';
      this.puzzleStarsEarned = stars;
      if (!this.isTestMode() && !this.isDailyChallenge && !this.isCustomPuzzle) {
        savePuzzleResult(level.id, stars, this.puzzleShotsTaken);
        this.life.recordPuzzle(null,level.id);
      }
      if (this.isCustomPuzzle && this.customPuzzleDef) {
        this.customPuzzleDef.verifiedClear = true;
        if (this.editorDraft && this.editorDraft.uid === this.customPuzzleDef.uid) {
          this.editorDraft.verifiedClear = true;
        }
        recordCustomPuzzleClear(this.customPuzzleDef.uid, stars, this.puzzleShotsTaken);
      }
      if (stars === 3 && !this.isCustomPuzzle) {
        this.careerStats.runOutCount++;
      }
      this.phase = 'game-over';
      this.rackWinner = 0;
      this.matchWinner = 0;
      this.winReason = `仅用 ${this.puzzleShotsTaken} 杆通关「${level.title}」（标准 ${level.parShots} 杆）· 获得 ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
      this.persistCurrentRackReplay(true);
      this.scene.triggerArenaReaction('win');
      this.triggerPlayerMood(0, 'win', 4.5);
      this.callbacks.onToast(
        this.isCustomPuzzle
          ? `🏆 玩家残局通关！${stars}★${this.customPuzzleFromEditor ? '（已认证作者实测可解！）' : ''}`
          : `🏆 过关成功！获得 ${stars} 星评价！`,
        'win'
      );
      if (this.isCustomPuzzle) {
        // Custom/shared puzzles never award coins (preserves tamper-resistant coin economy)
      } else if (this.isDailyChallenge && this.dailyChallengeDateKey) {
        if(this.life.recordPuzzle(this.dailyChallengeDateKey,level.id))this.callbacks.onToast('每日一题 · +30 XP','good')
        SecureWallet.claimDailyReward(this.dailyChallengeDateKey, stars)
          .then((res) => {
            if (res.delta > 0) {
              this.checkAndToastAchievements();
              const streakStr = res.dailyStreak > 1 ? ` · 连胜 ${res.dailyStreak} 天` : '';
              this.notifyCoinGain(
                res.delta,
                res.balance,
                `每日一题 ${stars}★ 通关${streakStr}`,
                Boolean(res.testMode),
                true
              );
            } else if (res.message) {
              this.callbacks.onToast(`📅 ${res.message}`, 'info');
            }
          })
          .catch(() => {});
      } else {
        SecureWallet.claimPuzzleReward(level.id, stars)
          .then((res) => {
            if (res.delta > 0) {
              this.notifyCoinGain(
                res.delta,
                res.balance,
                `残局第 ${level.id} 关 ${stars}★ 通关`,
                Boolean(res.testMode),
                true
              );
            }
          })
          .catch(() => {});
      }
      this.checkAndToastAchievements();
      this.emitHud();
      return;
    }
    if (pottedTargetsThisShot.length > 0) {
      this.checkAndToastAchievements();
    }

    if (this.puzzleShotsTaken >= level.maxShots) {
      this.puzzleResult = 'failed';
      this.puzzleStarsEarned = 0;
      this.phase = 'game-over';
      this.rackWinner = null;
      this.winReason = `已用完全部 ${level.maxShots} 杆，仍有目标球未入袋！`;
      this.sound.playFoulTone();
      this.scene.triggerArenaReaction('foul');
      this.triggerPlayerMood(0, 'shock', 2.4);
      this.callbacks.onToast('❌ 杆数耗尽，挑战失败！', 'foul');
      this.emitHud();
      return;
    }

    // Continue puzzle!
    const remShots = level.maxShots - this.puzzleShotsTaken;
    const hitTargets = potted.filter((id) => level.targetIds.includes(id)).length;
    if (hitTargets > 0) {
      this.scene.triggerArenaReaction('pot');
      this.triggerPlayerMood(0, 'happy', 2.0);
      this.callbacks.onToast(`漂亮进球！剩余 ${remShots} 杆`, 'good');
    } else {
      this.callbacks.onToast(`还剩 ${remShots} 杆，继续挑战！`, 'info');
    }
    this.phase = 'aiming';
    // Auto-aim toward nearest remaining target ball
    const cue = this.physics.getCueBall();
    let bestTarget: BallState | null = null;
    let bestDist = Infinity;
    for (const tid of level.targetIds) {
      const tb = this.physics.balls[tid];
      if (!tb || tb.pocketed || tb.pocketing) continue;
      const d = Math.hypot(tb.x - cue.x, tb.z - cue.z);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = tb;
      }
    }
    if (bestTarget) {
      this.scene.aimAngle = Math.atan2(bestTarget.z - cue.z, bestTarget.x - cue.x);
    }
    this.emitHud();
  }

  private cancelAISearch(): void {
    this.aiRequestId++;
    if (this.aiWatchdog !== undefined) {
      window.clearTimeout(this.aiWatchdog);
      this.aiWatchdog = undefined;
      this.aiWorker?.terminate();
      this.aiWorker = null;
    }
  }

  private ensureAIWorker(): Worker | null {
    if (this.aiWorker) return this.aiWorker;
    if (typeof Worker === 'undefined') return null;
    try {
      const worker = new Worker(new URL('./ai/aiWorker.ts', import.meta.url), { type: 'module' });
      // A preloaded worker can fail before its first request (e.g. a restricted WebView).
      worker.onerror = () => {
        worker.terminate();
        if (this.aiWorker === worker) this.aiWorker = null;
      };
      this.aiWorker = worker;
      return worker;
    } catch {
      return null;
    }
  }

  private applyAIDecision(decision: AIShotDecision): void {
    this.aiPendingDecision = decision;
    if (decision.declarePushOut) {
      this.rules.declarePushOut();
      this.lanClient?.send({ type: 'push-out-declare' });
      this.callbacks.onToast('🤖 AI 声明了 Push Out 推杆！', 'info');
    }
    if (decision.placeCue) {
      this.lanBallInHand = false;
      this.physics.placeCueBall(decision.placeCue.x, decision.placeCue.z);
      this.lanClient?.send({ type: 'bih-confirm', x: decision.placeCue.x, z: decision.placeCue.z });
    }
    this.aiStage = 'wait';
    this.aiTimer = Math.max(0.08, this.aiTimer);
    this.aiStartAngle = this.scene.aimAngle;
    this.aiTargetAngle = Math.atan2(decision.dirZ, decision.dirX);
    this.spinX = decision.spinX;
    this.spinY = decision.spinY;
    if (this.needsCallPocket()) {
      this.calledPocket = decision.targetPocket ?? 1;
      this.lanClient?.send({ type: 'call-pocket', pocketIndex: this.calledPocket });
    } else {
      this.calledPocket = null;
    }
    this.emitHud();
  }

  private currentAI(): BilliardsAI {
    if (!this.arenaModeActive && this.rules.mode !== 'lan') return this.ai;
    // Room bots have their own levels. Keep the solo setting unchanged.
    const bot = new BilliardsAI();
    bot.difficulty = this.playerAiDifficulty[this.rules.currentPlayer === 1 ? 1 : 0];
    return bot;
  }

  private beginAITurn(hasBallInHand: boolean, behindHeadString: boolean): void {
    const ai = this.currentAI();
    this.phase = 'ai-thinking';
    this.aiPendingDecision = null;
    this.aiStage = 'thinking';
    this.aiTimer = 0.42;
    this.cueLocked = false;
    this.scene.viewYawOffset = 0;
    this.cancelAISearch();
    const reqId = this.aiRequestId;
    const worker = this.ensureAIWorker();
    const finish = (decision?: AIShotDecision) => {
      if (reqId !== this.aiRequestId) return;
      this.aiRequestId++;
      window.clearTimeout(this.aiWatchdog);
      this.aiWatchdog = undefined;
      if (worker) {
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        if (!decision) {
          worker.terminate();
          this.aiWorker = null;
        }
      }
      if (this.phase !== 'ai-thinking' || this.inMenu || this.isReplaying) return;
      // Never run a physics search on the render thread, even in restricted WebViews.
      this.applyAIDecision(decision ?? ai.quickShot(this.physics, this.rules, hasBallInHand, behindHeadString));
    };
    this.emitHud();
    if (!worker) {
      finish();
      return;
    }
    worker.onmessage = (e: MessageEvent<AIWorkerResponse>) => {
      if (e.data?.requestId === reqId) finish(e.data.decision);
    };
    worker.onerror = worker.onmessageerror = () => finish();
    this.aiWatchdog = window.setTimeout(() => finish(), ai.difficulty === 'extreme' ? 1500 : 3500);
    try {
      worker.postMessage({
        callPocketMode: this.callPocketMode,
        requestId: reqId,surface:this.physics.surface,boost:this.physics.boost,
        mirror:this.physics.isMirrorPhysics(),precision:this.physics.precision,
        difficulty: ai.difficulty,
        hasBallInHand,
        behindHeadString,
        balls: this.physics.balls.map((b) => ({
          id: b.id,
          group: b.group,
          x: b.x,
          y: b.y,
          z: b.z,
          pocketed: b.pocketed,
          pocketing: b.pocketing,
          pocketIndex: b.pocketIndex,
        })),
        rulesState: {
          mode: this.rules.mode,
          ruleVariant: this.rules.ruleVariant,
          currentPlayer: this.rules.currentPlayer,
          playerGroups: [this.rules.playerGroups[0], this.rules.playerGroups[1]],
          isBreakShot: this.rules.isBreakShot,
          pushOutAvailable: this.rules.pushOutAvailable,
          pushOutActive: this.rules.pushOutActive,
          snookerTargetPhase: this.rules.snookerTargetPhase,
          snookerScores: [this.rules.snookerScores[0], this.rules.snookerScores[1]],
          snookerBreak: this.rules.snookerBreak,
          consecutiveFouls: [...this.rules.consecutiveFouls],
        },
      } satisfies AIWorkerRequest);
    } catch {
      finish();
    }
  }

  private updateAI(dt: number): void {
    if (this.votePending || this.phase !== 'ai-thinking' || this.inMenu || this.reconnectNotice || this.lanAway) return;
    if (this.aiStage === 'thinking' || !this.aiPendingDecision) {
      // Count down minimum natural pause while background Web Worker computes smoothly at 60fps!
      this.aiTimer = Math.max(0, this.aiTimer - dt);
      return;
    }

    this.aiTimer -= dt;
    if (this.aiStage === 'wait') {
      if (this.aiTimer <= 0) {
        this.aiStage = 'aim';
        this.aiTimer = 0.65;
      }
    } else if (this.aiStage === 'aim') {
      const t = 1 - Math.max(0, this.aiTimer) / 0.65;
      const eased = 1 - Math.pow(1 - t, 3);
      const diff = this.shortestAngleDiff(this.aiStartAngle, this.aiTargetAngle);
      this.scene.aimAngle = this.normalizeAngle(this.aiStartAngle + diff * eased);
      if (this.aiTimer <= 0) {
        this.aiStage = 'pull';
        this.aiTimer = 0.48;
      }
    } else if (this.aiStage === 'pull') {
      const t = 1 - Math.max(0, this.aiTimer) / 0.48;
      const pullPower = this.aiPendingDecision.power * Math.sin(t * Math.PI * 0.5);
      this.aiPullPower = pullPower;
      this.scene.setCuePullBack(pullPower);
      if (this.aiTimer <= 0) {
        // Hold AI strike while any spectator has the judge picker open OR a judge showcase pan is playing!
        if (this.isJudgeFreezeActive()) {
          this.aiTimer = 0.04;
          return;
        }
        const d = this.aiPendingDecision;
        this.aiPendingDecision = null;
        this.aiPullPower = 0;
        this.executeStrike(d.dirX, d.dirZ, d.power, d.spinX, d.spinY);
      }
    }
  }

  private pointAimAtNearestLegalBall(): void {
    const cue = this.physics.getCueBall();
    const legalIds = this.rules.getLegalTargetBallIds(this.rules.currentPlayer, this.physics.balls);
    let best: BallState | null = null;
    let bestDist = Infinity;
    for (const id of legalIds) {
      const b = this.physics.balls[id];
      if (!b || b.pocketed || b.pocketing) continue;
      const d = Math.hypot(b.x - cue.x, b.z - cue.z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    if (best) {
      this.scene.aimAngle = Math.atan2(best.z - cue.z, best.x - cue.x);
    }
  }

  private checkAimTargetIllegal(): boolean {
    if (this.rules.mode === 'practice' || this.rules.mode === 'puzzle' || this.rules.isBreakShot) return false;
    const pred = this.physics.predictAim(
      Math.cos(this.scene.aimAngle),
      Math.sin(this.scene.aimAngle),
      this.spinX,
      this.spinY,
      this.elevationDeg,
      this.power
    );
    if (pred.hitType !== 'ball' || pred.targetBallId === null) return false;
    const legalIds = this.rules.getLegalTargetBallIds(this.rules.currentPlayer, this.physics.balls);
    return !legalIds.includes(pred.targetBallId);
  }

  private loop = (timestamp: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    this.party.tick(performance.now());
    if(this.phase==='aiming'&&this.isHumanTurn()&&!document.hidden&&!this.isJudgeFreezeActive()&&document.getElementById('settings-modal')?.classList.contains('hidden'))
      this.aimSeconds+=Math.min(.25,Math.max(0,(timestamp-this.lastTimestamp)/1000));
    const dt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTimestamp) / 1000));
    this.scene.trackFrame(this.inMenu||document.hidden?0:timestamp-this.lastTimestamp);
    this.lastTimestamp = timestamp;

    const aiDt = this.spectateFastForward && this.arenaModeActive ? dt * 2.2 : dt;
    if (!this.intro&&!this.party.blocked&&(!this.party.active||!this.party.paused)) {
      this.updateKeyboard(dt);
      this.updateAI(aiDt);
    }
    this.updatePuzzleDemo(dt);

    // Tick timed avatar mood reactions (🤩 / 😱 / 🥳)
    for (let i = 0; i < 2; i++) {
      if (this.playerMoodTimers[i].timer > 0) {
        this.playerMoodTimers[i].timer = Math.max(0, this.playerMoodTimers[i].timer - dt);
        if (this.playerMoodTimers[i].timer === 0) {
          this.playerMoodTimers[i].mood = 'base';
        }
      }
    }

    if (this.isReplaying && this.replayTimeline) {
      if (!this.replayPaused && !this.replayFinished) {
        const nextT = this.replayTime + dt * this.replaySpeed;
        // Trigger timed replay sound effects cleanly while playing forward
        const evs = this.replayTimeline.audioEvents;
        while (this.replayNextAudioIdx < evs.length && evs[this.replayNextAudioIdx].timeSec <= nextT) {
          const ev = evs[this.replayNextAudioIdx++];
          if (ev.kind === 'strike') {
            this.sound.playCueStrike(ev.intensity);
          } else if (ev.kind === 'ball') {
            this.sound.playBallClack(ev.intensity);
          } else if (ev.kind === 'cushion') {
            this.sound.playCushionHit(ev.intensity, Boolean(ev.isJaw));
          } else if (ev.kind === 'pocket') {
            this.sound.playPocketDrop(false);
          }
        }
        if (nextT >= this.replayTimeline.totalDuration) {
          this.replayTime = this.replayTimeline.totalDuration;
          this.replayFinished = true;
          this.replayPaused = true;
          this.emitHud();
        } else {
          this.replayTime = nextT;
        }
      }

      this.replaySample = applyBakedTimelineToBalls(
        this.replayTimeline,
        this.replayTime,
        this.physics.balls
      );
      if (this.replaySample.activeShot) {
        this.scene.aimAngle = this.replaySample.cueAimAngle;
      }
      this.callbacks.onReplayTick?.(
        this.replayTime,
        this.replayTimeline.totalDuration,
        this.replaySample.activeShot?.shotIndex ?? 0,
        this.replayTimeline.shots.length,
        this.replaySample.activeShot?.shooterName ?? ''
      );
    } else if (this.phase === 'shooting') {
      let simDt = this.spectateFastForward && this.arenaModeActive ? dt * 2.2 : dt;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer -= dt;
        simDt = dt * 0.30;
        if (this.slowMoTimer <= 0) {
          this.slowMoTimer = 0;
          this.slowMoFocus = null;
          this.slowMoLabel = null;
          this.emitHud();
        }
      }
      this.rackMotionSeconds+=simDt;
      this.physics.step(simDt);
      if (!this.physics.isMoving()) {
        this.slowMoTimer = 0;
        this.slowMoFocus = null;
        this.slowMoLabel = null;
        this.handleShotFinished();
      }
    } else if (!this.inMenu) {
      // Smoothly wind down any residual vertical sidespin (wy) on stationary balls so they never freeze abruptly!
      this.physics.stepIdleSpinDecay(dt);
    }

    // Smoothly interpolate opponent's live cue aim angle during their LAN turn
    if (this.phase === 'remote-turn') {
      const diff = this.shortestAngleDiff(this.scene.aimAngle, this.remoteTargetAngle);
      this.scene.aimAngle = this.normalizeAngle(this.scene.aimAngle + diff * Math.min(1, dt * 14));
    }

    // Apply First-Person Free-Roam walking (keyboard + mobile virtual joystick) & broadcast spectator 😃 pose!
    if (!this.inMenu && this.scene.cameraMode === 'freeroam') {
      const isSpec = this.lanSeat === 'spectator';
      let fwd = this.joyForward;
      let right = this.joyRight;
      let vert = this.joyVertical;
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) fwd += 1;
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) fwd -= 1;
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) right += 1;
      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) right -= 1;
      if (this.keysHeld.has('KeyE')) vert += 1;
      if (this.keysHeld.has('KeyQ')) vert -= 1;
      if (Math.abs(fwd) > 0.01 || Math.abs(right) > 0.01 || Math.abs(vert) > 0.01) {
        const mag = Math.hypot(fwd, right);
        if (mag > 1) {
          fwd /= mag;
          right /= mag;
        }
        this.scene.moveFreeRoam(fwd, right, vert, dt, isSpec);
      }
      if (this.rules.mode === 'lan') {
        this.broadcastSpectatorPose(false);
      }
    }

    // During Replay, freeze under-table ball transits & conveyors immediately when paused/finished,
    // and match replaySpeed smoothly during slow-motion playback!
    const ballSyncDt = this.isReplaying
      ? this.replayPaused || this.replayFinished
        ? 0
        : dt * this.replaySpeed
      : dt;
    const cinematic=this.sampleClip(timestamp);
    const visualPhysics=cinematic&&this.clip?this.clip.sim:this.physics;
    this.scene.syncBalls(visualPhysics.balls, ballSyncDt);
    this.updatePlayerSmileyAvatars();

    const visualSample=cinematic??this.replaySample;
    const replayCueActive = Boolean((cinematic||this.isReplaying) && visualSample?.showCue);
    const demoCueActive =
      this.isPuzzleDemo && (this.puzzleDemoStage === 'aim' || this.puzzleDemoStage === 'pull');
    const showCue =
      !this.inMenu &&
      !this.practiceEditMode &&
      !this.puzzleEditorActive &&
      (replayCueActive ||
        demoCueActive ||
        (!this.isReplaying &&
          (this.phase === 'aiming' ||
            this.phase === 'remote-turn' ||
            (this.phase === 'ai-thinking' && this.aiStage !== 'thinking' && this.aiStage !== 'wait'))));
    const showAim =
      !this.inMenu &&
      !this.isReplaying &&
      !this.practiceEditMode &&
      !this.puzzleEditorActive &&
      (demoCueActive || (this.phase === 'aiming' && this.isHumanTurn()));
    const isIllegal = showAim ? this.checkAimTargetIllegal() : false;
    // Spectator in 'follow' mode sees the active shooter's behind-cue angle cleanly (not forced sideways)
    const spectatorFollowing =
      this.lanSeat === 'spectator' && this.spectatorViewMode === 'follow';
    const showPocketCall =
      (showAim && this.needsCallPocket()) ||
      Boolean(replayCueActive && visualSample?.calledPocket !== null);

    if (replayCueActive && visualSample) {
      this.scene.setCuePullBack(visualSample.cuePower);
    }

    this.scene.updateVisuals(dt, visualPhysics, {
      showCue,
      showAim,
      spinX: replayCueActive && visualSample ? visualSample.cueSpinX : this.spinX,
      spinY: replayCueActive && visualSample ? visualSample.cueSpinY : this.spinY,
      elevationDeg:
        replayCueActive && visualSample
          ? visualSample.cueElevationDeg
          : this.phase === 'ai-thinking' && !this.isPuzzleDemo
            ? 5
            : this.elevationDeg,
      power: replayCueActive && visualSample ? visualSample.cuePower : this.power,
      lastShotPower: this.lastShotPower,
      isIllegalTarget: isIllegal,
      ballInHand: !this.inMenu && !this.isReplaying && this.phase === 'ball-in-hand',
      behindHeadString: this.behindHeadString,
      inSnookerD: this.inSnookerD,
      placementValid: this.placementValid,
      ballsMoving: !this.inMenu && ((this.isReplaying && !replayCueActive) || this.phase === 'shooting'),
      slowMoFocus: this.inMenu || this.isReplaying ? null : this.slowMoFocus,
      menuShowcase: this.inMenu,
      remoteSpectate: !this.inMenu && !this.isReplaying && this.phase === 'remote-turn' && !spectatorFollowing,
      showPocketCall,
      calledPocket:
        replayCueActive && visualSample
          ? visualSample.calledPocket
          : this.isReplaying
            ? null
            : this.calledPocket,
      replayBottomClearance: this.isReplaying && !this.replayBarCollapsed,
    });

    // Live 3D Practice Position Coach green zone calculation!
    if (
      !this.inMenu &&
      !this.isReplaying &&
      this.rules.mode === 'practice' &&
      this.positionCoachEnabled &&
      !this.practiceEditMode &&
      this.phase === 'aiming'
    ) {
      const pred = this.scene.lastAimPrediction;
      const aimedId = pred?.hitType === 'ball' ? pred.targetBallId : null;
      const zone = computePositionCoachZone(
        this.physics.balls,
        this.physics.pockets,
        aimedId,
        this.rules.ruleVariant
      );
      const prevLabel = this.activeCoachZone?.label ?? null;
      const prevIn = this.coachZonePredictedInside;
      this.activeCoachZone = zone;
      let predictedInside = false;
      if (zone && pred?.estimatedCueStopPoint) {
        predictedInside =
          Math.hypot(pred.estimatedCueStopPoint.x - zone.x, pred.estimatedCueStopPoint.z - zone.z) <=
          zone.radius;
      }
      this.coachZonePredictedInside = predictedInside;
      this.scene.setPositionCoachZone(zone, predictedInside);
      if ((zone?.label ?? null) !== prevLabel || predictedInside !== prevIn) {
        this.emitHud();
      }
    } else if (this.phase !== 'shooting') {
      if (this.activeCoachZone !== null) {
        this.activeCoachZone = null;
        this.coachZonePredictedInside = false;
      }
      this.scene.setPositionCoachZone(null);
    }

    // Tick spectator judge highlight, active judge picker/showcase freeze countdown & director close-up badge visibility
    if (this.isJudgeFreezeActive() && !this.inMenu) {
      let pickerExpired = false;
      let localPickerExpired = false;
      const localCid = this.getLocalJudgeClientId();
      if (this.judgeShowcaseTimer > 0) {
        this.judgeShowcaseTimer = Math.max(0, this.judgeShowcaseTimer - dt);
        if (this.judgeShowcaseTimer === 0) {
          this.judgeShowcaseText = null;
        }
      }
      if (this.activeJudgePickers.size > 0) {
        for (const [cid, entry] of this.activeJudgePickers) {
          entry.remainingSec = Math.max(0, entry.remainingSec - dt);
          if (entry.remainingSec === 0) {
            this.activeJudgePickers.delete(cid);
            pickerExpired = true;
            if (cid === localCid) localPickerExpired = true;
          }
        }
      }
      if (localPickerExpired) {
        this.callbacks.onToast('⏱️ 举牌选分已超时，已恢复选手出杆', 'info');
        if (this.rules.mode === 'lan' && this.lanClient) {
          this.lanClient.send({
            type: 'spectator-judge-intent',
            clientId: localCid,
            name: this.playerNickname || '观战者',
            open: false,
          });
        }
      }
      const remSec = this.getJudgeFreezeRemainingSec();
      const tenths = Math.ceil(remSec * 10);
      if (!this.isJudgeFreezeActive()) {
        this.judgeShowcaseText = null;
        this.lastJudgeFreezeTenths = -1;
        if (this.isLocalActiveShooter()) {
          this.callbacks.onToast('✅ 举牌完毕，现在可以出杆！', 'good');
        }
        this.emitHud();
      } else if (pickerExpired || (tenths !== this.lastJudgeFreezeTenths && tenths % 2 === 0)) {
        this.lastJudgeFreezeTenths = tenths;
        this.emitHud();
      }
    }
    if (this.spectatorJudgeHotTimer > 0) {
      this.spectatorJudgeHotTimer = Math.max(0, this.spectatorJudgeHotTimer - dt);
      if (this.spectatorJudgeHotTimer === 0) this.emitHud();
    }
    const closeUpNow = Boolean(this.scene.directorCloseUp);
    if (closeUpNow !== this.lastCloseUpVisible) {
      this.lastCloseUpVisible = closeUpNow;
      this.emitHud();
    }

    this.updateIntro(timestamp);
    this.clipCamera(timestamp);
    this.scene.render();
    const result=!cinematic && !this.inMenu && !this.isReplaying && this.phase==='game-over' &&
      this.matchWinner!==null && this.rules.mode!=='puzzle' && this.rules.mode!=='practice';
    if(result && this.resultKey!==this.currentMatchId){
      this.resultKey=this.currentMatchId;
      this.resultStarted=timestamp;
      hapticImpact('finish');
    }
    const elapsed=(timestamp-this.resultStarted)/1000;
    const playing=result && this.resultStarted>0 && elapsed>=0 && elapsed<3.5;
    if(this.resultStarted){
      document.body.classList.toggle('match-finale',playing);
      if(!playing)this.resultStarted=0;
    }
    if(this.intro && (this.intro.start===null || timestamp-this.intro.start<4000)){
      const seconds=this.intro.start===null ? 0 : (timestamp-this.intro.start)/1000;
      this.scene.matchStage.render(this.scene.renderer,this.playerAvatars,null,seconds,this.scene.detailLevel>0);
    }else if(playing){
      this.scene.matchStage.render(this.scene.renderer,this.playerAvatars,this.matchWinner,elapsed,this.scene.detailLevel>0);
    }
  };

  /**
   * Keeps every participating player represented as a floating 3D 😃 smiley avatar:
   * - Aiming / shooting: poised right above the cue stick where a real billiards player puts their head
   * - Free-Roam: glides naturally from above the cue stick (or lounge chair) to their live walking pose
   * - Waiting: seated comfortably at their lounge chair facing the pool table
   */
  private updatePlayerSmileyAvatars(): void {
    if (this.inMenu) return;
    const cue = this.physics.getCueBall();
    const playerIndices: Array<0 | 1> =
      this.rules.mode === 'practice' || this.rules.mode === 'puzzle' ? [0] : [0, 1];

    // Compute live action focus point on the table for seated / standing players to watch
    let focusX = cue.x;
    let focusZ = cue.z;
    if (this.phase === 'shooting') {
      let sx = 0;
      let sz = 0;
      let sw = 0;
      for (const b of this.physics.balls) {
        if (b.pocketed) continue;
        const spd = Math.hypot(b.vx, b.vz);
        if (spd > 0.06) {
          sx += b.x * spd;
          sz += b.z * spd;
          sw += spd;
        }
      }
      if (sw > 0.01) {
        focusX = sx / sw;
        focusZ = sz / sw;
      }
    }

    for (const pIdx of playerIndices) {
      const avatarId = pIdx === 0 ? '__player_0__' : '__player_1__';
      const role = pIdx === 0 ? 'player0' : 'player1';
      const name = this.rules.getPlayerName(pIdx);

      const isLocal =
        this.rules.mode === 'practice' || this.rules.mode === 'puzzle'
          ? pIdx === 0
          : this.rules.mode === 'ai'
            ? pIdx === 0
            : this.rules.mode === 'pvp'
              ? pIdx === this.rules.currentPlayer
              : pIdx === this.localPlayerIndex;

      const remoteFree =
        !isLocal && this.rules.mode === 'lan' ? this.remotePlayerFreePoses.get(pIdx) : undefined;

      const baseEmoji = this.playerAvatars[pIdx];
      const haloColor = this.playerHalos[pIdx];
      const mood = this.getEffectivePlayerMood(pIdx);

      if (isLocal && this.scene.cameraMode === 'freeroam') {
        // Local player is currently walking in first-person: keep avatar synced to freePos so returning to cue glides naturally!
        this.scene.upsertSmileyAvatar({
          clientId: avatarId,
          name,
          role,
          x: this.scene.freePos.x,
          y: this.scene.freePos.y,
          z: this.scene.freePos.z,
          yaw: this.scene.freeYaw,
          pitch: this.scene.freePitch,
          active: true,
          baseEmoji,
          haloColor,
          mood,
          bobAmp: 0.02,
          isLocalPlayer: true,
          hideLocally: true,
        });
      } else if (remoteFree && remoteFree.freeroam) {
        // Remote LAN player is walking in first-person free-roam: glide smoothly to their live roaming pose!
        this.scene.upsertSmileyAvatar({
          clientId: avatarId,
          name,
          role,
          x: remoteFree.x,
          y: remoteFree.y,
          z: remoteFree.z,
          yaw: remoteFree.yaw,
          pitch: remoteFree.pitch,
          active: true,
          baseEmoji,
          haloColor,
          mood,
          bobAmp: 0.02,
          isLocalPlayer: false,
          hideLocally: false,
        });
      } else if (pIdx === this.rules.currentPlayer) {
        // Active shooter!
        if (this.phase === 'ball-in-hand') {
          const sx = Math.max(-2.1, Math.min(2.1, cue.x - 0.58));
          const sz = cue.z >= 0 ? Math.min(1.38, cue.z + 0.62) : Math.max(-1.38, cue.z - 0.62);
          const yaw = Math.atan2(cue.z - sz, cue.x - sx);
          this.scene.upsertSmileyAvatar({
            clientId: avatarId,
            name,
            role,
            x: sx,
            y: 0.64,
            z: sz,
            yaw,
            pitch: -0.52,
            active: true,
            baseEmoji,
            haloColor,
            mood,
            bobAmp: 0.014,
            isLocalPlayer: isLocal,
            hideLocally: false,
          });
        } else {
          const standingUp = this.phase === 'shooting' || this.phase === 'game-over';
          const elev = this.phase === 'ai-thinking' ? 5 : this.elevationDeg;
          const pose = this.scene.computeCueShooterPose(
            cue.x,
            cue.z,
            this.scene.aimAngle,
            elev,
            standingUp
          );
          // When standing up during shot follow-through, gently turn face toward moving balls!
          const yaw = standingUp ? Math.atan2(focusZ - pose.z, focusX - pose.x) : pose.yaw;
          this.scene.upsertSmileyAvatar({
            clientId: avatarId,
            name,
            role,
            x: pose.x,
            y: pose.y,
            z: pose.z,
            yaw,
            pitch: pose.pitch,
            active: true,
            baseEmoji,
            haloColor,
            mood,
            bobAmp: standingUp ? 0.015 : 0.006,
            isLocalPlayer: isLocal,
            hideLocally: false,
          });
        }
      } else {
        // Waiting player: comfortably seated at their lounge chair watching the table!
        const loungePose = this.scene.getPlayerLoungePose(pIdx, focusX, focusZ);
        this.scene.upsertSmileyAvatar({
          clientId: avatarId,
          name,
          role,
          x: loungePose.x,
          y: loungePose.y,
          z: loungePose.z,
          yaw: loungePose.yaw,
          pitch: loungePose.pitch,
          active: true,
          baseEmoji,
          haloColor,
          mood,
          bobAmp: 0.014,
          isLocalPlayer: isLocal,
          hideLocally: false,
        });
      }
    }

    // Keep local spectator's 3D avatar continuously synced to their live free-roam pose
    // so raising a judge card while roaming NEVER snaps them back to ringside and keeps following them!
    if (this.lanSeat === 'spectator' && this.scene.cameraMode === 'freeroam') {
      const localSpecId = this.lanClient?.clientId || '__local_judge__';
      this.scene.upsertSmileyAvatar({
        clientId: localSpecId,
        name: this.playerNickname || '观战者',
        role: 'spectator',
        x: this.scene.freePos.x,
        y: this.scene.freePos.y,
        z: this.scene.freePos.z,
        yaw: this.scene.freeYaw,
        pitch: this.scene.freePitch,
        active: true,
        baseEmoji: this.avatarEmoji,
        haloColor: this.avatarHalo,
        mood: 'base',
        bobAmp: 0.02,
        isLocalPlayer: true,
        hideLocally: false,
      });
    }
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.inMenu || this.intro || this.votePending || document.querySelector('#settings-modal:not(.hidden)')) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    this.keysHeld.add(e.code);

    if (this.isReplaying) {
      if (e.code === 'Space') {
        e.preventDefault();
        this.toggleReplayPause();
        return;
      }
      if (e.code === 'ArrowLeft' && this.scene.cameraMode !== 'freeroam') {
        e.preventDefault();
        this.nudgeReplay(-3);
        return;
      }
      if (e.code === 'ArrowRight' && this.scene.cameraMode !== 'freeroam') {
        e.preventDefault();
        this.nudgeReplay(3);
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        this.exitInstantReplay();
        return;
      }
    }

    if (e.code === 'KeyC' || e.code === 'Tab') {
      e.preventDefault();
      this.toggleCameraMode();
    } else if (e.code === 'KeyU' && this.rules.mode === 'practice') {
      e.preventDefault();
      this.undoPracticeShot();
    } else if (e.code === 'KeyF') {
      this.toggleFreeRoam();
    } else if (e.code === 'KeyR') {
      this.resetCameraView();
    } else if (e.code === 'KeyL') {
      this.togglePowerLock();
    } else if (e.code === 'KeyV' && !this.isReplaying && this.isHumanTurn() && this.phase === 'aiming') {
      this.toggleCueLock();
    } else if (e.code === 'KeyX' && !this.isReplaying && this.isHumanTurn() && this.phase === 'aiming') {
      this.applyChalk();
    } else if (e.code === 'KeyQ' && this.scene.cameraMode !== 'freeroam' && this.isHumanTurn() && this.phase === 'aiming') {
      this.setElevation(this.elevationDeg - 5);
    } else if (e.code === 'KeyE' && this.scene.cameraMode !== 'freeroam' && this.isHumanTurn() && this.phase === 'aiming') {
      this.setElevation(this.elevationDeg + 5);
    } else if (e.code === 'Enter') {
      if (this.phase === 'ball-in-hand') {
        this.confirmBallInHand();
      } else if (this.phase === 'aiming' && (this.powerLockMode || this.judgeHeldPower) && this.power >= 0.04) {
        this.fireLockedShot();
      }
    } else if (
      e.code === 'Escape' &&
      (this.spaceCharging || ((this.powerLockMode || this.judgeHeldPower) && this.power > 0))
    ) {
      this.spaceCharging = false;
      this.judgeHeldPower = false;
      this.setChargingPower(0);
    } else if (e.code === 'Space' && this.isHumanTurn() && this.phase === 'aiming') {
      e.preventDefault();
      if ((this.powerLockMode || this.judgeHeldPower) && this.power >= 0.04) {
        this.fireLockedShot();
        return;
      }
      if (!this.spaceCharging) {
        this.spaceCharging = true;
        this.spaceChargeDir = 1;
        this.power = 0.05;
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && this.spaceCharging) {
      e.preventDefault();
      this.spaceCharging = false;
      this.releaseShot();
    }
  };

  private updateKeyboard(dt: number): void {
    if (this.scene.cameraMode === 'freeroam') return;
    if (this.isHumanTurn() && this.phase === 'aiming') {
      const fine = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
      const rotSpeed = fine ? 0.22 : 1.05;
      if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) {
        this.adjustAimAngle(-rotSpeed * dt);
      }
      if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) {
        this.adjustAimAngle(rotSpeed * dt);
      }
      if (this.keysHeld.has('ArrowUp') || this.keysHeld.has('KeyW')) {
        this.adjustCameraElevation(0.9 * dt);
      }
      if (this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS')) {
        this.adjustCameraElevation(-0.9 * dt);
      }

      if (this.spaceCharging) {
        let next = this.power + this.spaceChargeDir * 0.85 * dt;
        if (next >= 1) {
          next = 1;
          this.spaceChargeDir = -1;
        } else if (next <= 0.05) {
          next = 0.05;
          this.spaceChargeDir = 1;
        }
        this.setChargingPower(next);
      }
    }
  }

  private normalizeAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  private shortestAngleDiff(from: number, to: number): number {
    return this.normalizeAngle(to - from);
  }

  public getHudSnapshot(): HudSnapshot {
    const balls = this.physics.balls;
    const remainingSolids = balls
      .filter((b) => b.id >= 1 && b.id <= 7 && !b.pocketed && !b.pocketing)
      .map((b) => b.id);
    const remainingStripes = balls
      .filter((b) => b.id >= 9 && b.id <= 15 && !b.pocketed && !b.pocketing)
      .map((b) => b.id);
    const remainingNineBalls = balls
      .filter((b) => b.id >= 1 && b.id <= 9 && !b.pocketed && !b.pocketing)
      .map((b) => b.id);
    const lowestBallId = this.rules.getLowestBallId(balls);
    const eightAlive = Boolean(balls[8] && !balls[8].pocketed && !balls[8].pocketing);

    return {
      inMenu: this.inMenu || this.lanAway,
      ruleVariant: this.rules.ruleVariant,
      mode: this.rules.mode,
      difficulty: this.ai.difficulty,
      phase: this.phase,
      currentPlayer: this.rules.currentPlayer,
      localPlayerIndex: this.localPlayerIndex,
      isSpectator: this.lanSeat === 'spectator',
      spectatorViewMode: this.spectatorViewMode,
      playerNames: [this.rules.getPlayerName(0), this.rules.getPlayerName(1)],
      playerGroups: [this.rules.playerGroups[0], this.rules.playerGroups[1]],
      remainingSolids,
      remainingStripes,
      remainingNineBalls,
      lowestBallId,
      consecutiveFouls: [this.rules.consecutiveFouls[0], this.rules.consecutiveFouls[1]],
      pushOutAvailable: this.rules.pushOutAvailable,
      pushOutActive: this.rules.pushOutActive,
      awaitingPushOutDecision: this.rules.awaitingPushOutDecision,
      pushOutShooter: this.rules.pushOutShooter,
      eightAlive,
      streaks: [this.rules.streaks[0], this.rules.streaks[1]],
      isBreakShot: this.rules.isBreakShot,
      cameraMode: this.scene.cameraMode,
      aimGuideMode: this.aimGuideMode,
      feltTheme: this.feltTheme,
      cueSkin: this.cueSkin,
      arenaTheme: this.arenaTheme,
      refereeStyle: this.refereeStyle,
      graphicsQuality: this.graphicsQuality,
      careerStats: { ...this.careerStats, unlockedAchievements: [...this.careerStats.unlockedAchievements] },
      unlockedAchievementCount: this.careerStats.unlockedAchievements.length,
      totalAchievementCount: ACHIEVEMENTS.length,
      avatarEmoji: this.avatarEmoji,
      avatarHalo: this.avatarHalo,
      matchFormat: this.matchFormat,
      matchScores: [this.matchScores[0], this.matchScores[1]],
      rackNumber: this.rackNumber,
      rackWinner: this.rackWinner,
      matchWinner: this.matchWinner,
      reconnectNotice: this.reconnectNotice,
      callPocketMode: this.callPocketMode,
      calledPocket: this.calledPocket,
      needsCallPocket: this.needsCallPocket(),
      canReplay:
        this.currentRackShots.length > 0 &&
        !this.inMenu &&
        !this.isReplaying &&
        this.phase !== 'shooting' &&
        this.phase !== 'ai-thinking',
      isReplaying: this.isReplaying,
      replayPaused: this.replayPaused,
      replaySpeed: this.replaySpeed,
      replayFinished: this.replayFinished,
      replayShooterName: this.replaySample?.activeShot?.shooterName ?? null,
      replayTime: this.replayTime,
      replayDuration: this.replayTimeline?.totalDuration ?? 0,
      replayShotIndex: this.replaySample?.activeShot?.shotIndex ?? 0,
      replayShotCount: this.replayTimeline?.shots.length ?? 0,
      replayTitle: this.replayTimeline
        ? `${this.replayTimeline.record.playerNames[0]} vs ${this.replayTimeline.record.playerNames[1]} · 第 ${this.replayTimeline.record.rackNumber} 局`
        : null,
      replayPots: this.replayTimeline?.pots ?? [],
      replayShots: this.replayTimeline?.shots ?? [],
      savedReplayCount: loadReplayHistory().length,
      muted: this.sound.muted,
      bgmTrack: this.sound.bgm.track,
      bgmVolume: this.sound.bgm.volume,
      openingApplause: this.sound.openingApplause,
      judgeSounds: this.sound.judgeSounds,
      spinX: this.spinX,
      spinY: this.spinY,
      elevationDeg: this.elevationDeg,
      power: this.power,
      lastShotPower: this.lastShotPower,
      powerLockMode: this.powerLockMode,
      cueLocked: this.cueLocked,
      placementValid: this.placementValid,
      behindHeadString: this.behindHeadString,
      inSnookerD: this.inSnookerD,
      snookerScores: [this.rules.snookerScores[0], this.rules.snookerScores[1]],
      snookerBreak: this.rules.snookerBreak,
      snookerTargetPhase: this.rules.snookerTargetPhase,
      snookerRedsRemaining: this.rules.getSnookerRedsRemaining(balls),
      snookerRemainingPoints: this.rules.getSnookerRemainingPoints(balls),
      snookerTargetLabel: this.rules.getSnookerTargetLabel(balls),
      snookerColorsAlive: SNOOKER.COLOR_IDS.filter((id) => {
        const b = balls[id];
        return Boolean(b && !b.pocketed && !b.pocketing);
      }),
      slowMoLabel: this.slowMoLabel,
      winner: this.rules.mode === 'puzzle' ? (this.puzzleResult === 'won' ? 0 : null) : this.rules.winner,
      winReason: this.winReason,
      activePuzzle: this.activePuzzle,
      puzzleShotsTaken: this.puzzleShotsTaken,
      puzzleRemainingTargetIds: this.activePuzzle
        ? this.activePuzzle.targetIds.filter((id) => {
            const b = balls[id];
            return Boolean(b && !b.pocketed && !b.pocketing);
          })
        : [],
      puzzleResult: this.puzzleResult,
      puzzleStarsEarned: this.puzzleStarsEarned,
      puzzleTotalStars: getTotalPuzzleStars(),
      puzzleMaxStars: PUZZLE_LEVELS.length * 3,
      isPuzzleDemo: this.isPuzzleDemo,
      puzzleDemoStage: this.puzzleDemoStage,
      puzzleDemoSummary: this.puzzleDemoShot
        ? `${this.puzzleDemoQueue.length > 1 ? `第 ${this.puzzleDemoIndex + 1}/${this.puzzleDemoQueue.length} 杆 · ` : ''}${this.puzzleDemoShot.label || '标准解球'} · ${this.formatDemoParamsText(this.puzzleDemoShot)}`
        : null,
      walletBalance: this.walletSummary.balance,
      walletSummary: this.walletSummary,
      testModeActive: SecureWallet.isTestMode(),
      equipment: this.equipment,
      lastMatchCoinReward: this.lastMatchCoinReward,
      isDailyChallenge: this.isDailyChallenge,
      dailyChallengeDateKey: this.dailyChallengeDateKey,
      dailyChallengeTitle: getDailyChallenge(getLocalDateKey()).level.title,
      dailyChallengeTheme: getDailyChallenge(getLocalDateKey()).themeLabel,
      dailyClearedTodayStars: this.walletSummary.claimedDailyStars[getLocalDateKey()] ?? 0,
      puzzleEditorActive: this.puzzleEditorActive,
      puzzleEditorDraft: this.editorDraft
        ? {
            ...this.editorDraft,
            rules: { ...this.editorDraft.rules },
            balls: this.editorDraft.balls.map((b) => ({ ...b })),
          }
        : null,
      isCustomPuzzle: this.isCustomPuzzle,
      customPuzzleDef: this.customPuzzleDef,
      customPuzzleFromEditor: this.customPuzzleFromEditor,
      practiceCanUndo: this.rules.mode === 'practice' && this.practiceUndoStack.length > 0,
      practiceEditMode: this.practiceEditMode,
      practiceSelectedBallId: this.practiceSelectedBallId,
      positionCoachEnabled: this.positionCoachEnabled,
      positionCoachLabel: this.activeCoachZone?.label ?? null,
      positionCoachInZone: this.coachZonePredictedInside,
      practiceFromReplay: this.practiceFromReplay,
      judgeAverageText: (() => {
        const now = Date.now();
        const active = this.recentJudgeScores.filter((j) => now - j.ts < 8500);
        if (active.length === 0) return null;
        const avg = active.reduce((s, j) => s + j.score, 0) / active.length;
        return `🧑‍⚖️ 观众席均分 ${avg.toFixed(1)} 分（${active.length} 人举牌）`;
      })(),
      directorCloseUpLabel: this.scene.directorCloseUp?.label ?? null,
      spectatorJudgeHot: this.spectatorJudgeHotTimer > 0,
      judgeLimitPerMatch: this.judgeLimitPerMatch,
      localJudgesRemaining: this.getJudgeAvailability().remaining,
      canJudgeNow: this.getJudgeAvailability().canJudge,
      judgeBlockedReason: this.getJudgeAvailability().reason,
      judgeFreezeActive: this.isJudgeFreezeActive(),
      judgeFreezeRemainingSec: Math.ceil(this.getJudgeFreezeRemainingSec() * 10) / 10,
      judgeFreezeText: this.getJudgeFreezeText(),
      judgeHeldPower: this.judgeHeldPower,
      localJudgePickerOpen: this.isLocalJudgePickerOpen(),
      arenaModeActive: this.arenaModeActive,
      spectateFastForward: this.spectateFastForward,
      isAiVsAiMatch: this.arenaModeActive && this.playerIsAI[0] && this.playerIsAI[1],
    };
  }

  private emitHud(): void {
    const snap = this.getHudSnapshot();
    this.callbacks.onHudUpdate(snap);

    // Sync live 3D Arena LED Scoreboards on the far hall walls!
    const fmtGroup = (g: PlayerGroup) =>
      g === 'solid' ? '全色 1-7' : g === 'stripe' ? '花色 9-15' : '开放球局';
    const remFor = (g: PlayerGroup) => {
      if (g === 'solid') return snap.remainingSolids.length;
      if (g === 'stripe') return snap.remainingStripes.length;
      return Math.max(snap.remainingSolids.length, snap.remainingStripes.length);
    };
    const statusText = snap.inMenu
      ? 'WORLD TOURNAMENT ARENA'
      : snap.phase === 'game-over' && snap.winner !== null
        ? `🏆 ${snap.playerNames[snap.winner]} 获胜！`
        : snap.isBreakShot
          ? `${snap.playerNames[snap.currentPlayer]} · 开球`
          : `轮到 ${snap.playerNames[snap.currentPlayer]}`;

    const modeText =
      snap.ruleVariant === 'snooker'
        ? 'PRO BILLIARDS · WORLD SNOOKER'
        : snap.mode === 'lan'
          ? 'PRO BILLIARDS · LAN MATCH'
          : snap.mode === 'pvp'
            ? 'PRO BILLIARDS · 2P MATCH'
            : snap.mode === 'practice'
              ? 'PRO BILLIARDS · PRACTICE'
              : snap.ruleVariant === '9ball'
                ? 'PRO BILLIARDS · 9-BALL'
                : 'PRO BILLIARDS · 8-BALL';

    const practiceRem =
      snap.ruleVariant === 'snooker'
        ? snap.snookerScores[0]
        : snap.remainingSolids.length + snap.remainingStripes.length + (snap.eightAlive ? 1 : 0);

    this.scene.updateArenaScoreboard({
      p0Name: snap.playerNames[0],
      p1Name: snap.playerNames[1],
      p0GroupLabel:
        snap.ruleVariant === 'snooker'
          ? `得分 ${snap.snookerScores[0]}`
          : fmtGroup(snap.playerGroups[0]),
      p1GroupLabel:
        snap.ruleVariant === 'snooker'
          ? `得分 ${snap.snookerScores[1]}`
          : fmtGroup(snap.playerGroups[1]),
      p0Remaining:
        snap.ruleVariant === 'snooker'
          ? snap.snookerScores[0]
          : snap.mode === 'practice'
            ? practiceRem
            : remFor(snap.playerGroups[0]),
      p1Remaining: snap.ruleVariant === 'snooker' ? snap.snookerScores[1] : remFor(snap.playerGroups[1]),
      statusText,
      modeText,
      activePlayer: snap.currentPlayer,
      isPractice: snap.mode === 'practice',
      matchFormat: snap.matchFormat,
      matchScores: snap.matchScores,
      rackNumber: snap.rackNumber,
    });
  }
}
