import { MatchConsent, canAsk, type Invite, type Request, type Table, type Result, type Notice } from './game/net/MatchConsent';
import { comfort, saveComfort } from './game/Comfort';
import './styles.css';
import './honors.css';
import { Fans } from './game/ui/Fans';
import { Results } from './game/ui/Results';
let results:Results|undefined;
let fans:Fans|undefined;
import {PartyUI} from './game/party/PartyUI'
import {describe,type Config} from './game/party/Rules'
import { defaults, wireRoomOptions, readOptions, full, type RoomOptions } from './game/net/RoomOptions';
import './match-settings.css';
import './game/career/Archive';
import { CareerUI } from './game/ui/CareerUI';
import { badgeText } from './game/career/Life';
import './life.css';
let careerUI: CareerUI | undefined;
import { MatchSettings } from './game/ui/MatchSettings';
import { INTRO, EquipmentShowcase, selectShowcase } from './game/career/EquipmentMastery';
import {
  ArenaTheme,
  AVATAR_EMOJIS,
  AvatarEmoji,
  AvatarHaloColor,
  BALL_SPECS,
  CallPocketMode,
  CUE_SKINS,
  CueSkin,
  FELT_THEMES,
  FeltTheme,
  GraphicsQuality,
  MatchFormat,
  POCKET_NAMES,
  RuleVariant,
  SNOOKER,
  SNOOKER_BALLS,
} from './game/constants';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORIES,
  isArenaThemeUnlocked,
  isCueSkinUnlocked,
} from './game/career/CareerManager';
import { AimGuideMode } from './game/graphics/PoolScene';
import { isRefereeStyle, REFEREE_STYLES } from './game/graphics/RefereeStyles';
import { DiscoveredRoom, LAN_GRACE_MS, LanClient, LanMessage, LanRoomMember } from './game/net/LanClient';
import { ArenaContestant, HudSnapshot, PoolGame } from './game/PoolGame';
import { BgmTrack } from './game/audio/BgmEngine';
import { AUDIENCE_SOUNDS, reactionKeys, type Reaction } from './game/audio/SoundEngine';
import { PUZZLE_CATEGORY_LABELS, PUZZLE_LEVELS, PuzzleCategory } from './game/puzzle/PuzzleLevels';
import {
  buildShareMessage,
  CustomPuzzleDef,
  decodeCustomPuzzleCode,
  deleteCustomPuzzle,
  describeCustomPuzzleRules,
  encodeCustomPuzzleCode,
  loadCustomPuzzles,
  saveCustomPuzzle,
} from './game/puzzle/CustomPuzzleCodec';
import { PRACTICE_DRILLS, PracticeDrillId } from './game/practice/PracticeDrills';
import { betReturn, getPuzzleMaxCoinReward, SecureWallet } from './game/wallet/SecureWallet';
import {
  ALL_MINIGAME_KINDS,
  MINIGAME_META,
  MiniGameParticipant,
  MiniGameRankEntry,
  MiniGameSubmission,
  pickMiniGameFromPool,
  QueueMiniGameController,
  QueueMiniGameKind,
  QueueMiniGamePoolMode,
  resolveMiniGameRankings,
} from './game/minigame/QueueMiniGames';
import {
  DanmakuEngine,
  DanmakuSkinId,
  getActiveDanmakuSkinId,
  getDanmakuSkin,
  listDanmakuSkins,
  setActiveDanmakuSkin,
} from './game/ui/DanmakuEngine';
import {
  getShopItemBySkin,
  getShopItemsByCategory,
  SHOP_CATALOG,
  ShopCategory,
  ShopItemDef,
} from './game/shop/ShopCatalog';
import { isPlayerSkin, playerSkinIds } from './game/shop/PlayerSkins';
import { ShopPreview3D } from './game/ui/ShopPreview3D';
import { AI_LABELS, AIDifficulty, GameMode } from './game/rules/EightBallRules';

const container = document.getElementById('canvas-container')!;

// Home Screen refs
const homeOverlay = document.getElementById('home-overlay')!;
const gameHud = document.getElementById('game-hud')!;
const nicknameInput = document.getElementById('nickname-input') as HTMLInputElement;
const masterButtons = document.querySelectorAll<HTMLButtonElement>('button[data-emoji="eclipse"]');
const shopAvatarButtons: HTMLButtonElement[] = [];
for (const id of ['avatar-emoji-selector', 'lan-emoji-selector']) {
  const list = document.getElementById(id)!;
  for (const kind of playerSkinIds) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.emoji = kind;
    btn.title = AVATAR_EMOJIS[kind].name;
    btn.innerHTML = avatarMarkup(kind);
    btn.classList.add('hidden');
    list.append(btn);
    shopAvatarButtons.push(btn);
  }
}
const homeAvatarIcon = document.getElementById('home-avatar-icon')!;
const homeAiTag = document.getElementById('home-ai-tag')!;
const btnHomeCareer = document.getElementById('btn-home-career')!;
const homeCareerBadge = document.getElementById('home-career-badge')!;
const btnHomeReplays = document.getElementById('btn-home-replays')!;
const homeReplayCount = document.getElementById('home-replay-count')!;
const btnHomeSettings = document.getElementById('btn-home-settings')!;
const btnHomeMute = document.getElementById('btn-home-mute')!;
const btnChalk = document.getElementById('btn-chalk')!;
const careerModal = document.getElementById('career-modal')!;
const btnCloseCareer = document.getElementById('btn-close-career')!;
const careerModalCount = document.getElementById('career-modal-count')!;
const careerStatsGrid = document.getElementById('career-stats-grid')!;
const careerUnlockSelector = document.getElementById('career-unlock-selector')!;
const achievementGrid = document.getElementById('achievement-grid')!;
const achievementFilters = document.getElementById('achievement-filters')!;
const careerOverview = document.getElementById('career-overview')!;
const hudFrames = [document.getElementById('p0-frame')!, document.getElementById('p1-frame')!];
const btnPlayAi = document.getElementById('btn-play-ai')!;
const btnPlayLan = document.getElementById('btn-play-lan')!;
const btnPlayPvp = document.getElementById('btn-play-pvp')!;
const btnPlayPractice = document.getElementById('btn-play-practice')!;
const btnPlayPuzzle = document.getElementById('btn-play-puzzle')!;
const homePuzzleStars = document.getElementById('home-puzzle-stars')!;
const btnPlayDaily = document.getElementById('btn-play-daily')!;
const homeDailyDesc = document.getElementById('home-daily-desc')!;
const homeDailyTag = document.getElementById('home-daily-tag')!;
const btnHomeWallet = document.getElementById('btn-home-wallet')!;
const homeWalletBalance = document.getElementById('home-wallet-balance')!;
const btnHomeExitTest = document.getElementById('btn-home-exit-test')!;
const btnHudExitTest = document.getElementById('btn-hud-exit-test')!;
const btnHomeShop = document.getElementById('btn-home-shop')!;
const shopModal = document.getElementById('shop-modal')!;
const btnCloseShop = document.getElementById('btn-close-shop')!;
const btnShopUnlockAll = document.getElementById('btn-shop-unlock-all')!;
const btnShopExitTest = document.getElementById('btn-shop-exit-test')!;
const shopWalletBalance = document.getElementById('shop-wallet-balance')!;
const shop3dCanvas = document.getElementById('shop-3d-canvas') as HTMLCanvasElement;
const shopDanmakuOverlay = document.getElementById('shop-danmaku-overlay')!;
const shopPreviewRarity = document.getElementById('shop-preview-rarity')!;
const shopDetailName = document.getElementById('shop-detail-name')!;
const shopDetailTagline = document.getElementById('shop-detail-tagline')!;
const shopDetailDesc = document.getElementById('shop-detail-desc')!;
const btnShopAction = document.getElementById('btn-shop-action') as HTMLButtonElement;
const shopTabs = document.getElementById('shop-tabs')!;
const shopItemGrid = document.getElementById('shop-item-grid')!;
const feltSelector = document.getElementById('felt-selector')!;
const cueSelector = document.getElementById('cue-selector')!;
const walletModal = document.getElementById('wallet-modal')!;
const btnCloseWallet = document.getElementById('btn-close-wallet')!;
const walletModalBalance = document.getElementById('wallet-modal-balance')!;
const walletShieldPill = document.getElementById('wallet-shield-pill')!;
const walletSubStats = document.getElementById('wallet-sub-stats')!;
const walletTestBanner = document.getElementById('wallet-test-banner')!;
const btnWalletExitTest = document.getElementById('btn-wallet-exit-test')!;
const walletLedgerList = document.getElementById('wallet-ledger-list')!;

// Practice Sandbox & Position Coach refs
const practiceSandboxBar = document.getElementById('practice-sandbox-bar')!;
const btnPracticeUndo = document.getElementById('btn-practice-undo') as HTMLButtonElement;
const btnPracticeEdit = document.getElementById('btn-practice-edit')!;
const btnPracticeCoach = document.getElementById('btn-practice-coach')!;
const btnPracticeDrills = document.getElementById('btn-practice-drills')!;
const practiceDrillsPopover = document.getElementById('practice-drills-popover')!;
const btnClosePracticeDrills = document.getElementById('btn-close-practice-drills')!;
const practiceDrillsList = document.getElementById('practice-drills-list')!;
const positionCoachPill = document.getElementById('position-coach-pill')!;
const practiceEditTray = document.getElementById('practice-edit-tray')!;
const btnPracticeEditDone = document.getElementById('btn-practice-edit-done')!;
const practiceEditBalls = document.getElementById('practice-edit-balls')!;
const btnReplayTakeover = document.getElementById('btn-replay-takeover')!;
const btnReplayMiniTakeover = document.getElementById('btn-replay-mini-takeover')!;

// HUD refs
const p0Card = document.getElementById('p0-card')!;
const p1Card = document.getElementById('p1-card')!;
const p0Name = document.getElementById('p0-name')!;
const p1Name = document.getElementById('p1-name')!;
const p0Group = document.getElementById('p0-group')!;
const p1Group = document.getElementById('p1-group')!;
const p0Streak = document.getElementById('p0-streak')!;
const p1Streak = document.getElementById('p1-streak')!;
const p0Balls = document.getElementById('p0-balls')!;
const p1Balls = document.getElementById('p1-balls')!;
const danmakuLayer = document.getElementById('danmaku-layer')!;
const danmaku = new DanmakuEngine(danmakuLayer);
const danmakuSkinSelector = document.getElementById('danmaku-skin-selector')!;
const modeLabel = document.getElementById('mode-label')!;
const seriesScoreBadge = document.getElementById('series-score-badge')!;
const nineballStrip = document.getElementById('nineball-strip')!;
const snookerStrip = document.getElementById('snooker-strip')!;
const btnSnookerConcede = document.getElementById('btn-snooker-concede')!;
const btnSettingsReplays = document.getElementById('btn-settings-replays')!;
const bgmVolumeSlider = document.getElementById('bgm-volume-slider') as HTMLInputElement;
const bgmVolumeVal = document.getElementById('bgm-volume-val')!;
const openingApplause = document.getElementById('opening-applause') as HTMLInputElement;
const judgeSounds = document.getElementById('judge-sounds') as HTMLInputElement;
const turnStatus = document.getElementById('turn-status')!;
const reconnectBanner = document.getElementById('reconnect-banner')!;
const reconnectText = document.getElementById('reconnect-text')!;
const btnReconnectAbort = document.getElementById('btn-reconnect-abort')!;
const pushoutOfferBar = document.getElementById('pushout-offer-bar')!;
const pushoutOfferText = document.getElementById('pushout-offer-text')!;
const btnDeclarePushout = document.getElementById('btn-declare-pushout')!;
const pushoutDecisionBar = document.getElementById('pushout-decision-bar')!;
const pushoutDecisionText = document.getElementById('pushout-decision-text')!;
const btnPushoutShoot = document.getElementById('btn-pushout-shoot')!;
const btnPushoutPass = document.getElementById('btn-pushout-pass')!;
const btnReplayShot = document.getElementById('btn-replay-shot')!;
const puzzleQuickActions = document.getElementById('puzzle-quick-actions')!;
const btnPuzzleHint = document.getElementById('btn-puzzle-hint')!;
const btnPuzzleRetry = document.getElementById('btn-puzzle-retry')!;
const btnPuzzleSelect = document.getElementById('btn-puzzle-select')!;
const btnPuzzleBackEditor = document.getElementById('btn-puzzle-back-editor')!;
const btnPuzzleShareLive = document.getElementById('btn-puzzle-share-live')!;
const puzzleHintDemoRow = document.getElementById('puzzle-hint-demo-row')!;
const btnGameoverEditPuzzle = document.getElementById('btn-gameover-edit-puzzle')!;
const btnGameoverSharePuzzle = document.getElementById('btn-gameover-share-puzzle')!;
const btnOpenPuzzleEditor = document.getElementById('btn-open-puzzle-editor')!;
const btnOpenPuzzleImport = document.getElementById('btn-open-puzzle-import')!;

// v1.2.1 3D Custom Puzzle Editor & Share Code DOM refs
const puzzleEditorDock = document.getElementById('puzzle-editor-dock')!;
const editorDockTitle = document.getElementById('editor-dock-title')!;
const editorDockSummary = document.getElementById('editor-dock-summary')!;
const editorBallStrip = document.getElementById('editor-ball-strip')!;
const btnEditorMeta = document.getElementById('btn-editor-meta')!;
const btnEditorTest = document.getElementById('btn-editor-test')!;
const btnEditorShare = document.getElementById('btn-editor-share')!;
const btnEditorExit = document.getElementById('btn-editor-exit')!;

const editorMetaModal = document.getElementById('editor-meta-modal')!;
const btnCloseEditorMeta = document.getElementById('btn-close-editor-meta')!;
const editorTitleInput = document.getElementById('editor-title-input') as HTMLInputElement;
const editorMaxShotsInput = document.getElementById('editor-max-shots') as HTMLInputElement;
const editorParShotsInput = document.getElementById('editor-par-shots') as HTMLInputElement;
const edRuleOrder = document.getElementById('ed-rule-order') as HTMLInputElement;
const edRuleNoObs = document.getElementById('ed-rule-no-obs') as HTMLInputElement;
const edRuleBank = document.getElementById('ed-rule-bank') as HTMLInputElement;
const edRuleRail = document.getElementById('ed-rule-rail') as HTMLInputElement;
const editorHintInput = document.getElementById('editor-hint-input') as HTMLInputElement;
const btnEditorClear = document.getElementById('btn-editor-clear')!;
const btnEditorMetaSave = document.getElementById('btn-editor-meta-save')!;

const puzzleCodeModal = document.getElementById('puzzle-code-modal')!;
const puzzleCodeModalTitle = document.getElementById('puzzle-code-modal-title')!;
const btnClosePuzzleCode = document.getElementById('btn-close-puzzle-code')!;
const puzzleCodeExportPane = document.getElementById('puzzle-code-export-pane')!;
const puzzleExportSummary = document.getElementById('puzzle-export-summary')!;
const puzzleExportCode = document.getElementById('puzzle-export-code') as HTMLTextAreaElement;
const btnCopyPuzzleText = document.getElementById('btn-copy-puzzle-text')!;
const btnCopyPuzzleLink = document.getElementById('btn-copy-puzzle-link')!;
const btnSavePuzzleWorkshop = document.getElementById('btn-save-puzzle-workshop')!;
const puzzleCodeImportPane = document.getElementById('puzzle-code-import-pane')!;
const puzzleImportInput = document.getElementById('puzzle-import-input') as HTMLTextAreaElement;
const puzzleImportPreview = document.getElementById('puzzle-import-preview')!;
const puzzleImportErr = document.getElementById('puzzle-import-err')!;
const btnImportPlay = document.getElementById('btn-import-play') as HTMLButtonElement;
const btnImportSavePlay = document.getElementById('btn-import-save-play') as HTMLButtonElement;
const btnImportToEditor = document.getElementById('btn-import-to-editor') as HTMLButtonElement;
const puzzleHintCard = document.getElementById('puzzle-hint-card')!;
const puzzleHintTitle = document.getElementById('puzzle-hint-title')!;
const puzzleHintDesc = document.getElementById('puzzle-hint-desc')!;
const puzzleHintTip = document.getElementById('puzzle-hint-tip')!;
const btnClosePuzzleHint = document.getElementById('btn-close-puzzle-hint')!;
const btnPuzzleDemo = document.getElementById('btn-puzzle-demo')!;
const puzzleDemoBar = document.getElementById('puzzle-demo-bar')!;
const puzzleDemoText = document.getElementById('puzzle-demo-text')!;
const btnPuzzleDemoAgain = document.getElementById('btn-puzzle-demo-again')!;
const btnPuzzleDemoExit = document.getElementById('btn-puzzle-demo-exit')!;
const btnGameoverPuzzleSelect = document.getElementById('btn-gameover-puzzle-select')!;
const btnGameoverReplay = document.getElementById('btn-gameover-replay')!;
const btnGameoverReplayFull = document.getElementById('btn-gameover-replay-full')!;
const puzzleModal = document.getElementById('puzzle-modal')!;
const puzzleModalStars = document.getElementById('puzzle-modal-stars')!;
const btnClosePuzzle = document.getElementById('btn-close-puzzle')!;
const puzzleFilterTabs = document.getElementById('puzzle-filter-tabs')!;
const puzzleGrid = document.getElementById('puzzle-grid')!;
const callPocketBar = document.getElementById('call-pocket-bar')!;
const cpLabel = document.getElementById('cp-label')!;
const cpBtns = document.getElementById('cp-btns')!;
const replayBar = document.getElementById('replay-bar')!;
const replayStatusText = document.getElementById('replay-status-text')!;
const replayTimeCur = document.getElementById('replay-time-cur')!;
const replayTimeTotal = document.getElementById('replay-time-total')!;
const replayProgressFill = document.getElementById('replay-progress-fill')!;
const replayShotTicks = document.getElementById('replay-shot-ticks')!;
const replayPotMarkers = document.getElementById('replay-pot-markers')!;
const replayScrubber = document.getElementById('replay-scrubber') as HTMLInputElement;
const btnReplayPrevShot = document.getElementById('btn-replay-prev-shot')!;
const btnReplayRew = document.getElementById('btn-replay-rew')!;
const btnReplayPlayPause = document.getElementById('btn-replay-playpause')!;
const btnReplayFwd = document.getElementById('btn-replay-fwd')!;
const btnReplayNextShot = document.getElementById('btn-replay-next-shot')!;
const replaySpeedSlider = document.getElementById('replay-speed-slider') as HTMLInputElement;
const replaySpeedVal = document.getElementById('replay-speed-val')!;
const btnReplayExport = document.getElementById('btn-replay-export')!;
const btnReplayOpenLib = document.getElementById('btn-replay-open-lib')!;
const btnReplayCollapse = document.getElementById('btn-replay-collapse')!;
const btnReplayExit = document.getElementById('btn-replay-exit')!;
const replayMiniPill = document.getElementById('replay-mini-pill')!;
const btnReplayMiniPlayPause = document.getElementById('btn-replay-mini-playpause')!;
const replayMiniTime = document.getElementById('replay-mini-time')!;
const btnReplayExpand = document.getElementById('btn-replay-expand')!;
const btnReplayMiniExit = document.getElementById('btn-replay-mini-exit')!;

// Replay Library Modal refs
const replayLibraryModal = document.getElementById('replay-library-modal')!;
const btnCloseReplayLib = document.getElementById('btn-close-replay-lib')!;
const btnReplayImport = document.getElementById('btn-replay-import')!;
const replayImportInput = document.getElementById('replay-import-input') as HTMLInputElement;
const replayLibraryList = document.getElementById('replay-library-list')!;

const btnEmoteToggle = document.getElementById('btn-emote-toggle')!;
const emotePicker = document.getElementById('emote-picker')!;
const btnMute = document.getElementById('btn-mute')!;
const btnSettings = document.getElementById('btn-settings')!;
const hudLeft = document.getElementById('hud-left')!;
const hudRight = document.getElementById('hud-right')!;
const btnCamera = document.getElementById('btn-camera')!;
const cameraLabel = document.getElementById('camera-label')!;
const btnCueLock = document.getElementById('btn-cue-lock')!;
const cueLockIcon = document.getElementById('cue-lock-icon')!;
const cueLockLabel = document.getElementById('cue-lock-label')!;
const btnFreeroam = document.getElementById('btn-freeroam')!;
const freeroamIcon = document.getElementById('freeroam-icon')!;
const freeroamLabel = document.getElementById('freeroam-label')!;
const btnResetCam = document.getElementById('btn-reset-cam')!;

const walkControls = document.getElementById('walk-controls')!;
const walkHeightControls = document.getElementById('walk-height-controls')!;
const walkJoystick = document.getElementById('walk-joystick')!;
const walkJoyKnob = document.getElementById('walk-joy-knob')!;
const btnWalkUp = document.getElementById('btn-walk-up')!;
const btnWalkDown = document.getElementById('btn-walk-down')!;
const freeroamBanner = document.getElementById('freeroam-banner')!;
const btnExitFreeroam = document.getElementById('btn-exit-freeroam')!;

const spectatorBar = document.getElementById('spectator-bar')!;
const btnSpecFollow = document.getElementById('btn-spec-follow')!;
const btnSpecFree = document.getElementById('btn-spec-free')!;
const btnSpecJudge = document.getElementById('btn-spec-judge') as HTMLButtonElement;
const btnSpecFast = document.getElementById('btn-spec-fast')!;
const judgeScorePopover = document.getElementById('judge-score-popover')!;
const judgeScoreBtns = document.getElementById('judge-score-btns')!;
const judgeQuotaHint = document.getElementById('judge-quota-hint')!;
const judgeAvgBanner = document.getElementById('judge-avg-banner')!;
const judgeFreezeBanner = document.getElementById('judge-freeze-banner')!;

// LAN KOTH, AI Room Controls, Judge Quota, Mini-Game Pool & Pre-Match Betting refs
const lanKothQueue = document.getElementById('lan-koth-queue')!;
const lanAiControls = document.getElementById('lan-ai-controls')!;
const btnLanAddAi = document.getElementById('btn-lan-add-ai') as HTMLButtonElement;
const lanBots = document.getElementById('lan-bots') as HTMLDialogElement;
const lanBotsList = document.getElementById('lan-bots-list')!;
const lanBotsAdd = document.getElementById('lan-bots-add')!;
const btnLanManageAi = document.getElementById('btn-lan-manage-ai') as HTMLButtonElement;
const lanJudgeLimitSelector = document.getElementById('lan-judge-limit-selector')!;
const lanKothSelector = document.getElementById('lan-koth-selector')!;
const lanMinigamePoolRow = document.getElementById('lan-minigame-pool-row')!;
const lanMinigamePoolSelector = document.getElementById('lan-minigame-pool-selector')!;
const btnLanRunMinigame = document.getElementById('btn-lan-run-minigame') as HTMLButtonElement;
const btnLanDemoMinigame = document.getElementById('btn-lan-demo-minigame')!;

const minigameModal = document.getElementById('minigame-modal')!;
const minigameTitle = document.getElementById('minigame-title')!;
const minigameSub = document.getElementById('minigame-sub')!;
const minigameTimer = document.getElementById('minigame-timer')!;
const btnCloseMinigame = document.getElementById('btn-close-minigame') as HTMLButtonElement;
const minigameCanvas = document.getElementById('minigame-canvas') as HTMLCanvasElement;
const mgReadyBox = document.getElementById('mg-ready-box')!;
const mgReadyCount = document.getElementById('mg-ready-count')!;
const mgReadyRoster = document.getElementById('mg-ready-roster')!;
const btnMgReady = document.getElementById('btn-mg-ready') as HTMLButtonElement;
const minigameControls = document.getElementById('minigame-controls')!;
const mgAngleRow = document.getElementById('mg-angle-row')!;
const mgAngleLabel = document.getElementById('mg-angle-label')!;
const mgAngleSlider = document.getElementById('mg-angle-slider') as HTMLInputElement;
const mgAngleVal = document.getElementById('mg-angle-val')!;
const mgPowerRow = document.getElementById('mg-power-row')!;
const mgPowerLabel = document.getElementById('mg-power-label')!;
const mgPowerSlider = document.getElementById('mg-power-slider') as HTMLInputElement;
const mgPowerVal = document.getElementById('mg-power-val')!;
const btnMgSubmit = document.getElementById('btn-mg-submit') as HTMLButtonElement;
const mgDemoSwitcher = document.getElementById('mg-demo-switcher')!;
const minigameResults = document.getElementById('minigame-results')!;

const betModal = document.getElementById('bet-modal')!;
const betTimerPill = document.getElementById('bet-timer-pill')!;
const betCardP0 = document.getElementById('bet-card-p0')!;
const betCardP1 = document.getElementById('bet-card-p1')!;
const betP0Avatar = document.getElementById('bet-p0-avatar')!;
const betP1Avatar = document.getElementById('bet-p1-avatar')!;
const betP0Name = document.getElementById('bet-p0-name')!;
const betP1Name = document.getElementById('bet-p1-name')!;
const betP0Pool = document.getElementById('bet-p0-pool')!;
const betP1Pool = document.getElementById('bet-p1-pool')!;
const betSpectatorBox = document.getElementById('bet-spectator-box')!;
const betPlayerNotice = document.getElementById('bet-player-notice')!;
const betMyBalance = document.getElementById('bet-my-balance')!;
const btnBetPick0 = document.getElementById('btn-bet-pick-0')!;
const btnBetPick1 = document.getElementById('btn-bet-pick-1')!;
const betChipsRow = document.getElementById('bet-chips-row')!;
const btnBetLock = document.getElementById('btn-bet-lock') as HTMLButtonElement;
const betLiveList = document.getElementById('bet-live-list')!;
const btnBetHostStart = document.getElementById('btn-bet-host-start')!;

const fineAimWidget = document.getElementById('fine-aim-wheel')!;
const fineAimTrack = document.getElementById('fine-aim-track')!;
const fineAimThumb = document.getElementById('fine-aim-thumb')!;
const fineAimTicks = fineAimTrack.querySelector('.fine-aim-ticks') as HTMLElement;

const btnSpin = document.getElementById('btn-spin')!;
const spinPopover = document.getElementById('spin-popover')!;
const spinPad = document.getElementById('spin-pad')!;
const spinPadDot = document.getElementById('spin-pad-dot')!;
const spinMiniDot = document.getElementById('spin-mini-dot')!;
const spinMiniLabel = document.getElementById('spin-mini-label')!;
const spinReadout = document.getElementById('spin-readout')!;
const btnSpinReset = document.getElementById('btn-spin-reset')!;
const elevationSlider = document.getElementById('elevation-slider') as HTMLInputElement;
const elevationVal = document.getElementById('elevation-val')!;
const elevationPresets = document.getElementById('elevation-presets')!;

const powerTrack = document.getElementById('power-track')!;
const powerFill = document.getElementById('power-fill')!;
const powerCueHandle = document.getElementById('power-cue-handle')!;
const powerPct = document.getElementById('power-pct')!;
const powerMemoryTick = document.getElementById('power-memory-tick')!;
const powerMemoryLabel = document.getElementById('power-memory-label')!;
const btnPowerLock = document.getElementById('btn-power-lock')!;
const powerLockIcon = document.getElementById('power-lock-icon')!;
const powerLockLabel = document.getElementById('power-lock-label')!;

const powerLockBar = document.getElementById('power-lock-bar')!;
const lockedPowerReadout = document.getElementById('locked-power-readout')!;
const btnPowerMinus = document.getElementById('btn-power-minus')!;
const btnPowerPlus = document.getElementById('btn-power-plus')!;
const btnFireLocked = document.getElementById('btn-fire-locked')!;
const btnCancelLocked = document.getElementById('btn-cancel-locked')!;

const bihBanner = document.getElementById('bih-banner')!;
const bihText = document.getElementById('bih-text')!;
const btnConfirmBih = document.getElementById('btn-confirm-bih')!;

const toastContainer = document.getElementById('toast-container')!;
const slowmoBadge = document.getElementById('slowmo-badge')!;

// LAN Lobby Modal refs
const lanModal = document.getElementById('lan-modal')!;
const btnCloseLan = document.getElementById('btn-close-lan')!;
const tabLanJoin = document.getElementById('tab-lan-join')!;
const tabLanHost = document.getElementById('tab-lan-host')!;
const lanJoinPanel = document.getElementById('lan-join-panel')!;
const lanHostPanel = document.getElementById('lan-host-panel')!;
const lanScanStatus = document.getElementById('lan-scan-status')!;
const btnLanRefresh = document.getElementById('btn-lan-refresh')!;
const lanRoomList = document.getElementById('lan-room-list')!;
const lanIpInput = document.getElementById('lan-ip-input') as HTMLInputElement;
const btnLanConnect = document.getElementById('btn-lan-connect')!;
const lanHostIdle = document.getElementById('lan-host-idle')!;
const lanHostActive = document.getElementById('lan-host-active')!;
const btnLanCreate = document.getElementById('btn-lan-create')!;
const lanHostRoomName = document.getElementById('lan-host-room-name')!;
const lanHostIp = document.getElementById('lan-host-ip')!;
const lanHostCode = document.getElementById('lan-host-code')!;
const lanRoomLobby = document.getElementById('lan-room-lobby')!;
const introCompat = document.getElementById('lan-intro-compat')!;
const rosterP0 = document.getElementById('roster-p0')!;
const rosterP1 = document.getElementById('roster-p1')!;
const rosterP0Name = document.getElementById('roster-p0-name')!;
const rosterP1Name = document.getElementById('roster-p1-name')!;
const rosterSpecList = document.getElementById('roster-spec-list')!;
const btnChoosePlayer = document.getElementById('btn-choose-player')!;
const btnChooseSpectator = document.getElementById('btn-choose-spectator')!;
const btnLanLeaveRoom = document.getElementById('btn-lan-leave-room')!;
const btnLanStartMatch = document.getElementById('btn-lan-start-match') as HTMLButtonElement;
const lanError = document.getElementById('lan-error')!;

// Settings & Gameover Modal refs
const refereeSelector = document.getElementById('referee-selector')!;
for (const [style, { label }] of Object.entries(REFEREE_STYLES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.referee = style;
  button.setAttribute('aria-pressed', 'false');
  refereeSelector.appendChild(button);
}
const btnCloseSettings = document.getElementById('btn-close-settings')!;
const btnApplyClose = document.getElementById('btn-apply-close')!;
const btnRestartMatch = document.getElementById('btn-restart-match')!;
const btnBackHome = document.getElementById('btn-back-home')!;

const gameoverModal = document.getElementById('gameover-modal')!;
const winnerTitle = document.getElementById('winner-title')!;
const winnerReason = document.getElementById('winner-reason')!;
const gameoverCoinCard = document.getElementById('gameover-coin-card')!;
const goCoinDelta = document.getElementById('go-coin-delta')!;
const goCoinReason = document.getElementById('go-coin-reason')!;
const goCoinBalance = document.getElementById('go-coin-balance')!;
const coinRewardFx = document.getElementById('coin-reward-fx')!;
const btnPlayAgain = document.getElementById('btn-play-again')!;
const btnGameoverHome = document.getElementById('btn-gameover-home')!;

let coinBannerHideTimer: number | null = null;

function showCoinGainCelebration(evt: {
  delta: number;
  balance: number;
  reason: string;
  isTestMode?: boolean;
}): void {
  if (evt.delta <= 0) return;
  if (coinBannerHideTimer !== null) {
    window.clearTimeout(coinBannerHideTimer);
    coinBannerHideTimer = null;
  }
  coinRewardFx.innerHTML = '';

  const banner = document.createElement('div');
  banner.className = 'coin-celebration-banner';
  const prevBal = Math.max(0, evt.balance - evt.delta);
  banner.innerHTML = `
    <div class="coin-banner-emblem">🪙</div>
    <div class="coin-banner-body">
      <div class="coin-banner-delta">+${evt.delta} 奖励币！</div>
      <div class="coin-banner-reason">${escapeHtml(evt.reason)}</div>
    </div>
    <div class="coin-banner-bal">余额 <span class="coin-roll-num">${evt.isTestMode ? '∞' : prevBal}</span> 🪙</div>
  `;

  // Burst 12 sparkling flying gold coins radially outward
  const particleCount = 12;
  for (let i = 0; i < particleCount; i++) {
    const p = document.createElement('span');
    p.className = 'coin-burst-particle';
    p.textContent = '🪙';
    const angle = (-Math.PI * 0.92) + (i / (particleCount - 1)) * (Math.PI * 0.84) + (Math.random() - 0.5) * 0.16;
    const dist = 78 + Math.random() * 88;
    const dx = Math.cos(angle) * dist * 1.45;
    const dy = Math.sin(angle) * dist * 0.75 + 24;
    const rot = (Math.random() > 0.5 ? 1 : -1) * (160 + Math.round(Math.random() * 240));
    const dur = 0.85 + Math.random() * 0.45;
    p.style.setProperty('--dx', `${dx.toFixed(0)}px`);
    p.style.setProperty('--dy', `${dy.toFixed(0)}px`);
    p.style.setProperty('--rot', `${rot}deg`);
    p.style.setProperty('--dur', `${dur.toFixed(2)}s`);
    banner.appendChild(p);
  }

  coinRewardFx.appendChild(banner);

  // Smoothly roll total balance counter from prevBal -> newBalance over 680ms
  const rollEl = banner.querySelector<HTMLElement>('.coin-roll-num');
  if (rollEl && !evt.isTestMode) {
    const startTs = performance.now();
    const rollDur = 680;
    const tickRoll = (now: number) => {
      const t = Math.min(1, (now - startTs) / rollDur);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(prevBal + (evt.balance - prevBal) * eased);
      rollEl.textContent = String(val);
      if (t < 1 && banner.isConnected) {
        requestAnimationFrame(tickRoll);
      }
    };
    requestAnimationFrame(tickRoll);
  }

  coinBannerHideTimer = window.setTimeout(() => {
    banner.classList.add('out');
    window.setTimeout(() => {
      if (banner.parentElement === coinRewardFx) banner.remove();
    }, 380);
    coinBannerHideTimer = null;
  }, 3800);
}

function showToast(message: string, variant: 'info' | 'good' | 'foul' | 'win' = 'info'): void {
  const el = document.createElement('div');
  el.className = `toast ${variant}`;
  el.textContent = message;
  toastContainer.innerHTML = '';
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 320);
  }, 2600);
}

function showEmoteDanmaku(
  playerIndex: number,
  text: string,
  senderName?: string,
  danmakuSkin?: string
): void {
  const senderRole = playerIndex === 0 ? 'p0' : playerIndex === 1 ? 'p1' : 'spectator';
  danmaku.fire({
    text,
    senderName: senderName || (playerIndex === -1 ? '观战席' : `选手 ${playerIndex + 1}`),
    senderRole,
    skinId: (danmakuSkin as DanmakuSkinId | undefined) || getActiveDanmakuSkinId(),
  });
}

function renderMiniBalls(
  containerEl: HTMLElement,
  group: 'solid' | 'stripe' | null,
  remainingSolids: number[],
  remainingStripes: number[],
  eightAlive: boolean
): void {
  if (!group) {
    containerEl.innerHTML = `<span style="font-size:11px;color:#64748b">待定花色 · 任意进袋确定</span>`;
    return;
  }

  const ids = group === 'solid' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
  const aliveSet = new Set(group === 'solid' ? remainingSolids : remainingStripes);
  const allCleared = aliveSet.size === 0;

  let html = '';
  for (const id of ids) {
    const spec = BALL_SPECS[id];
    const potted = !aliveSet.has(id);
    const isStripe = spec.group === 'stripe';
    html += `<span class="mini-ball ${isStripe ? 'stripe' : ''} ${potted ? 'potted' : ''}" style="background:${spec.color};--ball-color:${spec.color}"><span class="mini-ball-num">${id}</span></span>`;
  }

  if (allCleared && eightAlive) {
    html += `<span class="mini-ball" style="background:#141518;box-shadow:0 0 10px #facc15"><span class="mini-ball-num">8</span></span>`;
  }
  containerEl.innerHTML = html;
}

function describeSpin(sx: number, sy: number): { short: string; full: string } {
  const parts: string[] = [];
  if (sy > 0.16) parts.push('高杆');
  else if (sy < -0.16) parts.push('低杆');
  if (sx < -0.16) parts.push('左塞');
  else if (sx > 0.16) parts.push('右塞');

  if (parts.length === 0) {
    return { short: '中杆', full: '中心击球（定杆 / 自然滚动）' };
  }
  return {
    short: parts.join('+'),
    full: `${parts.join(' + ')}（偏移 ${Math.round(Math.hypot(sx, sy) * 100)}%）`,
  };
}

function syncSegmented(id: string, attr: string, activeValue: string): void {
  const wrap = document.getElementById(id);
  if (!wrap) return;
  wrap.querySelectorAll('button').forEach((btn) => {
    const active = btn.dataset[attr] === activeValue;
    btn.classList.toggle('active', active);
    if (btn.hasAttribute('aria-pressed') && btn.getAttribute('aria-pressed') !== String(active)) {
      btn.setAttribute('aria-pressed', String(active));
    }
  });
}

const masteryControls = (['felt', 'cue'] as const).map(kind => ({
  kind,
  label: document.getElementById(kind + '-mastery-text')!,
  input: document.getElementById(kind + '-mastery-input') as HTMLInputElement,
}));
const masteryTip = document.getElementById('mastery-sandbox-tip')!;
const pocketHelp = document.querySelectorAll<HTMLElement>('.call-pocket-help');
const finalBallButtons = document.querySelectorAll<HTMLElement>('[data-cp="eight-only"]');

function updateEquipmentSettings(snap: HudSnapshot): void {
  for (const { kind, label, input } of masteryControls) {
    const e = snap.equipment;
    const value = kind === 'felt' ? e.feltMastery : e.cueMastery;
    const name = kind === 'felt' ? FELT_THEMES[e.felt].name : CUE_SKINS[e.cue].name;
    const text = name + ' · 熟练度 ' + value + ' / 100';
    if (label.textContent !== text) label.textContent = text;
    if (input.valueAsNumber !== value) input.valueAsNumber = value;
    input.classList.toggle('hidden', !snap.testModeActive);
  }
  masteryTip.classList.toggle('hidden', !snap.testModeActive);
  const nine = snap.ruleVariant === '9ball';
  const label = nine ? '仅剩 9 号时指袋' : '仅黑 8 指袋';
  finalBallButtons.forEach(btn => { if (btn.textContent !== label) btn.textContent = label; });
  const note = snap.ruleVariant === 'snooker' ? '斯诺克不使用指袋。'
    : snap.callPocketMode === 'off' ? '无需提前选择袋口。'
    : (nine ? '开球与推杆免指袋。9 号进错袋，摆回原点并换人。' : '开球免指袋。黑 8 进错袋，该局判负。')
      + (snap.callPocketMode === 'all' ? '普通球未按指定袋口进球则换人。' : '');
  pocketHelp.forEach(el => { if (el.textContent !== note) el.textContent = note; });
}

function avatarMarkup(kind: AvatarEmoji = 'smile'): string {
  if (isPlayerSkin(kind)) {
    return `<img class="player-icon" src="/avatars/${kind}.png" alt="${AVATAR_EMOJIS[kind].name}">`;
  }
  return kind === 'eclipse' ? '<img class="eclipse-icon" src="/eclipse.png" alt="曜蚀帝君">' : AVATAR_EMOJIS[kind]?.icon || '😃';
}

function showAvatar(el: HTMLElement, kind: AvatarEmoji): void {
  if (el.dataset.avatar === kind) return;
  el.dataset.avatar = kind;
  el.innerHTML = avatarMarkup(kind);
}

function updateHud(snap: HudSnapshot): void {
  careerUI?.update(snap);
  updateEquipmentSettings(snap);
  // Toggle Home Landing Overlay vs In-Game HUD
  homeOverlay.classList.toggle('hidden', !snap.inMenu);
  gameHud.classList.toggle('hidden', snap.inMenu);

  const badge = snap.difficulty === 'extreme' ? '⚡' : snap.difficulty === 'grandmaster' ? '👑' : '';
  const diffLabel = badge + AI_LABELS[snap.difficulty];
  homeAiTag.textContent = snap.matchFormat > 1 ? `${diffLabel}·Bo${snap.matchFormat}` : diffLabel;
  showAvatar(homeAvatarIcon, snap.avatarEmoji);
  homeAvatarIcon.classList.toggle('slayer-frame', Boolean(snap.equipment.slayerFrame));
  hudFrames.forEach((el, i) => {
    const show = snap.equipment.slayerFrame && snap.localPlayerIndex === i && !snap.isReplaying;
    el.classList.toggle('hidden', !show);
    if (show) showAvatar(el, snap.avatarEmoji);
  });
  homeReplayCount.textContent = String(snap.savedReplayCount);
  homeReplayCount.classList.toggle('hidden', snap.savedReplayCount <= 0);
  const careerCount = `${snap.unlockedAchievementCount}/${snap.totalAchievementCount}`;
  if (homeCareerBadge.textContent !== careerCount) {
    homeCareerBadge.textContent = careerCount;
    if (!careerModal.classList.contains('hidden')) renderCareerModal(snap);
  }
  homePuzzleStars.textContent = `⭐ ${snap.puzzleTotalStars}/${snap.puzzleMaxStars}`;
  homeWalletBalance.textContent = snap.testModeActive ? '∞' : String(snap.walletBalance);
  btnHomeWallet.classList.toggle('is-test-mode', snap.testModeActive);
  btnHomeExitTest.classList.toggle('hidden', !snap.testModeActive);
  btnHudExitTest.classList.toggle('hidden', !snap.testModeActive);
  homeDailyDesc.textContent = `${snap.dailyChallengeTheme} · ${snap.dailyChallengeTitle.split(' · ')[0]}`;
  if (snap.dailyClearedTodayStars > 0) {
    homeDailyTag.textContent = `${'★'.repeat(snap.dailyClearedTodayStars)} 连胜${snap.walletSummary.dailyStreak}天`;
  } else {
    homeDailyTag.textContent = `🪙 +100`;
  }
  btnHomeMute.textContent = snap.muted ? '🔇' : '🔊';
  btnMute.textContent = snap.muted ? '已静音' : '音效已开';

  // Sync settings & LAN rule/avatar/format/call-pocket selectors
  syncSegmented('home-rule-selector', 'rule', snap.ruleVariant);
  syncSegmented('rule-selector', 'rule', snap.ruleVariant);
  syncSegmented('lan-rule-selector', 'rule', snap.ruleVariant);

  syncSegmented('diff-selector', 'diff', snap.difficulty);
  syncSegmented('format-selector', 'format', String(snap.matchFormat));
  syncSegmented('lan-format-selector', 'format', String(snap.matchFormat));
  syncSegmented('call-pocket-selector', 'cp', snap.callPocketMode);
  syncSegmented('lan-call-pocket-selector', 'cp', snap.callPocketMode);
  syncSegmented('lan-judge-limit-selector', 'limit', String(snap.judgeLimitPerMatch));
  syncSegmented('danmaku-skin-selector', 'dskin', getActiveDanmakuSkinId());
  const ownedSet = new Set(snap.walletSummary.ownedSkins ?? []);
  const locked = !SecureWallet.hasMasterSkin();
  masterButtons.forEach(btn => {
    btn.classList.toggle('locked', locked);
  });
  for (const btn of shopAvatarButtons) {
    const owned = ownedSet.has('avatar:' + btn.dataset.emoji);
    btn.classList.toggle('hidden', !owned && !snap.testModeActive);
  }
  syncSegmented('avatar-emoji-selector', 'emoji', snap.avatarEmoji);
  syncSegmented('avatar-halo-selector', 'halo', snap.avatarHalo);
  syncSegmented('lan-emoji-selector', 'emoji', snap.avatarEmoji);
  syncSegmented('lan-halo-selector', 'halo', snap.avatarHalo);
  syncSegmented('felt-selector', 'felt', snap.feltTheme);
  syncSegmented('cue-selector', 'cue', snap.cueSkin);
  syncSegmented('arena-selector', 'arena', snap.arenaTheme);
  syncSegmented('referee-selector', 'referee', snap.refereeStyle);
  syncSegmented('quality-selector', 'quality', snap.graphicsQuality);
  syncSegmented('aim-selector', 'aim', snap.aimGuideMode);
  syncSegmented('bgm-track-selector', 'bgm', snap.bgmTrack);
  openingApplause.checked = snap.openingApplause;
  judgeSounds.checked = snap.judgeSounds;
  const bgmPct = Math.round(snap.bgmVolume * 100);
  if (document.activeElement !== bgmVolumeSlider) {
    bgmVolumeSlider.value = String(bgmPct);
  }
  bgmVolumeVal.textContent = `${bgmPct}%`;

  // Verify active Danmaku skin ownership against encrypted wallet (prevents localStorage tampering)
  const curDanmaku = getDanmakuSkin(getActiveDanmakuSkinId());
  if (!snap.testModeActive && curDanmaku.shopItemId && !ownedSet.has(curDanmaku.shopItemId)) {
    setActiveDanmakuSkin('classic-glass');
  }

  // Sync lock indicators on Felt Themes, Cue Skins, Danmaku Skins & Limited Arenas
  document.querySelectorAll<HTMLButtonElement>('#felt-selector button[data-felt]').forEach((btn) => {
    const felt = btn.dataset.felt as FeltTheme;
    const reqId = FELT_THEMES[felt]?.shopItemId;
    const unlocked = snap.testModeActive || !reqId || ownedSet.has(reqId);
    btn.classList.toggle('locked-opt', !unlocked);
  });
  document.querySelectorAll<HTMLButtonElement>('#cue-selector button[data-cue]').forEach((btn) => {
    const skin = btn.dataset.cue as CueSkin;
    const unlocked = snap.testModeActive || isCueSkinUnlocked(skin, snap.careerStats, snap.walletSummary.ownedSkins ?? []);
    btn.classList.toggle('locked-opt', !unlocked);
  });
  document.querySelectorAll<HTMLButtonElement>('#danmaku-skin-selector button[data-dskin]').forEach((btn) => {
    const s = getDanmakuSkin(btn.dataset.dskin);
    const unlocked = snap.testModeActive || !s.shopItemId || ownedSet.has(s.shopItemId);
    btn.classList.toggle('locked-opt', !unlocked);
  });
  document.querySelectorAll<HTMLButtonElement>('#arena-selector button[data-arena]').forEach((btn) => {
    const arena = btn.dataset.arena as ArenaTheme;
    const unlocked = snap.testModeActive || isArenaThemeUnlocked(arena, snap.careerStats);
    btn.classList.toggle('locked-opt', !unlocked);
  });

  if (!shopModal.classList.contains('hidden')) {
    renderShopModal();
  }

  if (!walletModal.classList.contains('hidden')) {
    renderWalletModal();
  }



  // Reconnect / Peer Grace Period Banner
  if (snap.reconnectNotice && (!snap.inMenu || openBet || lanClient.secondsLeft)) {
    reconnectText.textContent = snap.reconnectNotice;
    reconnectBanner.classList.remove('hidden');
  } else {
    reconnectBanner.classList.add('hidden');
  }

  if (snap.inMenu) {
    results?.update(snap);
    gameoverModal.classList.add('hidden');
    danmaku.clear();
    return;
  }

  // Player cards
  [p0Name,p1Name].forEach((el,i) => {
    const badge = !snap.isReplaying && snap.mode !== 'practice' && snap.mode !== 'puzzle' ? game.life.badges[i] : undefined;
    const name = snap.playerNames[i];
    if(el.textContent !== name) el.textContent = name;
    const info = badgeText(badge);
    if(el.dataset.badge !== info) el.dataset.badge = info;
    const rank = badge?.title ? String(badge.rank) : '';
    if(el.dataset.rank !== rank) el.dataset.rank = rank;
  });

  const isPractice = snap.mode === 'practice';
  const isPuzzle = snap.mode === 'puzzle' && snap.activePuzzle !== null;
  const isSingleBoard = isPractice || isPuzzle || snap.puzzleEditorActive || !!(game.party.active&&game.party.plan?.solo);
  p1Card.parentElement?.classList.toggle('hidden', isSingleBoard);
  btnEmoteToggle.classList.toggle('hidden', isSingleBoard || (!fans?.options.chat&&!snap.isSpectator));
  puzzleQuickActions.classList.toggle('hidden', !isPuzzle || snap.isReplaying || snap.isPuzzleDemo);
  btnPuzzleBackEditor.classList.toggle('hidden', !(isPuzzle && snap.isCustomPuzzle && snap.customPuzzleFromEditor));
  btnPuzzleShareLive.classList.toggle('hidden', !(isPuzzle && snap.isCustomPuzzle));
  puzzleHintDemoRow.classList.toggle('hidden', snap.isCustomPuzzle);
  puzzleDemoBar.classList.toggle('hidden', !snap.isPuzzleDemo);
  if (snap.isPuzzleDemo) {
    puzzleHintCard.classList.add('hidden');
    const stageText =
      snap.puzzleDemoStage === 'aim'
        ? '瞄准中…'
        : snap.puzzleDemoStage === 'pull'
          ? '蓄力击球…'
          : snap.puzzleDemoStage === 'between'
            ? '准备下一杆…'
            : snap.puzzleDemoStage === 'rolling'
              ? '演示中…'
              : '整关演示完成！';
    puzzleDemoText.textContent = snap.puzzleDemoSummary
      ? `${stageText} ${snap.puzzleDemoSummary}`
      : stageText;
    (btnPuzzleDemoAgain as HTMLButtonElement).disabled = snap.puzzleDemoStage !== 'done';
    btnPuzzleDemoAgain.style.opacity = snap.puzzleDemoStage === 'done' ? '1' : '0.45';
  }
  if (!isPuzzle || snap.isReplaying) {
    puzzleHintCard.classList.add('hidden');
  } else if (snap.activePuzzle) {
    puzzleHintTitle.textContent = `💡 第 ${snap.activePuzzle.id} 关 · ${snap.activePuzzle.title}`;
    puzzleHintDesc.textContent = snap.activePuzzle.description;
    puzzleHintTip.textContent = `🎯 技巧提示：${snap.activePuzzle.hint}`;
  }
  p0Card.classList.toggle('active', snap.currentPlayer === 0 && snap.phase !== 'game-over');
  p1Card.classList.toggle('active', snap.currentPlayer === 1 && snap.phase !== 'game-over');

  const isNineBall = snap.ruleVariant === '9ball' && !isPuzzle;
  const isSnooker = snap.ruleVariant === 'snooker' && !isPuzzle;
  const formatGroup = (g: 'solid' | 'stripe' | null) =>
    g === 'solid' ? '全色 1-7' : g === 'stripe' ? '花色 9-15' : '开放球局';

  if (isPuzzle && snap.activePuzzle) {
    const remShots = Math.max(0, snap.activePuzzle.maxShots - snap.puzzleShotsTaken);
    p0Group.textContent = `剩余 ${remShots}/${snap.activePuzzle.maxShots} 杆`;
  } else if (isSnooker) {
    p0Group.textContent = isPractice
      ? `单杆 ${snap.snookerBreak}`
      : snap.currentPlayer === 0
        ? `打${snap.snookerTargetLabel}`
        : '等待出杆';
    p1Group.textContent = snap.currentPlayer === 1 ? `打${snap.snookerTargetLabel}` : '等待出杆';
  } else if (isNineBall) {
    const lowLabel = snap.lowestBallId ? `先碰 ${snap.lowestBallId} 号` : '清台';
    p0Group.textContent = isPractice ? '9球特训' : snap.currentPlayer === 0 ? lowLabel : '等待出杆';
    p1Group.textContent = snap.currentPlayer === 1 ? lowLabel : '等待出杆';
  } else {
    p0Group.textContent = isPractice ? '自由击球' : formatGroup(snap.playerGroups[0]);
    p1Group.textContent = formatGroup(snap.playerGroups[1]);
  }

  // Hide duplicate streak pill in Snooker (already shown cleanly beside score!)
  p0Streak.textContent =
    isPuzzle && snap.activePuzzle
      ? `★标准 ${snap.activePuzzle.parShots}杆`
      : isSnooker
        ? ''
        : snap.streaks[0] >= 2
          ? `🔥 x${snap.streaks[0]}`
          : '';
  p1Streak.textContent = isSnooker ? '' : snap.streaks[1] >= 2 ? `🔥 x${snap.streaks[1]}` : '';

  if (isPuzzle && snap.activePuzzle) {
    nineballStrip.classList.add('hidden');
    snookerStrip.classList.add('hidden');
    const remSet = new Set(snap.puzzleRemainingTargetIds);
    const nextRequiredId = snap.activePuzzle.strictOrder
      ? snap.activePuzzle.targetIds.find((id) => remSet.has(id)) ?? null
      : null;
    const sep = snap.activePuzzle.strictOrder
      ? '<span style="font-size:10px;color:#94a3b8;margin:0 1px">➔</span>'
      : '';
    const targetsHtml = snap.activePuzzle.targetIds
      .map((id) => {
        const spec = BALL_SPECS[id];
        const alive = remSet.has(id);
        const isNine = id === 9;
        const isNext = alive && id === nextRequiredId;
        const cls = `${isNine ? 'is-nine' : ''} ${alive ? '' : 'is-potted'} ${isNext ? 'is-target' : ''}`;
        const bg = isNine ? '' : `background:${spec?.color || '#141518'}`;
        return `<span class="nineball-dot ${cls}" style="${bg}" title="目标 ${id} 号球">${id}</span>`;
      })
      .join(sep);
    const ruleTags: string[] = [];
    if (snap.activePuzzle.obstacleIds && snap.activePuzzle.obstacleIds.length > 0) {
      const verb = snap.activePuzzle.forbidObstacleContact ? '禁碰' : '禁进';
      ruleTags.push(`<span style="font-size:11px;color:#fca5a5">🚫 ${verb}:${snap.activePuzzle.obstacleIds.join('/')}号</span>`);
    }
    if (snap.activePuzzle.requireBankShot) {
      ruleTags.push('<span style="font-size:11px;color:#fde047">🔁 须一库翻袋</span>');
    }
    if (snap.activePuzzle.requireCueRailFirst) {
      ruleTags.push('<span style="font-size:11px;color:#7dd3fc">🧱 须先吃库</span>');
    }
    if (snap.activePuzzle.requireComboFirstBallId !== undefined) {
      ruleTags.push(`<span style="font-size:11px;color:#fde047">⚡ 须${snap.activePuzzle.requireComboFirstBallId}传${snap.activePuzzle.targetIds[0]}</span>`);
    }
    const labelPrefix = snap.activePuzzle.strictOrder ? '按序' : '目标';
    p0Balls.innerHTML = `<span style="font-size:11px;color:#cbd5e1;margin-right:4px">${labelPrefix}</span>${targetsHtml}${
      ruleTags.length > 0 ? `<span style="margin-left:6px;display:inline-flex;gap:5px">${ruleTags.join('')}</span>` : ''
    }`;
  } else if (isSnooker) {
    nineballStrip.classList.add('hidden');
    const renderSnookerCardScore = (el: HTMLElement, playerIdx: 0 | 1) => {
      const score = snap.snookerScores[playerIdx];
      const oppScore = snap.snookerScores[1 - playerIdx];
      const diff = score - oppScore;
      const isTurn = snap.currentPlayer === playerIdx && snap.phase !== 'game-over';
      const brk = isTurn && snap.snookerBreak > 0
        ? `<span class="snooker-break-pill ${snap.snookerBreak >= 50 ? 'century' : ''}">单杆 ${snap.snookerBreak}</span>`
        : !isPractice && diff !== 0
          ? `<span style="font-size:10.5px;color:${diff > 0 ? '#86efac' : '#fca5a5'}">${diff > 0 ? `+${diff}` : diff}</span>`
          : '';
      el.innerHTML = `<div class="snooker-score-row"><span class="snooker-score-num">${score}</span>${brk}</div>`;
    };
    renderSnookerCardScore(p0Balls, 0);
    if (!isPractice) renderSnookerCardScore(p1Balls, 1);

    snookerStrip.classList.toggle('hidden', snap.isReplaying);
    if (!snap.isReplaying) {
      const colorsAliveSet = new Set(snap.snookerColorsAlive);
      const lowestColorId = SNOOKER.COLOR_IDS.find((cid) => colorsAliveSet.has(cid)) ?? null;
      const redTarget = snap.snookerTargetPhase === 'red' && snap.snookerRedsRemaining > 0;
      const colorDots = SNOOKER.COLOR_IDS.map((cid) => {
        const info = SNOOKER_BALLS[cid];
        const alive = colorsAliveSet.has(cid);
        const isTarget =
          alive &&
          (snap.snookerTargetPhase === 'color' ||
            (snap.snookerTargetPhase === 'colors-order' && cid === lowestColorId) ||
            (snap.snookerTargetPhase === 'respotted-black' && cid === 21));
        return `<span class="snooker-color-dot ${alive ? '' : 'is-potted'} ${isTarget ? 'is-target' : ''}" style="background:${info.color}" title="${info.name} (${info.points}分)">${info.points}</span>`;
      }).join('');
      snookerStrip.innerHTML = `<span class="snooker-red-pill ${redTarget ? 'is-target' : ''}" title="剩余红球">🔴×${snap.snookerRedsRemaining}</span>${colorDots}<span class="snooker-rem-pts">剩${snap.snookerRemainingPoints}分</span>`;
    }
  } else if (isNineBall) {
    snookerStrip.classList.add('hidden');
    const renderNinePlayerInfo = (el: HTMLElement, playerIdx: 0 | 1) => {
      const f = snap.consecutiveFouls[playerIdx];
      const foulHtml =
        f > 0
          ? `<span class="foul-warn-pill ${f >= 2 ? 'danger' : ''}">${f >= 2 ? '🚨' : '⚠️'} 连犯 ${f}/3</span>`
          : `<span style="font-size:11px;color:#94a3b8">9 球先碰最小号 · 早进 9 胜</span>`;
      el.innerHTML = foulHtml;
    };
    if (isPractice) {
      p0Balls.innerHTML = `<span style="font-size:12px;color:#94a3b8">剩余 1–9 号球：${snap.remainingNineBalls.length} 颗 · 最小号 ${snap.lowestBallId ?? '-'}</span>`;
    } else {
      renderNinePlayerInfo(p0Balls, 0);
      renderNinePlayerInfo(p1Balls, 1);
    }
    nineballStrip.classList.toggle('hidden', snap.isReplaying);
    if (!snap.isReplaying) {
      const aliveSet = new Set(snap.remainingNineBalls);
      nineballStrip.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9]
        .map((id) => {
          const spec = BALL_SPECS[id];
          const alive = aliveSet.has(id);
          const isTarget = alive && id === snap.lowestBallId && !snap.pushOutActive;
          const isNine = id === 9;
          const cls = `${isNine ? 'is-nine' : ''} ${alive ? '' : 'is-potted'} ${isTarget ? 'is-target' : ''}`;
          const bg = isNine ? '' : `background:${spec?.color || '#334155'}`;
          return `<span class="nineball-dot ${cls}" style="${bg}">${id}</span>`;
        })
        .join('');
    }
  } else {
    nineballStrip.classList.add('hidden');
    snookerStrip.classList.add('hidden');
    if (isPractice) {
      const remainingTotal =
        snap.remainingSolids.length + snap.remainingStripes.length + (snap.eightAlive ? 1 : 0);
      p0Balls.innerHTML = `<span style="font-size:12px;color:#94a3b8">台面剩余目标球：${remainingTotal} 颗</span>`;
    } else {
      renderMiniBalls(p0Balls, snap.playerGroups[0], snap.remainingSolids, snap.remainingStripes, snap.eightAlive);
      renderMiniBalls(p1Balls, snap.playerGroups[1], snap.remainingSolids, snap.remainingStripes, snap.eightAlive);
    }
  }

  if(game.party.active&&game.party.plan?.rounds&&!snap.isReplaying){
    const b=game.party.d.bowling;
    for(const [i,el] of [p0Balls,p1Balls].entries()){
      ;[p0Group,p1Group][i].textContent=b.scores[i]+' 分';
      el.textContent=i===snap.currentPlayer?'本轮已入 '+b.down+' / 10 球':'等待上场';
    }
  }
  // Center pill + Bo3/Bo5 Series Score Badge
  const rulePrefix = isSnooker ? '🔴 斯诺克' : isNineBall ? '美式 9 球' : '美式 8 球';
  if (snap.isReplaying && snap.replayTitle) {
    modeLabel.textContent = `🎬 ${snap.replayTitle}`;
  } else if (isPuzzle && snap.activePuzzle) {
    modeLabel.textContent = `🧩 第 ${snap.activePuzzle.id} 关 · ${snap.activePuzzle.title}`;
  } else if (isSnooker) {
    // Ultra-slim 2-line Snooker header so top-down center pocket is NEVER occluded!
    const activeName = snap.playerNames[snap.currentPlayer];
    const compactTurn =
      snap.phase === 'game-over'
        ? '本局结束'
        : snap.phase === 'shooting'
          ? '滚球中…'
          : snap.phase === 'ai-thinking'
            ? 'AI 思考中'
            : snap.phase === 'ball-in-hand'
              ? 'D区摆球'
              : `轮到 ${activeName}`;
    const seriesInline =
      snap.matchFormat > 1 && !isSingleBoard
        ? ` · ${snap.matchScores[0]}:${snap.matchScores[1]}`
        : '';
    modeLabel.textContent = `🔴 斯诺克${seriesInline} · ${compactTurn}`;
  } else {
    modeLabel.textContent =
      snap.mode === 'ai'
        ? `${rulePrefix} · 人机 (${diffLabel})`
        : snap.mode === 'lan'
          ? `📡 ${rulePrefix} · 局域网对战`
          : snap.mode === 'pvp'
            ? `${rulePrefix} · 双人同屏`
            : `${rulePrefix} · 自由练习`;
  }

  if(game.party.active && !snap.isReplaying && game.party.plan?.rounds)modeLabel.textContent=game.party.plan.solo?'保龄球 · 个人挑战':'台球保龄球';
  turnStatus.classList.toggle('hidden', isSnooker && !snap.isReplaying);

  if (snap.matchFormat > 1 && !isSingleBoard && !snap.isReplaying && !isSnooker) {
    seriesScoreBadge.textContent = `Bo${snap.matchFormat} · 第 ${snap.rackNumber} 局 · ${snap.matchScores[0]} : ${snap.matchScores[1]}`;
    seriesScoreBadge.classList.remove('hidden');
  } else {
    seriesScoreBadge.classList.add('hidden');
  }

  if (snap.isReplaying) {
    turnStatus.textContent = snap.replayPaused ? '回放已暂停 · 可拖动进度条或走动观察' : '全局回放中 · 可切俯视 / 走动观察';
  } else if (isPuzzle && snap.activePuzzle) {
    const rem = Math.max(0, snap.activePuzzle.maxShots - snap.puzzleShotsTaken);
    if (snap.phase === 'shooting') {
      turnStatus.textContent = '球体滚动中…';
    } else if (snap.phase === 'game-over') {
      turnStatus.textContent = snap.puzzleResult === 'won' ? '🏆 闯关成功！' : '❌ 挑战失败';
    } else {
      turnStatus.textContent = `剩余 ${rem} 杆 · 剩余目标球 ${snap.puzzleRemainingTargetIds.length} 颗`;
    }
  } else if (snap.phase === 'game-over') {
    turnStatus.textContent = '比赛结束';
  } else if (snap.phase === 'push-out-decision') {
    turnStatus.textContent = `${snap.playerNames[snap.currentPlayer]} · 选择接受推杆或交还球权`;
  } else if (snap.phase === 'shooting') {
    turnStatus.textContent = '球体滚动中…';
  } else if (snap.phase === 'ai-thinking') {
    turnStatus.textContent = 'AI 瞄准思考中…';
  } else if (snap.phase === 'remote-turn') {
    turnStatus.textContent = `等待 ${snap.playerNames[snap.currentPlayer]} 出杆…`;
  } else if (snap.phase === 'ball-in-hand') {
    turnStatus.textContent = `${snap.playerNames[snap.currentPlayer]} · 摆放自由球`;
  } else if (snap.isBreakShot) {
    turnStatus.textContent = `${snap.playerNames[snap.currentPlayer]} · 开球`;
  } else if (snap.pushOutActive) {
    turnStatus.textContent = `${snap.playerNames[snap.currentPlayer]} · 🚀 Push Out 推杆`;
  } else if (isNineBall && snap.lowestBallId !== null && !isPractice) {
    turnStatus.textContent = `轮到 ${snap.playerNames[snap.currentPlayer]} · 先碰 ${snap.lowestBallId} 号`;
  } else {
    turnStatus.textContent = `轮到 ${snap.playerNames[snap.currentPlayer]}`;
  }

  // Camera, First-Person Walk & Spectator UI state
  const isFreeRoam = snap.cameraMode === 'freeroam';
  btnCamera.classList.toggle('active', snap.cameraMode === 'topdown');
  cameraLabel.textContent = snap.cameraMode === 'topdown' ? '3D视角' : '俯视';

  btnFreeroam.classList.toggle('active', isFreeRoam);
  freeroamIcon.textContent = isFreeRoam ? '🎯' : '🚶';
  freeroamLabel.textContent = isFreeRoam ? '回球杆' : '走动';

  // Hide shooting controls while spectating, replaying, Push Out deciding, editing custom puzzle, OR walking around
  const hideShootUi =
    snap.isSpectator ||
    isFreeRoam ||
    snap.isReplaying ||
    snap.isPuzzleDemo ||
    snap.practiceEditMode ||
    snap.puzzleEditorActive ||
    snap.phase === 'push-out-decision';
  hudRight.classList.toggle('hidden', hideShootUi);
  if (hideShootUi) {
    spinPopover.classList.add('hidden');
  }
  hudLeft.classList.toggle('hidden', (snap.isSpectator && !snap.isReplaying) || snap.puzzleEditorActive);
  fineAimWidget.classList.toggle('hidden', hideShootUi);
  btnCueLock.classList.toggle('hidden', hideShootUi);
  btnCueLock.classList.toggle('active', snap.cueLocked);
  cueLockIcon.textContent = snap.cueLocked ? '🔒' : '🔓';
  cueLockLabel.textContent = snap.cueLocked ? '观景中' : '锁杆';

  // Practice Sandbox Toolbar, Position Coach Pill, & Ball Drag-Edit Tray
  const showPracticeSandbox =
    !snap.inMenu && !snap.isReplaying && snap.mode === 'practice' && !isFreeRoam && !snap.puzzleEditorActive;
  practiceSandboxBar.classList.toggle('hidden', !showPracticeSandbox);
  if (showPracticeSandbox) {
    btnPracticeUndo.disabled = !snap.practiceCanUndo || snap.phase === 'shooting';
    btnPracticeUndo.style.opacity = btnPracticeUndo.disabled ? '0.45' : '1';
    btnPracticeEdit.classList.toggle('active', snap.practiceEditMode);
    btnPracticeCoach.classList.toggle('active', snap.positionCoachEnabled);
  } else {
    practiceDrillsPopover.classList.add('hidden');
  }

  // v1.2.1 3D Custom Puzzle Editor Bottom Dock
  const showEditorDock = !snap.inMenu && snap.puzzleEditorActive && snap.puzzleEditorDraft !== null;
  puzzleEditorDock.classList.toggle('hidden', !showEditorDock);
  if (showEditorDock && snap.puzzleEditorDraft) {
    const d = snap.puzzleEditorDraft;
    const tCount = d.balls.filter((b) => b.id !== 0 && b.role === 'target').length;
    const oCount = d.balls.filter((b) => b.id !== 0 && b.role === 'obstacle').length;
    const rules = describeCustomPuzzleRules(d);
    const verifiedBadge = d.verifiedClear ? ' · ✅已实测' : '';
    editorDockTitle.textContent = `✏️ ${d.title || '自创残局'}`;
    editorDockSummary.textContent = `限 ${d.maxShots} 杆（${d.parShots} 杆 3★）· 🎯${tCount}目标 🚧${oCount}障碍${rules.length ? ` · ${rules.join(' ')}` : ''}${verifiedBadge}`;
    modeLabel.textContent = `🛠️ 3D 残局编辑器 · ${d.title || '自创残局'}`;
    turnStatus.textContent = '拖拽台面任意球摆位 · 点击底部球号设置目标/障碍球';
    const roleMap = new Map<number, string>();
    for (const b of d.balls) roleMap.set(b.id, b.role);
    editorBallStrip.innerHTML = Array.from({ length: 15 }, (_, idx) => {
      const id = idx + 1;
      const r = roleMap.get(id);
      const cls = r === 'target' ? 'role-target' : r === 'obstacle' ? 'role-obstacle' : '';
      const icon = r === 'target' ? '🎯' : r === 'obstacle' ? '🚧' : '';
      return `<button type="button" class="editor-ball-btn ${cls}" data-ed-ball="${id}">${icon}${id}</button>`;
    }).join('');
  }

  const showCoachPill =
    showPracticeSandbox &&
    snap.positionCoachEnabled &&
    !snap.practiceEditMode &&
    Boolean(snap.positionCoachLabel);
  positionCoachPill.classList.toggle('hidden', !showCoachPill);
  if (showCoachPill) {
    positionCoachPill.classList.toggle('in-zone', snap.positionCoachInZone);
    positionCoachPill.textContent = snap.positionCoachInZone
      ? `✨ 停点已落入绿区！(${snap.positionCoachLabel})`
      : `🎯 ${snap.positionCoachLabel}`;
  }

  practiceEditTray.classList.toggle('hidden', !(showPracticeSandbox && snap.practiceEditMode));
  if (showPracticeSandbox && snap.practiceEditMode) {
    renderPracticeEditBallsTray(snap);
  }

  homeReplayCount.textContent = String(snap.savedReplayCount);
  homeReplayCount.classList.toggle('hidden', snap.savedReplayCount <= 0);
  btnReplayShot.classList.toggle('hidden', !snap.canReplay);
  btnGameoverReplay.classList.toggle('hidden', !snap.canReplay);
  btnGameoverReplayFull.classList.toggle('hidden', !snap.canReplay);
  btnReplayTakeover.classList.toggle('hidden',snap.mode==='lan'||snap.arenaModeActive);
  btnReplayMiniTakeover.classList.toggle('hidden',snap.mode==='lan'||snap.arenaModeActive);
  replayBar.classList.toggle('hidden', !snap.isReplaying);
  replayMiniPill.classList.toggle('hidden', !snap.isReplaying);
  if (!snap.isReplaying) {
    replayBar.classList.remove('collapsed');
    replayMiniPill.classList.remove('visible');
  }
  if (snap.isReplaying) {
    const playIcon = snap.replayPaused || snap.replayFinished ? '▶' : '⏸';
    btnReplayPlayPause.textContent = playIcon;
    btnReplayMiniPlayPause.textContent = playIcon;
    replaySpeedSlider.value = snap.replaySpeed.toFixed(2);
    replaySpeedVal.textContent = `${snap.replaySpeed.toFixed(2)}×`;
    replayTimeTotal.textContent = formatReplayTime(snap.replayDuration);
    syncReplayTimelineMarkers(snap);
    updateReplayProgressVisual(
      snap.replayTime,
      snap.replayDuration,
      snap.replayShotIndex,
      snap.replayShotCount,
      snap.replayShooterName || ''
    );
  } else {
    lastRenderedTimelineSig = '';
  }

  // Call Pocket Selector Bar
  const showCpBar =
    snap.needsCallPocket &&
    snap.phase === 'aiming' &&
    !snap.isSpectator &&
    !snap.isReplaying &&
    !isFreeRoam;
  callPocketBar.classList.toggle('hidden', !showCpBar);
  if (showCpBar) {
    cpLabel.textContent =
      snap.calledPocket !== null ? `🎯 目标：${POCKET_NAMES[snap.calledPocket]}` : '🎯 请指定袋口';
    cpBtns.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.pocket) === snap.calledPocket);
    });
  }

  walkControls.classList.toggle('hidden', !isFreeRoam || (!snap.isReplaying && snap.phase === 'ball-in-hand'));
  walkHeightControls.classList.toggle('hidden', !isFreeRoam || (!snap.isReplaying && snap.phase === 'ball-in-hand'));
  freeroamBanner.classList.toggle(
    'hidden',
    snap.isSpectator || snap.isReplaying || !isFreeRoam || snap.phase === 'ball-in-hand'
  );
  spectatorBar.classList.toggle('hidden', !snap.isSpectator);
  if (snap.isSpectator) {
    btnSpecFollow.classList.toggle('active', snap.spectatorViewMode === 'follow');
    btnSpecFree.classList.toggle('active', snap.spectatorViewMode === 'freeroam');
    btnSpecJudge.classList.toggle('hot', snap.canJudgeNow && snap.spectatorJudgeHot && !snap.localJudgePickerOpen);
    btnSpecJudge.classList.toggle('active', snap.localJudgePickerOpen);
    btnSpecJudge.classList.toggle('disabled-soft', !snap.canJudgeNow);
    btnSpecJudge.textContent = `🪧 举牌 (${snap.localJudgesRemaining}/${snap.judgeLimitPerMatch})`;
    btnSpecJudge.title = snap.localJudgePickerOpen
      ? `已冻结选手出杆，请选择分数或再次点击取消（剩余 ${snap.judgeFreezeRemainingSec.toFixed(1)}s）`
      : snap.canJudgeNow
        ? `本杆已停稳，点击举牌打分并冻结选手出杆（剩余 ${snap.localJudgesRemaining} 次）`
        : snap.judgeBlockedReason || '等待本杆击球结束后举牌';
    judgeQuotaHint.textContent =
      snap.localJudgePickerOpen && snap.phase !== 'game-over'
        ? `🧊 已冻结出杆 · 剩余 ${snap.judgeFreezeRemainingSec.toFixed(1)}s`
        : snap.canJudgeNow
          ? `剩余 ${snap.localJudgesRemaining}/${snap.judgeLimitPerMatch} 次`
          : `⏳ ${snap.judgeBlockedReason || '等待出杆结束'}`;
    judgeScoreBtns.querySelectorAll<HTMLButtonElement>('button[data-score]').forEach((b) => {
      b.disabled = !snap.canJudgeNow;
    });
    if (!snap.canJudgeNow || !snap.localJudgePickerOpen) {
      judgeScorePopover.classList.add('hidden');
      if (!snap.canJudgeNow && snap.localJudgePickerOpen) {
        game.setLocalJudgePickerOpen(false);
      }
    } else {
      judgeScorePopover.classList.remove('hidden');
    }
    btnSpecFast.classList.toggle('hidden', !snap.isAiVsAiMatch);
    btnSpecFast.classList.toggle('active', snap.spectateFastForward);
    btnSpecFast.textContent = snap.spectateFastForward ? '⏩ 2.2×' : '⏩ 加速';
  } else {
    judgeScorePopover.classList.add('hidden');
    if (snap.localJudgePickerOpen) {
      game.setLocalJudgePickerOpen(false);
    }
  }

  // Broadcast Audience Judge Average Banner
  if (!snap.inMenu && snap.judgeAverageText) {
    judgeAvgBanner.textContent = snap.judgeAverageText;
    judgeAvgBanner.classList.remove('hidden');
  } else {
    judgeAvgBanner.classList.add('hidden');
  }

  // Spin dots & Elevation readout
  const miniPctX = 50 + snap.spinX * 38;
  const miniPctY = 50 - snap.spinY * 38;
  spinMiniDot.style.left = `${miniPctX}%`;
  spinMiniDot.style.top = `${miniPctY}%`;
  spinPadDot.style.left = `${50 + snap.spinX * 42}%`;
  spinPadDot.style.top = `${50 - snap.spinY * 42}%`;
  const desc = describeSpin(snap.spinX, snap.spinY);
  const isElevated = snap.elevationDeg > 10;
  btnSpin.classList.toggle('elevated', isElevated);
  spinMiniLabel.textContent = isElevated ? `${desc.short}·${snap.elevationDeg}°` : desc.short;
  spinReadout.textContent = desc.full;

  elevationSlider.value = String(snap.elevationDeg);
  const isJumpReady = snap.elevationDeg >= 35 && Math.abs(snap.spinX) < 0.38;
  const elevTag = isJumpReady
    ? '跳球越障 (Jump)'
    : snap.elevationDeg >= 45
      ? '强弧线扎杆'
      : snap.elevationDeg >= 20
        ? '弧线扎杆'
        : '平杆';
  elevationVal.textContent = `${snap.elevationDeg}° · ${elevTag}`;
  elevationPresets.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.elev) === snap.elevationDeg);
  });

  // Power bar visual sync + last-shot memory tick + power-lock controls + aiming focus fade
  const isChargingShot = snap.phase === 'aiming' && snap.power >= 0.04 && !snap.isSpectator && !snap.isReplaying;
  gameHud.classList.toggle('power-focus', isChargingShot);
  const pPct = Math.round(snap.power * 100);
  const trackH = powerTrack.clientHeight || 236;
  const maxTravel = Math.max(60, trackH - 104);
  powerFill.style.height = `${pPct}%`;
  powerCueHandle.style.top = `${24 + snap.power * maxTravel}px`;
  powerPct.textContent = snap.power > 0.01 ? (snap.power < 0.04 ? '取消' : `${pPct}%`) : '拉杆';

  if (snap.lastShotPower !== null) {
    const lastPct = Math.round(snap.lastShotPower * 100);
    powerMemoryTick.classList.remove('hidden');
    powerMemoryTick.style.top = `${lastPct}%`;
    powerMemoryLabel.textContent = `上次${lastPct}%`;
  } else {
    powerMemoryTick.classList.add('hidden');
  }

  btnPowerLock.classList.toggle('active', snap.powerLockMode);
  powerLockIcon.textContent = snap.powerLockMode ? '🔒' : '🔓';
  powerLockLabel.textContent = snap.powerLockMode ? '锁力' : '直发';

  const showLockBar =
    (snap.powerLockMode || snap.judgeHeldPower) && snap.phase === 'aiming' && snap.power >= 0.04;
  powerLockBar.classList.toggle('hidden', !showLockBar);
  if (showLockBar) {
    lockedPowerReadout.textContent =
      snap.judgeHeldPower && !snap.powerLockMode ? `已暂存 ${pPct}%` : `锁定 ${pPct}%`;
    const fireBtn = btnFireLocked as HTMLButtonElement;
    if (snap.judgeFreezeActive) {
      fireBtn.disabled = true;
      fireBtn.classList.add('freeze-wait');
      fireBtn.textContent = `⏳ 等待举牌 (${snap.judgeFreezeRemainingSec.toFixed(1)}s)`;
    } else {
      fireBtn.disabled = false;
      fireBtn.classList.remove('freeze-wait');
      fireBtn.textContent = '击球 (Space)';
    }
  }

  // Ball-in-hand banner
  bihBanner.classList.toggle('hidden', snap.phase !== 'ball-in-hand');
  if (snap.phase === 'ball-in-hand') {
    bihText.textContent = snap.inSnookerD
      ? '斯诺克 D 区自由球：在绿色半圆 D 区内滑动摆放母球'
      : snap.behindHeadString
        ? '开球线后自由球：在屏幕任意处滑动摆球（慢滑更精细）'
        : '全桌自由球：在屏幕任意处滑动摆球（慢滑更精细）';
    (btnConfirmBih as HTMLButtonElement).disabled = !snap.placementValid;
    btnConfirmBih.style.opacity = snap.placementValid ? '1' : '0.45';
  }

  // Nine-Ball Push Out offer & opponent decision banners
  const isLocalHumanShooter =
    !snap.isSpectator &&
    !snap.isReplaying &&
    !isFreeRoam &&
    (snap.mode === 'pvp' ||
      (snap.mode === 'ai' && snap.currentPlayer === 0) ||
      (snap.mode === 'lan' && snap.currentPlayer === snap.localPlayerIndex));
  const showPushOutOffer =
    snap.ruleVariant === '9ball' &&
    snap.phase === 'aiming' &&
    isLocalHumanShooter &&
    (snap.pushOutAvailable || snap.pushOutActive);
  pushoutOfferBar.classList.toggle('hidden', !showPushOutOffer);
  if (showPushOutOffer) {
    if (snap.pushOutActive) {
      pushoutOfferText.textContent = '🚀 推杆已激活：可将母球推至任意安全位置（不限先碰最小号）';
      btnDeclarePushout.classList.add('hidden');
    } else {
      pushoutOfferText.textContent = '🚀 开球后首杆 · 可声明 Push Out 推杆';
      btnDeclarePushout.classList.remove('hidden');
    }
  }

  const showPushOutDecision =
    snap.ruleVariant === '9ball' &&
    snap.phase === 'push-out-decision' &&
    !snap.isSpectator &&
    !snap.isReplaying;
  pushoutDecisionBar.classList.toggle('hidden', !showPushOutDecision);
  if (showPushOutDecision) {
    const pusherName = snap.playerNames[snap.pushOutShooter] || '对手';
    const deciderName = snap.playerNames[snap.currentPlayer] || '你';
    pushoutDecisionText.textContent = `${pusherName} 已推杆 · 请 ${deciderName} 选择：`;
  }

  // Gentle non-disruptive freeze notice for active shooter while audience judge pan is playing
  const showJudgeFreezeForShooter =
    !snap.inMenu &&
    !snap.isReplaying &&
    !snap.isSpectator &&
    snap.judgeFreezeActive &&
    (snap.phase === 'aiming' || snap.phase === 'ball-in-hand' || snap.phase === 'push-out-decision') &&
    (snap.mode === 'pvp' ||
      (snap.mode === 'ai' && snap.currentPlayer === snap.localPlayerIndex) ||
      (snap.mode === 'lan' && snap.currentPlayer === snap.localPlayerIndex));
  judgeFreezeBanner.classList.toggle('hidden', !showJudgeFreezeForShooter);
  if (showJudgeFreezeForShooter) {
    const who = snap.judgeFreezeText ? `${snap.judgeFreezeText} · ` : '';
    judgeFreezeBanner.textContent = `🪧 ${who}暂不能出杆，等待举牌完毕 (${snap.judgeFreezeRemainingSec.toFixed(1)}s) · 可继续瞄准调力`;
  }

  // Slow-motion highlight OR Broadcast Director Close-Up badge
  const activeBannerLabel = snap.directorCloseUpLabel || snap.slowMoLabel;
  if (activeBannerLabel) {
    slowmoBadge.textContent = activeBannerLabel;
    slowmoBadge.classList.remove('hidden');
  } else {
    slowmoBadge.classList.add('hidden');
  }

  // Victory / Rack-Finished / Puzzle-Finished modal (hidden temporarily while watching Instant Replay!)
  if (snap.phase === 'game-over' && isPuzzle && snap.activePuzzle && !snap.isReplaying) {
    gameoverModal.classList.remove('hidden');
    btnGameoverPuzzleSelect.classList.toggle('hidden', snap.isDailyChallenge);
    btnGameoverEditPuzzle.classList.toggle('hidden', !(snap.isCustomPuzzle && snap.customPuzzleFromEditor));
    btnGameoverSharePuzzle.classList.toggle('hidden', !snap.isCustomPuzzle);
    if (snap.puzzleResult === 'won') {
      const starsStr = '⭐'.repeat(snap.puzzleStarsEarned);
      winnerTitle.textContent = snap.isDailyChallenge
        ? `📅 每日一题通关！${starsStr}`
        : snap.isCustomPuzzle
          ? `🛠️ 残局「${snap.activePuzzle.title}」通关！${starsStr}`
          : `🎉 第 ${snap.activePuzzle.id} 关通关！${starsStr}`;
      winnerReason.textContent = snap.winReason || '精彩绝伦的清台！';
      const hasNext = !snap.isDailyChallenge && !snap.isCustomPuzzle && snap.activePuzzle.id < PUZZLE_LEVELS.length;
      btnPlayAgain.textContent = hasNext ? `下一关（第 ${snap.activePuzzle.id + 1} 关）➔` : '↺ 再试一次';
    } else {
      winnerTitle.textContent = snap.isDailyChallenge
        ? `📅 每日一题挑战失败`
        : snap.isCustomPuzzle
          ? `💥 「${snap.activePuzzle.title}」挑战失败`
          : `💥 第 ${snap.activePuzzle.id} 关挑战失败`;
      winnerReason.textContent = snap.winReason || '差一点就成了，换个杆法再试一次！';
      btnPlayAgain.textContent = '↺ 重试本关';
    }
  } else if (snap.phase === 'game-over' && snap.winner !== null && !snap.isReplaying) {
    gameoverModal.classList.remove('hidden');
    btnGameoverPuzzleSelect.classList.add('hidden');
    btnGameoverEditPuzzle.classList.add('hidden');
    btnGameoverSharePuzzle.classList.add('hidden');
    const isSeriesOngoing = snap.matchFormat > 1 && snap.matchWinner === null && snap.mode !== 'practice';
    if (isSeriesOngoing) {
      winnerTitle.textContent = `${snap.playerNames[snap.winner]} 拿下第 ${snap.rackNumber} 局！`;
      winnerReason.textContent = `当前大比分 ${snap.matchScores[0]} : ${snap.matchScores[1]}（Bo${snap.matchFormat} 抢${Math.ceil(snap.matchFormat / 2)}）· ${snap.winReason || ''}`;
      btnPlayAgain.textContent = `开始第 ${snap.rackNumber + 1} 局`;
    } else {
      const scoreSuffix =
        snap.matchFormat > 1 && snap.mode !== 'practice'
          ? `（总比分 ${snap.matchScores[0]} : ${snap.matchScores[1]}）`
          : '';
      winnerTitle.textContent = `🏆 ${snap.playerNames[snap.winner]} 夺得胜利${scoreSuffix}`;
      winnerReason.textContent = snap.winReason || '精彩绝伦的对局！';
      if(game.party.plan?.solo)winnerTitle.textContent='个人挑战完成';
      btnPlayAgain.textContent = snap.matchFormat > 1 && snap.mode !== 'practice' ? '再来一轮' : '再来一局';
    }
  } else {
    gameoverModal.classList.add('hidden');
    btnGameoverPuzzleSelect.classList.add('hidden');
  }

  document.getElementById('btn-result-settings')!.classList.toggle('hidden',!(snap.mode==='lan'||snap.arenaModeActive));
  if(snap.phase==='game-over' && (snap.mode==='lan'||snap.arenaModeActive))refreshPlayAgain();
  else btnPlayAgain.removeAttribute('disabled');
  // Dedicated gleaming Gold Coin Reward Card inside Game Over / Clear modal!
  if (!gameoverModal.classList.contains('hidden') && snap.lastMatchCoinReward && snap.lastMatchCoinReward.delta > 0) {
    const r = snap.lastMatchCoinReward;
    goCoinDelta.textContent = `+${r.delta} 奖励币`;
    goCoinReason.textContent = r.reason;
    goCoinBalance.textContent = snap.testModeActive || r.isTestMode ? '∞ 🪙' : `${r.balance} 🪙`;
    gameoverCoinCard.classList.remove('hidden');
  } else {
    gameoverCoinCard.classList.add('hidden');
  }
  results?.update(snap);
}

let replayScrubbing = false;
let lastRenderedTimelineSig = '';

function formatReplayTime(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

function updateReplayProgressVisual(
  timeSec: number,
  totalSec: number,
  shotIdx: number,
  shotCount: number,
  shooterName: string
): void {
  const ratio = totalSec > 0.001 ? Math.max(0, Math.min(1, timeSec / totalSec)) : 0;
  const curFormatted = formatReplayTime(timeSec);
  replayTimeCur.textContent = curFormatted;
  replayMiniTime.textContent = curFormatted;
  replayTimeTotal.textContent = formatReplayTime(totalSec);
  replayProgressFill.style.width = `${(ratio * 100).toFixed(2)}%`;
  if (!replayScrubbing) {
    replayScrubber.value = String(Math.round(ratio * 1000));
  }
  const doneSuffix = totalSec > 0.01 && timeSec >= totalSec - 0.02 ? ' · 完' : '';
  replayStatusText.textContent = `第 ${shotIdx + 1}/${Math.max(1, shotCount)} 杆 · ${shooterName || '球手'}${doneSuffix}`;
}

function syncReplayTimelineMarkers(snap: HudSnapshot): void {
  const sig = `${snap.replayDuration.toFixed(3)}|${snap.replayShotCount}|${snap.replayPots.map((p) => `${p.ballId}@${p.timeSec.toFixed(2)}`).join(',')}`;
  if (sig === lastRenderedTimelineSig) return;
  lastRenderedTimelineSig = sig;

  const total = Math.max(0.01, snap.replayDuration);
  replayShotTicks.innerHTML = snap.replayShots
    .slice(1)
    .map((s) => {
      const pct = Math.max(0, Math.min(100, (s.startSec / total) * 100));
      return `<span class="replay-shot-tick" style="left:${pct.toFixed(2)}%" title="第 ${s.shotIndex + 1} 杆 (${escapeHtml(s.shooterName)})"></span>`;
    })
    .join('');

  const isSnookerReplay = snap.ruleVariant === 'snooker';
  replayPotMarkers.innerHTML = snap.replayPots
    .map((p, idx) => {
      const pct = Math.max(1.5, Math.min(98.5, (p.timeSec / total) * 100));
      const isCue = p.ballId === 0;
      if (isSnookerReplay && !isCue) {
        const sInfo = SNOOKER_BALLS[p.ballId] ?? SNOOKER_BALLS[1];
        const tip = `${formatReplayTime(p.timeSec)} · ${sInfo.name}(${sInfo.points}分) → ${p.pocketName}`;
        return `<button type="button" class="pot-marker-dot" data-pot-idx="${idx}" data-tip="${escapeHtml(tip)}" style="left:${pct.toFixed(2)}%;background:${sInfo.color}" title="${escapeHtml(tip)}">${sInfo.shortName}</button>`;
      }
      const spec = BALL_SPECS[p.ballId];
      const isStripe = p.ballId >= 9 && p.ballId <= 15;
      const cls = isCue ? 'is-cue' : isStripe ? 'is-stripe' : '';
      const bgStyle = isCue
        ? ''
        : isStripe
          ? `--ball-color:${spec?.color || '#eab308'}`
          : `background:${spec?.color || '#141518'}`;
      const numText = isCue ? '白' : String(p.ballId);
      const ballDesc = isCue ? '母球洗袋' : `${p.ballId}号球`;
      const tip = `${formatReplayTime(p.timeSec)} · ${ballDesc} → ${p.pocketName}`;
      return `<button type="button" class="pot-marker-dot ${cls}" data-pot-idx="${idx}" data-tip="${escapeHtml(tip)}" style="left:${pct.toFixed(2)}%;${bgStyle}" title="${escapeHtml(tip)}">${numText}</button>`;
    })
    .join('');
}

const introPanel = document.getElementById('lan-intro')!;
const introCaption = introPanel.querySelector<HTMLElement>('.intro-caption')!;
const introFade = introPanel.querySelector<HTMLElement>('.intro-fade')!;
const introAward = document.getElementById('intro-award')!;
const introItem = document.getElementById('intro-item')!;
const introOwner = document.getElementById('intro-owner')!;
const introLevel = document.getElementById('intro-level')!;
document.getElementById('skip-intro')!.addEventListener('click',()=>game.skipIntro());
let captionKind = '';

function renderShowcase(awards: EquipmentShowcase | null, t: number): void {
  if (!awards) {
    introPanel.classList.add('hidden');
    captionKind = '';
    return;
  }
  const kind = t < INTRO.cue ? 'felt' : 'cue';
  if (kind !== captionKind) {
    if (kind === 'felt') careerUI?.intro();
    captionKind = kind;
    introPanel.classList.remove('hidden');
    const pick = awards[kind];
    introAward.textContent = (awards.localOnly ? '我的' : '全场最佳') + (kind === 'felt' ? '台呢' : '球杆');
    introItem.textContent = kind === 'felt' ? FELT_THEMES[awards.felt.id].name : CUE_SKINS[awards.cue.id].name;
    introOwner.textContent = pick.owner;
    introLevel.textContent = `熟练度 ${pick.mastery}` + (awards.localOnly ? '' : `  ·  综合 ${pick.score} 分`);
  }
  const ease = (x: number) => {
    const a = Math.min(1, Math.max(0, x));
    return a * a * (3 - 2 * a);
  };
  const enter = ease((t - (kind === 'felt' ? 0.24 : INTRO.cue)) / 0.4);
  const exit = ease((t - (kind === 'felt' ? INTRO.cue - 0.33 : INTRO.dim)) / 0.33);
  introCaption.style.opacity = String(enter * (1 - exit));
  introCaption.style.transform = `translateX(${(enter - 1) * 36}px)`;
  introFade.style.opacity = String(1 - ease(t / 0.48)
    + ease((t - INTRO.dim) / (INTRO.black - INTRO.dim)) - ease((t - INTRO.reveal) / (INTRO.end - INTRO.reveal)));
}

function roomShowcase(rack: number): EquipmentShowcase | undefined {
  const me = roomMembers.find(m => m.clientId === lanClient.clientId);
  if (me) me.equipment = game.equipment;
  return selectShowcase(roomMembers, rack);
}

// Instantiate the game
const game = new PoolGame(container, {
  selectShowcase: roomShowcase,
  onShowcase: renderShowcase,
  onEquipmentChanged: equipment => {
    if (lanClient.role === 'guest' && lanClient.connected) {
      lanClient.send({ type: 'equipment', clientId: lanClient.clientId, equipment });
    }
  },
  onHudUpdate: updateHud,
  onToast: showToast,
  onCoinGain: showCoinGainCelebration,
  onEmote: showEmoteDanmaku,
  onReplayTick: updateReplayProgressVisual,
  onLanSeriesFinished: (matchId, winnerIndex) => handleLanSeriesFinished(matchId, winnerIndex),
  onArenaMatchFinished: (matchId, winnerIndex) => handleUnifiedArenaMatchFinished(matchId, winnerIndex),
});

game.sound.bgm.onSongChange = title => {
  document.getElementById('bgm-now-playing')!.textContent = title;
};

for (const { kind, input } of masteryControls) {
  input.addEventListener('input', () => game.setTestMastery(kind, input.valueAsNumber));
}

nicknameInput.value = game.playerNickname;
nicknameInput.addEventListener('change', () => {
  game.setPlayerNickname(nicknameInput.value);
  nicknameInput.value = game.playerNickname;
});
nicknameInput.addEventListener('blur', () => {
  game.setPlayerNickname(nicknameInput.value);
  nicknameInput.value = game.playerNickname;
});

// ==================== LAN MULTIPLAYER / AI ARENA UNIFIED ROOM LOBBY ====================
wireRoomOptions();
let foyer:Config|undefined;
let roomOptions:RoomOptions={...defaults};
let roomMembers: LanRoomMember[] = [];
let lanMatchStarted = false;
let localHostRoomMode = false;
let kothEnabled = false;
let miniGamePool: QueueMiniGamePoolMode = 'random';
let kothQueue: string[] = []; // Ordered spectator clientIds waiting to step up to the table
let kothDefenderId: string | null = null;
let kothDefenderStreak = 0;

function isRoomHost(): boolean {
  return localHostRoomMode || lanClient.role === 'host';
}

const MAX_ROOM_AI = 4;
const AI_ROSTER_POOL: Array<{
  clientId: string;
  name: string;
  difficulty: AIDifficulty;
  avatarEmoji: AvatarEmoji;
  haloColor: AvatarHaloColor;
}> = [
  { clientId: 'ai_cool', name: '墨镜球王', difficulty: 'pro', avatarEmoji: 'cool', haloColor: 'emerald' },
  { clientId: 'ai_robot', name: '机械大师', difficulty: 'normal', avatarEmoji: 'robot', haloColor: 'cyan' },
  { clientId: 'ai_cowboy', name: '西部枪手', difficulty: 'easy', avatarEmoji: 'cowboy', haloColor: 'violet' },
  { clientId: 'ai_devil', name: '暗夜魔王', difficulty: 'grandmaster', avatarEmoji: 'devil', haloColor: 'crimson' },
  { clientId: 'ai_extreme', name: '极光球王', difficulty: 'extreme', avatarEmoji: 'devil', haloColor: 'gold' },
];

// Entrance Queue-Grabbing Mini-Game state
let activeMiniGameRoundId = '';
let activeMiniGameSeed = 1337;
let activeMiniGameKind: QueueMiniGameKind = 'lag';
let activeMiniGameDemoMode = false;
let activeMiniGameDurationSec = 10;
let activeMiniGameParticipants: MiniGameParticipant[] = [];
let activeMiniGameReadyIds = new Set<string>();
let activeMiniGameStarted = false;
let activeMiniGameAiTimers: number[] = [];
let minigameMisclickGuardUntil = 0;
let minigameMisclickTimer: number | null = null;
let offlineBetMode = false;
let hostMiniGameSubmissions = new Map<string, MiniGameSubmission>();
let hostMiniGameParticipants: MiniGameParticipant[] = [];
let hostMiniGameTimer: number | null = null;

// Pre-Match Spectator Betting state
interface BetRecord {
  clientId: string;
  name: string;
  pick: 0 | 1;
  amount: number;
}
let activeBetMatchId = '';
let activeBetP0Id = '';
let activeBetP1Id = '';
let activeBetP0Name = '选手 1';
let activeBetP1Name = '选手 2';
let activeBetList: BetRecord[] = [];
// openBet is cleared on entering the table. Keep the policy until the series settles.
let activeBetAiOnly = false;
const betTax = document.getElementById('bet-tax')!;
let selectedBetPick: 0 | 1 = 0;
let selectedBetAmount = 20;
let localBetLocked = false;
let hostBetCountdownTimer: number | null = null;
let hostBetSecondsLeft = 0;
let pendingBetSettledMatchId = '';

function broadcastRosterFromHost(): void {
  if (!isRoomHost()) return;
  const me = roomMembers.find(m => m.clientId === lanClient.clientId);
  if (me) me.equipment = game.equipment;
  if (lanClient.role === 'host' && !localHostRoomMode) {
    lanClient.send({
      type: 'room-roster', options:roomOptions, consent:true, hostId:lanClient.clientId,
      roomCode: lanClient.hostInfo?.roomCode,
      members: roomMembers,
      matchStarted: lanMatchStarted,
      matchFormat: game.matchFormat,
      callPocketMode: game.callPocketMode,
      ruleVariant: game.ruleVariant,
      judgeLimitPerMatch: game.judgeLimitPerMatch,
      kothEnabled,
      miniGamePool,
      kothQueue,
      kothDefenderId,
      kothDefenderStreak,
    });
  }
  renderRoomRoster();
}

function assignDesiredRole(clientId: string, desired: 'player' | 'spectator'): void {
  const member = roomMembers.find((m) => m.clientId === clientId);
  if (!member) return;
  if (desired === 'spectator' && !roomOptions.watch)return;
  if (desired === 'spectator') {
    const vacated = member.role;
    member.role = 'spectator';
    // Smart auto-fill: if local user stepped down from player0/player1 and an AI sits on the bench,
    // promote that AI onto the table so user can jump straight into VIP Spectate + Betting!
    if ((vacated === 'player0' || vacated === 'player1') && isRoomHost()) {
      const benchAi = roomMembers.find((m) => m !== member && m.role === 'spectator' && m.isAI);
      if (benchAi) {
        benchAi.role = vacated;
        kothQueue = kothQueue.filter((id) => id !== benchAi.clientId);
      }
    }
    if (kothEnabled && !kothQueue.includes(clientId)) {
      kothQueue.push(clientId);
    }
  } else {
    const p0Taken = roomMembers.some((m) => m.role === 'player0' && m.clientId !== clientId);
    const p1Taken = roomMembers.some((m) => m.role === 'player1' && m.clientId !== clientId);
    if (!p0Taken) {
      member.role = 'player0';
      kothQueue = kothQueue.filter((id) => id !== clientId);
    } else if (!p1Taken) {
      member.role = 'player1';
      kothQueue = kothQueue.filter((id) => id !== clientId);
    } else if (isRoomHost()) {
      // Allow host to smoothly reclaim a seat occupied by an AI bot
      const seatedAi =
        roomMembers.find((m) => m.role === 'player1' && m.isAI) ||
        roomMembers.find((m) => m.role === 'player0' && m.isAI);
      if (seatedAi) {
        const targetSeat = seatedAi.role;
        seatedAi.role = 'spectator';
        member.role = targetSeat;
        kothQueue = kothQueue.filter((id) => id !== clientId);
        if (kothEnabled && !kothQueue.includes(seatedAi.clientId)) {
          kothQueue.push(seatedAi.clientId);
        }
      } else {
        member.role = 'spectator';
      }
    } else {
      member.role = 'spectator';
    }
  }
}

function renderRoomRoster(): void {
  document.getElementById('room-info')!.textContent=(roomOptions.party?'✦ '+describe(roomOptions.party)+'　·　':'')+roomMembers.length+' / '+roomOptions.limit+' 席　·　'+(roomOptions.watch?'允许观战':'仅限选手')+'　·　'+(roomOptions.bets?'开放竞猜':'竞猜关闭');
  btnChooseSpectator.classList.toggle('hidden',!roomOptions.watch);
  const incompatible=isRoomHost()?roomMembers.some(m=>!m.isAI&&m.clientId!==lanClient.clientId&&!m.consent):!hostConsent;
  const lacksIntro = isRoomHost()
    ? roomMembers.some(m => !m.isAI && m.clientId !== lanClient.clientId && !m.equipment)
    : !roomMembers.find(m => m.clientId === lanClient.clientId)?.equipment;
  introCompat.classList.toggle('hidden', !lacksIntro);
  if (lacksIntro) {
    introCompat.textContent = isRoomHost()
      ? '有设备未同步装备。请让所有人更新至 v1.2.2 或更高版本，以观看相同的开场动画。'
      : '房主未同步装备，开场将展示你的装备。请让房主更新至 v1.2.2 或更高版本。';
  }
  if(incompatible){
    introCompat.classList.remove('hidden');
    introCompat.textContent='房间中有旧版本，双方确认功能需全员更新至 v1.6.2。';
  }
  const p0 = roomMembers.find((m) => m.role === 'player0');
  const p1 = roomMembers.find((m) => m.role === 'player1');
  const specs = roomMembers.filter((m) => m.role === 'spectator');
  const aiCount = roomMembers.filter((m) => m.isAI).length;
  if(p0 && p1 && game.inMenu && !lanRoomLobby.classList.contains('hidden')){
    game.scene.matchStage.prepare(game.scene.renderer,[p0.avatarEmoji||'smile',p1.avatarEmoji||'cool']);
  }

  const iconOf = (m: LanRoomMember) => avatarMarkup(m.avatarEmoji);
  const labelOf = (m: LanRoomMember) => {
    const suffix =
      m.clientId === lanClient.clientId
        ? ' (我)'
        : m.isAI
          ? ` [${AI_LABELS[m.difficulty || 'normal']}]`
          : '';
    const icon = m.equipment?.slayerFrame ? '<span class="slayer-frame roster-frame">' + iconOf(m) + '</span>' : iconOf(m);
    const badge = m.equipment?.badge;
    return icon + ' ' + escapeHtml(m.name + suffix) +
      (badge ? ' <small class="honor-name rarity'+Number(badge.rank)+'">'+escapeHtml(badgeText(badge))+'</small>' : '') +
      '<small class="net-chip" data-member="'+escapeHtml(m.clientId)+'"></small>';
  };

  rosterP0.classList.toggle('filled', Boolean(p0));
  rosterP1.classList.toggle('filled', Boolean(p1));
  rosterP0Name.innerHTML = p0 ? labelOf(p0) : '等待选手入座…';
  rosterP1Name.innerHTML = p1 ? labelOf(p1) : '等待选手入座…';

  if (specs.length === 0) {
    rosterSpecList.textContent = '暂无观战者';
  } else {
    rosterSpecList.innerHTML = specs
      .map((s) => `<span class="spec-pill">${labelOf(s)}</span>`)
      .join('');
  }

  paintNetwork();
  // KOTH Mode, Judge Quota & Queue strip sync
  lanKothSelector.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', (b.dataset.koth === '1') === kothEnabled);
  });
  lanMinigamePoolRow.classList.toggle('hidden', !kothEnabled);
  lanMinigamePoolSelector.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.mg === miniGamePool);
  });
  syncSegmented('lan-judge-limit-selector', 'limit', String(game.judgeLimitPerMatch));
  lanKothQueue.classList.toggle('hidden', !kothEnabled);
  if (kothEnabled) {
    const streakTxt = kothDefenderStreak > 0 ? ` 🔥连守${kothDefenderStreak}场` : '';
    const queueNames = kothQueue
      .map((cid, idx) => {
        const mem = roomMembers.find((m) => m.clientId === cid);
        return mem ? `#${idx + 3} ${escapeHtml(mem.name)}` : '';
      })
      .filter(Boolean);
    lanKothQueue.innerHTML = `<span>👑 擂主：${p0 ? escapeHtml(p0.name) : '待定'}${streakTxt}</span> · <span>⚔️ 挑战：${p1 ? escapeHtml(p1.name) : '待定'}</span>${
      queueNames.length > 0 ? ` · <span>候补队列：${queueNames.join(' ➔ ')}</span>` : ''
    }`;
  }

  const isHost = isRoomHost();
  lanAiControls.classList.toggle('hidden', !isHost);
  if (isHost) {
    btnLanAddAi.disabled = aiCount >= MAX_ROOM_AI||full(roomOptions,roomMembers.length);
    btnLanAddAi.style.opacity = btnLanAddAi.disabled ? '0.45' : '1';
    btnLanAddAi.textContent =
      aiCount >= MAX_ROOM_AI
        ? `🤖 AI 已满 (${aiCount}/${MAX_ROOM_AI})`
        : `➕ 增加 AI 球手 (${aiCount}/${MAX_ROOM_AI})`;
    if (lanBots.open) renderBotEditor();
    btnLanManageAi.disabled = aiCount === 0;
    btnLanManageAi.style.opacity = aiCount === 0 ? '0.45' : '1';
  }

  for (const selId of [
    'lan-rule-selector',
    'lan-format-selector',
    'lan-call-pocket-selector',
    'lan-judge-limit-selector',
    'lan-koth-selector',
    'lan-minigame-pool-selector',
  ]) {
    const wrap = document.getElementById(selId);
    if (wrap) {
      wrap.querySelectorAll('button').forEach((b) => {
        const fixed = !!roomOptions.party?.rounds&&['lan-rule-selector','lan-format-selector','lan-call-pocket-selector'].includes(selId)
        b.disabled = !isHost||fixed;
        b.style.opacity = b.disabled ? '0.60' : '1';
      });
    }
  }
  btnLanRunMinigame.classList.toggle('hidden', !(isHost && kothEnabled));
  if (isHost && kothEnabled) {
    btnLanRunMinigame.disabled = roomMembers.length < 2;
    btnLanRunMinigame.style.opacity = roomMembers.length >= 2 ? '1' : '0.45';
  }
  btnLanStartMatch.classList.toggle('hidden', !isHost);
  if (isHost) {
    const ready = Boolean(p0 && p1);
    btnLanStartMatch.disabled = !ready;
    btnLanStartMatch.style.opacity = ready ? '1' : '0.45';
    btnLanStartMatch.textContent = ready
      ? specs.length > 0
        ? '🪙 开启竞猜并开战'
        : '开始对战'
      : '需 2 名选手（可点上方「➕ 增加 AI」）';
  }
}

// A temporary trip home keeps the live table (and the host's Android server) intact.
const lanHomeTitle = btnPlayLan.querySelector('.mode-card-title')!;
const lanHomeDesc = btnPlayLan.querySelector('.mode-card-desc')!;
const lanHomeTag = btnPlayLan.querySelector('.mode-card-tag')!;
const lanHomeLabels = [lanHomeTitle.textContent, lanHomeDesc.textContent, lanHomeTag.textContent];
const awayUntil = new Map<string, number>();
let hostId='';
const latencies=new Map<string,{ms:number,time:number}>();
const netLog=document.getElementById('net-log')!;
const netLive=document.getElementById('net-live')!;
const retryNow=document.getElementById('retry-now') as HTMLButtonElement;
const networkTime=document.getElementById('network-time') as HTMLProgressElement;
function logNetwork(id:string,event:string){
  if(lanClient.role!=='host')return;
  const row=document.createElement('div');
  row.textContent=new Date().toLocaleTimeString()+' · '+(roomMembers.find(m=>m.clientId===id)?.name||'玩家')+' '+event;
  const list=netLog.lastElementChild!;
  list.prepend(row);
  if(list.childElementCount>12)list.lastChild?.remove();
}
function networkLabel(member:LanRoomMember){
  const id=member.clientId, until=awayUntil.get(id);
  if(member.isAI)return '本地 AI';
  if(until)return '🔴 重连 '+Math.max(0,Math.ceil((until-Date.now())/1000))+'s';
  if(id===(isRoomHost()?lanClient.clientId:hostId))return '房主';
  const rec=latencies.get(id);
  if(!rec)return '测量中';
  if(Date.now()-rec.time>6500)return '🔴 等待响应';
  const ms=rec.ms;
  return (ms<=60?'🟢 流畅':ms<=120?'🟡 良好':ms<=200?'🟠 较慢':'🔴 不稳定')+' '+ms+'ms';
}
function paintNetwork(){
  netLog.classList.toggle('hidden',lanClient.role!=='host');
  for(const chip of lanRoomLobby.querySelectorAll<HTMLElement>('.net-chip')){
    const m=roomMembers.find(member=>member.clientId===chip.dataset.member);
    if(m && chip.textContent!==networkLabel(m))chip.textContent=networkLabel(m);
  }
  const live=!openBet && lanMatchStarted && !game.inMenu && !game.showingIntro && !awayUntil.has(lanClient.clientId) && game.phase!=='game-over' && lanClient.connected;
  netLive.classList.toggle('hidden',!live);
  if(live){
    const labels=roomMembers.filter(m=>!m.isAI && m.clientId!==(isRoomHost()?lanClient.clientId:hostId))
      .map(m=>m.name+' '+networkLabel(m));
    const summary=labels.join('　');
    if(netLive.textContent!==summary)netLive.textContent=summary;
  }
}
retryNow.addEventListener('click',()=>lanClient.retryNow());
window.setInterval(()=>{
  if(!roomMembers.length)return;
  paintNetwork();
  if(!lanClient.connected && lanClient.secondsLeft){
    networkTime.value=lanClient.secondsLeft;
    reconnectText.textContent='正在重连房主，剩余 '+lanClient.secondsLeft+' 秒';
  }
},500);
let graceTimer: number | null = null;
let roomAction = 0;
let roomBusy = false;
let lastSeriesFinished='';
let openBet: Extract<LanMessage, { type: 'bet-open' }> | null = null;

function showRoomControls(inRoom: boolean): void {
  if (!inRoom) lanBots.close();
  tabLanJoin.parentElement!.classList.toggle('hidden', inRoom);
  lanRoomLobby.classList.toggle('hidden', !inRoom);
  lanHostIdle.classList.toggle('hidden', inRoom);
  lanHostActive.classList.toggle('hidden', !inRoom || !isRoomHost());
  if (inRoom) {
    lanJoinPanel.classList.add('hidden');
    lanHostPanel.classList.toggle('hidden', !isRoomHost());
    void lanClient.stopDiscovery();
    lanRoomLobby.closest('.lan-card')!.scrollTop = 0;
  } else {
    switchLanTab('join');
    renderLanRoomList([]);
  }
}

function leaveLanRoom(message?: string): void {
  foyer=undefined;
  document.getElementById('party-room')!.textContent='';
  if(game.inMenu)game.party.stop();
  results?.close();
  dismissVote();
  consent.reset();
  hostConsent=false;
  approvedMatchId=undefined;
  closeJudgeScorePopover(true);
  roomAction++;
  roomBusy = false;
  if (hostBetCountdownTimer !== null) window.clearInterval(hostBetCountdownTimer);
  hostBetCountdownTimer = null;
  if (graceTimer !== null) window.clearInterval(graceTimer);
  graceTimer = null;
  awayUntil.clear();
  game.setExternalReconnectNotice(null);
  latencies.clear();
  hostId='';
  netLog.lastElementChild!.replaceChildren();
  netLive.classList.add('hidden');
  reconnectBanner.classList.add('hidden');
  retryNow.classList.add('hidden');
  [lanHomeTitle.textContent, lanHomeDesc.textContent, lanHomeTag.textContent] = lanHomeLabels;
  clearMiniGameTimers();
  activeMiniGameRoundId = '';
  miniGameCtrl.stop();
  minigameModal.classList.add('hidden');
  betModal.classList.add('hidden');
  openBet = null;
  activeBetMatchId = '';
  activeBetList = [];
  offlineBetMode = false;
  roomMembers = [];
  roomOptions={...defaults};
  kothQueue = [];
  kothDefenderId = null;
  kothDefenderStreak = 0;
  lanMatchStarted = false;
  localHostRoomMode = false;
  if (!game.inMenu && (game.rules.mode === 'lan' || game.arenaModeActive)) {
    closeSettings();
    game.returnToMenu();
  } else {
    void lanClient.disconnect();
  }
  game.scene.matchStage.clear();
  showRoomControls(false);
  if (!lanModal.classList.contains('hidden')) void lanClient.startDiscovery();
  if (message) showToast(message, 'info');
}

function updateLanGrace(): void {
  const now = Date.now();
  const mine = awayUntil.get(lanClient.clientId);
  const humans = roomMembers.filter(m => !m.isAI);
  if (mine && humans.length && humans.every(m => awayUntil.has(m.clientId))) {
    leaveLanRoom('全员已离开，房间已解散');
    return;
  }
  let nextDeadline = Infinity;
  for (const [id, deadline] of awayUntil) {
    if (deadline <= now) {
      leaveLanRoom('20 秒内未返回，已退出房间');
      return;
    }
    if (id !== lanClient.clientId) nextDeadline = Math.min(nextDeadline, deadline);
  }
  if (mine) {
    lanHomeTitle.textContent = '返回原对局';
    lanHomeDesc.textContent = '点击继续，选择其他功能将退房';
    lanHomeTag.textContent = Math.ceil((mine - now) / 1000) + ' 秒';
  } else {
    [lanHomeTitle.textContent, lanHomeDesc.textContent, lanHomeTag.textContent] = lanHomeLabels;
  }
  if (lanClient.connected) {
    const waiting=roomMembers.filter(m=>awayUntil.has(m.clientId)&&m.clientId!==lanClient.clientId).map(m=>m.name).join('、');
    networkTime.value=isFinite(nextDeadline)?Math.ceil((nextDeadline-now)/1000):0;
    if(openBet)reconnectBanner.classList.toggle('hidden',!waiting);
    game.setExternalReconnectNotice(isFinite(nextDeadline)
      ? `⏳ 等待 ${waiting} 返回，剩余 ${Math.ceil((nextDeadline - now) / 1000)} 秒` : null);
  }
  if (awayUntil.size && graceTimer === null) graceTimer = window.setInterval(updateLanGrace, 250);
  if (!awayUntil.size && graceTimer !== null) {
    window.clearInterval(graceTimer);
    graceTimer = null;
  }
}

function markAway(id: string): void {
  if(isRoomHost())cancelVote();
  if (!awayUntil.has(id)){
    logNetwork(id,'暂时离开');
    awayUntil.set(id, Date.now() + LAN_GRACE_MS);
  }
  updateLanGrace();
}

function resumeSeat(id: string): void {
  if (!awayUntil.delete(id)) return;
  logNetwork(id,'恢复连接');
  updateLanGrace();
  if (id === lanClient.clientId) game.setLanAway(false);
}

const consent = new MatchConsent();
let generation = 0;
let approvedMatchId: string | undefined;
let hostConsent = false;
let vote: Invite | undefined;
let voteClock = 0;
const votePanel = document.getElementById('table-vote')!;
const voteNo = document.getElementById('vote-no')!;
const voteYes = document.getElementById('vote-yes')!;
const voteTime = votePanel.querySelector('progress')!;
const voteTitle = votePanel.querySelector('h2')!;
const voteMessage = votePanel.querySelector('p')!;
const voteCounter = votePanel.querySelector('small')!;

function tableState(): Table {
  const pair = ['player0','player1'].flatMap(role=>roomMembers.filter(m=>m.role===role));
  const players = pair.map(m=>m.clientId);
  const kind = game.phase !== 'game-over' ? 'restart' : game.matchWinner === null ? 'next' : 'rematch';
  const key = JSON.stringify([game.currentMatchId,game.rackNumber,generation,players]);
  return {key,kind,players,humans:pair.filter(m=>!m.isAI).map(m=>m.clientId),host:isRoomHost()?lanClient.clientId:hostId};
}
function tableAvailable() {
  return lanMatchStarted && !openBet && (localHostRoomMode || lanClient.connected) &&
    !awayUntil.size && game.canResetTable;
}
function voteButton(){
  const t=tableState();
  const text=t.kind==='next'?'准备下一局':t.kind==='rematch'?'邀请再战':'申请重开本局';
  return canAsk(t,lanClient.clientId)?text:'等待选手确认';
}
function refreshPlayAgain(){
  if(!lanMatchStarted || game.phase!=='game-over') return;
  btnPlayAgain.textContent=voteButton();
  btnPlayAgain.toggleAttribute('disabled',!canAsk(tableState(),lanClient.clientId));
  if(openBet)gameoverModal.classList.add('hidden');
}
function dismissVote(){
  window.clearInterval(voteClock);
  vote=undefined;
  game.votePending=false;
  votePanel.classList.add('hidden');
}
function cancelVote(){
  if(isRoomHost() && consent.pending) publishVote(consent.finish('cancelled'));
  else dismissVote();
}
function handleVote(msg:Invite | Result | Notice){
  if(msg.type==='table-notice'){
    if(msg.target===lanClient.clientId)showToast(msg.text,'info');
    return;
  }
  if(!lanMatchStarted || (msg.key!==tableState().key && msg.key!==vote?.key))return;
  if(msg.type==='table-result'){
    if(vote && vote.id!==msg.id)return;
    dismissVote();
    generation++;
    if(msg.outcome!=='approved'){
      showToast(({expired:'邀请超时',declined:'对方已拒绝',cancelled:'邀请已取消'})[msg.outcome]+'，保留当前对局','info');
      return;
    }
    closeSettings();
    gameoverModal.classList.add('hidden');
    if(msg.kind==='rematch'){
      approvedMatchId=msg.nextMatchId;
      if(isRoomHost() && approvedMatchId)launchLanMatchFromHost(true);
    }else {
      if(msg.scores)game.matchScores=[...msg.scores];
      game.startNextRack(msg.kind==='restart',msg.showcase);
    }
    return;
  }
  dismissVote();
  vote=msg;
  clearGestures();
  results?.close();
  game.votePending=true;
  const own=msg.from===lanClient.clientId;
  const watch=!canAsk(tableState(),lanClient.clientId);
  const peer=roomMembers.find(m=>m.clientId===msg.from);
  const title=msg.kind==='restart'?'重开第 '+game.rackNumber+' 局':msg.kind==='next'?'准备下一局':'再战一场';
  if(!watch){closeSettings();if(game.isReplaying)game.exitInstantReplay();}
  votePanel.classList.toggle('watching',watch);
  votePanel.classList.remove('hidden');
  voteTitle.textContent=watch?'等待双方确认 · '+title:title;
  votePanel.querySelector('strong')!.innerHTML=avatarMarkup(peer?.avatarEmoji)+' '+escapeHtml(own?'我已发起邀请':(peer?.name||'对方')+' 发起邀请');
  voteMessage.textContent=msg.kind==='rematch'?'保留上一场赛果和奖励。有观众时将重新开启竞猜。':
    (msg.kind==='next'?'双方准备后进入下一局':'仅重置本局球位')+'，保留大比分 '+game.matchScores.join(' : ')+(game.currentMatchId===activeBetMatchId?' 和本场竞猜，不重复扣币。':'。');
  voteNo.textContent=own?'撤回邀请':'拒绝';
  voteYes.textContent=msg.kind==='next'?'我已准备':msg.kind==='restart'?'同意重开':'同意再战';
  voteYes.classList.toggle('hidden',own);
  const end=Date.now()+msg.seconds*1000;
  const tick=()=>{
    if(isRoomHost()){
      const result=consent.check(tableAvailable()?tableState():null);
      if(result){publishVote(result);return;}
    }
    const left=Math.max(0,end-Date.now());
    voteCounter.textContent=(own?'等待对方同意':'双方确认')+' · '+Math.ceil(left/1000)+' 秒';
    voteTime.value=left/1000;
    if(!left && !isRoomHost())dismissVote();
  };
  voteClock=window.setInterval(tick,200);
  tick();
}
function publishVote(msg: Invite | Result | Notice){
  if(msg.type==='table-result' && msg.outcome==='approved'){
    if(msg.kind==='rematch') msg.nextMatchId=newRoomMatchId();
    else {
      msg.showcase=roomShowcase(game.rackNumber+(msg.kind==='next'?1:0));
      msg.scores=[...game.matchScores];
    }
  }
  if(!localHostRoomMode)lanClient.send(msg);
  handleVote(msg);
}
function receiveVote(r:Request){
  if(!isRoomHost())return;
  const ready=tableAvailable() && roomMembers.every(m=>m.isAI || m.clientId===lanClient.clientId || m.consent);
  if(!ready && r.vote==='ask'){
    publishVote({type:'table-notice',target:r.clientId,text:tableAvailable()?'请先让所有成员更新至 v1.6.2':'请等击球、开场或重连结束后再试'});
    return;
  }
  for(const msg of consent.receive(r,ready?tableState():null))publishVote(msg);
}
function sendVote(action:Request['vote']){
  const t=tableState();
  if(!isRoomHost() && !hostConsent){showToast('房主需要更新至 v1.6.2','info');return;}
  if(action==='ask' && !tableAvailable()){showToast('请等击球、开场或重连结束后再试','info');return;}
  if(!canAsk(t,lanClient.clientId) || (action!=='ask' && !vote))return;
  const request:Request={type:'table-request',clientId:lanClient.clientId,key:t.key,kind:t.kind,vote:action,id:vote?.id};
  if(isRoomHost())receiveVote(request);
  else lanClient.send(request);
}
voteNo.onclick=()=>sendVote(vote?.from===lanClient.clientId?'withdraw':'no');
voteYes.onclick=()=>sendVote('yes');


function enterLanTable(nextGeneration=0): void {
  dismissVote();
  generation=nextGeneration;
  approvedMatchId=undefined;
  consent.reset();
  clearMiniGameTimers();
  miniGameCtrl.stop();
  minigameModal.classList.add('hidden');
  betModal.classList.add('hidden');
  openBet = null;
  lanMatchStarted = true;
  closeLanLobby(false);
}

const lanClient = new LanClient({
  onLatency:(id,ms)=>{
    if(roomMembers.some(m=>m.clientId===id))latencies.set(id,{ms,time:Date.now()});
  },
  getEquipment: () => game.equipment,
  onRoomsUpdated: (rooms) => renderLanRoomList(rooms),
  onMessage: (msg: LanMessage) => {
    if(fans?.onMessage(msg))return;
    if (msg.type === 'equipment') {
      if (lanClient.role === 'host') {
        const member = roomMembers.find(m => m.clientId === msg.clientId);
        if (member) {
          const frameChanged = JSON.stringify(member.equipment?.badge) !== JSON.stringify(msg.equipment.badge) || Boolean(member.equipment?.slayerFrame) !== Boolean(msg.equipment.slayerFrame);
          member.equipment = msg.equipment;
          if (frameChanged && !lanMatchStarted) broadcastRosterFromHost();
        }
      }
      return;
    }
    if(msg.type==='table-request'){receiveVote(msg);return;}
    if(msg.type==='table-invite'||msg.type==='table-result'||msg.type==='table-notice'){
      if(lanClient.role==='guest')handleVote(msg);
      return;
    }
    if (msg.type === 'room-closed') {
      if (lanClient.role === 'guest') leaveLanRoom('房主已解散房间');
      return;
    }
    if (msg.type === 'seat-away' || msg.type === 'seat-back') {
      if (!lanMatchStarted || !roomMembers.some(m => m.clientId === msg.clientId)) return;
      if (msg.type === 'seat-away') {
        markAway(msg.clientId);
        game.clearRemoteJudgePicker(msg.clientId);
      } else {
        resumeSeat(msg.clientId);
      }
      return;
    }
    if (msg.type === 'hello' || msg.type === 'reconnect-request') {
      if (msg.clientId === lanClient.clientId) return;
      resumeSeat(msg.clientId);
      if (lanClient.role !== 'host') return;
      if(roomOptions.party&&msg.partyVersion!==1){
        lanClient.send({type:'room-denied',reason:'疯狂球房需要双方升级到 v1.9.0',target:msg.clientId});return
      }
      let member = roomMembers.find(m => m.clientId === msg.clientId);
      if (!member) {
        const role = lanMatchStarted || openBet ? 'spectator'
          : !roomMembers.some(m => m.role === 'player0') ? 'player0'
          : !roomMembers.some(m => m.role === 'player1') ? 'player1' : 'spectator';
        if(full(roomOptions,roomMembers.length) || (!roomOptions.watch && role==='spectator')){
          lanClient.send({type:'room-denied',reason:'房间已满或禁止观战',target:msg.clientId});
          return;
        }
        member = {
          clientId: msg.clientId, name: msg.name || '玩家', role,
          avatarEmoji: msg.avatarEmoji || 'smile',
          haloColor: msg.haloColor || (role === 'player1' ? 'emerald' : 'cyan'),
        };
        roomMembers.push(member);
        if (kothEnabled && role === 'spectator' && !kothQueue.includes(msg.clientId)) kothQueue.push(msg.clientId);
      }
      if(msg.type==='reconnect-request')logNetwork(msg.clientId,'重新加入');
      member.equipment = msg.equipment;
      member.consent=msg.consent;
      if(msg.type==='reconnect-request' && tableState().players.includes(msg.clientId))cancelVote();
      // Always acknowledge an existing id too. Rejoining the same seat must receive the current phase.
      broadcastRosterFromHost();
      if (openBet) {
        lanClient.send({ ...openBet, targetClientId: msg.clientId, durationSec: hostBetSecondsLeft });
        broadcastBetPoolFromHost();
      } else if (lanMatchStarted) {
        if (msg.type === 'reconnect-request') game.recoverInterruptedShot(msg.clientId);
        lanClient.send({...game.createMidgameSyncPacket(msg.clientId),fans:fans?.state(),generation});
        fans?.snapshot();
      }
      return;
    }

    if (msg.type === 'update-avatar') {
      if (lanClient.role === 'host') {
        const m = roomMembers.find((x) => x.clientId === msg.clientId);
        if (m) {
          m.avatarEmoji = msg.avatarEmoji;
          m.haloColor = msg.haloColor;
          broadcastRosterFromHost();
        }
      }
      game.handleLanMessage(msg);
      return;
    }

    if (msg.type === 'select-role') {
      if (lanClient.role === 'host' && !openBet && !lanMatchStarted) {
        assignDesiredRole(msg.clientId, msg.desired);
        broadcastRosterFromHost();
      }
      return;
    }

    if (msg.type === 'room-roster') {
      if (lanClient.role !== 'guest' || !msg.members.some(m => m.clientId === lanClient.clientId)) return;
      hostConsent=!!msg.consent;
      hostId=msg.hostId||'';
      roomOptions={...defaults,...msg.options};
      roomMembers = msg.members;
      lanMatchStarted = msg.matchStarted;
      if (msg.kothEnabled !== undefined) kothEnabled = msg.kothEnabled;
      if (msg.miniGamePool) miniGamePool = msg.miniGamePool;
      if (Array.isArray(msg.kothQueue)) kothQueue = [...msg.kothQueue];
      if (msg.kothDefenderId !== undefined) kothDefenderId = msg.kothDefenderId;
      if (msg.kothDefenderStreak !== undefined) kothDefenderStreak = msg.kothDefenderStreak;
      if (lanMatchStarted && !game.inMenu) { refreshPlayAgain(); return; }
      if(roomOptions.party?.rounds)game.party.lockBowl();
      else if (msg.matchFormat) {
        game.setMatchFormat(msg.matchFormat);
      }
      if (msg.callPocketMode) {
        game.setCallPocketMode(msg.callPocketMode);
      }
      if (msg.ruleVariant&&!roomOptions.party?.rounds) {
        game.setRuleVariant(msg.ruleVariant, false, false);
      }
      if (msg.judgeLimitPerMatch !== undefined) {
        game.setJudgeLimitPerMatch(msg.judgeLimitPerMatch);
      }
      if (!lanMatchStarted && !openBet) showRoomControls(true);
      renderRoomRoster();
      return;
    }

    if (msg.type === 'minigame-start') {
      openMiniGameSession(
        msg.roundId,
        msg.kind,
        msg.participants,
        msg.durationSec,
        false,
        msg.roundSeed
      );
      return;
    }

    if (msg.type === 'minigame-ready') {
      if (lanClient.role === 'host' && msg.roundId === activeMiniGameRoundId && !activeMiniGameStarted) {
        markMiniGameParticipantReady(msg.clientId);
      }
      return;
    }

    if (msg.type === 'minigame-ready-sync') {
      if (msg.roundId === activeMiniGameRoundId) {
        activeMiniGameReadyIds = new Set(msg.readyClientIds);
        renderMiniGameReadyState();
        if (msg.go && !activeMiniGameStarted) {
          beginActiveMiniGamePlay();
        }
      }
      return;
    }

    if (msg.type === 'minigame-submit') {
      if (msg.roundId === activeMiniGameRoundId) {
        miniGameCtrl.recordSubmission(msg.submission);
        if (lanClient.role === 'host') {
          hostMiniGameSubmissions.set(msg.submission.clientId, msg.submission);
          if (hostMiniGameSubmissions.size >= hostMiniGameParticipants.length) {
            finalizeMiniGameOnHost();
          }
        }
      }
      return;
    }

    if (msg.type === 'minigame-resolve') {
      if (msg.roundId === activeMiniGameRoundId) {
        miniGameCtrl.forceBeginSimulationWith(msg.submissions);
        renderMiniGameResults(msg.kind, msg.rankings);
      }
      return;
    }

    if (msg.type === 'bet-open') {
      if(lanClient.role!=='guest')return;
      if(!game.inMenu && lanMatchStarted && !msg.targetClientId && approvedMatchId!==msg.matchId)return;
      if (msg.targetClientId && msg.targetClientId !== lanClient.clientId) return;
      offlineBetMode = false;
      openBettingModalFromPacket(msg);
      return;
    }

    if (msg.type === 'bet-place') {
      if (lanClient.role === 'host' && msg.matchId === openBet?.matchId) {
        if (
          msg.clientId !== activeBetP0Id &&
          msg.clientId !== activeBetP1Id &&
          !activeBetList.some((b) => b.clientId === msg.clientId) &&
          msg.amount >= 10 &&
          msg.amount <= 500
        ) {
          activeBetList.push({
            clientId: msg.clientId,
            name: msg.name,
            pick: msg.pick,
            amount: Math.round(msg.amount),
          });
          broadcastBetPoolFromHost();
        }
      }
      return;
    }

    if (msg.type === 'bet-pool-update') {
      if (msg.matchId === activeBetMatchId) {
        activeBetList = msg.bets;
        hostBetSecondsLeft = msg.secondsLeft;
        localBetLocked ||= activeBetList.some(b => b.clientId === lanClient.clientId);
        renderBettingModalState(msg.secondsLeft);
      }
      return;
    }

    if (msg.type === 'bet-settle') {
      applyBetSettlementPacket(msg);
      return;
    }

    if (msg.type === 'start-match') {
      if(lanClient.role!=='guest')return;
      if(!game.inMenu && (msg.matchId===game.currentMatchId ||
         (lanMatchStarted && approvedMatchId!==msg.matchId && openBet?.matchId!==msg.matchId)))return;
      enterLanTable();
      const mySeat =
        msg.p0ClientId === lanClient.clientId
          ? 'player0'
          : msg.p1ClientId === lanClient.clientId
            ? 'player1'
            : 'spectator';
      game.party.plan=msg.party;
      if(msg.party?.rounds)game.party.lockBowl()
      game.startLanMatch(mySeat, msg.hostName, msg.guestName, lanClient, msg.p0ClientId, msg.p1ClientId, {
        aiSeats: msg.aiSeats,
        matchId: msg.matchId,
        showcase: msg.showcase,
        p0Avatar: msg.p0Avatar,
        p1Avatar: msg.p1Avatar,
        p0Halo: msg.p0Halo,
        p1Halo: msg.p1Halo,
        matchFormat: msg.matchFormat,
        callPocketMode: msg.callPocketMode,
        ruleVariant: msg.ruleVariant,
        judgeLimitPerMatch: msg.judgeLimitPerMatch,
      });
      return;
    }

    if (msg.type === 'midgame-sync') {
      if(lanClient.role!=='guest')return;
      if (!msg.targetClientId || msg.targetClientId === lanClient.clientId) {
        enterLanTable(msg.generation);
        if(msg.fans)fans?.restore(msg.matchId!,msg.fans);
        game.party.plan=msg.plan;
        if(msg.plan?.rounds)game.party.lockBowl()
        game.applyLanMidgameSync(msg, lanClient);
        if (awayUntil.has(lanClient.clientId) && game.lanSeat !== 'spectator') {
          lanClient.send({ type: 'seat-away', clientId: lanClient.clientId });
        }
        updateLanGrace();
      }
      return;
    }

    if ((msg.type === 'peer-left' || msg.type === 'leave-room') && msg.clientId) {
      const member = roomMembers.find(m => m.clientId === msg.clientId);
      if (!member) return;
      if ((openBet || lanMatchStarted) && member.role !== 'spectator') {
        if (msg.type === 'leave-room') {
          leaveLanRoom('参赛选手已退出房间');
        } else {
          if(!openBet)game.handleLanMessage(msg);
          markAway(msg.clientId);
        }
        return;
      }
      latencies.delete(msg.clientId);
      logNetwork(msg.clientId,'离开房间');
      resumeSeat(msg.clientId);
      if (lanMatchStarted) game.handleLanMessage({ type: 'peer-left', clientId: msg.clientId });
      if (lanClient.role !== 'host') return;
      kothQueue = kothQueue.filter(id => id !== msg.clientId);
      roomMembers = roomMembers.filter(m => m.clientId !== msg.clientId);
      if (openBet && member.role !== 'spectator') {
        leaveLanRoom('参赛选手已离开，竞猜已取消');
        return;
      }
      broadcastRosterFromHost();
      if (awayUntil.size) updateLanGrace();
      if (activeMiniGameRoundId && !activeMiniGameStarted) {
        activeMiniGameParticipants = activeMiniGameParticipants.filter((p) => p.clientId !== msg.clientId);
        hostMiniGameParticipants = hostMiniGameParticipants.filter((p) => p.clientId !== msg.clientId);
        activeMiniGameReadyIds.delete(msg.clientId);
        if (activeMiniGameParticipants.length > 0) {
          const allReady = activeMiniGameParticipants.every((p) => activeMiniGameReadyIds.has(p.clientId));
          if (!localHostRoomMode) {
            lanClient.send({
              type: 'minigame-ready-sync',
              roundId: activeMiniGameRoundId,
              readyClientIds: Array.from(activeMiniGameReadyIds),
              go: allReady,
            });
          }
          renderMiniGameReadyState();
          if (allReady) beginActiveMiniGamePlay();
        }
      }
    }

    if (lanMatchStarted && !game.inMenu && msg.type !== 'peer-left') {
      game.handleLanMessage(msg);
      if(isRoomHost() && vote && (!tableAvailable() || tableState().kind!==vote.kind))cancelVote();
    }
  },
  onStatusChange: (status, detail) => {
    if (status === 'reconnecting') {
      dismissVote();
      retryNow.classList.remove('hidden');
      networkTime.value=lanClient.secondsLeft;
      reconnectText.textContent=detail||'正在自动重连…';
      game.setExternalReconnectNotice(reconnectText.textContent);
      reconnectBanner.classList.remove('hidden');
    } else if (status === 'connected') {
      retryNow.classList.add('hidden');
      reconnectBanner.classList.add('hidden');
      if(detail==='重连成功'){
        game.setExternalReconnectNotice(null);
        showToast('连接已恢复','good');
      }
      showLanError(null);
    } else if (status === 'disconnected') {
      leaveLanRoom(detail || '局域网连接已断开');
    }
  },
});

fans=new Fans(game,lanClient,()=>roomMembers,()=>roomOptions,msg=>showToast(msg,'info'));
results=new Results(game,lanClient,fans);
careerUI=new CareerUI(game,()=>roomMembers,()=>{
  if(isRoomHost() && roomMembers.length && !lanMatchStarted) broadcastRosterFromHost();
  else if(lanClient.role==='guest' && lanClient.connected) lanClient.send({type:'equipment',clientId:lanClient.clientId,equipment:game.equipment});
});

game.party.notify=s=>showToast(s,'good');
const partyUI=new PartyUI(game,c=>{
  foyer=c;
  document.getElementById('party-room')!.textContent='✦ '+describe(c)+' · 房主锁定';
  openLanLobby();switchLanTab('host')
});

function showLanError(msg: string | null): void {
  if (!msg) {
    lanError.classList.add('hidden');
    lanError.textContent = '';
  } else {
    lanError.textContent = msg;
    lanError.classList.remove('hidden');
  }
}

function renderLanRoomList(rooms: DiscoveredRoom[]): void {
  if (rooms.length === 0) {
    lanRoomList.innerHTML = `<div class="lan-empty">${
      lanClient.isNative
        ? '暂未发现附近房间，可让好友创建房间或直接输入 IP 加入'
        : '电脑浏览器暂不支持 UDP 自动搜索，可直接输入安卓房主的局域网 IP 加入'
    }</div>`;
    return;
  }

  lanRoomList.innerHTML = rooms
    .map(
      (r) => `
      <div class="lan-room-item">
        <div>
          <div class="lan-room-meta">${r.locked?'🔒 口令房':'公开'} · ${r.players}/${r.limit||'–'} 席 · ${r.live?'比赛中':'等待开始'} · ${escapeHtml(r.rule||'')} · ${r.watch===false?'仅选手':r.bets===false?'可观战':'可观战及竞猜'}</div>
          <div class="lan-room-title">🎱 ${escapeHtml(r.roomName)}</div>
          <div class="lan-room-meta">${escapeHtml(r.ip)}:${r.port} · 识别码 #${escapeHtml(r.roomCode)}</div>
        </div>
        <button class="primary-btn" data-locked="${!!r.locked}" data-room-code="${escapeHtml(r.roomCode)}" data-join-addr="${escapeHtml(r.ip)}:${r.port}">加入</button>
      </div>`
    )
    .join('');
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

function openLanLobby(): void {
  if (awayUntil.has(lanClient.clientId)) {
    updateLanGrace();
    if (!awayUntil.has(lanClient.clientId)) return;
    if (!lanClient.connected) {
      showToast('正在重新连接房主，请稍候…', 'info');
      return;
    }
    lanClient.send({ type: 'seat-back', clientId: lanClient.clientId });
    resumeSeat(lanClient.clientId);
    return;
  }
  showRoomControls(false);
  lanModal.classList.remove('hidden');
  lanClient.startDiscovery().catch(() => {});
  lanScanStatus.textContent = lanClient.isNative
    ? '正在自动搜索同一 Wi-Fi / 热点下的房间…'
    : '浏览器模式：请输入安卓房主显示的局域网 IP';
}

function closeLanLobby(disconnectIfWaiting: boolean): void {
  lanBots.close();
  lanModal.classList.add('hidden');
  lanClient.stopDiscovery().catch(() => {});
  if (disconnectIfWaiting && game.inMenu) leaveLanRoom();
}

function switchLanTab(tab: 'join' | 'host'): void {
  showLanError(null);
  tabLanJoin.classList.toggle('active', tab === 'join');
  tabLanHost.classList.toggle('active', tab === 'host');
  lanJoinPanel.classList.toggle('hidden', tab !== 'join');
  lanHostPanel.classList.toggle('hidden', tab !== 'host');
}

tabLanJoin.addEventListener('click', () => switchLanTab('join'));
tabLanHost.addEventListener('click', () => switchLanTab('host'));
btnCloseLan.addEventListener('click', () => closeLanLobby(true));
btnLanRefresh.addEventListener('click', () => {
  showLanError(null);
  lanClient.startDiscovery().catch(() => {});
  showToast('正在刷新附近局域网房间…', 'info');
});

async function joinLanRoom(address: string, button: HTMLButtonElement): Promise<void> {
  if (roomBusy || roomMembers.length) return;
  if (!address) return showLanError('请先输入房主的局域网 IP 地址');
  const action = ++roomAction;
  roomBusy = true;
  showLanError(null);
  const label = button.textContent;
  button.disabled = true;
  button.textContent = '连接中…';
  try {
    await lanClient.joinRoom(address, game.playerNickname, game.avatarEmoji, game.avatarHalo, button.dataset.roomCode,button.dataset.locked==='false'?'':(document.getElementById('join-pin') as HTMLInputElement).value);
    (document.getElementById('join-pin') as HTMLInputElement).value='';
    // room-roster decides whether to display seats, betting or the live table.
  } catch (err) {
    if (action !== roomAction) return;
    await lanClient.disconnect();
    showLanError(err instanceof Error ? err.message : '连接房间失败');
    void lanClient.startDiscovery();
  } finally {
    if (action === roomAction) roomBusy = false;
    button.disabled = false;
    button.textContent = label;
  }
}

lanRoomList.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-join-addr]');
  if (btn?.dataset.joinAddr) void joinLanRoom(btn.dataset.joinAddr, btn);
});

btnLanConnect.addEventListener('click', () => {
  void joinLanRoom(lanIpInput.value.trim(), btnLanConnect as HTMLButtonElement);
});

btnLanCreate.addEventListener('click', async () => {
  if (roomBusy || roomMembers.length) return;
  const action = ++roomAction;
  roomBusy = true;
  showLanError(null);
  (btnLanCreate as HTMLButtonElement).disabled = true;
  try {
    lanMatchStarted = false;
    kothQueue = [];
    kothDefenderId = null;
    kothDefenderStreak = 0;

    const room=readOptions();
    if(room.pin && !/^[0-9]{4,6}$/.test(room.pin))throw new Error('口令需为 4–6 位数字');
    room.options.party=foyer;
    roomOptions=room.options;
    if(foyer?.rounds)game.party.lockBowl();
    if (lanClient.isNative) {
      const info = await lanClient.createHostRoom(game.playerNickname, game.avatarEmoji, game.avatarHalo,room);
      (document.querySelector('#room-options [name=pin]') as HTMLInputElement).value='';
      if (action !== roomAction) return;
      localHostRoomMode = false;
      lanHostRoomName.textContent = `${info.roomName} · 等待好友加入或添加 AI`;
      lanHostIp.textContent = `${info.ip}:${info.port}`;
      lanHostCode.textContent = `#${info.roomCode}`;
    } else {
      // Browser Host Room mode: full KOTH, 10-game scramble, AI players, VIP spectate, judge cards & betting!
      localHostRoomMode = true;
      lanHostRoomName.textContent = room.name||`${game.playerNickname} 的本地擂台房 · 可添加 AI 球手`;
      lanHostIp.textContent = '本地单机/AI 房';
      lanHostCode.textContent = 'LOCAL';
    }

    roomMembers = [
      {
        clientId: lanClient.clientId,
        name: game.playerNickname,
        role: 'player0',
        avatarEmoji: game.avatarEmoji,
        haloColor: game.avatarHalo,
        isAI: false,
      },
    ];
    showRoomControls(true);
    broadcastRosterFromHost();
  } catch (err) {
    if (action !== roomAction) return;
    await lanClient.disconnect();
    showLanError(err instanceof Error ? err.message : '创建房间失败');
  } finally {
    if (action === roomAction) roomBusy = false;
    (btnLanCreate as HTMLButtonElement).disabled = false;
  }
});

function addRoomAi(difficulty: AIDifficulty): void {
  if(full(roomOptions,roomMembers.length)){showToast('房间席位已满','info');return;}
  if (!isRoomHost() || roomMembers.filter((m) => m.isAI).length >= MAX_ROOM_AI) return;
  // Prefer the original character for the level, but never reuse a seat's identity.
  const available = AI_ROSTER_POOL.filter(a => !roomMembers.some(m => m.clientId === a.clientId));
  const nextAi = available.find(a => a.difficulty === difficulty) ?? available[0];
  if (!nextAi) return;
  const p0Taken = roomMembers.some((m) => m.role === 'player0');
  const p1Taken = roomMembers.some((m) => m.role === 'player1');
  const role: LanRoomMember['role'] = !p0Taken ? 'player0' : !p1Taken ? 'player1' : 'spectator';
  roomMembers.push({
    clientId: nextAi.clientId,
    name: nextAi.name,
    role,
    avatarEmoji: difficulty === 'extreme' ? 'eclipse' : nextAi.avatarEmoji,
    haloColor: difficulty === 'extreme' ? 'gold' : nextAi.haloColor,
    isAI: true,
    difficulty,
  });
  if (role === 'spectator') {
    kothEnabled = true;
    if (!kothQueue.includes(nextAi.clientId)) kothQueue.push(nextAi.clientId);
  }
  showToast(`🤖 已添加 AI 球手「${nextAi.name} · ${AI_LABELS[difficulty]}」进入${role === 'spectator' ? '观战候补席' : '参赛席'}`, 'good');
  broadcastRosterFromHost();
}
function renderBotEditor(): void {
  const bots = roomMembers.filter(m => m.isAI);
  const capped = bots.length >= MAX_ROOM_AI||full(roomOptions,roomMembers.length);
  const levels = Object.keys(AI_LABELS) as AIDifficulty[];
  const row = (bot?: LanRoomMember) => {
    const name = bot ? AVATAR_EMOJIS[bot.avatarEmoji || 'robot'].icon + ' ' + bot.name : '添加球手';
    const el = document.createElement('div');
    el.className = 'bot-row';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', name);
    const title = document.createElement('strong');
    if (bot) title.innerHTML = avatarMarkup(bot.avatarEmoji) + ' ' + escapeHtml(bot.name);
    else title.textContent = name;
    const role = document.createElement('small');
    role.textContent = !bot ? '点选难度加入' : bot.role === 'spectator' ? '观战候补' : bot.role === 'player0' ? '选手 1' : '选手 2';
    title.appendChild(role);
    el.appendChild(title);
    for (const level of levels) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.level = level;
      btn.textContent = AI_LABELS[level];
      if (bot) btn.setAttribute('aria-pressed', String(bot.difficulty === level));
      btn.onclick = () => {
        if (!isRoomHost()) return;
        if (!bot) {
          addRoomAi(level);
          lanBots.close();
        } else if (roomMembers.includes(bot) && bot.difficulty !== level) {
          bot.difficulty = level;
          const original = AI_ROSTER_POOL.find(a => a.clientId === bot.clientId);
          bot.avatarEmoji = level === 'extreme' ? 'eclipse' : original?.avatarEmoji ?? 'robot';
          bot.haloColor = level === 'extreme' ? 'gold' : original?.haloColor ?? 'cyan';
          broadcastRosterFromHost();
        }
      };
      el.appendChild(btn);
    }
    if (bot) {
      const remove = document.createElement('button');
      remove.className = 'remove-bot';
      remove.type = 'button';
      remove.textContent = '移除';
      remove.setAttribute('aria-label', '移除' + bot.name);
      remove.onclick = () => {
        if (!isRoomHost() || !roomMembers.includes(bot)) return;
        // Reuse the room's bench promotion rule before freeing an occupied seat.
        if (bot.role !== 'spectator') assignDesiredRole(bot.clientId, 'spectator');
        roomMembers = roomMembers.filter(m => m !== bot);
        kothQueue = kothQueue.filter(id => id !== bot.clientId);
        if (kothDefenderId === bot.clientId) {
          kothDefenderId = null;
          kothDefenderStreak = 0;
        }
        broadcastRosterFromHost();
      };
      el.appendChild(remove);
    }
    return el;
  };
  lanBotsAdd.replaceChildren(...(capped ? [] : [row()]));
  lanBotsList.replaceChildren(...bots.map(row));
  document.getElementById('lan-bots-title')!.textContent = 'AI 球手 · 每人独立选档  ' + bots.length + '/' + MAX_ROOM_AI;
}

function openBotEditor(): void {
  if (!isRoomHost()) return;
  renderBotEditor();
  lanBots.showModal();
  lanBots.scrollTop = 0;
}
btnLanAddAi.addEventListener('click', openBotEditor);
btnLanManageAi.addEventListener('click', openBotEditor);
document.getElementById('lan-bots-done')!.addEventListener('click', () => lanBots.close());
lanBots.addEventListener('click', e => {
  if (e.target !== lanBots) return;
  const rect = lanBots.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) lanBots.close();
});

lanJudgeLimitSelector.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-limit]') as HTMLButtonElement | null;
  if (!btn?.dataset.limit || btn.disabled || !isRoomHost()) return;
  const limit = Number(btn.dataset.limit);
  if (!Number.isFinite(limit)) return;
  game.setJudgeLimitPerMatch(limit);
  broadcastRosterFromHost();
  showToast(`🪧 已设定本房每人每局最多举牌 ${limit} 次`, 'info');
});

btnChoosePlayer.addEventListener('click', () => {
  if (isRoomHost()) {
    assignDesiredRole(lanClient.clientId, 'player');
    broadcastRosterFromHost();
  } else {
    lanClient.send({ type: 'select-role', clientId: lanClient.clientId, desired: 'player' });
  }
});

btnChooseSpectator.addEventListener('click', () => {
  if (isRoomHost()) {
    assignDesiredRole(lanClient.clientId, 'spectator');
    broadcastRosterFromHost();
  } else {
    lanClient.send({ type: 'select-role', clientId: lanClient.clientId, desired: 'spectator' });
  }
});

function memberToArenaContestant(m: LanRoomMember): ArenaContestant {
  const isMe = m.clientId === lanClient.clientId;
  return {
    id: m.clientId,
    name: isMe ? game.playerNickname || m.name : m.name,
    isAI: Boolean(m.isAI),
    difficulty: m.difficulty || 'normal',
    avatarEmoji: isMe ? game.avatarEmoji : m.avatarEmoji || 'smile',
    haloColor: isMe ? game.avatarHalo : m.haloColor || 'gold',
  };
}

function isSoloArena(): boolean {
  return localHostRoomMode || !roomMembers.some(m => !m.isAI && m.clientId !== lanClient.clientId);
}

function newRoomMatchId(){
  return (isSoloArena()?'arena_':'lan_')+Date.now()+'_'+Math.random().toString(36).slice(2,7);
}
function launchLanMatchFromHost(allowPreMatchBet = true): void {
  if (!isRoomHost() || openBet || (lanMatchStarted && !approvedMatchId)) return;
  const p0 = roomMembers.find((m) => m.role === 'player0');
  const p1 = roomMembers.find((m) => m.role === 'player1');
  if (!p0 || !p1) {
    showLanError('需要选手 1 和选手 2 均已入座才能开始比赛（可点「➕ 增加 AI 球手」）！');
    return;
  }

  // A bot in a mixed room plays through the host's LAN game. Only a solo room is offline.
  const useLocalAiEngine = isSoloArena();
  if (useLocalAiEngine && !localHostRoomMode) {
    localHostRoomMode = true;
    void lanClient.disconnect();
  }
  offlineBetMode = useLocalAiEngine;
  const matchId = approvedMatchId ?? newRoomMatchId();
  const specs = roomMembers.filter((m) => m.role === 'spectator');

  if (allowPreMatchBet && roomOptions.bets && specs.length > 0) {
    // Open 12-second Pre-Match Spectator Coin Betting window before break!
    activeBetMatchId = matchId;
    activeBetP0Id = p0.clientId;
    activeBetP1Id = p1.clientId;
    activeBetP0Name = p0.name;
    activeBetP1Name = p1.name;
    activeBetList = [];
    pendingBetSettledMatchId = '';
    hostBetSecondsLeft = 12;

    const openPkt: Extract<LanMessage, { type: 'bet-open' }> = {
      type: 'bet-open',
      matchId,
      p0ClientId: p0.clientId,
      p1ClientId: p1.clientId,
      p0Name: p0.name,
      p1Name: p1.name,
      p0Avatar: p0.avatarEmoji || 'smile',
      p1Avatar: p1.avatarEmoji || 'cool',
      aiOnly: Boolean(p0.isAI && p1.isAI),
      p0Streak: kothEnabled && kothDefenderId === p0.clientId ? kothDefenderStreak : 0,
      durationSec: 12,
    };
    if (!useLocalAiEngine) {
      lanClient.send(openPkt);
    }
    openBettingModalFromPacket(openPkt);

    // Waiting AI VIP spectators place lively dynamic odds bets!
    const aiSpecs = specs.filter((s) => s.isAI);
    aiSpecs.forEach((sp, idx) => {
      window.setTimeout(() => {
        if (activeBetMatchId !== matchId || betModal.classList.contains('hidden')) return;
        const pick: 0 | 1 = idx === 0 ? (Math.random() < 0.55 ? 0 : 1) : (Math.random() < 0.5 ? 1 : 0);
        const amount = [50, 80, 100][Math.floor(Math.random() * 3)];
        activeBetList.push({ clientId: sp.clientId, name: sp.name, pick, amount });
        if (useLocalAiEngine) renderBettingModalState(hostBetSecondsLeft);
        else broadcastBetPoolFromHost();
      }, 900 + idx * 1000);
    });

    if (hostBetCountdownTimer) window.clearInterval(hostBetCountdownTimer);
    hostBetCountdownTimer = window.setInterval(() => {
      if(awayUntil.size)return;
      hostBetSecondsLeft--;
      if (useLocalAiEngine) renderBettingModalState(hostBetSecondsLeft);
      else broadcastBetPoolFromHost();
      if (hostBetSecondsLeft <= 0) {
        if (hostBetCountdownTimer) {
          window.clearInterval(hostBetCountdownTimer);
          hostBetCountdownTimer = null;
        }
        startLanMatchImmediatelyFromHost(matchId);
      }
    }, 1000);
    return;
  }

  startLanMatchImmediatelyFromHost(matchId);
}

function startLanMatchImmediatelyFromHost(matchId: string): void {
  if(!isRoomHost() || (lanMatchStarted && approvedMatchId!==matchId))return;
  if(awayUntil.size){showToast('正在等待选手重新连接','info');return;}
  if (hostBetCountdownTimer) {
    window.clearInterval(hostBetCountdownTimer);
    hostBetCountdownTimer = null;
  }
  const p0 = roomMembers.find((m) => m.role === 'player0');
  const p1 = roomMembers.find((m) => m.role === 'player1');
  if (!p0 || !p1) return;

  game.party.plan=roomOptions.party;
  if(roomOptions.party?.rounds)game.party.lockBowl()
  enterLanTable();

  if (localHostRoomMode) {
    const specs = roomMembers.filter((m) => m.role === 'spectator').map(memberToArenaContestant);
    game.startArenaMatch({
      p0: memberToArenaContestant(p0),
      p1: memberToArenaContestant(p1),
      spectators: specs,
      matchId,
      ruleVariant: game.ruleVariant,
      matchFormat: game.matchFormat,
      judgeLimitPerMatch: game.judgeLimitPerMatch,
    });
    return;
  }

  const showcase = roomShowcase(1);
  broadcastRosterFromHost();
  lanClient.send({
    type: 'start-match',party:roomOptions.party,
    aiSeats: [p0.isAI ? p0.difficulty : undefined, p1.isAI ? p1.difficulty : undefined],
    showcase,
    matchId,
    p0ClientId: p0.clientId,
    p1ClientId: p1.clientId,
    hostName: p0.name,
    guestName: p1.name,
    p0Avatar: p0.avatarEmoji || 'smile',
    p1Avatar: p1.avatarEmoji || 'cool',
    p0Halo: p0.haloColor || 'gold',
    p1Halo: p1.haloColor || 'emerald',
    matchFormat: game.matchFormat,
    callPocketMode: game.callPocketMode,
    ruleVariant: game.ruleVariant,
    judgeLimitPerMatch: game.judgeLimitPerMatch,
    kothEnabled,
    kothDefenderStreak,
  });
  const mySeat =
    p0.clientId === lanClient.clientId
      ? 'player0'
      : p1.clientId === lanClient.clientId
        ? 'player1'
        : 'spectator';
  game.startLanMatch(mySeat, p0.name, p1.name, lanClient, p0.clientId, p1.clientId, {
    matchId,
    showcase,
    aiSeats: [p0.isAI ? p0.difficulty ?? 'normal' : undefined, p1.isAI ? p1.difficulty ?? 'normal' : undefined],
    p0Avatar: p0.avatarEmoji || 'smile',
    p1Avatar: p1.avatarEmoji || 'cool',
    p0Halo: p0.haloColor || 'gold',
    p1Halo: p1.haloColor || 'emerald',
    matchFormat: game.matchFormat,
    callPocketMode: game.callPocketMode,
    ruleVariant: game.ruleVariant,
    judgeLimitPerMatch: game.judgeLimitPerMatch,
  });
}

btnLanStartMatch.addEventListener('click', () => {
  launchLanMatchFromHost(true);
});

btnBetHostStart.addEventListener('click', () => {
  if (!isRoomHost() || !openBet) return;
  startLanMatchImmediatelyFromHost(activeBetMatchId);
});

// ==================== KOTH SELECTORS, MINI-GAME POOL & BETTING HANDLERS ====================

lanKothSelector.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!btn || btn.disabled || !isRoomHost()) return;
  kothEnabled = btn.dataset.koth === '1';
  if (kothEnabled) {
    kothQueue = roomMembers.filter((m) => m.role === 'spectator').map((m) => m.clientId);
  }
  broadcastRosterFromHost();
});

// Populate 10-game pool buttons dynamically in LAN Lobby & Solo Demo switcher!
lanMinigamePoolSelector.innerHTML =
  '<button type="button" data-mg="random" class="active">🎲 10合1随机</button>' +
  ALL_MINIGAME_KINDS.map((k) => {
    const m = MINIGAME_META[k];
    return `<button type="button" data-mg="${k}">${m.icon} ${m.shortName}</button>`;
  }).join('');

mgDemoSwitcher.innerHTML = ALL_MINIGAME_KINDS.map((k, idx) => {
  const m = MINIGAME_META[k];
  return `<button type="button" data-demo-mg="${k}">${idx + 1}.${m.icon}${m.shortName}</button>`;
}).join('');

lanMinigamePoolSelector.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!btn?.dataset.mg || btn.disabled || !isRoomHost()) return;
  miniGamePool = btn.dataset.mg as QueueMiniGamePoolMode;
  broadcastRosterFromHost();
});

const miniGameCtrl = new QueueMiniGameController(minigameCanvas, {
  onSubmitLocal: (sub) => {
    btnMgSubmit.disabled = true;
    btnMgSubmit.classList.remove('reflex-go', 'reflex-wait');
    btnMgSubmit.textContent = '✅ 已锁定，等待其他玩家…';
    if (!activeMiniGameDemoMode) {
      if (lanClient.connected && !localHostRoomMode) {
        lanClient.send({ type: 'minigame-submit', roundId: activeMiniGameRoundId, submission: sub });
      }
      if (isRoomHost()) {
        hostMiniGameSubmissions.set(sub.clientId, sub);
        if (hostMiniGameSubmissions.size >= hostMiniGameParticipants.length) {
          finalizeMiniGameOnHost();
        }
      }
    }
  },
  onCountdownTick: (secLeft, subCount, total) => {
    minigameTimer.textContent = `⏳ ${secLeft}s · ${subCount}/${total} 已出手`;
    if (secLeft <= 0 && activeMiniGameKind === 'speed_mash') {
      activateMiniGameMisclickGuard(1500);
    }
  },
  onSimulationFinished: (payload) => {
    btnMgSubmit.disabled = true;
    btnMgSubmit.classList.remove('reflex-go', 'reflex-wait');
    renderMiniGameResults(payload.kind, payload.rankings);
  },
  onReflexSignal: (isGreen) => {
    if (activeMiniGameKind !== 'reflex_pot' || btnMgSubmit.disabled) return;
    btnMgSubmit.classList.toggle('reflex-go', isGreen);
    btnMgSubmit.classList.toggle('reflex-wait', !isGreen);
    btnMgSubmit.textContent = isGreen
      ? '🟢 绿灯亮！立刻闪电出杆！(Space)'
      : '🔴 红灯稳住… (提前按判抢跑！)';
    if (isGreen) {
      game.sound.playPotChime(6);
    }
  },
});

function formatSliderVal(val: number, unit: string, showPlus = false): string {
  const sign = showPlus && val > 0 ? '+' : '';
  return `${sign}${val}${unit}`;
}

function generateAiMiniGameSubmission(
  kind: QueueMiniGameKind,
  botId: string,
  rp: ReturnType<QueueMiniGameController['getRoundParams']>
): MiniGameSubmission {
  if (kind === 'lag') {
    return { clientId: botId, power: 0.48 + Math.random() * 0.28, angleRad: 0, submittedAt: Date.now() };
  }
  if (kind === 'curling') {
    return {
      clientId: botId,
      power: 0.42 + Math.random() * 0.28,
      angleRad: (Math.random() - 0.5) * 0.22,
      submittedAt: Date.now(),
    };
  }
  if (kind === 'bullseye') {
    return {
      clientId: botId,
      power: 0.5,
      angleRad: 0,
      stopPos: Math.max(0, Math.min(100, rp.bullseyeTarget + (Math.random() - 0.5) * 26)),
      submittedAt: Date.now(),
    };
  }
  if (kind === 'bank_target') {
    return {
      clientId: botId,
      power: 0.56 + Math.random() * 0.24,
      angleRad: ((-50 + Math.random() * 14) * Math.PI) / 180,
      submittedAt: Date.now(),
    };
  }
  if (kind === 'ghost_brake') {
    return {
      clientId: botId,
      power: 0.5,
      angleRad: 0,
      stopPos: Math.max(10, Math.min(99, rp.ghostTarget + (Math.random() - 0.5) * 18)),
      submittedAt: Date.now(),
    };
  }
  if (kind === 'pinball_slots') {
    return {
      clientId: botId,
      power: 0.25 + Math.random() * 0.5,
      angleRad: (Math.random() - 0.5) * 0.35,
      submittedAt: Date.now(),
    };
  }
  if (kind === 'speed_mash') {
    const botTaps = 14 + Math.floor(Math.random() * 16);
    return { clientId: botId, power: botTaps / 35, angleRad: 0, stopPos: botTaps, submittedAt: Date.now() };
  }
  if (kind === 'spin_curve') {
    const sign = Math.random() > 0.5 ? 1 : -1;
    return {
      clientId: botId,
      power: 0.54 + Math.random() * 0.22,
      angleRad: sign * (0.48 + Math.random() * 0.34),
      submittedAt: Date.now(),
    };
  }
  if (kind === 'reflex_pot') {
    const botMs = 210 + Math.round(Math.random() * 230);
    return { clientId: botId, power: 0.8, angleRad: 0, stopPos: botMs, submittedAt: Date.now() };
  }
  return { clientId: botId, power: 0.40 + Math.random() * 0.34, angleRad: 0, submittedAt: Date.now() };
}

function clearMiniGameTimers(): void {
  for (const tid of activeMiniGameAiTimers) {
    window.clearTimeout(tid);
  }
  activeMiniGameAiTimers = [];
  if (hostMiniGameTimer !== null) {
    window.clearTimeout(hostMiniGameTimer);
    hostMiniGameTimer = null;
  }
  if (minigameMisclickTimer !== null) {
    window.clearTimeout(minigameMisclickTimer);
    minigameMisclickTimer = null;
  }
}

function activateMiniGameMisclickGuard(ms = 1500): void {
  minigameMisclickGuardUntil = Math.max(minigameMisclickGuardUntil, performance.now() + ms);
  mgDemoSwitcher.classList.add('misclick-locked');
  minigameResults.classList.add('misclick-locked');
  btnCloseMinigame.disabled = true;
  if (minigameMisclickTimer !== null) {
    window.clearTimeout(minigameMisclickTimer);
  }
  const remain = Math.max(100, Math.ceil(minigameMisclickGuardUntil - performance.now()));
  minigameMisclickTimer = window.setTimeout(() => {
    minigameMisclickTimer = null;
    mgDemoSwitcher.classList.remove('misclick-locked');
    minigameResults.classList.remove('misclick-locked');
    btnCloseMinigame.disabled = false;
    minigameResults.querySelectorAll<HTMLButtonElement>('.mg-res-actions button').forEach((b) => {
      b.disabled = false;
      if (b.dataset.origLabel) b.textContent = b.dataset.origLabel;
    });
  }, remain);
}

function renderMiniGameReadyState(): void {
  const total = activeMiniGameParticipants.length;
  const readyCount = activeMiniGameParticipants.filter((p) => activeMiniGameReadyIds.has(p.clientId)).length;
  const myId = activeMiniGameDemoMode ? 'local_demo' : lanClient.clientId;
  const iAmParticipant = activeMiniGameParticipants.some((p) => p.clientId === myId);
  const iAmReady = activeMiniGameReadyIds.has(myId);

  mgReadyCount.textContent = `${readyCount}/${total} 已确定`;
  minigameTimer.textContent = `🚦 确认中 ${readyCount}/${total}`;

  mgReadyRoster.innerHTML = activeMiniGameParticipants
    .map((p) => {
      const ok = activeMiniGameReadyIds.has(p.clientId);
      const emo = avatarMarkup(p.avatarEmoji);
      return `<span class="mg-ready-chip ${ok ? 'is-ready' : ''}">${ok ? '✅' : '⏳'} ${emo} ${escapeHtml(p.name)}</span>`;
    })
    .join('');

  if (!iAmParticipant) {
    btnMgReady.disabled = true;
    btnMgReady.textContent = `👀 观战中 · 等待全员确定 (${readyCount}/${total})`;
  } else if (iAmReady) {
    btnMgReady.disabled = true;
    btnMgReady.textContent = `✅ 已确定 · 等待其他玩家 (${readyCount}/${total})…`;
  } else {
    btnMgReady.disabled = false;
    btnMgReady.textContent = `✅ 确定开始 (${readyCount}/${total})`;
  }
}

function markMiniGameParticipantReady(clientId: string): void {
  if (!activeMiniGameRoundId || activeMiniGameStarted) return;
  activeMiniGameReadyIds.add(clientId);
  const allReady =
    activeMiniGameParticipants.length > 0 &&
    activeMiniGameParticipants.every((p) => activeMiniGameReadyIds.has(p.clientId));

  if (!activeMiniGameDemoMode && lanClient.role === 'host' && !localHostRoomMode) {
    lanClient.send({
      type: 'minigame-ready-sync',
      roundId: activeMiniGameRoundId,
      readyClientIds: Array.from(activeMiniGameReadyIds),
      go: allReady,
    });
  }
  renderMiniGameReadyState();
  if (allReady) {
    beginActiveMiniGamePlay();
  }
}

function beginActiveMiniGamePlay(): void {
  if (activeMiniGameStarted) return;
  activeMiniGameStarted = true;
  mgReadyBox.classList.add('hidden');
  minigameControls.classList.remove('hidden');
  btnMgSubmit.disabled = false;
  game.sound.playPotChime(5);
  miniGameCtrl.beginInputPhase();

  const roundId = activeMiniGameRoundId;
  const kind = activeMiniGameKind;
  const durationSec = activeMiniGameDurationSec;
  const isDemo = activeMiniGameDemoMode;
  const myId = isDemo ? 'local_demo' : lanClient.clientId;
  const rp = miniGameCtrl.getRoundParams();

  // Schedule AI bot moves ONLY AFTER all participants confirmed start!
  const aiBots = isDemo
    ? activeMiniGameParticipants.filter((p) => p.clientId !== myId)
    : isRoomHost()
      ? activeMiniGameParticipants.filter((p) => roomMembers.some((m) => m.clientId === p.clientId && m.isAI))
      : [];
  aiBots.forEach((bot, idx) => {
    const delayMs =
      kind === 'reflex_pot'
        ? Math.round(rp.reflexGoDelaySec * 1000 + 240 + Math.random() * 240)
        : kind === 'speed_mash'
          ? Math.max(300, (durationSec - 0.3) * 1000)
          : 1500 + idx * 750;
    const tid = window.setTimeout(() => {
      if (activeMiniGameRoundId !== roundId || !activeMiniGameStarted) return;
      const sub = generateAiMiniGameSubmission(kind, bot.clientId, rp);
      miniGameCtrl.recordSubmission(sub);
      if (!isDemo && isRoomHost()) {
        hostMiniGameSubmissions.set(sub.clientId, sub);
        if (lanClient.role === 'host' && !localHostRoomMode) {
          lanClient.send({ type: 'minigame-submit', roundId, submission: sub });
        }
        if (hostMiniGameSubmissions.size >= hostMiniGameParticipants.length) {
          finalizeMiniGameOnHost();
        }
      }
    }, delayMs);
    activeMiniGameAiTimers.push(tid);
  });

  // Host round timer starts ONLY AFTER everyone has confirmed!
  if (!isDemo && isRoomHost()) {
    if (hostMiniGameTimer !== null) window.clearTimeout(hostMiniGameTimer);
    hostMiniGameTimer = window.setTimeout(() => {
      finalizeMiniGameOnHost();
    }, (durationSec + 0.45) * 1000);
  }
}

function openMiniGameSession(
  roundId: string,
  kind: QueueMiniGameKind,
  participants: MiniGameParticipant[],
  durationSec: number,
  isDemo: boolean,
  roundSeed = Date.now()
): void {
  clearMiniGameTimers();
  minigameMisclickGuardUntil = 0;
  mgDemoSwitcher.classList.remove('misclick-locked');
  minigameResults.classList.remove('misclick-locked');
  btnCloseMinigame.disabled = false;

  activeMiniGameRoundId = roundId;
  activeMiniGameSeed = roundSeed;
  activeMiniGameKind = kind;
  activeMiniGameDemoMode = isDemo;
  activeMiniGameDurationSec = durationSec;
  activeMiniGameParticipants = [...participants];
  activeMiniGameReadyIds = new Set<string>();
  activeMiniGameStarted = false;
  const meta = MINIGAME_META[kind];

  minigameTitle.textContent = `${meta.icon} ${meta.name}`;
  minigameSub.textContent = `${meta.subtitle}（${meta.actionHint}）`;
  minigameResults.classList.add('hidden');
  minigameResults.innerHTML = '';
  // Gate play behind All-Participants Confirmation before showing live action controls!
  mgReadyBox.classList.remove('hidden');
  minigameControls.classList.add('hidden');
  btnCloseMinigame.classList.toggle('hidden', !isDemo);
  mgDemoSwitcher.classList.toggle('hidden', !isDemo);
  mgDemoSwitcher.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.demoMg === kind);
  });

  if (meta.slider1) {
    mgAngleRow.classList.remove('hidden');
    mgAngleLabel.textContent = meta.slider1.label;
    mgAngleSlider.min = String(meta.slider1.min);
    mgAngleSlider.max = String(meta.slider1.max);
    mgAngleSlider.step = String(meta.slider1.step);
    mgAngleSlider.value = String(meta.slider1.defaultVal);
    mgAngleVal.textContent = formatSliderVal(
      meta.slider1.defaultVal,
      meta.slider1.unit,
      meta.slider1.min < 0
    );
  } else {
    mgAngleRow.classList.add('hidden');
  }

  if (meta.slider2) {
    mgPowerRow.classList.remove('hidden');
    mgPowerLabel.textContent = meta.slider2.label;
    mgPowerSlider.min = String(meta.slider2.min);
    mgPowerSlider.max = String(meta.slider2.max);
    mgPowerSlider.step = String(meta.slider2.step);
    mgPowerSlider.value = String(meta.slider2.defaultVal);
    mgPowerVal.textContent = formatSliderVal(
      meta.slider2.defaultVal,
      meta.slider2.unit,
      meta.slider2.min < 0
    );
  } else {
    mgPowerRow.classList.add('hidden');
  }

  btnMgSubmit.disabled = true;
  btnMgSubmit.classList.remove('reflex-go', 'reflex-wait');
  if (kind === 'reflex_pot') btnMgSubmit.classList.add('reflex-wait');
  btnMgSubmit.textContent = meta.buttonText;

  minigameModal.classList.remove('hidden');
  const myId = isDemo ? 'local_demo' : lanClient.clientId;
  miniGameCtrl.start(kind, participants, myId, durationSec, roundSeed, true);

  // AI bots auto-confirm readiness; ALL real human players MUST click "确定开始"!
  const aiBots = isDemo
    ? participants.filter((p) => p.clientId !== myId)
    : isRoomHost()
      ? participants.filter((p) => roomMembers.some((m) => m.clientId === p.clientId && m.isAI))
      : [];
  renderMiniGameReadyState();
  aiBots.forEach((bot, idx) => {
    const tid = window.setTimeout(() => {
      if (activeMiniGameRoundId !== roundId || activeMiniGameStarted) return;
      markMiniGameParticipantReady(bot.clientId);
    }, 260 + idx * 240);
    activeMiniGameAiTimers.push(tid);
  });
}

function finalizeMiniGameOnHost(): void {
  if (!isRoomHost() || !activeMiniGameRoundId) return;
  if (hostMiniGameTimer) {
    window.clearTimeout(hostMiniGameTimer);
    hostMiniGameTimer = null;
  }
  const allSubs = Array.from(hostMiniGameSubmissions.values());
  const rankings = resolveMiniGameRankings(
    activeMiniGameKind,
    hostMiniGameParticipants,
    hostMiniGameSubmissions,
    activeMiniGameSeed
  );
  const orderedClientIds = rankings.map((r) => r.clientId);

  // Apply authoritative King of the Hill seat order: #1 -> player0 (擂主), #2 -> player1 (挑战者), #3+ -> kothQueue!
  for (const m of roomMembers) {
    const rankIdx = orderedClientIds.indexOf(m.clientId);
    if (rankIdx === 0) m.role = 'player0';
    else if (rankIdx === 1) m.role = 'player1';
    else m.role = 'spectator';
  }
  kothDefenderId = orderedClientIds[0] ?? null;
  kothDefenderStreak = 0;
  kothQueue = orderedClientIds.slice(2);

  if (lanClient.role === 'host' && !localHostRoomMode) {
    lanClient.send({
      type: 'minigame-resolve',
      roundId: activeMiniGameRoundId,
      roundSeed: activeMiniGameSeed,
      kind: activeMiniGameKind,
      submissions: allSubs,
      rankings,
      orderedClientIds,
    });
  }
  broadcastRosterFromHost();
  miniGameCtrl.forceBeginSimulationWith(allSubs);
}

function renderMiniGameResults(kind: QueueMiniGameKind, rankings: MiniGameRankEntry[]): void {
  const medals = ['🥇', '🥈', '🥉'];
  const roleLabel = (idx: number) =>
    idx === 0 ? '👑 擂主上桌 (选手1)' : idx === 1 ? '⚔️ 挑战者上桌 (选手2)' : `🪑 VIP 观战候补 #${idx - 1}`;
  // Hide live controls when replacing with results so layout NEVER shifts buttons up under a mashing thumb!
  mgReadyBox.classList.add('hidden');
  minigameControls.classList.add('hidden');
  minigameResults.innerHTML = `
    <div class="mg-res-title">🏆 ${MINIGAME_META[kind].name} · 顺位结果</div>
    <div class="mg-res-list">
      ${rankings
        .map(
          (r, idx) => `
          <div class="mg-res-row ${idx < 2 ? 'top-seat' : ''}">
            <span class="mg-res-rank">${medals[idx] || `#${r.rank}`} ${escapeHtml(r.name)}</span>
            <span class="mg-res-metric">${escapeHtml(r.metricLabel)}</span>
            <span class="mg-res-seat">${roleLabel(idx)}</span>
          </div>`
        )
        .join('')}
    </div>
    <div class="mg-res-actions">
      ${
        activeMiniGameDemoMode
          ? '<button type="button" class="primary-btn" id="btn-mg-demo-again">🎲 随机再玩一局</button><button type="button" class="secondary-btn" id="btn-mg-done-close">关闭试玩</button>'
          : isRoomHost()
            ? '<button type="button" class="primary-btn" id="btn-mg-room-launch">⚔️ 按新顺位进入竞猜 & 开战！</button><button type="button" class="secondary-btn" id="btn-mg-done-close">返回房间大厅</button>'
            : '<button type="button" class="primary-btn" id="btn-mg-done-close">确认顺位并返回大厅</button>'
      }
    </div>`;
  minigameResults.classList.remove('hidden');
  btnCloseMinigame.classList.remove('hidden');

  // Lock all result/switcher/close buttons briefly (especially after rapid-tap) to prevent accidental taps!
  const guardMs = kind === 'speed_mash' ? 1650 : 650;
  minigameResults.querySelectorAll<HTMLButtonElement>('.mg-res-actions button').forEach((b, idx) => {
    b.dataset.origLabel = b.textContent || '';
    b.disabled = true;
    if (idx === 0 && kind === 'speed_mash') {
      b.textContent = '🛡️ 防误触冷静中…';
    }
  });
  activateMiniGameMisclickGuard(guardMs);

  document.getElementById('btn-mg-done-close')?.addEventListener('click', () => {
    if (performance.now() < minigameMisclickGuardUntil) return;
    clearMiniGameTimers();
    miniGameCtrl.stop();
    minigameModal.classList.add('hidden');
  });
  document.getElementById('btn-mg-room-launch')?.addEventListener('click', () => {
    if (performance.now() < minigameMisclickGuardUntil) return;
    clearMiniGameTimers();
    miniGameCtrl.stop();
    minigameModal.classList.add('hidden');
    launchLanMatchFromHost(true);
  });
  document.getElementById('btn-mg-demo-again')?.addEventListener('click', () => {
    if (performance.now() < minigameMisclickGuardUntil) return;
    launchDemoMiniGame(pickMiniGameFromPool('random', Date.now() + Math.floor(Math.random() * 99)));
  });
}

function launchDemoMiniGame(kind: QueueMiniGameKind): void {
  const participants: MiniGameParticipant[] = [
    {
      clientId: 'local_demo',
      name: game.playerNickname || '我',
      avatarEmoji: game.avatarEmoji,
      haloColor: game.avatarHalo,
    },
    { clientId: 'bot_1', name: '墨镜球王', avatarEmoji: 'cool', haloColor: 'emerald' },
    { clientId: 'bot_2', name: '机械大师', avatarEmoji: 'robot', haloColor: 'violet' },
  ];
  const seed = Math.floor(Date.now() + Math.random() * 100000);
  openMiniGameSession(
    `demo_${Date.now()}`,
    kind,
    participants,
    MINIGAME_META[kind].durationSec,
    true,
    seed
  );
}

btnLanRunMinigame.addEventListener('click', () => {
  if (!isRoomHost() || roomMembers.length < 2) return;
  const seed = Math.floor(Date.now() + Math.random() * 100000);
  const kind = pickMiniGameFromPool(miniGamePool, seed);
  const roundId = `mg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const participants: MiniGameParticipant[] = roomMembers.map((m) => ({
    clientId: m.clientId,
    name: m.name,
    avatarEmoji: m.avatarEmoji,
    haloColor: m.haloColor,
  }));
  hostMiniGameParticipants = participants;
  hostMiniGameSubmissions = new Map();
  const durationSec = MINIGAME_META[kind].durationSec;

  if (lanClient.role === 'host' && !localHostRoomMode) {
    lanClient.send({
      type: 'minigame-start',
      roundId,
      roundSeed: seed,
      kind,
      participants,
      durationSec,
    });
  }
  openMiniGameSession(roundId, kind, participants, durationSec, false, seed);
});

btnMgReady.addEventListener('click', () => {
  if (!activeMiniGameRoundId || activeMiniGameStarted || btnMgReady.disabled) return;
  game.sound.unlock();
  game.sound.playPotChime(2);
  const myId = activeMiniGameDemoMode ? 'local_demo' : lanClient.clientId;
  if (activeMiniGameDemoMode || isRoomHost()) {
    markMiniGameParticipantReady(myId);
  } else {
    activeMiniGameReadyIds.add(myId);
    renderMiniGameReadyState();
    lanClient.send({ type: 'minigame-ready', roundId: activeMiniGameRoundId, clientId: myId });
  }
});

btnLanDemoMinigame.addEventListener('click', () => {
  launchDemoMiniGame(pickMiniGameFromPool('random', Date.now()));
});
btnCloseMinigame.addEventListener('click', () => {
  if (performance.now() < minigameMisclickGuardUntil) return;
  clearMiniGameTimers();
  miniGameCtrl.stop();
  minigameModal.classList.add('hidden');
});
mgAngleSlider.addEventListener('input', () => {
  const val = Number(mgAngleSlider.value);
  const s1 = MINIGAME_META[activeMiniGameKind].slider1;
  mgAngleVal.textContent = formatSliderVal(val, s1?.unit || '°', (s1?.min ?? 0) < 0);
  miniGameCtrl.setSlider1(val);
});
mgPowerSlider.addEventListener('input', () => {
  const val = Number(mgPowerSlider.value);
  const s2 = MINIGAME_META[activeMiniGameKind].slider2;
  mgPowerVal.textContent = formatSliderVal(val, s2?.unit || '%', (s2?.min ?? 0) < 0);
  miniGameCtrl.setSlider2(val);
});
const triggerMiniGameButton = () => {
  const meta = MINIGAME_META[activeMiniGameKind];
  const rawSoundPower =
    meta.isMash || activeMiniGameKind === 'pinball_slots' || !meta.slider2
      ? 0.55
      : Math.max(0.15, Math.min(1, Number(mgPowerSlider.value) / 100));
  game.sound.playCueStrike(rawSoundPower);
  miniGameCtrl.submitLocalAction();
  if (meta.isMash) {
    btnMgSubmit.textContent = `💥 狂点蓄力！已猛击 ${miniGameCtrl.getMashCount()} 次！`;
  }
};
btnMgSubmit.addEventListener('click', triggerMiniGameButton);
window.addEventListener('keydown', (e) => {
  if (
    e.code === 'Space' &&
    !minigameModal.classList.contains('hidden') &&
    activeMiniGameStarted &&
    !minigameControls.classList.contains('hidden') &&
    !btnMgSubmit.disabled
  ) {
    if (e.repeat && !MINIGAME_META[activeMiniGameKind].isMash) return;
    e.preventDefault();
    triggerMiniGameButton();
  }
});
mgDemoSwitcher.addEventListener('click', (e) => {
  if (performance.now() < minigameMisclickGuardUntil) return;
  const btn = (e.target as HTMLElement).closest('button[data-demo-mg]') as HTMLButtonElement | null;
  if (!btn?.dataset.demoMg) return;
  launchDemoMiniGame(btn.dataset.demoMg as QueueMiniGameKind);
});

// ==================== PRE-MATCH SPECTATOR COIN BETTING LOGIC ====================

function openBettingModalFromPacket(msg: Extract<LanMessage, { type: 'bet-open' }>): void {
  results?.close();
  openBet = msg;
  hostBetSecondsLeft = msg.durationSec;
  gameoverModal.classList.add('hidden');
  minigameModal.classList.add('hidden');
  miniGameCtrl.stop();
  activeBetMatchId = msg.matchId;
  activeBetAiOnly = msg.aiOnly ?? [msg.p0ClientId, msg.p1ClientId].every(
    id => roomMembers.some(member => member.clientId === id && member.isAI)
  );
  betTax.classList.toggle('hidden', !activeBetAiOnly);
  activeBetP0Id = msg.p0ClientId;
  activeBetP1Id = msg.p1ClientId;
  activeBetP0Name = msg.p0Name;
  activeBetP1Name = msg.p1Name;
  activeBetList = [];
  localBetLocked = false;
  selectedBetPick = 0;

  showAvatar(betP0Avatar, msg.p0Avatar || 'smile');
  showAvatar(betP1Avatar, msg.p1Avatar || 'cool');
  betP0Name.textContent = `${msg.p0Name}${msg.p0Streak && msg.p0Streak > 0 ? ` 👑${msg.p0Streak}连擂` : ''}`;
  betP1Name.textContent = msg.p1Name;
  btnBetPick0.textContent = `支持 ${msg.p0Name}`;
  btnBetPick1.textContent = `支持 ${msg.p1Name}`;

  const isPlayer = lanClient.clientId === msg.p0ClientId || lanClient.clientId === msg.p1ClientId;
  betSpectatorBox.classList.toggle('hidden', isPlayer);
  betPlayerNotice.classList.toggle('hidden', !isPlayer);
  btnBetHostStart.classList.toggle('hidden', !isRoomHost());

  renderBettingModalState(msg.durationSec);
  betModal.classList.remove('hidden');
}

function computeBetMultipliers(bets: BetRecord[]): [number, number, number, number] {
  let pool0 = 0;
  let pool1 = 0;
  for (const b of bets) {
    if (b.pick === 0) pool0 += b.amount;
    else pool1 += b.amount;
  }
  const total = pool0 + pool1;
  const mult0 = pool0 > 0 && pool1 > 0 ? Math.min(5, total / pool0) : 1.8;
  const mult1 = pool0 > 0 && pool1 > 0 ? Math.min(5, total / pool1) : 1.8;
  return [pool0, pool1, mult0, mult1];
}

function renderBettingModalState(secondsLeft: number): void {
  betTimerPill.textContent = `⏳ ${Math.max(0, secondsLeft)}s 后开球`;
  const [pool0, pool1, mult0, mult1] = computeBetMultipliers(activeBetList);
  const poolLabel = (pool: number, mult: number) => activeBetAiOnly
    ? `彩池 ${pool} 币 · 税后最多 +1 币`
    : `彩池 ${pool} 币 · 预计 ${mult.toFixed(2)}×`;
  betP0Pool.textContent = poolLabel(pool0, mult0);
  betP1Pool.textContent = poolLabel(pool1, mult1);
  if (activeBetAiOnly) {
    betTax.textContent = `全 AI 竞猜收税 · 猜中返 ${selectedBetAmount} 币本金，盈利超过 1 币全扣。猜错损失本金。`;
  }

  const wSummary = SecureWallet.getCachedSummary();
  const bal = wSummary.balance;
  betMyBalance.textContent = wSummary.testMode ? '∞' : String(bal);
  btnBetPick0.classList.toggle('active', selectedBetPick === 0);
  btnBetPick1.classList.toggle('active', selectedBetPick === 1);
  betCardP0.classList.toggle('picked', selectedBetPick === 0);
  betCardP1.classList.toggle('picked', selectedBetPick === 1);
  betChipsRow.querySelectorAll('button').forEach((b) => {
    const amt = Number(b.dataset.amt);
    b.classList.toggle('active', amt === selectedBetAmount);
    (b as HTMLButtonElement).disabled = localBetLocked || bal < amt;
  });

  btnBetLock.disabled = localBetLocked || bal < selectedBetAmount;
  btnBetLock.textContent = localBetLocked
    ? '✅ 已加密锁定下注 · 等待开球结算'
    : bal < selectedBetAmount
      ? '余额不足（打残局/AI可赚币）'
      : `🪙 锁定下注 ${selectedBetAmount} 币（支持 ${selectedBetPick === 0 ? activeBetP0Name : activeBetP1Name}）`;

  if (activeBetList.length === 0) {
    betLiveList.innerHTML = '暂无观战者下注，快抢头彩！';
  } else {
    betLiveList.innerHTML = activeBetList
      .map(
        (b) =>
          `<span class="bet-pill">${escapeHtml(b.name)} 押 <strong>${escapeHtml(b.pick === 0 ? activeBetP0Name : activeBetP1Name)}</strong> ${b.amount}🪙</span>`
      )
      .join('');
  }
}

function broadcastBetPoolFromHost(): void {
  if (lanClient.role !== 'host') return;
  lanClient.send({
    type: 'bet-pool-update',
    matchId: activeBetMatchId,
    bets: activeBetList,
    secondsLeft: hostBetSecondsLeft,
  });
  renderBettingModalState(hostBetSecondsLeft);
}

btnBetPick0.addEventListener('click', () => {
  if (localBetLocked) return;
  selectedBetPick = 0;
  renderBettingModalState(hostBetSecondsLeft || 10);
});
btnBetPick1.addEventListener('click', () => {
  if (localBetLocked) return;
  selectedBetPick = 1;
  renderBettingModalState(hostBetSecondsLeft || 10);
});
betChipsRow.addEventListener('click', (e) => {
  if (localBetLocked) return;
  const btn = (e.target as HTMLElement).closest('button[data-amt]') as HTMLButtonElement | null;
  if (!btn?.dataset.amt || btn.disabled) return;
  selectedBetAmount = Number(btn.dataset.amt);
  renderBettingModalState(hostBetSecondsLeft || 10);
});
btnBetLock.addEventListener('click', async () => {
  if (localBetLocked || !openBet || !activeBetMatchId) return;
  const matchId = activeBetMatchId;
  localBetLocked = true;
  renderBettingModalState(hostBetSecondsLeft);
  const res = await SecureWallet.lockBet(matchId, selectedBetAmount, selectedBetPick, activeBetAiOnly)
    .catch(() => ({ ok: false, balance: 0, message: '下注失败，请检查本机存储' }));
  if (matchId !== activeBetMatchId) return;
  if (!res.ok) {
    localBetLocked = false;
    renderBettingModalState(hostBetSecondsLeft);
    showToast(`❌ ${res.message || '下注失败'}`, 'foul');
    return;
  }
  const rec: BetRecord = {
    clientId: lanClient.clientId,
    name: game.playerNickname || '观战者',
    pick: selectedBetPick,
    amount: selectedBetAmount,
  };
  if (offlineBetMode) {
    activeBetList.push(rec);
    renderBettingModalState(hostBetSecondsLeft || 5);
  } else if (lanClient.role === 'host') {
    activeBetList.push(rec);
    broadcastBetPoolFromHost();
  } else {
    lanClient.send({
      type: 'bet-place',
      matchId: activeBetMatchId,
      clientId: rec.clientId,
      name: rec.name,
      pick: rec.pick,
      amount: rec.amount,
    });
  }
  showToast(`🪙 已加密锁定下注 ${selectedBetAmount} 奖励币！（余 ${res.balance} 币）`, 'good');
  renderBettingModalState(hostBetSecondsLeft || 5);
});

function settleSpectatorBets(matchId: string, winnerIndex: 0 | 1, broadcast: boolean): void {
  if (activeBetMatchId !== matchId || !activeBetList.length || pendingBetSettledMatchId === matchId) return;
  pendingBetSettledMatchId = matchId;
  const mult = computeBetMultipliers(activeBetList)[winnerIndex + 2];
  const payouts = activeBetList.map(({ clientId, name, pick, amount }) => {
    const won = pick === winnerIndex;
    const payout = won ? betReturn(amount, amount * mult, activeBetAiOnly) : 0;
    return { clientId, name, pick, wager: amount, won, payout };
  });
  const packet = { type: 'bet-settle' as const, matchId, winnerIndex, payouts };
  if (broadcast) lanClient.send(packet);
  applyBetSettlementPacket(packet);
}

function handleLanSeriesFinished(matchId: string, winnerIndex: 0 | 1): void {
  if (lanClient.role !== 'host' || lastSeriesFinished===matchId) return;
  fans?.finish();
  lastSeriesFinished=matchId;
  settleSpectatorBets(matchId, winnerIndex, true);

  // 2. King of the Hill Automatic Queue Rotation (winner defends, loser joins back of queue, #1 challenger steps up!)
  if (kothEnabled) {
    const p0 = roomMembers.find((m) => m.role === 'player0');
    const p1 = roomMembers.find((m) => m.role === 'player1');
    if (p0 && p1) {
      const winner = winnerIndex === 0 ? p0 : p1;
      const loser = winnerIndex === 0 ? p1 : p0;
      if (kothDefenderId === winner.clientId) {
        kothDefenderStreak++;
      } else {
        kothDefenderId = winner.clientId;
        kothDefenderStreak = 1;
      }

      if (kothQueue.length > 0) {
        const nextChallengerId = kothQueue.shift()!;
        const nextChallenger = roomMembers.find((m) => m.clientId === nextChallengerId);
        if (nextChallenger) {
          winner.role = 'player0';
          loser.role = 'spectator';
          nextChallenger.role = 'player1';
          kothQueue.push(loser.clientId);
          showToast(
            `👑 ${winner.name} 守擂成功（${kothDefenderStreak} 连擂）！下一位挑战者 ${nextChallenger.name} 准备上桌！`,
            'win'
          );
        }
      }
      broadcastRosterFromHost();
    }
  }
}

function applyBetSettlementPacket(msg: Extract<LanMessage, { type: 'bet-settle' }>): void {
  const taxed = msg.matchId === activeBetMatchId && activeBetAiOnly;
  const mine = msg.payouts.find((p) => p.clientId === lanClient.clientId);
  if (mine) {
    SecureWallet.settleBet(msg.matchId, mine.won, mine.payout)
      .then((res) => {
        if (taxed && mine.won) {
          if (res.delta > 0) showToast(`全 AI 竞猜猜中！已返还本金 ${mine.wager} 币，税后净赚 ${res.delta - mine.wager} 币`, 'good');
          return;
        }
        if (mine.won) {
          if (res.delta > 0) {
            game.sound.playCoinReward(res.delta);
            showCoinGainCelebration({
              delta: res.delta,
              balance: res.balance,
              reason: '🎯 观战竞猜神预测派彩',
              isTestMode: Boolean(res.testMode),
            });
          } else {
            showToast(`🎉 竞猜猜中！`, 'win');
          }
        } else {
          showToast(`😅 本局竞猜未中（下注 ${mine.wager} 币），下局再杀回来！`, 'info');
        }
      })
      .catch(() => {});
  }
  const winners = msg.payouts.filter((p) => p.won);
  if (winners.length > 0 && !mine && taxed) {
    showToast('全 AI 竞猜已结算，猜中返还本金，每人税后最多赚 1 币', 'info');
  } else if (winners.length > 0 && !mine) {
    showToast(
      `🪙 竞猜开奖：${winners.map((w) => `${w.name}(+${w.payout})`).join('、')} 猜中瓜分彩池！`,
      'good'
    );
  }
}

// ==================== SPECTATOR JUDGE CARDS & UNIFIED ARENA FINISH ====================
function closeJudgeScorePopover(notifyGame = true): void {
  judgeScorePopover.classList.add('hidden');
  if (notifyGame) {
    game.setLocalJudgePickerOpen(false);
  }
}

btnSpecJudge.addEventListener('click', (e) => {
  e.stopPropagation();
  const avail = game.getJudgeAvailability();
  if (!avail.canJudge) {
    closeJudgeScorePopover(true);
    if (avail.reason) showToast(`🪧 ${avail.reason}`, 'info');
    return;
  }
  if (judgeScorePopover.classList.contains('hidden')) {
    if (game.setLocalJudgePickerOpen(true)) {
      judgeScorePopover.classList.remove('hidden');
    }
  } else {
    closeJudgeScorePopover(true);
  }
});
judgeScoreBtns.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-score]') as HTMLButtonElement | null;
  if (!btn?.dataset.score || btn.disabled) return;
  const score = Number(btn.dataset.score);
  const tag = btn.dataset.tag || '👏漂亮';
  // Hide popover without releasing freeze early — submitSpectatorJudge atomically transitions to showcase freeze!
  judgeScorePopover.classList.add('hidden');
  if (!game.submitSpectatorJudge(score, tag)) {
    game.setLocalJudgePickerOpen(false);
  }else fans?.judge();
});
btnSpecFast.addEventListener('click', () => game.toggleSpectateFastForward());

function handleUnifiedArenaMatchFinished(matchId: string, winnerIndex: 0 | 1): void {
  fans?.finish();
  settleSpectatorBets(matchId, winnerIndex, false);

  // 2. Automatic King of the Hill Seat Rotation inside unified roomMembers!
  if (kothEnabled) {
    const p0 = roomMembers.find((m) => m.role === 'player0');
    const p1 = roomMembers.find((m) => m.role === 'player1');
    if (p0 && p1) {
      const winner = winnerIndex === 0 ? p0 : p1;
      const loser = winnerIndex === 0 ? p1 : p0;
      if (kothDefenderId === winner.clientId) {
        kothDefenderStreak++;
      } else {
        kothDefenderId = winner.clientId;
        kothDefenderStreak = 1;
      }

      if (kothQueue.length > 0) {
        const nextChallengerId = kothQueue.shift()!;
        const nextChallenger = roomMembers.find((m) => m.clientId === nextChallengerId);
        if (nextChallenger) {
          winner.role = 'player0';
          loser.role = 'spectator';
          nextChallenger.role = 'player1';
          kothQueue.push(loser.clientId);
          showToast(
            `👑 ${winner.name} 守擂成功（${kothDefenderStreak} 连擂）！下轮由 ${nextChallenger.name} 上桌挑战！`,
            'win'
          );
        }
      }
      broadcastRosterFromHost();
    }
  }
}

btnLanLeaveRoom.addEventListener('click', () => leaveLanRoom());

// Opening another mode relinquishes a reserved seat before the game object is reused.
homeOverlay.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest('button');
  if (button && button !== btnPlayLan && awayUntil.has(lanClient.clientId)) leaveLanRoom();
}, true);

// ==================== HOME SCREEN ACTIONS ====================
btnPlayAi.addEventListener('click', () => {
  game.sound.unlock();
  game.startNewMatch('ai', game.ai.difficulty);
});
btnPlayLan.addEventListener('click', () => {
  game.sound.unlock();
  openLanLobby();
});
btnPlayPvp.addEventListener('click', () => {
  game.sound.unlock();
  game.startNewMatch('pvp');
});
btnPlayPractice.addEventListener('click', () => {
  game.sound.unlock();
  game.startNewMatch('practice');
});
btnHomeSettings.addEventListener('click', () => {
  matchSettings.open();
});
btnHomeMute.addEventListener('click', () => game.toggleMute());

// ==================== CANVAS POINTER CONTROLS ====================
const activePointers = new Map<number, { x: number; y: number }>();
let lastPinchDist = 0;
let lastBihWorldPt: { x: number; z: number } | null = null;
let canvasTapStart: { pointerId: number; x: number; y: number; multi: boolean } | null = null;
const canvasEl = game.scene.renderer.domElement;
const precisionHint=document.getElementById('precision-hint')!;
for(const input of document.querySelectorAll<HTMLInputElement|HTMLSelectElement>('#settings-modal [data-pref]')){
  const key=input.dataset.pref as keyof typeof comfort;
  const toggle=input instanceof HTMLInputElement && input.type==='checkbox';
  if(toggle)input.checked=Boolean(comfort[key]);
  else input.value=String(comfort[key]);
  const value=input.parentElement!.querySelector('output');
  if(value)value.textContent=input.value+'%';
  input.addEventListener('input',()=>{
    Object.assign(comfort,{[key]:toggle?input.checked:Number(input.value)});
    if(value)value.textContent=input.value+'%';
    if(key==='adaptive')game.scene.setGraphicsQuality(game.graphicsQuality);
    saveComfort();
  });
}
let holdTimer=0, precision=false;
function endPrecision(){
  clearTimeout(holdTimer);holdTimer=0;
  precision=false;
  precisionHint.classList.add('hidden');
}
const contacts=new Set<number>();
let powerOwner:number|null=null, fineOwner:number|null=null;
function cancelPower(e?: PointerEvent) {
  if (powerOwner === null || (e && e.pointerId !== powerOwner)) return;
  powerOwner = null;
  game.setChargingPower(0);
}
function resetFineAim() {
  fineOwner = null;
  fineAimThumb.style.transform = 'translateY(-50%)';
}

// Only the two distinct cue controls can share a gesture. A table pinch,
// a second finger on the same control, or a third contact must never fire.
window.addEventListener('pointerdown', e => {
  contacts.add(e.pointerId);
  if (contacts.size === 1) return;
  endPrecision();
  if (canvasTapStart) canvasTapStart.multi = true;
  if (contacts.size === 2 && e.target instanceof Node &&
      ((powerOwner !== null && fineAimWidget.contains(e.target)) ||
       (fineOwner !== null && powerTrack.contains(e.target)))) return;
  resetFineAim();
  cancelPower();
}, true);
for(const type of ['pointercancel','pointerup'] as const){
  window.addEventListener(type,e=>contacts.delete(e.pointerId),true);
}
function clearGestures(){
  contacts.clear();activePointers.clear();canvasTapStart=null;
  endPrecision();
  cancelPower();
  resetFineAim();
}
window.addEventListener('blur',clearGestures);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearGestures();});

canvasEl.addEventListener('pointerdown', (e) => {
  if (game.inMenu) return;
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  game.sound.unlock();
  spinPopover.classList.add('hidden');
  emotePicker.classList.add('hidden');
  closeJudgeScorePopover(true);

  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvasEl.setPointerCapture(e.pointerId);

  if (activePointers.size === 1) {
    canvasTapStart = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, multi: false };
  } else if (canvasTapStart) {
    canvasTapStart.multi = true;
  }

  if (activePointers.size >= 2) {
    const pts = Array.from(activePointers.values());
    lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    return;
  }

  if(contacts.size>1){if(canvasTapStart)canvasTapStart.multi=true;return;}
  if (game.puzzleEditorActive) {
    game.selectEditorBallAtScreen(e.clientX, e.clientY);
    return;
  }

  if (game.practiceEditMode && game.rules.mode === 'practice') {
    game.selectPracticeEditBallAtScreen(e.clientX, e.clientY);
    return;
  }

  if (contacts.size===1 && comfort.hold && game.phase==='aiming' && game.isHumanTurn() &&
      !game.cueLocked && game.scene.cameraMode!=='freeroam') {
    holdTimer=window.setTimeout(()=>{
      if(!activePointers.has(e.pointerId)||!game.isHumanTurn()||game.phase!=='aiming'||game.cueLocked)return;
      precision=true;
      precisionHint.textContent='🎯 精瞄 ×'+comfort.fine/100;
      precisionHint.classList.toggle('hidden',!comfort.indicator);
    },400);
  }
  if (game.phase === 'ball-in-hand') {
    // Trackpad-style relative placement: DO NOT jump the cue ball under the finger!
    // Simply record where the finger started on the table plane.
    lastBihWorldPt = game.scene.screenToTablePoint(e.clientX, e.clientY);
  } else if (!comfort.hold && game.phase === 'aiming' && game.scene.cameraMode === 'topdown') {
    // When cue is locked, ignore canvas tap/drag aim changes (fine-aim wheel still adjusts aim!)
    if (!game.cueLocked) {
      // In topdown with Call Pocket active, let direct pocket taps select pocket without jerking aim
      if (!(game.isHumanTurn() && game.needsCallPocket() && game.scene.pickPocketAtScreen(e.clientX, e.clientY) !== null)) {
        const pt = game.scene.screenToTablePoint(e.clientX, e.clientY);
        if (pt) game.aimTowardTablePoint(pt.x, pt.z);
      }
    }
  }
});

canvasEl.addEventListener('pointermove', (e) => {
  const prev = activePointers.get(e.pointerId);
  if (!prev || game.inMenu) return;
  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  prev.x = e.clientX;
  prev.y = e.clientY;

  if(canvasTapStart && !precision && Math.hypot(e.clientX-canvasTapStart.x,e.clientY-canvasTapStart.y)>7){clearTimeout(holdTimer);holdTimer=0;}
  if (activePointers.size >= 2) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (lastPinchDist > 0) {
      game.adjustCameraZoom((lastPinchDist - dist) * 0.0045);
    }
    lastPinchDist = dist;
    return;
  }

  if (game.puzzleEditorActive) {
    const pt = game.scene.screenToTablePoint(e.clientX, e.clientY);
    if (pt) game.dragEditorBallTo(pt.x, pt.z);
    return;
  }

  if (game.practiceEditMode && game.rules.mode === 'practice') {
    const pt = game.scene.screenToTablePoint(e.clientX, e.clientY);
    if (pt) game.dragPracticeEditBallTo(pt.x, pt.z);
    return;
  }

  if (game.phase === 'ball-in-hand') {
    const pt = game.scene.screenToTablePoint(e.clientX, e.clientY);
    if (pt && lastBihWorldPt) {
      const rawDx = pt.x - lastBihWorldPt.x;
      const rawDz = pt.z - lastBihWorldPt.z;
      const stepDist = Math.hypot(rawDx, rawDz);
      // Adaptive trackpad precision curve: slow micro-slides = 0.45x precision, brisk swipes = 1.15x speed!
      const speedNorm = Math.min(1, stepDist / 0.032);
      const gain = e.shiftKey ? 0.25 : 0.45 + speedNorm * 0.70;
      game.moveBallInHandByDelta(rawDx * gain, rawDz * gain);
    }
    lastBihWorldPt = pt;
    return;
  }

  if (game.scene.cameraMode === 'freeroam') {
    // First-person 360° look around
    game.rotateFreeRoam(dx * 0.0052, -dy * 0.0042);
    return;
  }

  if(canvasTapStart?.multi || contacts.size>1)return;
  if(precision && !game.cueLocked){
    game.adjustAimAngle(dx*.0046*comfort.fine/100);
    return;
  }
  if(comfort.hold && canvasTapStart && Math.hypot(e.clientX-canvasTapStart.x,e.clientY-canvasTapStart.y)<=7 && holdTimer)return;
  if (game.scene.cameraMode === 'topdown') {
    if (!game.cueLocked) {
      const pt = game.scene.screenToTablePoint(e.clientX, e.clientY);
      if (pt) game.aimTowardTablePoint(pt.x, pt.z);
    }
    return;
  }

  if (game.cueLocked) {
    // Cue is locked: dragging canvas orbits camera freely around the cue ball without moving the stick!
    game.adjustCameraOrbitYaw(dx * 0.0058);
    game.adjustCameraElevation(dy * 0.0038);
    return;
  }

  const sens = e.shiftKey ? 0.0012 : 0.0046;
  game.adjustAimAngle(dx * sens * comfort.aim / 100);
  game.adjustCameraElevation(dy * 0.0036);
});

const releaseCanvasPointer = (e: PointerEvent) => {
  if (
    e.type === 'pointerup' &&
    canvasTapStart &&
    canvasTapStart.pointerId === e.pointerId &&
    !canvasTapStart.multi && !precision
  ) {
    const moveDist = Math.hypot(e.clientX - canvasTapStart.x, e.clientY - canvasTapStart.y);
    if(moveDist<8 && comfort.hold && !game.cueLocked && game.scene.cameraMode==='topdown' &&
       !game.practiceEditMode && !game.puzzleEditorActive && !(game.needsCallPocket()&&game.scene.pickPocketAtScreen(e.clientX,e.clientY)!==null)){
      const pt=game.scene.screenToTablePoint(e.clientX,e.clientY);
      if(pt)game.aimTowardTablePoint(pt.x,pt.z);
    }
    if (
      moveDist < 10 &&
      !game.isReplaying &&
      game.phase === 'aiming' &&
      game.isHumanTurn() &&
      game.needsCallPocket()
    ) {
      const pk = game.scene.pickPocketAtScreen(e.clientX, e.clientY);
      if (pk !== null) {
        game.setCalledPocket(pk);
      }
    }
  }
  if (game.puzzleEditorActive) {
    game.releaseEditorBall();
  }
  if (game.practiceEditMode) {
    game.releasePracticeEditBall();
  }
  if (canvasTapStart && canvasTapStart.pointerId === e.pointerId) {
    canvasTapStart = null;
  }
  endPrecision();
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) lastPinchDist = 0;
  if (activePointers.size === 0) lastBihWorldPt = null;
  if (canvasEl.hasPointerCapture(e.pointerId)) {
    canvasEl.releasePointerCapture(e.pointerId);
  }
};

canvasEl.addEventListener('pointerup', releaseCanvasPointer);
canvasEl.addEventListener('pointercancel', releaseCanvasPointer);

canvasEl.addEventListener(
  'wheel',
  (e) => {
    if (game.inMenu) return;
    e.preventDefault();
    game.adjustCameraZoom(e.deltaY * 0.0012);
  },
  { passive: false }
);

// ==================== FINE AIM WHEEL ====================

let fineLastY = 0;
let tickOffset = 0;

fineAimWidget.addEventListener('pointerdown', (e) => {
  if (fineOwner !== null || (contacts.size > 1 && powerOwner === null)) return;
  fineOwner=e.pointerId;
  fineLastY = e.clientY;
  fineAimWidget.setPointerCapture(e.pointerId);
});

fineAimWidget.addEventListener('pointermove', (e) => {
  if (fineOwner !== e.pointerId) return;
  const dy = e.clientY - fineLastY;
  fineLastY = e.clientY;
  game.adjustAimAngle(dy * .0011 * comfort.wheel/30 * (.52+.48*Math.min(1,Math.abs(dy)/8)));
  tickOffset = (tickOffset + dy) % 12;
  fineAimTicks.style.backgroundPosition = `center ${tickOffset}px`;
  const clampedThumb = Math.max(-55, Math.min(55, dy * 3.5));
  fineAimThumb.style.transform = `translateY(calc(-50% + ${clampedThumb * 0.25}px))`;
});

const stopFineAim = (e: PointerEvent) => {
  if(fineOwner!==e.pointerId)return;
  resetFineAim();
  if (fineAimWidget.hasPointerCapture(e.pointerId)) {
    fineAimWidget.releasePointerCapture(e.pointerId);
  }
};
fineAimWidget.addEventListener('pointerup', stopFineAim);
fineAimWidget.addEventListener('pointercancel', stopFineAim);

// ==================== PULL-BACK CUE POWER BAR ====================

let powerStartY = 0;

powerTrack.addEventListener('pointerdown', (e) => {
  if (!game.isHumanTurn() || game.phase !== 'aiming') return;
  game.sound.unlock();
  spinPopover.classList.add('hidden');
  emotePicker.classList.add('hidden');
  closeJudgeScorePopover(true);
  if (powerOwner !== null || (contacts.size > 1 && fineOwner === null)) return;
  powerOwner=e.pointerId;
  powerStartY = e.clientY;
  powerTrack.setPointerCapture(e.pointerId);
  game.setChargingPower(0.05);
});

powerTrack.addEventListener('pointermove', (e) => {
  if(powerOwner!==e.pointerId)return;
  const pullPx = e.clientY - powerStartY;
  const maxPullPx = Math.max(95, (powerTrack.clientHeight || 236) * 0.78);
  const p = Math.max(0, Math.min(1, pullPx / maxPullPx));
  game.setChargingPower(p);
});

const endPowerDrag = (e: PointerEvent) => {
  if(powerOwner!==e.pointerId)return;
  powerOwner=null;
  if (powerTrack.hasPointerCapture(e.pointerId)) {
    powerTrack.releasePointerCapture(e.pointerId);
  }
  game.releaseShot();
};
powerTrack.addEventListener('pointerup', endPowerDrag);
powerTrack.addEventListener('pointercancel',cancelPower);
powerTrack.addEventListener('lostpointercapture',cancelPower);
fineAimWidget.addEventListener('lostpointercapture',stopFineAim);

// ==================== SPIN / ELEVATION / POWER LOCK ====================
btnSpin.addEventListener('click', (e) => {
  e.stopPropagation();
  emotePicker.classList.add('hidden');
  spinPopover.classList.toggle('hidden');
});

btnSpinReset.addEventListener('click', () => game.resetSpin());
elevationSlider.addEventListener('input', () => game.setElevation(Number(elevationSlider.value)));
elevationPresets.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.elev) return;
  game.setElevation(Number(btn.dataset.elev));
});

btnPowerLock.addEventListener('click', () => game.togglePowerLock());
btnPowerMinus.addEventListener('click', () => game.nudgeLockedPower(-0.02));
btnPowerPlus.addEventListener('click', () => game.nudgeLockedPower(0.02));
btnFireLocked.addEventListener('click', () => game.fireLockedShot());
btnCancelLocked.addEventListener('click', () => game.cancelLockedPower());

let spinDragging = false;
let spinDragRect: DOMRect | null = null;
let spinLastClamped = { x: 0, y: 0 };

const applySpinVisualsFast = (sx: number, sy: number) => {
  spinPadDot.style.left = `${50 + sx * 42}%`;
  spinPadDot.style.top = `${50 - sy * 42}%`;
  spinMiniDot.style.left = `${50 + sx * 38}%`;
  spinMiniDot.style.top = `${50 - sy * 38}%`;
  const desc = describeSpin(sx, sy);
  spinReadout.textContent = desc.full;
  spinMiniLabel.textContent = game.elevationDeg > 10 ? `${desc.short}·${game.elevationDeg}°` : desc.short;
};

const updateSpinFromPointer = (clientX: number, clientY: number, emitFullHud = false) => {
  const rect = spinDragRect ?? spinPad.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const radius = Math.max(12, rect.width * 0.44);
  const rawX = (clientX - cx) / radius;
  const rawY = -(clientY - cy) / radius;
  spinLastClamped = game.setSpin(rawX, rawY, emitFullHud);
  applySpinVisualsFast(spinLastClamped.x, spinLastClamped.y);
};

// Prevent Android WebView / touch browsers from hijacking vertical drag on the spin pad to scroll .spin-popover
spinPad.addEventListener(
  'touchmove',
  (e) => {
    if (spinDragging) e.preventDefault();
  },
  { passive: false }
);
spinPad.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  spinDragging = true;
  spinDragRect = spinPad.getBoundingClientRect();
  spinPad.setPointerCapture(e.pointerId);
  updateSpinFromPointer(e.clientX, e.clientY, false);
});
spinPad.addEventListener('pointermove', (e) => {
  if (!spinDragging) return;
  e.preventDefault();
  e.stopPropagation();
  updateSpinFromPointer(e.clientX, e.clientY, false);
});
const endSpinDrag = (e: PointerEvent) => {
  if (!spinDragging) return;
  e.stopPropagation();
  spinDragging = false;
  spinDragRect = null;
  if (spinPad.hasPointerCapture(e.pointerId)) {
    spinPad.releasePointerCapture(e.pointerId);
  }
  game.setSpin(spinLastClamped.x, spinLastClamped.y, true);
};
spinPad.addEventListener('pointerup', endSpinDrag);
spinPad.addEventListener('pointercancel', endSpinDrag);

// ==================== EMOTES, HUD BUTTONS & SETTINGS ====================
btnEmoteToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  spinPopover.classList.add('hidden');
  closeJudgeScorePopover(true);
  if(emotePicker.classList.contains('hidden'))fans?.open();else emotePicker.classList.add('hidden');
});

emotePicker.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.emote||!fans?.allowEmote()) return;
  game.sendEmote(btn.dataset.emote, getActiveDanmakuSkinId());
  emotePicker.classList.add('hidden');
});

// Populate Felt, Cue, and Danmaku Selectors dynamically (including all 12 Boutique Shop skins!)
feltSelector.innerHTML = (Object.keys(FELT_THEMES) as FeltTheme[])
  .map((id) => `<button type="button" data-felt="${id}">${escapeHtml(FELT_THEMES[id].name)}</button>`)
  .join('');

cueSelector.innerHTML = (Object.keys(CUE_SKINS) as CueSkin[])
  .map((id) => `<button type="button" data-cue="${id}">${escapeHtml(CUE_SKINS[id].name)}</button>`)
  .join('');

function renderDanmakuSkinSelector(): void {
  const active = getActiveDanmakuSkinId();
  const snap = game.getHudSnapshot();
  const owned = new Set(snap.walletSummary.ownedSkins ?? []);
  danmakuSkinSelector.innerHTML = listDanmakuSkins()
    .map((s) => {
      const locked = Boolean(!snap.testModeActive && s.shopItemId && !owned.has(s.shopItemId));
      return `<button type="button" data-dskin="${escapeHtml(s.id)}" class="${s.id === active ? 'active' : ''} ${locked ? 'locked-opt' : ''}" title="${escapeHtml(s.desc)}">${s.badge} ${escapeHtml(s.name)}</button>`;
    })
    .join('');
}
renderDanmakuSkinSelector();
danmakuSkinSelector.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-dskin]') as HTMLButtonElement | null;
  if (!btn?.dataset.dskin) return;
  const target = getDanmakuSkin(btn.dataset.dskin);
  const owned = game.getHudSnapshot().walletSummary.ownedSkins ?? [];
  if (!game.isTestMode() && target.shopItemId && !owned.includes(target.shopItemId)) {
    const shopItem = getShopItemBySkin('danmaku', target.id);
    const priceHint = shopItem ? `（需 ${shopItem.price} 🪙）` : '';
    showToast(`🔒 「${target.badge} ${target.name}」尚未解锁${priceHint}，请前往主页「🛒 商店」使用奖励币兑换`, 'info');
    return;
  }
  const skin = setActiveDanmakuSkin(btn.dataset.dskin as DanmakuSkinId);
  renderDanmakuSkinSelector();
  showToast(`💬 弹幕皮肤已切换为：${skin.badge} ${skin.name}`, 'info');
  if (!game.inMenu) {
    danmaku.fire({
      text: `${skin.badge} 弹幕皮肤「${skin.name}」已生效！`,
      senderName: game.playerNickname,
      senderRole: 'p0',
      skinId: skin.id,
    });
  }
});

// ==================== 3D BOUTIQUE SKIN SHOP SYSTEM ====================
const shopPreview = new ShopPreview3D(shop3dCanvas, shopDanmakuOverlay, document.querySelector<HTMLButtonElement>('#shop-player-mood')!);
let activeShopCategory: ShopCategory = 'cue';
let selectedShopItem: ShopItemDef = SHOP_CATALOG[0];

shopTabs.querySelectorAll<HTMLButtonElement>('button[data-cat]').forEach((button) => {
  const count = getShopItemsByCategory(button.dataset.cat as ShopCategory).length;
  button.querySelector('.shop-count')!.textContent = '(' + count + ')';
});

const RARITY_LABELS: Record<ShopItemDef['rarity'], string> = {
  rare: '✨ 珍稀典藏',
  epic: '💎 史诗限定',
  legendary: '👑 传奇臻品',
};

function isShopItemEquipped(item: ShopItemDef, snap: HudSnapshot): boolean {
  if (item.category === 'avatar') return snap.avatarEmoji === item.skinId;
  if (item.category === 'cue') return snap.cueSkin === item.skinId;
  if (item.category === 'felt') return snap.feltTheme === item.skinId;
  return getActiveDanmakuSkinId() === item.skinId;
}

function equipShopItem(item: ShopItemDef): void {
  if (item.category === 'avatar' && isPlayerSkin(item.skinId)) {
    applyLocalEmojiChange(item.skinId);
  } else if (item.category === 'cue') {
    if (game.setCueSkin(item.skinId as CueSkin)) {
      showToast(`🎱 已装备球杆：${item.icon} ${item.name}`, 'good');
    }
  } else if (item.category === 'felt') {
    if (game.setFeltTheme(item.skinId as FeltTheme)) {
      showToast(`🟩 已装备球桌：${item.icon} ${item.name}`, 'good');
    }
  } else {
    setActiveDanmakuSkin(item.skinId as DanmakuSkinId);
    renderDanmakuSkinSelector();
    showToast(`💬 已装备弹幕皮肤：${item.icon} ${item.name}`, 'good');
  }
  renderShopModal();
}

function renderShopModal(): void {
  const snap = game.getHudSnapshot();
  const isTest = snap.testModeActive;
  const bal = snap.walletSummary.balance;
  const ownedSet = new Set(snap.walletSummary.ownedSkins ?? []);
  const allOwned = SHOP_CATALOG.every((it) => ownedSet.has(it.id));

  shopWalletBalance.textContent = isTest ? '∞' : String(bal);
  btnShopUnlockAll.classList.toggle('hidden', !isTest || allOwned);
  btnShopExitTest.classList.toggle('hidden', !isTest);

  shopTabs.querySelectorAll('button[data-cat]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-cat') === activeShopCategory);
  });

  const items = getShopItemsByCategory(activeShopCategory);
  if (!items.some((it) => it.id === selectedShopItem.id)) {
    selectedShopItem = items[0];
    shopPreview.showItem(selectedShopItem);
  }

  shopItemGrid.innerHTML = items
    .map((it) => {
      const owned = ownedSet.has(it.id);
      const equipped = (owned || isTest) && isShopItemEquipped(it, snap);
      const selected = it.id === selectedShopItem.id;
      const statusHtml = equipped
        ? '<span class="shop-pill equipped">★ 装备中</span>'
        : owned
          ? '<span class="shop-pill owned">✓ 已拥有</span>'
          : `<span class="shop-pill price">🪙 ${it.price}</span>`;
      return `
        <button type="button" class="shop-item-card rarity-${it.rarity} ${selected ? 'selected' : ''} ${owned ? 'is-owned' : ''}" data-shop-id="${escapeHtml(it.id)}" style="--item-accent:${it.accentColor}">
          <div class="shop-item-top">
            <span class="shop-item-icon">${it.category === 'avatar' && isPlayerSkin(it.skinId) ? avatarMarkup(it.skinId) : it.icon}</span>
            ${statusHtml}
          </div>
          <div class="shop-item-name">${escapeHtml(it.name)}</div>
          <div class="shop-item-tagline">${escapeHtml(it.tagline)}</div>
        </button>`;
    })
    .join('');

  // Detail & action CTA for currently showcased item
  const cur = selectedShopItem;
  const curOwned = ownedSet.has(cur.id);
  const curEquipped = (curOwned || isTest) && isShopItemEquipped(cur, snap);
  shopPreviewRarity.textContent = RARITY_LABELS[cur.rarity];
  shopPreviewRarity.className = `shop-rarity-badge rarity-${cur.rarity}`;
  shopDetailName.textContent = cur.category === 'avatar' ? cur.name : `${cur.icon} ${cur.name}`;
  shopDetailTagline.textContent = cur.tagline;
  shopDetailDesc.textContent = cur.desc;

  if (curEquipped) {
    btnShopAction.disabled = true;
    btnShopAction.className = 'secondary-btn shop-action-btn';
    btnShopAction.textContent = '✅ 当前已装备';
  } else if (curOwned) {
    btnShopAction.disabled = false;
    btnShopAction.className = 'primary-btn shop-action-btn equip-ready';
    btnShopAction.textContent = '✨ 立即装备';
  } else if (isTest) {
    btnShopAction.disabled = false;
    btnShopAction.className = 'primary-btn shop-action-btn buy-ready';
    btnShopAction.textContent = `🧪 测试购买并装备 (🪙 ${cur.price})`;
  } else if (bal >= cur.price) {
    btnShopAction.disabled = false;
    btnShopAction.className = 'primary-btn shop-action-btn buy-ready';
    btnShopAction.textContent = `🪙 ${cur.price} 购买并装备`;
  } else {
    btnShopAction.disabled = true;
    btnShopAction.className = 'secondary-btn shop-action-btn';
    btnShopAction.textContent = `🪙 需 ${cur.price} 币（还差 ${cur.price - bal}）`;
  }
}

function openShopModal(category: ShopCategory = 'cue', focusItemId?: string): void {
  activeShopCategory = category;
  const list = getShopItemsByCategory(category);
  selectedShopItem = (focusItemId && list.find((x) => x.id === focusItemId)) || list[0];
  shopItemGrid.scrollTop = 0;
  shopModal.classList.remove('hidden');
  shopPreview.start();
  shopPreview.showItem(selectedShopItem);
  renderShopModal();
}

function closeShopModal(): void {
  shopModal.classList.add('hidden');
  shopPreview.stop();
}

btnHomeShop.addEventListener('click', () => {
  game.sound.unlock();
  openShopModal(activeShopCategory);
});
btnCloseShop.addEventListener('click', closeShopModal);
shopModal.addEventListener('click', (e) => {
  if (e.target === shopModal) closeShopModal();
});

shopTabs.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-cat]') as HTMLButtonElement | null;
  if (!btn?.dataset.cat) return;
  activeShopCategory = btn.dataset.cat as ShopCategory;
  shopItemGrid.scrollTop = 0;
  selectedShopItem = getShopItemsByCategory(activeShopCategory)[0];
  shopPreview.showItem(selectedShopItem);
  renderShopModal();
});

shopItemGrid.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-shop-id]') as HTMLButtonElement | null;
  if (!btn?.dataset.shopId) return;
  const found = SHOP_CATALOG.find((x) => x.id === btn.dataset.shopId);
  if (!found) return;
  selectedShopItem = found;
  shopPreview.showItem(found);
  renderShopModal();
});

btnShopAction.addEventListener('click', async () => {
  const cur = selectedShopItem;
  const owned = game.getHudSnapshot().walletSummary.ownedSkins ?? [];
  if (owned.includes(cur.id)) {
    equipShopItem(cur);
    return;
  }
  btnShopAction.disabled = true;
  btnShopAction.textContent = '🔒 加密兑换中…';
  try {
    const res = await SecureWallet.purchaseShopItem(cur.id);
    if (!res.ok) {
      showToast(`❌ ${res.message || '购买失败'}`, 'foul');
      renderShopModal();
      return;
    }
    game.sound.playPotChime(6);
    showToast(
      res.testMode
        ? `🧪 [测试体验] 已兑换并装备 ${cur.icon} ${cur.name}（剩余 ∞ 🪙，退出后自动还原）`
        : `🎉 兑换成功！已获得 ${cur.icon} ${cur.name}（剩余 ${res.balance} 🪙）`,
      'win'
    );
    equipShopItem(cur);
  } catch {
    showToast('❌ 商店兑换请求异常，请重试', 'foul');
    renderShopModal();
  }
});

btnMute.addEventListener('click', () => game.toggleMute());
openingApplause.addEventListener('change', () => game.setOpeningApplause(openingApplause.checked));
judgeSounds.addEventListener('change', () => game.setJudgeSounds(judgeSounds.checked));
const audienceMaster = document.getElementById('judge-volume-slider') as HTMLInputElement;
const masterPercent = document.getElementById('judge-volume-val')!;
audienceMaster.valueAsNumber = game.sound.audienceVolume('master');
masterPercent.textContent = audienceMaster.value + '%';
audienceMaster.addEventListener('input', () => {
  game.sound.setAudienceVolume('master', audienceMaster.valueAsNumber);
  masterPercent.textContent = audienceMaster.value + '%';
});

let preview: { key: Reaction; button: HTMLButtonElement; source: AudioBufferSourceNode } | undefined;
function playAudiencePreview(key: Reaction, button: HTMLButtonElement): void {
  const sound = game.sound;
  if (sound.muted) return showToast('请先打开音效', 'info');
  if (key === 'opening') {
    if (!sound.openingApplause) return showToast('请先打开联机开场掌声', 'info');
  } else {
    if (!sound.judgeSounds) return showToast('请先打开举牌观众声', 'info');
    if (!sound.audienceVolume('master')) return showToast('请调高举牌总音量', 'info');
  }
  if (!sound.audienceVolume(key)) return showToast('请先调高这段音效的音量', 'info');
  const source = sound.previewReaction(key);
  if (!source) return showToast('音效暂未加载，请稍后再试', 'info');
  if (preview) preview.button.textContent = '试听';
  preview = { key, button, source };
  button.textContent = '停止';
  source.addEventListener('ended', () => {
    if (preview?.source !== source) return;
    preview = undefined;
    button.textContent = '试听';
  }, { once: true });
}

const reactionControls = document.getElementById('reaction-controls')!;
for (const key of reactionKeys) {
  const { label, seconds } = AUDIENCE_SOUNDS[key];
  const row = document.createElement('div');
  row.className = 'reaction-row';
  row.dataset.reaction = key;
  row.innerHTML = `
    <strong>${label}</strong>
    <select aria-label="${label}时长">${seconds.map(t => `<option value="${t}">${t} 秒</option>`).join('')}</select>
    <button type="button" aria-label="试听或停止${label}">试听</button>
    <input class="bgm-volume-slider" type="range" min="0" max="100" step="1" aria-label="${label}音量" />
    <span class="bgm-vol-val"></span>`;
  const slider = row.querySelector('input')!;
  const value = row.querySelector('span')!;
  const duration = row.querySelector('select')!;
  const button = row.querySelector('button')!;
  slider.valueAsNumber = game.sound.audienceVolume(key);
  value.textContent = slider.value + '%';
  duration.value = String(game.sound.audienceDuration(key));
  slider.addEventListener('input', () => {
    game.sound.setAudienceVolume(key, slider.valueAsNumber);
    value.textContent = slider.value + '%';
  });
  duration.addEventListener('change', () => {
    game.sound.setAudienceDuration(key, Number(duration.value));
    if (preview?.key === key) playAudiencePreview(key, button);
  });
  button.addEventListener('click', () => {
    if (preview?.key === key) game.sound.stopAudiencePreview();
    else playAudiencePreview(key, button);
  });
  reactionControls.appendChild(row);
}
reactionControls.parentElement!.addEventListener('toggle', () => {
  if (!reactionControls.closest('details')!.open) game.sound.stopAudiencePreview();
});
document.getElementById('bgm-track-selector')?.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!btn?.dataset.bgm) return;
  game.setBgmTrack(btn.dataset.bgm as BgmTrack);
});
bgmVolumeSlider.addEventListener('input', () => {
  const pct = Math.max(0, Math.min(100, Number(bgmVolumeSlider.value)));
  bgmVolumeVal.textContent = `${pct}%`;
  game.sound.unlock();
  game.setBgmVolume(pct / 100);
});
window.addEventListener('pointerdown', () => game.sound.unlock(), { once: true });
btnCamera.addEventListener('click', () => game.toggleCameraMode());
btnCueLock.addEventListener('click', () => game.toggleCueLock());
btnFreeroam.addEventListener('click', () => game.toggleFreeRoam());
btnExitFreeroam.addEventListener('click', () => game.toggleFreeRoam());
btnResetCam.addEventListener('click', () => game.resetCameraView());
btnConfirmBih.addEventListener('click', () => game.confirmBallInHand());

btnSpecFollow.addEventListener('click', () => game.setSpectatorViewMode('follow'));
btnSpecFree.addEventListener('click', () => game.setSpectatorViewMode('freeroam'));

// ==================== VIRTUAL WALK JOYSTICK & HEIGHT BUTTONS ====================
let joyActive = false;
let joyCenter = { x: 0, y: 0 };
let joyFwdState = 0;
let joyRightState = 0;
let joyVertState = 0;

const syncWalkInput = () => game.setWalkInput(joyFwdState, joyRightState, joyVertState);

walkJoystick.addEventListener('pointerdown', (e) => {
  joyActive = true;
  const rect = walkJoystick.getBoundingClientRect();
  joyCenter = { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5 };
  walkJoystick.setPointerCapture(e.pointerId);
  updateJoyFromPointer(e.clientX, e.clientY);
});

walkJoystick.addEventListener('pointermove', (e) => {
  if (!joyActive) return;
  updateJoyFromPointer(e.clientX, e.clientY);
});

const stopJoy = (e: PointerEvent) => {
  if (!joyActive) return;
  joyActive = false;
  joyFwdState = 0;
  joyRightState = 0;
  walkJoyKnob.style.transform = 'translate(-50%, -50%)';
  syncWalkInput();
  if (walkJoystick.hasPointerCapture(e.pointerId)) {
    walkJoystick.releasePointerCapture(e.pointerId);
  }
};
walkJoystick.addEventListener('pointerup', stopJoy);
walkJoystick.addEventListener('pointercancel', stopJoy);

function updateJoyFromPointer(clientX: number, clientY: number): void {
  const maxR = 36;
  let dx = clientX - joyCenter.x;
  let dy = clientY - joyCenter.y;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  walkJoyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyRightState = dx / maxR;
  joyFwdState = -dy / maxR;
  syncWalkInput();
}

const bindHoldElev = (btn: HTMLElement, dir: number) => {
  btn.addEventListener('pointerdown', (e) => {
    btn.setPointerCapture(e.pointerId);
    joyVertState = dir;
    syncWalkInput();
  });
  const end = (e: PointerEvent) => {
    if (joyVertState === dir) {
      joyVertState = 0;
      syncWalkInput();
    }
    if (btn.hasPointerCapture(e.pointerId)) btn.releasePointerCapture(e.pointerId);
  };
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
};
bindHoldElev(btnWalkUp, 1);
bindHoldElev(btnWalkDown, -1);

btnSettings.addEventListener('click', () => {
  spinPopover.classList.add('hidden');
  emotePicker.classList.add('hidden');
  closeJudgeScorePopover(true);
  matchSettings.open();
});
function closeSettings(): void {
  matchSettings.close();
}
btnCloseSettings.addEventListener('click', closeSettings);
btnApplyClose.addEventListener('click', closeSettings);
btnRestartMatch.addEventListener('click', () => {
  if(!lanMatchStarted && game.rules.mode!=='puzzle'){
    matchSettings.confirm('重新开局？',()=>{
      closeSettings();
      game.startNewMatch(game.rules.mode,game.ai.difficulty);
    });
    return;
  }
  closeSettings();
  if (game.rules.mode === 'puzzle') {
    game.retryPuzzleLevel();
  } else {
    sendVote('ask');
  }
});
function goHome(): void {
  if (lanMatchStarted || localHostRoomMode) leaveLanRoom();
  else game.returnToMenu();
}

btnBackHome.addEventListener('click', () => {
  closeSettings();
  if (lanMatchStarted && game.rules.mode === 'lan' && game.phase !== 'game-over' && lanClient.connected) {
    // Visiting spectators may come and go without interrupting the players.
    if (lanClient.role === 'host' || game.lanSeat !== 'spectator') {
      lanClient.send({ type: 'seat-away', clientId: lanClient.clientId });
    }
    game.setLanAway(true);
    markAway(lanClient.clientId);
    return;
  }
  goHome();
});

btnPlayAgain.addEventListener('click', () => {
  if(lanMatchStarted){sendVote('ask');return;}
  if(game.rules.mode==='lan' && (game.reconnectNotice || awayUntil.size)){
    showToast('正在等待选手重新连接','info');
    return;
  }
  gameoverModal.classList.add('hidden');
  if (game.rules.mode === 'puzzle' && game.activePuzzle) {
    if (!game.isDailyChallenge && !game.isCustomPuzzle && game.puzzleResult === 'won' && game.activePuzzle.id < PUZZLE_LEVELS.length) {
      game.nextPuzzleLevel();
    } else {
      game.retryPuzzleLevel();
    }
    return;
  }
  const isSeriesOngoing =
    game.matchFormat > 1 && game.matchWinner === null && game.rules.mode !== 'practice';
  if (isSeriesOngoing) {
    game.startNextRack();
    return;
  }
  game.startNewMatch(game.rules.mode, game.ai.difficulty);
});
btnGameoverHome.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  goHome();
});

btnReconnectAbort.addEventListener('click', () => leaveLanRoom());

// v1.2.0 Full-Match Cinema Replay Studio & Replay Library (Auto-saves last 10 racks + Export/Import)
function renderReplayLibrary(): void {
  const list = game.getReplayHistory();
  homeReplayCount.textContent = String(list.length);
  homeReplayCount.classList.toggle('hidden', list.length <= 0);

  if (list.length === 0) {
    replayLibraryList.innerHTML =
      '<div class="replay-lib-empty">暂无保存的对局回放。<br />完成或进行任意球局后将自动保存最近 10 局，也可点击右上角「导入 .json」播放好友分享的录像。</div>';
    return;
  }

  const modeMap: Record<string, string> = {
    ai: '人机',
    pvp: '双人',
    lan: '联机',
    practice: '练习',
  };

  replayLibraryList.innerHTML = list
    .map((rec) => {
      const dt = new Date(rec.createdAt || Date.now());
      const pad = (n: number) => String(n).padStart(2, '0');
      const timeStr = `${dt.getMonth() + 1}/${dt.getDate()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
      const durStr = rec.durationSec ? formatReplayTime(rec.durationSec) : `${rec.shots.length} 杆`;
      const pottedIds: number[] = [];
      for (const sh of rec.shots) {
        if (Array.isArray(sh.pottedBallIds)) {
          for (const id of sh.pottedBallIds) pottedIds.push(id);
        }
      }
      const ballsHtml =
        pottedIds.length > 0
          ? `<div class="replay-lib-balls">${pottedIds
              .slice(0, 16)
              .map((id) => {
                const spec = BALL_SPECS[id];
                const isCue = id === 0;
                const isStripe = id >= 9 && id <= 15;
                const cls = isCue ? 'is-cue' : isStripe ? 'is-stripe' : '';
                const st = isCue
                  ? ''
                  : isStripe
                    ? `--ball-color:${spec?.color || '#eab308'}`
                    : `background:${spec?.color || '#141518'}`;
                return `<span class="replay-mini-ball ${cls}" style="${st}" title="${isCue ? '母球洗袋' : `${id}号球`}">${isCue ? '白' : id}</span>`;
              })
              .join('')}</div>`
          : '';

      const title =
        rec.mode === 'practice'
          ? `${escapeHtml(rec.playerNames[0])} · 自由练习`
          : `${escapeHtml(rec.playerNames[0])} vs ${escapeHtml(rec.playerNames[1])}`;
      const winnerTag = rec.winnerName ? `🏆 ${escapeHtml(rec.winnerName)}胜` : '未完赛';

      return `
        <div class="replay-lib-item" data-replay-id="${escapeHtml(rec.id)}">
          <div class="replay-lib-info">
            <div class="replay-lib-title-row">
              <span class="replay-lib-title">${title}</span>
              <span class="replay-lib-tag">${rec.ruleVariant === 'snooker' ? '斯诺克' : rec.ruleVariant === '9ball' ? '9球' : '8球'} · ${modeMap[rec.mode] || rec.mode} · 第${rec.rackNumber || 1}局</span>
              <span class="replay-lib-tag">${winnerTag}</span>
            </div>
            <div class="replay-lib-meta">${timeStr} · 共 ${rec.shots.length} 杆 · 时长 ${durStr}</div>
            ${ballsHtml}
          </div>
          <div class="replay-lib-btns">
            <button type="button" class="primary-btn" data-act="play" data-id="${escapeHtml(rec.id)}">▶ 播放</button>
            <button type="button" class="secondary-btn" data-act="export" data-id="${escapeHtml(rec.id)}" title="导出本局 JSON">💾 导出</button>
            <button type="button" class="replay-del-btn" data-act="delete" data-id="${escapeHtml(rec.id)}" title="删除">🗑</button>
          </div>
        </div>`;
    })
    .join('');
}

function openReplayLibrary(): void {
  renderReplayLibrary();
  replayLibraryModal.classList.remove('hidden');
}

btnHomeReplays.addEventListener('click', () => {
  game.sound.unlock();
  openReplayLibrary();
});
btnReplayOpenLib.addEventListener('click', () => openReplayLibrary());
btnCloseReplayLib.addEventListener('click', () => replayLibraryModal.classList.add('hidden'));

replayLibraryList.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-act]') as HTMLButtonElement | null;
  if (!btn?.dataset.act || !btn.dataset.id) return;
  const id = btn.dataset.id;
  if (btn.dataset.act === 'play') {
    const rec = game.getReplayHistory().find((r) => r.id === id);
    if (rec) {
      replayLibraryModal.classList.add('hidden');
      game.sound.unlock();
      game.startSavedReplay(rec, false);
    }
  } else if (btn.dataset.act === 'export') {
    const res = game.exportSavedReplay(id);
    if (res) {
      showToast(`💾 已导出回放：${res.filename}`, 'good');
    }
  } else if (btn.dataset.act === 'delete') {
    game.deleteSavedReplay(id);
    renderReplayLibrary();
    showToast('已删除该条回放记录', 'info');
  }
});

btnReplayImport.addEventListener('click', () => {
  replayImportInput.value = '';
  replayImportInput.click();
});

replayImportInput.addEventListener('change', async () => {
  const file = replayImportInput.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const rec = game.importReplayJson(text);
    if (!rec) {
      showToast('导入失败：不是有效的 Pro Billiards 回放文件', 'foul');
      return;
    }
    renderReplayLibrary();
    showToast(`✅ 已导入回放（共 ${rec.shots.length} 杆），点击即可播放`, 'good');
  } catch {
    showToast('读取回放文件失败', 'foul');
  }
});

btnReplayShot.addEventListener('click', () => {
  closeSettings();
  spinPopover.classList.add('hidden');
  emotePicker.classList.add('hidden');
  closeJudgeScorePopover(true);
  game.startInstantReplay(true);
});
btnGameoverReplay.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  game.startInstantReplay(true);
});
btnGameoverReplayFull.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  game.startInstantReplay(false);
});
btnReplayPlayPause.addEventListener('click', () => game.toggleReplayPause());
btnReplayRew.addEventListener('click', () => game.nudgeReplay(-3));
btnReplayFwd.addEventListener('click', () => game.nudgeReplay(3));
btnReplayPrevShot.addEventListener('click', () => {
  if (!game.replayTimeline) return;
  const curIdx = game.getHudSnapshot().replayShotIndex;
  const curSeg = game.replayTimeline.shots[curIdx];
  // If already >1.5s into current shot, restart current shot; else jump to previous shot
  if (curSeg && game.replayTime - curSeg.startSec > 1.5) {
    game.jumpToReplayShot(curIdx);
  } else {
    game.jumpToReplayShot(Math.max(0, curIdx - 1));
  }
});
btnReplayNextShot.addEventListener('click', () => {
  const snap = game.getHudSnapshot();
  game.jumpToReplayShot(Math.min(snap.replayShotCount - 1, snap.replayShotIndex + 1));
});
btnReplayExport.addEventListener('click', () => {
  const res = game.exportActiveReplay();
  if (res) {
    showToast(`💾 已导出回放：${res.filename}`, 'good');
  }
});
const setReplayCollapsed = (collapsed: boolean) => {
  replayBar.classList.toggle('collapsed', collapsed);
  replayMiniPill.classList.toggle('visible', collapsed);
  game.setReplayBarCollapsed(collapsed);
};
btnReplayCollapse.addEventListener('click', () => setReplayCollapsed(true));
btnReplayExpand.addEventListener('click', () => setReplayCollapsed(false));
btnReplayMiniPlayPause.addEventListener('click', () => game.toggleReplayPause());
btnReplayExit.addEventListener('click', () => game.exitInstantReplay());
btnReplayMiniExit.addEventListener('click', () => game.exitInstantReplay());
const handleTakeOverFromReplay = () => {
  if(lanMatchStarted){showToast('离开联机房间后可在回放库接管练习','info');return;}
  setReplayCollapsed(false);
  game.takeOverFromReplay();
};
btnReplayTakeover.addEventListener('click', handleTakeOverFromReplay);
btnReplayMiniTakeover.addEventListener('click', handleTakeOverFromReplay);

// ==================== SECURE COIN WALLET MODAL ====================
function renderWalletModal(): void {
  const s = game.getHudSnapshot().walletSummary;
  const isTest = Boolean(s.testMode);
  walletModalBalance.textContent = isTest ? '∞' : String(s.balance);
  walletTestBanner.classList.toggle('hidden', !isTest);
  walletShieldPill.textContent = isTest
    ? '🧪 纯内存测试体验沙盒（真实金库已冻结保护）'
    : s.storageBackend === 'android-keystore-aes256gcm'
      ? '🛡️ Android Keystore 硬件 AES-256-GCM 加密防篡改'
      : '🛡️ WebCrypto 不可导出密钥 + 哈希链防篡改';
  walletSubStats.textContent = isTest
    ? `无限奖励币 · 沙盒体验消费 ${s.totalSpent} 币 · 退出后完整还原真实数据`
    : `累计获得 ${s.totalEarned} 币 · 累计支出 ${s.totalSpent} 币 · 每日连胜 ${s.dailyStreak} 天`;

  if (s.recentLedger.length === 0) {
    walletLedgerList.innerHTML =
      '<div class="replay-lib-empty">暂无收支记录。<br />通关 15 关残局、每日一题、击败 AI 或赢下真人对战即可赚取奖励币！</div>';
    return;
  }
  walletLedgerList.innerHTML = s.recentLedger
    .map((item) => {
      const dt = new Date(item.ts || Date.now());
      const pad = (n: number) => String(n).padStart(2, '0');
      const timeStr = `${dt.getMonth() + 1}/${dt.getDate()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
      const signCls = item.delta > 0 ? 'plus' : item.delta < 0 ? 'minus' : 'zero';
      const deltaStr = item.delta > 0 ? `+${item.delta}` : String(item.delta);
      const balAfterStr = isTest ? '∞' : `${item.balanceAfter} 币`;
      return `
        <div class="wallet-ledger-row">
          <div class="wallet-ledger-main">
            <span class="wallet-ledger-note">#${item.seq} · ${escapeHtml(item.note)}</span>
            <span class="wallet-ledger-time">${timeStr} · 结余 ${balAfterStr}</span>
          </div>
          <span class="wallet-ledger-delta ${signCls}">${deltaStr} 🪙</span>
        </div>`;
    })
    .join('');
}

// ==================== STEALTH SANDBOX TEST MODE (ZERO-CLUE SEQUENCE + HOLD) ====================
async function toggleSandboxTestMode(): Promise<void> {
  if (game.isTestMode()) {
    await game.exitTestMode();
    syncAvatarProfile();
    renderDanmakuSkinSelector();
    if (!shopModal.classList.contains('hidden')) renderShopModal();
    if (!walletModal.classList.contains('hidden')) renderWalletModal();
  } else {
    game.sound.unlock();
    game.enterTestMode();
    renderDanmakuSkinSelector();
    if (!shopModal.classList.contains('hidden')) renderShopModal();
    if (!walletModal.classList.contains('hidden')) renderWalletModal();
  }
}

const STEALTH_KNOCK_SEQ = [3, 2, 1, 0]; // Reverse order: Daily -> PvP -> AI -> Puzzle
let stealthKnockStep = 0;
let stealthKnockTimer: number | null = null;
let stealthArmedUntil = 0;
let stealthHoldTimer: number | null = null;

function resetStealthSequence(): void {
  stealthKnockStep = 0;
  stealthArmedUntil = 0;
  if (stealthKnockTimer !== null) {
    window.clearTimeout(stealthKnockTimer);
    stealthKnockTimer = null;
  }
  if (stealthHoldTimer !== null) {
    window.clearTimeout(stealthHoldTimer);
    stealthHoldTimer = null;
  }
}

const walletGuideItems = Array.from(walletModal.querySelectorAll<HTMLElement>('.wallet-earn-item'));
walletGuideItems.forEach((itemEl, idx) => {
  itemEl.addEventListener('click', () => {
    if (stealthKnockTimer !== null) {
      window.clearTimeout(stealthKnockTimer);
      stealthKnockTimer = null;
    }
    if (idx === STEALTH_KNOCK_SEQ[stealthKnockStep]) {
      stealthKnockStep += 1;
      if (stealthKnockStep >= STEALTH_KNOCK_SEQ.length) {
        stealthKnockStep = 0;
        stealthArmedUntil = Date.now() + 8000;
      } else {
        stealthKnockTimer = window.setTimeout(() => {
          stealthKnockStep = 0;
          stealthKnockTimer = null;
        }, 5000);
      }
    } else {
      stealthKnockStep = idx === STEALTH_KNOCK_SEQ[0] ? 1 : 0;
      stealthArmedUntil = 0;
      if (stealthKnockStep === 1) {
        stealthKnockTimer = window.setTimeout(() => {
          stealthKnockStep = 0;
          stealthKnockTimer = null;
        }, 5000);
      }
    }
  });
});

const walletBalanceBox = walletModal.querySelector<HTMLElement>('.wallet-hero-balance');
const cancelStealthHold = () => {
  if (stealthHoldTimer !== null) {
    window.clearTimeout(stealthHoldTimer);
    stealthHoldTimer = null;
  }
};
walletBalanceBox?.addEventListener('pointerdown', () => {
  cancelStealthHold();
  if (Date.now() > stealthArmedUntil) return;
  stealthHoldTimer = window.setTimeout(() => {
    stealthHoldTimer = null;
    if (Date.now() <= stealthArmedUntil && !walletModal.classList.contains('hidden')) {
      resetStealthSequence();
      void toggleSandboxTestMode();
    }
  }, 1200);
});
walletBalanceBox?.addEventListener('pointerup', cancelStealthHold);
walletBalanceBox?.addEventListener('pointercancel', cancelStealthHold);
walletBalanceBox?.addEventListener('pointerleave', cancelStealthHold);

const handleExitTestClick = () => {
  if (game.isTestMode()) {
    void toggleSandboxTestMode();
  }
};
btnHomeExitTest.addEventListener('click', handleExitTestClick);
btnHudExitTest.addEventListener('click', handleExitTestClick);
btnShopExitTest.addEventListener('click', handleExitTestClick);
btnWalletExitTest.addEventListener('click', handleExitTestClick);

btnShopUnlockAll.addEventListener('click', () => {
  if (!game.isTestMode()) return;
  SecureWallet.unlockAllSandboxShopItems();
  game.sound.playPotChime(7);
  showToast(`✨ [测试模式] 已一键解锁全部 ${SHOP_CATALOG.length} 款限定皮肤，随意切着玩！`, 'win');
  renderDanmakuSkinSelector();
  renderShopModal();
});

btnHomeWallet.addEventListener('click', () => {
  renderWalletModal();
  walletModal.classList.remove('hidden');
});
btnCloseWallet.addEventListener('click', () => {
  resetStealthSequence();
  walletModal.classList.add('hidden');
});

// ==================== DAILY CHALLENGE & PRACTICE SANDBOX UI ====================
btnPlayDaily.addEventListener('click', () => {
  game.sound.unlock();
  puzzleHintCard.classList.add('hidden');
  game.startDailyChallenge();
});

btnPracticeUndo.addEventListener('click', () => game.undoPracticeShot());
btnPracticeEdit.addEventListener('click', () => {
  practiceDrillsPopover.classList.add('hidden');
  game.togglePracticeEditMode();
});
btnPracticeEditDone.addEventListener('click', () => game.togglePracticeEditMode());
btnPracticeCoach.addEventListener('click', () => game.togglePositionCoach());

practiceDrillsList.innerHTML = PRACTICE_DRILLS.map(
  (d) => `
    <button type="button" class="practice-drill-item" data-drill="${d.id}">
      <span class="drill-icon">${d.icon}</span>
      <span class="drill-body">
        <strong>${escapeHtml(d.name)}</strong>
        <small>${escapeHtml(d.desc)}</small>
      </span>
    </button>`
).join('');

btnPracticeDrills.addEventListener('click', (e) => {
  e.stopPropagation();
  practiceDrillsPopover.classList.toggle('hidden');
});
btnClosePracticeDrills.addEventListener('click', () => practiceDrillsPopover.classList.add('hidden'));
practiceDrillsList.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-drill]') as HTMLButtonElement | null;
  if (!btn?.dataset.drill) return;
  practiceDrillsPopover.classList.add('hidden');
  game.loadPracticeDrill(btn.dataset.drill as PracticeDrillId);
});

let lastEditTraySig = '';
function renderPracticeEditBallsTray(snap: HudSnapshot): void {
  const ids =
    snap.ruleVariant === 'snooker'
      ? [1, 2, 3, 16, 17, 18, 19, 20, 21]
      : snap.ruleVariant === '9ball'
        ? [1, 2, 3, 4, 5, 6, 7, 8, 9]
        : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  const aliveFlags = ids.map((id) => (game.physics.balls[id]?.pocketed ? '0' : '1')).join('');
  const sig = `${snap.ruleVariant}|${aliveFlags}|${snap.practiceSelectedBallId ?? -1}`;
  if (sig === lastEditTraySig) return;
  lastEditTraySig = sig;

  practiceEditBalls.innerHTML = ids
    .map((id) => {
      const b = game.physics.balls[id];
      const onTable = Boolean(b && !b.pocketed);
      const isSnooker = snap.ruleVariant === 'snooker';
      const label = isSnooker ? SNOOKER_BALLS[id]?.shortName || String(id) : String(id);
      const color = isSnooker ? SNOOKER_BALLS[id]?.color || '#c41e24' : BALL_SPECS[id]?.color || '#141518';
      const isStripe = !isSnooker && id >= 9 && id <= 15;
      return `<button type="button" class="edit-ball-chip ${onTable ? 'on-table' : 'off-table'} ${isStripe ? 'is-stripe' : ''}" data-edit-ball="${id}" style="--chip-color:${color}" title="${onTable ? '点击移出台面' : '点击放回台面'}">${label}</button>`;
    })
    .join('');
}

practiceEditBalls.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-edit-ball]') as HTMLButtonElement | null;
  if (!btn?.dataset.editBall) return;
  game.togglePracticeBallOnTable(Number(btn.dataset.editBall));
});

replaySpeedSlider.addEventListener('input', () => {
  const spd = Number(replaySpeedSlider.value);
  game.setReplaySpeed(spd);
  replaySpeedVal.textContent = `${game.replaySpeed.toFixed(2)}×`;
});

replayScrubber.addEventListener('pointerdown', () => {
  replayScrubbing = true;
});
replayScrubber.addEventListener('input', () => {
  if (!game.replayTimeline) return;
  const ratio = Number(replayScrubber.value) / 1000;
  game.seekReplay(ratio * game.replayTimeline.totalDuration, false);
});
const endReplayScrub = () => {
  replayScrubbing = false;
};
replayScrubber.addEventListener('pointerup', endReplayScrub);
replayScrubber.addEventListener('pointercancel', endReplayScrub);
replayScrubber.addEventListener('change', endReplayScrub);

replayPotMarkers.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-pot-idx]') as HTMLButtonElement | null;
  if (!btn?.dataset.potIdx) return;
  e.stopPropagation();
  const idx = Number(btn.dataset.potIdx);
  if (Number.isInteger(idx)) {
    game.jumpToReplayPot(idx);
    showToast(`🎯 已跳转至进球瞬间：${btn.dataset.tip || ''}`, 'info');
  }
});

cpBtns.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!btn?.dataset.pocket) return;
  const idx = Number(btn.dataset.pocket);
  if (Number.isInteger(idx) && idx >= 0 && idx < POCKET_NAMES.length) {
    game.setCalledPocket(idx);
  }
});

const bindCallPocketSelector = (elId: string, isLanLobby = false) => {
  document.getElementById(elId)?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!btn?.dataset.cp || btn.disabled) return;
    const mode = btn.dataset.cp as CallPocketMode;
    if (mode !== 'off' && mode !== 'eight-only' && mode !== 'all') return;
    game.setCallPocketMode(mode);
    if (isLanLobby && isRoomHost()) {
      broadcastRosterFromHost();
    }
    const labelMap: Record<CallPocketMode, string> = {
      off: '关闭指袋',
      'eight-only': game.ruleVariant === '9ball' ? '仅剩 9 号时指袋' : '仅黑 8 指袋',
      all: '全程指袋（职业赛规则）',
    };
    showToast(`指袋规则已切换为：${labelMap[mode]}`, 'info');
  });
};
bindCallPocketSelector('call-pocket-selector', false);
bindCallPocketSelector('lan-call-pocket-selector', true);

// v1.3.0 / v1.6.0 Eight-Ball / Nine-Ball / Snooker Rule Variant & Push Out controls
const bindRuleSelector = (elId: string, opts: { restartIfInGame?: boolean; isLanLobby?: boolean }) => {
  document.getElementById(elId)?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!btn?.dataset.rule || btn.disabled) return;
    if((!game.inMenu&&game.party.plan?.rounds)||(opts.isLanLobby&&roomOptions.party?.rounds))return;
    const rule = btn.dataset.rule as RuleVariant;
    if (rule !== '8ball' && rule !== '9ball' && rule !== 'snooker') return;
    if(opts.restartIfInGame && !game.inMenu){
      if(lanMatchStarted||game.isReplaying||game.ruleVariant===rule)return;
      matchSettings.confirm('切换球局规则并重新开局？',()=>{
        closeSettings();
        game.setRuleVariant(rule,true,true);
      });
      return;
    }
    game.setRuleVariant(rule, false, !opts.isLanLobby);
    if (opts.isLanLobby && isRoomHost()) {
      broadcastRosterFromHost();
    }
    showToast(
      rule === 'snooker'
        ? '🔴 已切换为：标准 15 红球斯诺克（红彩交替 · 彩球归位 · 罚 4–7 分 · 满分 147）'
        : rule === '9ball'
          ? '🟡 已切换为：美式 9 球（1–9 菱形摆球 · 先碰最小号 · 早进 9 胜 · Push Out）'
          : '🎱 已切换为：美式 8 球（15 球标准三角摆球）',
      'info'
    );
  });
};
bindRuleSelector('home-rule-selector', { restartIfInGame: false });
bindRuleSelector('rule-selector', { restartIfInGame: true });
bindRuleSelector('lan-rule-selector', { isLanLobby: true });

btnSnookerConcede.addEventListener('click', () => {
  closeSettings();
  game.concedeSnookerFrame();
});

btnSettingsReplays.addEventListener('click', () => {
  closeSettings();
  openReplayLibrary();
});

btnDeclarePushout.addEventListener('click', () => game.declarePushOut());
btnPushoutShoot.addEventListener('click', () => game.resolvePushOutDecision('shoot'));
btnPushoutPass.addEventListener('click', () => game.resolvePushOutDecision('pass'));

// v1.4.0 / v1.2.1 15-Level Puzzle Selector + Custom 3D Puzzle Workshop & Share Code Modal
let activePuzzleCategory: PuzzleCategory | 'all' | 'custom' = 'all';
let activeExportPuzzleDef: CustomPuzzleDef | null = null;
let activeExportShareCode = '';
let pendingImportedPuzzle: CustomPuzzleDef | null = null;

function renderPuzzleModal(): void {
  const prog = game.getPuzzleProgress();
  let totalStars = 0;
  for (const lvl of PUZZLE_LEVELS) {
    totalStars += prog[lvl.id]?.stars ?? 0;
  }
  puzzleModalStars.textContent = `⭐ ${totalStars} / ${PUZZLE_LEVELS.length * 3}`;
  homePuzzleStars.textContent = `⭐ ${totalStars}/${PUZZLE_LEVELS.length * 3}`;

  puzzleFilterTabs.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.cat === activePuzzleCategory);
  });

  if (activePuzzleCategory === 'custom') {
    const savedList = loadCustomPuzzles();
    if (savedList.length === 0) {
      puzzleGrid.innerHTML = `
        <div class="custom-workshop-empty">
          🛠️ 你的残局工坊还没有保存过自创或导入的残局。<br />
          点击右上角 <strong>「✏️ 自建残局」</strong> 在 3D 球台上自由摆球出题，或点 <strong>「📥 分享码」</strong> 粘贴好友发来的 <code>PB1-...</code> 挑战码！
        </div>`;
      return;
    }
    puzzleGrid.innerHTML = savedList
      .map((cp) => {
        const tIds = cp.balls.filter((b) => b.id !== 0 && b.role === 'target').map((b) => b.id);
        const oIds = cp.balls.filter((b) => b.id !== 0 && b.role === 'obstacle').map((b) => b.id);
        const rules = describeCustomPuzzleRules(cp);
        const stars = cp.bestStars ?? 0;
        const starStr = stars > 0 ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : '☆☆☆';
        const verified = cp.verifiedClear ? ' · ✅已实测' : '';
        return `
          <div class="custom-puzzle-card" data-custom-uid="${escapeHtml(cp.uid)}">
            <div class="puzzle-card-top">
              <span class="puzzle-card-num">🛠️ 作者：${escapeHtml(cp.author)}${verified}</span>
              <span class="puzzle-card-stars">${starStr}</span>
            </div>
            <div class="puzzle-card-title">${escapeHtml(cp.title)}</div>
            <div class="puzzle-card-meta">限 ${cp.maxShots} 杆（${cp.parShots} 杆 3★）· 🎯${tIds.join(',')} ${oIds.length ? `· 🚧${oIds.join(',')}` : ''}</div>
            <div class="puzzle-card-desc">${rules.length ? escapeHtml(rules.join(' · ')) : '自由清台规则'}${cp.hint ? ` — ${escapeHtml(cp.hint)}` : ''}</div>
            <div class="custom-puzzle-card-actions">
              <button type="button" class="cp-play-btn" data-cp-act="play" data-uid="${escapeHtml(cp.uid)}">▶ 挑战</button>
              <button type="button" data-cp-act="edit" data-uid="${escapeHtml(cp.uid)}">✏️ 编辑</button>
              <button type="button" data-cp-act="share" data-uid="${escapeHtml(cp.uid)}">📤 分享码</button>
              <button type="button" class="cp-del-btn" data-cp-act="delete" data-uid="${escapeHtml(cp.uid)}">🗑 删除</button>
            </div>
          </div>`;
      })
      .join('');
    return;
  }

  const filtered =
    activePuzzleCategory === 'all'
      ? PUZZLE_LEVELS
      : PUZZLE_LEVELS.filter((l) => l.category === activePuzzleCategory);

  const claimedMap = game.getHudSnapshot().walletSummary.claimedPuzzleStars;
  puzzleGrid.innerHTML = filtered
    .map((lvl) => {
      const entry = prog[lvl.id];
      const stars = entry?.stars ?? 0;
      const starStr = stars > 0 ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : '☆☆☆';
      const catLabel = PUZZLE_CATEGORY_LABELS[lvl.category] || lvl.chapter;
      const maxCoins = getPuzzleMaxCoinReward(lvl.id);
      const claimedStars = claimedMap[String(lvl.id)] ?? 0;
      const coinBadge =
        claimedStars >= 3
          ? '<span class="puzzle-coin-pill claimed">🪙 已领满</span>'
          : `<span class="puzzle-coin-pill">🪙 最高 ${maxCoins}</span>`;
      return `
        <button type="button" class="puzzle-card ${stars > 0 ? 'cleared' : ''}" data-level="${lvl.id}">
          <div class="puzzle-card-top">
            <span class="puzzle-card-num">第 ${lvl.id} 关 · ${escapeHtml(catLabel)}</span>
            <span class="puzzle-card-stars">${starStr}</span>
          </div>
          <div class="puzzle-card-title">${escapeHtml(lvl.title)} ${coinBadge}</div>
          <div class="puzzle-card-meta">限 ${lvl.maxShots} 杆（${lvl.parShots} 杆满星）${entry ? ` · 最佳 ${entry.bestShots} 杆` : ''}</div>
          <div class="puzzle-card-desc">${escapeHtml(lvl.description)}</div>
        </button>`;
    })
    .join('');
}

function openPuzzleExportModal(def: CustomPuzzleDef): void {
  try {
    const code = encodeCustomPuzzleCode(def);
    activeExportPuzzleDef = def;
    activeExportShareCode = code;
    const tIds = def.balls.filter((b) => b.id !== 0 && b.role === 'target').map((b) => b.id);
    const oIds = def.balls.filter((b) => b.id !== 0 && b.role === 'obstacle').map((b) => b.id);
    const rules = describeCustomPuzzleRules(def);
    puzzleCodeModalTitle.textContent = '📤 导出残局分享码';
    puzzleExportSummary.innerHTML = `
      <strong>《${escapeHtml(def.title)}》</strong> · 作者：${escapeHtml(def.author)}${def.verifiedClear ? ' · <span style="color:#4ade80">✅ 作者实测可解</span>' : ''}<br />
      限 ${def.maxShots} 杆（${def.parShots} 杆满星）· 🎯目标球 ${tIds.join('、')}${oIds.length ? ` · 🚧障碍球 ${oIds.join('、')}` : ''}${rules.length ? `<br />特殊规则：${escapeHtml(rules.join(' · '))}` : ''}`;
    puzzleExportCode.value = code;
    puzzleCodeExportPane.classList.remove('hidden');
    puzzleCodeImportPane.classList.add('hidden');
    puzzleCodeModal.classList.remove('hidden');
  } catch (err) {
    showToast(`⚠️ ${err instanceof Error ? err.message : '无法生成分享码'}`, 'foul');
  }
}

function refreshImportPreview(): void {
  const raw = puzzleImportInput.value.trim();
  if (!raw) {
    pendingImportedPuzzle = null;
    puzzleImportPreview.classList.add('hidden');
    puzzleImportErr.classList.add('hidden');
    btnImportPlay.disabled = true;
    btnImportSavePlay.disabled = true;
    btnImportToEditor.disabled = true;
    return;
  }
  const decoded = decodeCustomPuzzleCode(raw);
  if (!decoded.ok) {
    pendingImportedPuzzle = null;
    puzzleImportPreview.classList.add('hidden');
    puzzleImportErr.textContent = `❌ ${decoded.error}`;
    puzzleImportErr.classList.remove('hidden');
    btnImportPlay.disabled = true;
    btnImportSavePlay.disabled = true;
    btnImportToEditor.disabled = true;
    return;
  }
  pendingImportedPuzzle = decoded.puzzle;
  const p = decoded.puzzle;
  const tIds = p.balls.filter((b) => b.id !== 0 && b.role === 'target').map((b) => b.id);
  const oIds = p.balls.filter((b) => b.id !== 0 && b.role === 'obstacle').map((b) => b.id);
  const rules = describeCustomPuzzleRules(p);
  puzzleImportErr.classList.add('hidden');
  puzzleImportPreview.innerHTML = `
    <strong>✅ 已识别残局：《${escapeHtml(p.title)}》</strong>${p.verifiedClear ? ' <span style="color:#4ade80">· 作者实测可解</span>' : ''}<br />
    作者：${escapeHtml(p.author)} · 限 ${p.maxShots} 杆（${p.parShots} 杆 3★）· 🎯${tIds.join('、')}${oIds.length ? ` · 🚧${oIds.join('、')}` : ''}${rules.length ? `<br />规则：${escapeHtml(rules.join(' · '))}` : ''}${p.hint ? `<br />💡 提示：${escapeHtml(p.hint)}` : ''}`;
  puzzleImportPreview.classList.remove('hidden');
  btnImportPlay.disabled = false;
  btnImportSavePlay.disabled = false;
  btnImportToEditor.disabled = false;
}

function openPuzzleImportModal(prefill = ''): void {
  puzzleCodeModalTitle.textContent = '📥 导入残局分享码';
  puzzleCodeExportPane.classList.add('hidden');
  puzzleCodeImportPane.classList.remove('hidden');
  puzzleImportInput.value = prefill;
  refreshImportPreview();
  puzzleCodeModal.classList.remove('hidden');
}

async function copyTextWithFallback(text: string, okMsg: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg, 'good');
  } catch {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    tmp.style.position = 'fixed';
    tmp.style.opacity = '0';
    document.body.appendChild(tmp);
    tmp.select();
    try {
      document.execCommand('copy');
      showToast(okMsg, 'good');
    } catch {
      showToast('请长按上方分享码手动全选复制', 'info');
    }
    tmp.remove();
  }
}

function openPuzzleModal(): void {
  renderPuzzleModal();
  puzzleModal.classList.remove('hidden');
}

btnPlayPuzzle.addEventListener('click', () => {
  game.sound.unlock();
  openPuzzleModal();
});
btnClosePuzzle.addEventListener('click', () => puzzleModal.classList.add('hidden'));
btnPuzzleSelect.addEventListener('click', () => openPuzzleModal());
btnOpenPuzzleEditor.addEventListener('click', () => {
  puzzleModal.classList.add('hidden');
  puzzleHintCard.classList.add('hidden');
  game.sound.unlock();
  game.openPuzzleEditor();
});
btnOpenPuzzleImport.addEventListener('click', () => {
  openPuzzleImportModal('');
});
btnPuzzleBackEditor.addEventListener('click', () => {
  puzzleHintCard.classList.add('hidden');
  game.returnToPuzzleEditorFromTest();
});
btnPuzzleShareLive.addEventListener('click', () => {
  const def = game.customPuzzleDef ?? game.getEditorDraftSnapshot();
  if (def) openPuzzleExportModal(def);
});
btnGameoverEditPuzzle.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  game.returnToPuzzleEditorFromTest();
});
btnGameoverSharePuzzle.addEventListener('click', () => {
  const def = game.customPuzzleDef ?? game.getEditorDraftSnapshot();
  if (def) openPuzzleExportModal(def);
});

// Editor Dock Controls
editorBallStrip.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-ed-ball]') as HTMLButtonElement | null;
  if (!btn?.dataset.edBall) return;
  game.cycleEditorBall(Number(btn.dataset.edBall));
});
btnEditorMeta.addEventListener('click', () => {
  const d = game.getEditorDraftSnapshot();
  if (!d) return;
  editorTitleInput.value = d.title;
  editorMaxShotsInput.value = String(d.maxShots);
  editorParShotsInput.value = String(d.parShots);
  edRuleOrder.checked = d.rules.strictOrder;
  edRuleNoObs.checked = d.rules.forbidObstacleContact;
  edRuleBank.checked = d.rules.requireBankShot;
  edRuleRail.checked = d.rules.requireCueRailFirst;
  editorHintInput.value = d.hint;
  editorMetaModal.classList.remove('hidden');
});
btnCloseEditorMeta.addEventListener('click', () => editorMetaModal.classList.add('hidden'));
btnEditorMetaSave.addEventListener('click', () => {
  const maxS = Math.max(1, Math.min(12, Number(editorMaxShotsInput.value) || 2));
  const parS = Math.max(1, Math.min(maxS, Number(editorParShotsInput.value) || 1));
  game.updateEditorMeta({
    title: editorTitleInput.value.trim() || '自创残局',
    maxShots: maxS,
    parShots: parS,
    hint: editorHintInput.value.trim(),
    rules: {
      strictOrder: edRuleOrder.checked,
      forbidObstacleContact: edRuleNoObs.checked,
      requireBankShot: edRuleBank.checked,
      requireCueRailFirst: edRuleRail.checked,
    },
  });
  editorMetaModal.classList.add('hidden');
  showToast('✅ 残局名称与规则已更新', 'good');
});
btnEditorClear.addEventListener('click', () => {
  game.resetEditorLayout();
  editorMetaModal.classList.add('hidden');
  showToast('🧹 已清空并重摆台面', 'info');
});
btnEditorTest.addEventListener('click', () => {
  game.sound.unlock();
  game.testPlayEditorDraft();
});
btnEditorShare.addEventListener('click', () => {
  const draft = game.getEditorDraftSnapshot();
  if (draft) openPuzzleExportModal(draft);
});
btnEditorExit.addEventListener('click', () => {
  game.exitPuzzleEditor();
});

// Share Code Export / Import Modal Handlers
btnClosePuzzleCode.addEventListener('click', () => puzzleCodeModal.classList.add('hidden'));
puzzleCodeModal.addEventListener('click', (e) => {
  if (e.target === puzzleCodeModal) puzzleCodeModal.classList.add('hidden');
});
btnCopyPuzzleText.addEventListener('click', () => {
  if (!activeExportPuzzleDef || !activeExportShareCode) return;
  const msg = buildShareMessage(activeExportPuzzleDef, activeExportShareCode);
  void copyTextWithFallback(msg, '📋 已复制完整分享文案与分享码，可直接发给微信/QQ 好友！');
});
btnCopyPuzzleLink.addEventListener('click', () => {
  if (!activeExportShareCode) return;
  const baseUrl =
    window.location.protocol === 'http:' || window.location.protocol === 'https:'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://shiiin0miya.github.io/Pro-Billiards/play.html';
  const shareUrl = `${baseUrl}?puzzle=${encodeURIComponent(activeExportShareCode)}`;
  void copyTextWithFallback(shareUrl, '🔗 已复制网页直达挑战链接！');
});
btnSavePuzzleWorkshop.addEventListener('click', () => {
  if (!activeExportPuzzleDef) return;
  saveCustomPuzzle(activeExportPuzzleDef);
  showToast(`💾 「${activeExportPuzzleDef.title}」已保存到你的「🛠️ 残局工坊」！`, 'good');
  if (!puzzleModal.classList.contains('hidden')) renderPuzzleModal();
});
puzzleImportInput.addEventListener('input', refreshImportPreview);
btnImportPlay.addEventListener('click', () => {
  if (!pendingImportedPuzzle) return;
  puzzleCodeModal.classList.add('hidden');
  puzzleModal.classList.add('hidden');
  puzzleHintCard.classList.add('hidden');
  game.sound.unlock();
  game.startCustomPuzzle(pendingImportedPuzzle, false);
});
btnImportSavePlay.addEventListener('click', () => {
  if (!pendingImportedPuzzle) return;
  saveCustomPuzzle(pendingImportedPuzzle);
  puzzleCodeModal.classList.add('hidden');
  puzzleModal.classList.add('hidden');
  puzzleHintCard.classList.add('hidden');
  game.sound.unlock();
  game.startCustomPuzzle(pendingImportedPuzzle, false);
  showToast(`💾 已存入残局工坊并开始挑战《${pendingImportedPuzzle.title}》！`, 'good');
});
btnImportToEditor.addEventListener('click', () => {
  if (!pendingImportedPuzzle) return;
  puzzleCodeModal.classList.add('hidden');
  puzzleModal.classList.add('hidden');
  puzzleHintCard.classList.add('hidden');
  game.sound.unlock();
  game.openPuzzleEditor(pendingImportedPuzzle);
});

// Auto-detect `?puzzle=PB1-...` URL parameter on Web launch!
try {
  const urlPuzzle = new URLSearchParams(window.location.search).get('puzzle');
  if (urlPuzzle && urlPuzzle.trim()) {
    window.setTimeout(() => {
      openPuzzleImportModal(urlPuzzle.trim());
    }, 350);
  }
} catch {}

btnGameoverPuzzleSelect.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  openPuzzleModal();
});
btnPuzzleRetry.addEventListener('click', () => {
  puzzleHintCard.classList.add('hidden');
  game.retryPuzzleLevel();
});
btnPuzzleHint.addEventListener('click', () => {
  puzzleHintCard.classList.toggle('hidden');
});
btnClosePuzzleHint.addEventListener('click', () => {
  puzzleHintCard.classList.add('hidden');
});
btnPuzzleDemo.addEventListener('click', () => {
  puzzleHintCard.classList.add('hidden');
  game.sound.unlock();
  game.startPuzzleDemo();
});
btnPuzzleDemoAgain.addEventListener('click', () => {
  game.startPuzzleDemo();
});
btnPuzzleDemoExit.addEventListener('click', () => {
  game.exitPuzzleDemo();
});

puzzleFilterTabs.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!btn?.dataset.cat) return;
  activePuzzleCategory = btn.dataset.cat as PuzzleCategory | 'all' | 'custom';
  renderPuzzleModal();
});

puzzleGrid.addEventListener('click', (e) => {
  const cpBtn = (e.target as HTMLElement).closest('button[data-cp-act]') as HTMLButtonElement | null;
  if (cpBtn?.dataset.cpAct && cpBtn.dataset.uid) {
    const uid = cpBtn.dataset.uid;
    const found = loadCustomPuzzles().find((x) => x.uid === uid);
    if (!found) return;
    if (cpBtn.dataset.cpAct === 'play') {
      puzzleModal.classList.add('hidden');
      puzzleHintCard.classList.add('hidden');
      game.sound.unlock();
      game.startCustomPuzzle(found, false);
    } else if (cpBtn.dataset.cpAct === 'edit') {
      puzzleModal.classList.add('hidden');
      puzzleHintCard.classList.add('hidden');
      game.sound.unlock();
      game.openPuzzleEditor(found);
    } else if (cpBtn.dataset.cpAct === 'share') {
      openPuzzleExportModal(found);
    } else if (cpBtn.dataset.cpAct === 'delete') {
      deleteCustomPuzzle(uid);
      renderPuzzleModal();
      showToast(`🗑 已删除残局《${found.title}》`, 'info');
    }
    return;
  }

  const card = (e.target as HTMLElement).closest('button[data-level]') as HTMLButtonElement | null;
  if (!card?.dataset.level) return;
  const lvlId = Number(card.dataset.level);
  puzzleModal.classList.add('hidden');
  puzzleHintCard.classList.add('hidden');
  game.sound.unlock();
  game.startPuzzleLevel(lvlId);
});

// Dev / QA rapid 1-2 ball table test helper (no UI clutter; accelerates automated verification!)
(window as unknown as Record<string, unknown>).__pbTest = {
  loadLayout: (
    balls: Array<{ id: number; x: number; z: number }>,
    opts?: { isBreakShot?: boolean; aimAngle?: number; spinX?: number; spinY?: number; elevationDeg?: number }
  ) => game.loadCustomTestLayout(balls, opts),
  startPuzzle: (levelId: number) => game.startPuzzleLevel(levelId),
  getSnapshot: () => game.getHudSnapshot(),
  applyChalk: () => game.applyChalk(),
};

// ==================== v1.5.0 CAREER STATS, ACHIEVEMENTS, CHALK & ARENA/QUALITY ====================
let careerTab = '全部';
const careerTabs = ['全部', ...ACHIEVEMENT_CATEGORIES, '未解锁', '数据'];
function renderCareerModal(snap = game.getHudSnapshot()): void {
  const s = snap.careerStats;
  const winRate = s.matchesPlayed > 0 ? Math.round((s.matchesWon / s.matchesPlayed) * 100) : 0;
  careerModalCount.textContent = `🏆 ${snap.unlockedAchievementCount} / ${snap.totalAchievementCount}`;
  syncSegmented('career-unlock-selector', 'free', s.freeUnlockAll ? '1' : '0');

  careerStatsGrid.innerHTML = `
    <div class="career-stat-cell"><span class="career-stat-val gold">${winRate}%</span><span class="career-stat-lbl">生涯胜率 (${s.matchesWon}/${s.matchesPlayed})</span></div>
    <div class="career-stat-cell"><span class="career-stat-val accent">${s.totalPottedBalls}</span><span class="career-stat-lbl">累计进球</span></div>
    <div class="career-stat-cell"><span class="career-stat-val">${s.bestStreak}</span><span class="career-stat-lbl">最高连进</span></div>
    <div class="career-stat-cell"><span class="career-stat-val gold">${s.runOutCount}</span><span class="career-stat-lbl">清台 / 3星残局</span></div>
    <div class="career-stat-cell"><span class="career-stat-val">${s.eightBallWins} / ${s.nineBallWins} / ${s.snookerWins}</span><span class="career-stat-lbl">8球 / 9球 / 斯诺克胜</span></div>
    <div class="career-stat-cell"><span class="career-stat-val gold">${s.snookerBestBreak}</span><span class="career-stat-lbl">斯诺克最高单杆</span></div>
    <div class="career-stat-cell"><span class="career-stat-val">${snap.puzzleTotalStars}/${snap.puzzleMaxStars}</span><span class="career-stat-lbl">残局总星数</span></div>
    <div class="career-stat-cell"><span class="career-stat-val accent">${s.chalkCount}</span><span class="career-stat-lbl">擦巧粉次数</span></div>
  `;

  const unlockedSet = new Set(s.unlockedAchievements);
  const overview = careerTab === '数据';
  careerOverview.classList.toggle('hidden', !overview);
  achievementGrid.classList.toggle('hidden', overview);
  achievementFilters.innerHTML = careerTabs.map(tab =>
    '<button type="button" aria-pressed="' + (tab === careerTab) + '">' + tab + '</button>'
  ).join('');
  const filtered = ACHIEVEMENTS.filter(ach => careerTab === '全部' || ach.category === careerTab ||
    (careerTab === '未解锁' && !unlockedSet.has(ach.id)));
  if (overview) return;
  achievementGrid.innerHTML = filtered.map((ach) => {
    const featured = ach.id === 'god_slayer';
    const isDone = unlockedSet.has(ach.id);
    const prog = ach.progress(s, snap.puzzleTotalStars);
    const pct = Math.min(100, Math.round((prog.cur / Math.max(1, prog.target)) * 100));
    return `
      <div class="achievement-card ${isDone ? 'unlocked' : ''} ${featured ? 'slayer-card' : ''}">
        <div class="${featured ? 'slayer-frame' : 'ach-icon'}">${featured ? avatarMarkup(snap.avatarEmoji) : ach.icon}</div>
        <div class="ach-body">
          <div class="ach-title-row">
            <span class="ach-title">${escapeHtml(ach.title)}</span>
            <span class="ach-status">${isDone ? '✓ 已解锁' : `${prog.cur}/${prog.target}`}</span>
          </div>
          <div class="ach-desc">${escapeHtml(ach.desc)}</div>
          ${ach.rewardText ? `<div class="ach-reward">🎁 ${escapeHtml(ach.rewardText)}</div>` : ''}
          <div class="ach-progress-track"><div class="ach-progress-fill" style="width:${isDone ? 100 : pct}%"></div></div>
        </div>
        ${featured ? (isDone
          ? `<button id="slayer-equip" type="button" aria-pressed="${s.slayerFrame}">${s.slayerFrame ? '卸下头像框' : '佩戴头像框'}</button>`
          : '<span class="slayer-lock">首胜限定</span>') : ''}
      </div>`;
  }).join('') || '<div class="ach-complete">🏆 全部成就已达成</div>';
}

achievementFilters.addEventListener('click', e => {
  const button = (e.target as HTMLElement).closest('button');
  if (!button) return;
  careerTab = button.textContent!;
  renderCareerModal();
  achievementGrid.scrollTop = 0;
});
achievementGrid.addEventListener('click', e => {
  if (!(e.target as HTMLElement).closest('#slayer-equip')) return;
  game.toggleSlayerFrame();
  if (isRoomHost() && roomMembers.length) broadcastRosterFromHost();
  renderCareerModal();
});

btnHomeCareer.addEventListener('click', () => {
  careerTab = '全部';
  game.sound.unlock();
  renderCareerModal();
  careerUI?.open();
  careerModal.classList.remove('hidden');
  achievementGrid.scrollTop = 0;
});
btnCloseCareer.addEventListener('click', () => careerModal.classList.add('hidden'));
careerModal.addEventListener('click', (e) => {
  if (e.target === careerModal) careerModal.classList.add('hidden');
});

careerUnlockSelector.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!btn?.dataset.free) return;
  game.setFreeUnlockAll(btn.dataset.free === '1');
  renderCareerModal();
});

btnChalk.addEventListener('click', () => {
  game.sound.unlock();
  if (game.applyChalk()) {
    btnChalk.classList.add('chalking');
    setTimeout(() => btnChalk.classList.remove('chalking'), 360);
  }
});

document.getElementById('arena-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.arena) return;
  game.setArenaTheme(btn.dataset.arena as ArenaTheme);
});

refereeSelector.addEventListener('click', (e) => {
  const style = (e.target as HTMLElement).closest('button')?.dataset.referee ?? null;
  if (isRefereeStyle(style)) game.setRefereeStyle(style);
});

document.getElementById('quality-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.quality) return;
  game.setGraphicsQuality(btn.dataset.quality as GraphicsQuality);
});

// v1.1.0 Format & Dynamic 3D Avatar Emoji/Halo Selectors
const bindFormatSelector = (elId: string, isLanLobby = false) => {
  document.getElementById(elId)?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!btn?.dataset.format || btn.disabled) return;
    const fmt = Number(btn.dataset.format) as MatchFormat;
    if (fmt !== 1 && fmt !== 3 && fmt !== 5) return;
    if(!isLanLobby && !game.inMenu){
      if(lanMatchStarted||game.isReplaying||game.matchFormat===fmt)return;
      matchSettings.confirm('切换赛制并重新开局？',()=>{
        closeSettings();
        game.setMatchFormat(fmt);
        game.startNewMatch(game.rules.mode,game.ai.difficulty);
      });
      return;
    }
    game.setMatchFormat(fmt);
    if (isLanLobby && isRoomHost()) {
      broadcastRosterFromHost();
    }
    showToast(`赛制已切换为：${fmt === 1 ? '单局决胜' : `Bo${fmt} (${fmt}局${Math.ceil(fmt / 2)}胜)`}`, 'info');
  });
};
bindFormatSelector('format-selector', false);
bindFormatSelector('lan-format-selector', true);

const applyLocalEmojiChange = (emoji: AvatarEmoji) => {
  if (emoji === 'eclipse' && !SecureWallet.hasMasterSkin()) {
    showToast('🔒 曜蚀帝君 · 在正式比赛中亲自击败极限大师即可解锁', 'info');
    return;
  }
  game.setAvatarEmoji(emoji);
  if (game.avatarEmoji !== emoji) return;
  syncAvatarProfile();
  showToast(`已切换 3D 表情：${AVATAR_EMOJIS[emoji].icon} ${AVATAR_EMOJIS[emoji].name}`, 'info');
};

function syncAvatarProfile(): void {
  lanClient.setLocalAvatarProfile(game.avatarEmoji, game.avatarHalo);
  if (isRoomHost()) {
    const me = roomMembers.find((m) => m.clientId === lanClient.clientId);
    if (me) {
      me.avatarEmoji = game.avatarEmoji;
      broadcastRosterFromHost();
    }
  } else if (lanClient.connected) {
    lanClient.send({
      type: 'update-avatar',
      clientId: lanClient.clientId,
      avatarEmoji: game.avatarEmoji,
      haloColor: game.avatarHalo,
    });
  }
}

const applyLocalHaloChange = (halo: AvatarHaloColor) => {
  game.setAvatarHalo(halo);
  lanClient.setLocalAvatarProfile(game.avatarEmoji, game.avatarHalo);
  if (isRoomHost()) {
    const me = roomMembers.find((m) => m.clientId === lanClient.clientId);
    if (me) {
      me.haloColor = halo;
      broadcastRosterFromHost();
    }
  } else if (lanClient.connected) {
    lanClient.send({
      type: 'update-avatar',
      clientId: lanClient.clientId,
      avatarEmoji: game.avatarEmoji,
      haloColor: game.avatarHalo,
    });
  }
};

for (const id of ['avatar-emoji-selector', 'lan-emoji-selector']) {
  document.getElementById(id)?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button');
    if (!btn?.dataset.emoji) return;
    applyLocalEmojiChange(btn.dataset.emoji as AvatarEmoji);
  });
}

for (const id of ['avatar-halo-selector', 'lan-halo-selector']) {
  document.getElementById(id)?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button');
    if (!btn?.dataset.halo) return;
    applyLocalHaloChange(btn.dataset.halo as AvatarHaloColor);
  });
}

document.getElementById('diff-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.diff) return;
  game.setDifficulty(btn.dataset.diff as AIDifficulty);
  showToast(`AI 难度已切换为：${btn.textContent}`, 'info');
});

document.getElementById('felt-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.felt) return;
  const felt = btn.dataset.felt as FeltTheme;
  if (game.setFeltTheme(felt)) {
    showToast(`🟩 已切换球桌：${FELT_THEMES[felt].name}`, 'info');
  }
});

document.getElementById('cue-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.cue) return;
  const cue = btn.dataset.cue as CueSkin;
  if (game.setCueSkin(cue)) {
    showToast(`🎱 已切换球杆：${CUE_SKINS[cue].name}`, 'info');
  }
});

document.getElementById('aim-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.aim) return;
  game.setAimGuideMode(btn.dataset.aim as AimGuideMode);
});

const matchSettings = new MatchSettings(game,()=>{
  const t=tableState();
  const me=lanClient.clientId;
  const seat=t.players.indexOf(me);
  const players=t.players.map((id,i)=>{
    const player=roomMembers.find(m=>m.clientId===id);
    return '<div>'+avatarMarkup(player?.avatarEmoji)+'<b>'+escapeHtml(player?.name||'待入座')+
      (id===me?' · 我':'')+'<small>选手 '+(i+1)+'</small></b></div>';
  });
  const online=!localHostRoomMode;
  const peers=roomMembers.filter(m=>!m.isAI && m.clientId!==(isRoomHost()?me:hostId));
  return {
    voter:canAsk(t,me),action:voteButton(),online,host:isRoomHost(),hasBet:game.currentMatchId===activeBetMatchId,
    code:lanClient.activeCode,seat:seat<0?'观战席':'选手 '+(seat+1),
    players:players.join('<strong><small>'+(game.matchWinner!==null&&kothEnabled?'上一场比分':'大比分')+'</small>'+game.matchScores.join(' : ')+'</strong>'),
    network:peers.map(m=>(peers.length>1?m.name+'　':'')+networkLabel(m)).join('　')||'本机'
  };
});
document.getElementById('btn-result-settings')!.onclick=()=>matchSettings.open();
