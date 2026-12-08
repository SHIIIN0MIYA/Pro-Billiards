import './styles.css';
import {
  ArenaTheme,
  AVATAR_EMOJIS,
  AvatarEmoji,
  AvatarHaloColor,
  BALL_SPECS,
  CallPocketMode,
  CueSkin,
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
  isArenaThemeUnlocked,
  isCueSkinUnlocked,
} from './game/career/CareerManager';
import { AimGuideMode } from './game/graphics/PoolScene';
import { isRefereeStyle, REFEREE_STYLES } from './game/graphics/RefereeStyles';
import { DiscoveredRoom, LanClient, LanMessage, LanRoomMember } from './game/net/LanClient';
import { HudSnapshot, PoolGame } from './game/PoolGame';
import { BgmTrack } from './game/audio/BgmEngine';
import { PUZZLE_CATEGORY_LABELS, PUZZLE_LEVELS, PuzzleCategory } from './game/puzzle/PuzzleLevels';
import { AIDifficulty, GameMode } from './game/rules/EightBallRules';

const container = document.getElementById('canvas-container')!;

// Home Screen refs
const homeOverlay = document.getElementById('home-overlay')!;
const gameHud = document.getElementById('game-hud')!;
const nicknameInput = document.getElementById('nickname-input') as HTMLInputElement;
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
const btnPlayAi = document.getElementById('btn-play-ai')!;
const btnPlayLan = document.getElementById('btn-play-lan')!;
const btnPlayPvp = document.getElementById('btn-play-pvp')!;
const btnPlayPractice = document.getElementById('btn-play-practice')!;
const btnPlayPuzzle = document.getElementById('btn-play-puzzle')!;
const homePuzzleStars = document.getElementById('home-puzzle-stars')!;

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
const p0Emote = document.getElementById('p0-emote')!;
const p1Emote = document.getElementById('p1-emote')!;
const modeLabel = document.getElementById('mode-label')!;
const seriesScoreBadge = document.getElementById('series-score-badge')!;
const nineballStrip = document.getElementById('nineball-strip')!;
const snookerStrip = document.getElementById('snooker-strip')!;
const btnSnookerConcede = document.getElementById('btn-snooker-concede')!;
const btnSettingsReplays = document.getElementById('btn-settings-replays')!;
const bgmVolumeSlider = document.getElementById('bgm-volume-slider') as HTMLInputElement;
const bgmVolumeVal = document.getElementById('bgm-volume-val')!;
const turnStatus = document.getElementById('turn-status')!;
const reconnectBanner = document.getElementById('reconnect-banner')!;
const reconnectText = document.getElementById('reconnect-text')!;
const btnReconnectAbort = document.getElementById('btn-reconnect-abort')!;
const settingRuleGroup = document.getElementById('setting-rule-group')!;
const settingFormatGroup = document.getElementById('setting-format-group')!;
const settingCallPocketGroup = document.getElementById('setting-call-pocket-group')!;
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
const settingsModal = document.getElementById('settings-modal')!;
const refereeSelector = document.getElementById('referee-selector')!;
for (const [style, { label }] of Object.entries(REFEREE_STYLES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.referee = style;
  button.setAttribute('aria-pressed', 'false');
  refereeSelector.appendChild(button);
}
const settingModeGroup = document.getElementById('setting-mode-group')!;
const btnCloseSettings = document.getElementById('btn-close-settings')!;
const btnApplyClose = document.getElementById('btn-apply-close')!;
const btnRestartMatch = document.getElementById('btn-restart-match')!;
const btnBackHome = document.getElementById('btn-back-home')!;

const gameoverModal = document.getElementById('gameover-modal')!;
const winnerTitle = document.getElementById('winner-title')!;
const winnerReason = document.getElementById('winner-reason')!;
const btnPlayAgain = document.getElementById('btn-play-again')!;
const btnGameoverHome = document.getElementById('btn-gameover-home')!;

const emoteTimers: [number, number] = [0, 0];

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

function showEmoteBubble(playerIndex: number, text: string): void {
  const el = playerIndex === 1 ? p1Emote : p0Emote;
  const idx = playerIndex === 1 ? 1 : 0;
  if (emoteTimers[idx]) window.clearTimeout(emoteTimers[idx]);
  el.textContent = text;
  el.classList.remove('hidden');
  emoteTimers[idx] = window.setTimeout(() => {
    el.classList.add('hidden');
  }, 2600);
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

function updateHud(snap: HudSnapshot): void {
  // Toggle Home Landing Overlay vs In-Game HUD
  homeOverlay.classList.toggle('hidden', !snap.inMenu);
  gameHud.classList.toggle('hidden', snap.inMenu);

  const diffLabel =
    snap.difficulty === 'easy'
      ? '新手'
      : snap.difficulty === 'grandmaster'
        ? '👑超级大师'
        : snap.difficulty === 'pro'
          ? '大师'
          : '进阶';
  homeAiTag.textContent = snap.matchFormat > 1 ? `${diffLabel}·Bo${snap.matchFormat}` : diffLabel;
  homeAvatarIcon.textContent = AVATAR_EMOJIS[snap.avatarEmoji]?.icon || '😃';
  homeReplayCount.textContent = String(snap.savedReplayCount);
  homeReplayCount.classList.toggle('hidden', snap.savedReplayCount <= 0);
  homeCareerBadge.textContent = `${snap.unlockedAchievementCount}/${snap.totalAchievementCount}`;
  homePuzzleStars.textContent = `⭐ ${snap.puzzleTotalStars}/${snap.puzzleMaxStars}`;
  btnHomeMute.textContent = snap.muted ? '🔇' : '🔊';
  btnMute.textContent = snap.muted ? '🔇 音效：关' : '🔊 音效：开';

  // Hide mode/rule/format/call-pocket switching inside settings while in LAN match
  settingRuleGroup.classList.toggle('hidden', snap.mode === 'lan' && !snap.inMenu);
  settingModeGroup.classList.toggle('hidden', snap.inMenu || snap.mode === 'lan');
  settingFormatGroup.classList.toggle('hidden', snap.mode === 'lan');
  settingCallPocketGroup.classList.toggle('hidden', snap.mode === 'lan');
  btnRestartMatch.classList.toggle('hidden', snap.inMenu);
  btnBackHome.classList.toggle('hidden', snap.inMenu);

  // Sync settings & LAN rule/avatar/format/call-pocket selectors
  syncSegmented('home-rule-selector', 'rule', snap.ruleVariant);
  syncSegmented('rule-selector', 'rule', snap.ruleVariant);
  syncSegmented('lan-rule-selector', 'rule', snap.ruleVariant);
  syncSegmented('mode-selector', 'mode', snap.mode);
  syncSegmented('diff-selector', 'diff', snap.difficulty);
  syncSegmented('format-selector', 'format', String(snap.matchFormat));
  syncSegmented('lan-format-selector', 'format', String(snap.matchFormat));
  syncSegmented('call-pocket-selector', 'cp', snap.callPocketMode);
  syncSegmented('lan-call-pocket-selector', 'cp', snap.callPocketMode);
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
  const bgmPct = Math.round(snap.bgmVolume * 100);
  if (document.activeElement !== bgmVolumeSlider) {
    bgmVolumeSlider.value = String(bgmPct);
  }
  bgmVolumeVal.textContent = `${bgmPct}%`;

  // Sync lock indicators on Cue Skins & Limited Arenas when Achievement-Unlock Mode is active
  document.querySelectorAll<HTMLButtonElement>('#cue-selector button[data-cue]').forEach((btn) => {
    const skin = btn.dataset.cue as CueSkin;
    const unlocked = isCueSkinUnlocked(skin, snap.careerStats);
    btn.classList.toggle('locked-opt', !unlocked);
  });
  document.querySelectorAll<HTMLButtonElement>('#arena-selector button[data-arena]').forEach((btn) => {
    const arena = btn.dataset.arena as ArenaTheme;
    const unlocked = isArenaThemeUnlocked(arena, snap.careerStats);
    btn.classList.toggle('locked-opt', !unlocked);
  });

  if (!careerModal.classList.contains('hidden')) {
    renderCareerModal(snap);
  }

  // Reconnect / Peer Grace Period Banner
  if (snap.reconnectNotice && !snap.inMenu) {
    reconnectText.textContent = snap.reconnectNotice;
    reconnectBanner.classList.remove('hidden');
  } else {
    reconnectBanner.classList.add('hidden');
  }

  if (snap.inMenu) {
    gameoverModal.classList.add('hidden');
    return;
  }

  // Player cards
  p0Name.textContent = snap.playerNames[0];
  p1Name.textContent = snap.playerNames[1];

  const isPractice = snap.mode === 'practice';
  const isPuzzle = snap.mode === 'puzzle' && snap.activePuzzle !== null;
  const isSingleBoard = isPractice || isPuzzle;
  p1Card.parentElement?.classList.toggle('hidden', isSingleBoard);
  btnEmoteToggle.classList.toggle('hidden', isSingleBoard);
  puzzleQuickActions.classList.toggle('hidden', !isPuzzle || snap.isReplaying || snap.isPuzzleDemo);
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

  btnSnookerConcede.classList.toggle(
    'hidden',
    !isSnooker || isPractice || snap.inMenu || snap.isReplaying || snap.isSpectator || snap.phase === 'game-over'
  );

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

  // Hide shooting controls while spectating, replaying, Push Out deciding, OR walking around in first-person free-roam
  const hideShootUi =
    snap.isSpectator ||
    isFreeRoam ||
    snap.isReplaying ||
    snap.isPuzzleDemo ||
    snap.phase === 'push-out-decision';
  hudRight.classList.toggle('hidden', hideShootUi);
  hudLeft.classList.toggle('hidden', snap.isSpectator && !snap.isReplaying);
  fineAimWidget.classList.toggle('hidden', hideShootUi);
  btnCueLock.classList.toggle('hidden', hideShootUi);
  btnCueLock.classList.toggle('active', snap.cueLocked);
  cueLockIcon.textContent = snap.cueLocked ? '🔒' : '🔓';
  cueLockLabel.textContent = snap.cueLocked ? '观景中' : '锁杆';

  // Replay button, saved count badge, & Full-Match Cinema Replay Studio Bar
  homeReplayCount.textContent = String(snap.savedReplayCount);
  homeReplayCount.classList.toggle('hidden', snap.savedReplayCount <= 0);
  btnReplayShot.classList.toggle('hidden', !snap.canReplay);
  btnGameoverReplay.classList.toggle('hidden', !snap.canReplay);
  btnGameoverReplayFull.classList.toggle('hidden', !snap.canReplay);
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

  // Power bar visual sync + last-shot memory tick + power-lock controls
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

  const showLockBar = snap.powerLockMode && snap.phase === 'aiming' && snap.power >= 0.04;
  powerLockBar.classList.toggle('hidden', !showLockBar);
  if (showLockBar) {
    lockedPowerReadout.textContent = `锁定 ${pPct}%`;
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

  // Slow-motion highlight badge
  if (snap.slowMoLabel) {
    slowmoBadge.textContent = snap.slowMoLabel;
    slowmoBadge.classList.remove('hidden');
  } else {
    slowmoBadge.classList.add('hidden');
  }

  // Victory / Rack-Finished / Puzzle-Finished modal (hidden temporarily while watching Instant Replay!)
  if (snap.phase === 'game-over' && isPuzzle && snap.activePuzzle && !snap.isReplaying) {
    gameoverModal.classList.remove('hidden');
    btnGameoverPuzzleSelect.classList.remove('hidden');
    if (snap.puzzleResult === 'won') {
      const starsStr = '⭐'.repeat(snap.puzzleStarsEarned);
      winnerTitle.textContent = `🎉 第 ${snap.activePuzzle.id} 关通关！${starsStr}`;
      winnerReason.textContent = snap.winReason || '精彩绝伦的清台！';
      const hasNext = snap.activePuzzle.id < PUZZLE_LEVELS.length;
      btnPlayAgain.textContent = hasNext ? `下一关（第 ${snap.activePuzzle.id + 1} 关）➔` : '↺ 再玩本关';
    } else {
      winnerTitle.textContent = `💥 第 ${snap.activePuzzle.id} 关挑战失败`;
      winnerReason.textContent = snap.winReason || '差一点就成了，换个杆法再试一次！';
      btnPlayAgain.textContent = '↺ 重试本关';
    }
  } else if (snap.phase === 'game-over' && snap.winner !== null && !snap.isReplaying) {
    gameoverModal.classList.remove('hidden');
    btnGameoverPuzzleSelect.classList.add('hidden');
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
      btnPlayAgain.textContent = snap.matchFormat > 1 && snap.mode !== 'practice' ? '再来一轮' : '再来一局';
    }
  } else {
    gameoverModal.classList.add('hidden');
    btnGameoverPuzzleSelect.classList.add('hidden');
  }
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

// Instantiate the game
const game = new PoolGame(container, {
  onHudUpdate: updateHud,
  onToast: showToast,
  onEmote: showEmoteBubble,
  onReplayTick: updateReplayProgressVisual,
});

nicknameInput.value = game.playerNickname;
nicknameInput.addEventListener('change', () => {
  game.setPlayerNickname(nicknameInput.value);
  nicknameInput.value = game.playerNickname;
});
nicknameInput.addEventListener('blur', () => {
  game.setPlayerNickname(nicknameInput.value);
  nicknameInput.value = game.playerNickname;
});

// ==================== LAN MULTIPLAYER LOBBY & ROLE ROSTER LOGIC ====================
let roomMembers: LanRoomMember[] = [];
let lanMatchStarted = false;

function broadcastRosterFromHost(): void {
  if (lanClient.role !== 'host') return;
  lanClient.send({
    type: 'room-roster',
    members: roomMembers,
    matchStarted: lanMatchStarted,
    matchFormat: game.matchFormat,
    callPocketMode: game.callPocketMode,
    ruleVariant: game.ruleVariant,
  });
  renderRoomRoster();
}

function assignDesiredRole(clientId: string, desired: 'player' | 'spectator'): void {
  const member = roomMembers.find((m) => m.clientId === clientId);
  if (!member) return;
  if (desired === 'spectator') {
    member.role = 'spectator';
  } else {
    const p0Taken = roomMembers.some((m) => m.role === 'player0' && m.clientId !== clientId);
    const p1Taken = roomMembers.some((m) => m.role === 'player1' && m.clientId !== clientId);
    if (!p0Taken) {
      member.role = 'player0';
    } else if (!p1Taken) {
      member.role = 'player1';
    } else {
      member.role = 'spectator';
    }
  }
}

function renderRoomRoster(): void {
  const p0 = roomMembers.find((m) => m.role === 'player0');
  const p1 = roomMembers.find((m) => m.role === 'player1');
  const specs = roomMembers.filter((m) => m.role === 'spectator');

  const iconOf = (m?: LanRoomMember) =>
    (m?.avatarEmoji && AVATAR_EMOJIS[m.avatarEmoji]?.icon) || '😃';

  rosterP0.classList.toggle('filled', Boolean(p0));
  rosterP1.classList.toggle('filled', Boolean(p1));
  rosterP0Name.textContent = p0
    ? `${iconOf(p0)} ${p0.name}${p0.clientId === lanClient.clientId ? ' (我)' : ''}`
    : '等待选手入座…';
  rosterP1Name.textContent = p1
    ? `${iconOf(p1)} ${p1.name}${p1.clientId === lanClient.clientId ? ' (我)' : ''}`
    : '等待选手入座…';

  if (specs.length === 0) {
    rosterSpecList.textContent = '暂无观战者';
  } else {
    rosterSpecList.innerHTML = specs
      .map(
        (s) =>
          `<span class="spec-pill">${iconOf(s)} ${escapeHtml(s.name)}${s.clientId === lanClient.clientId ? ' (我)' : ''}</span>`
      )
      .join('');
  }

  const isHost = lanClient.role === 'host';
  for (const selId of ['lan-rule-selector', 'lan-format-selector', 'lan-call-pocket-selector']) {
    const wrap = document.getElementById(selId);
    if (wrap) {
      wrap.querySelectorAll('button').forEach((b) => {
        (b as HTMLButtonElement).disabled = !isHost;
        b.style.opacity = isHost ? '1' : '0.68';
      });
    }
  }
  btnLanStartMatch.classList.toggle('hidden', !isHost);
  if (isHost) {
    const ready = Boolean(p0 && p1);
    btnLanStartMatch.disabled = !ready;
    btnLanStartMatch.style.opacity = ready ? '1' : '0.45';
    btnLanStartMatch.textContent = ready ? '开始对战' : '需 2 名选手入座';
  }
}

const lanClient = new LanClient({
  onRoomsUpdated: (rooms) => renderLanRoomList(rooms),
  onMessage: (msg: LanMessage) => {
    // 1. Host manages multi-client room roster, avatar updates & late-joining spectators!
    if (msg.type === 'hello') {
      if (lanClient.role === 'host' && msg.clientId !== lanClient.clientId) {
        if (!roomMembers.some((m) => m.clientId === msg.clientId)) {
          // If match already started, new joiner enters as spectator immediately!
          if (lanMatchStarted) {
            roomMembers.push({
              clientId: msg.clientId,
              name: msg.name || '观战者',
              role: 'spectator',
              avatarEmoji: msg.avatarEmoji || 'smile',
              haloColor: msg.haloColor || 'cyan',
            });
            broadcastRosterFromHost();
            lanClient.send(game.createMidgameSyncPacket(msg.clientId));
            showToast(`${AVATAR_EMOJIS[msg.avatarEmoji || 'smile']?.icon || '😃'} ${msg.name || '好友'} 进入房间观战！`, 'info');
            return;
          }
          const p0Taken = roomMembers.some((m) => m.role === 'player0');
          const p1Taken = roomMembers.some((m) => m.role === 'player1');
          const autoRole = !p0Taken ? 'player0' : !p1Taken ? 'player1' : 'spectator';
          roomMembers.push({
            clientId: msg.clientId,
            name: msg.name || '玩家',
            role: autoRole,
            avatarEmoji: msg.avatarEmoji || 'smile',
            haloColor: msg.haloColor || (autoRole === 'player1' ? 'emerald' : 'cyan'),
          });
          broadcastRosterFromHost();
        }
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
      if (lanClient.role === 'host') {
        assignDesiredRole(msg.clientId, msg.desired);
        broadcastRosterFromHost();
      }
      return;
    }

    if (msg.type === 'room-roster') {
      roomMembers = msg.members;
      lanMatchStarted = msg.matchStarted;
      if (msg.matchFormat) {
        game.setMatchFormat(msg.matchFormat);
      }
      if (msg.callPocketMode) {
        game.setCallPocketMode(msg.callPocketMode);
      }
      if (msg.ruleVariant) {
        game.setRuleVariant(msg.ruleVariant, false);
      }
      lanRoomLobby.classList.remove('hidden');
      renderRoomRoster();
      return;
    }

    if (msg.type === 'start-match') {
      lanMatchStarted = true;
      const mySeat =
        msg.p0ClientId === lanClient.clientId
          ? 'player0'
          : msg.p1ClientId === lanClient.clientId
            ? 'player1'
            : 'spectator';
      closeLanLobby(false);
      game.startLanMatch(mySeat, msg.hostName, msg.guestName, lanClient, msg.p0ClientId, msg.p1ClientId, {
        p0Avatar: msg.p0Avatar,
        p1Avatar: msg.p1Avatar,
        p0Halo: msg.p0Halo,
        p1Halo: msg.p1Halo,
        matchFormat: msg.matchFormat,
        callPocketMode: msg.callPocketMode,
        ruleVariant: msg.ruleVariant,
      });
      return;
    }

    if (msg.type === 'midgame-sync') {
      if (!msg.targetClientId || msg.targetClientId === lanClient.clientId) {
        lanMatchStarted = true;
        closeLanLobby(false);
        game.applyLanMidgameSync(msg, lanClient);
      }
      return;
    }

    if (msg.type === 'peer-left' && lanClient.role === 'host' && msg.clientId) {
      if (!lanMatchStarted) {
        roomMembers = roomMembers.filter((m) => m.clientId !== msg.clientId);
        broadcastRosterFromHost();
      }
    }

    game.handleLanMessage(msg);
  },
  onStatusChange: (status, detail) => {
    if (status === 'reconnecting' && !game.inMenu && game.rules.mode === 'lan') {
      game.setExternalReconnectNotice(`🔄 ${detail || '网络中断，正在自动重连…'}`);
      return;
    }
    if (status === 'connected' && !game.inMenu && game.rules.mode === 'lan') {
      game.setExternalReconnectNotice(null);
      return;
    }
    if (status === 'disconnected' && !game.inMenu && game.rules.mode === 'lan') {
      lanMatchStarted = false;
      roomMembers = [];
      game.setExternalReconnectNotice(null);
      showToast(detail || '局域网连接已断开', 'foul');
      game.returnToMenu();
    }
  },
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
          <div class="lan-room-title">🎱 ${escapeHtml(r.roomName)}</div>
          <div class="lan-room-meta">${escapeHtml(r.ip)}:${r.port} · 识别码 #${escapeHtml(r.roomCode)}</div>
        </div>
        <button class="primary-btn" data-join-addr="${escapeHtml(r.ip)}:${r.port}">加入</button>
      </div>`
    )
    .join('');
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

function openLanLobby(): void {
  showLanError(null);
  lanModal.classList.remove('hidden');
  switchLanTab('join');
  lanClient.startDiscovery().catch(() => {});
  lanScanStatus.textContent = lanClient.isNative
    ? '正在自动搜索同一 Wi-Fi / 热点下的房间…'
    : '浏览器模式：请输入安卓房主显示的局域网 IP';
}

function closeLanLobby(disconnectIfWaiting: boolean): void {
  lanModal.classList.add('hidden');
  lanClient.stopDiscovery().catch(() => {});
  if (disconnectIfWaiting && game.inMenu) {
    lanMatchStarted = false;
    roomMembers = [];
    lanClient.disconnect().catch(() => {});
    lanHostIdle.classList.remove('hidden');
    lanHostActive.classList.add('hidden');
    lanRoomLobby.classList.add('hidden');
  }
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

lanRoomList.addEventListener('click', async (e) => {
  const btn = (e.target as HTMLElement).closest('button[data-join-addr]') as HTMLButtonElement | null;
  if (!btn?.dataset.joinAddr) return;
  showLanError(null);
  btn.disabled = true;
  btn.textContent = '连接中…';
  try {
    await lanClient.joinRoom(btn.dataset.joinAddr, game.playerNickname, game.avatarEmoji, game.avatarHalo);
    lanRoomLobby.classList.remove('hidden');
    btn.textContent = '已连接';
  } catch (err) {
    showLanError(err instanceof Error ? err.message : '连接房间失败');
    btn.disabled = false;
    btn.textContent = '加入';
  }
});

btnLanConnect.addEventListener('click', async () => {
  showLanError(null);
  const addr = lanIpInput.value.trim();
  if (!addr) {
    showLanError('请先输入房主的局域网 IP 地址（例如 192.168.43.1）');
    return;
  }
  (btnLanConnect as HTMLButtonElement).disabled = true;
  btnLanConnect.textContent = '连接中…';
  try {
    await lanClient.joinRoom(addr, game.playerNickname, game.avatarEmoji, game.avatarHalo);
    lanRoomLobby.classList.remove('hidden');
  } catch (err) {
    showLanError(err instanceof Error ? err.message : '连接失败');
  } finally {
    (btnLanConnect as HTMLButtonElement).disabled = false;
    btnLanConnect.textContent = '连接加入';
  }
});

btnLanCreate.addEventListener('click', async () => {
  showLanError(null);
  (btnLanCreate as HTMLButtonElement).disabled = true;
  try {
    const info = await lanClient.createHostRoom(game.playerNickname, game.avatarEmoji, game.avatarHalo);
    lanMatchStarted = false;
    roomMembers = [
      {
        clientId: lanClient.clientId,
        name: game.playerNickname,
        role: 'player0',
        avatarEmoji: game.avatarEmoji,
        haloColor: game.avatarHalo,
      },
    ];
    lanHostRoomName.textContent = `${info.roomName} · 等待好友加入…`;
    lanHostIp.textContent = `${info.ip}:${info.port}`;
    lanHostCode.textContent = `#${info.roomCode}`;
    lanHostIdle.classList.add('hidden');
    lanHostActive.classList.remove('hidden');
    lanRoomLobby.classList.remove('hidden');
    renderRoomRoster();
  } catch (err) {
    showLanError(err instanceof Error ? err.message : '创建房间失败');
  } finally {
    (btnLanCreate as HTMLButtonElement).disabled = false;
  }
});

btnChoosePlayer.addEventListener('click', () => {
  if (lanClient.role === 'host') {
    assignDesiredRole(lanClient.clientId, 'player');
    broadcastRosterFromHost();
  } else {
    lanClient.send({ type: 'select-role', clientId: lanClient.clientId, desired: 'player' });
  }
});

btnChooseSpectator.addEventListener('click', () => {
  if (lanClient.role === 'host') {
    assignDesiredRole(lanClient.clientId, 'spectator');
    broadcastRosterFromHost();
  } else {
    lanClient.send({ type: 'select-role', clientId: lanClient.clientId, desired: 'spectator' });
  }
});

btnLanStartMatch.addEventListener('click', () => {
  if (lanClient.role !== 'host') return;
  const p0 = roomMembers.find((m) => m.role === 'player0');
  const p1 = roomMembers.find((m) => m.role === 'player1');
  if (!p0 || !p1) {
    showLanError('需要选手 1 和选手 2 均已入座才能开始比赛！');
    return;
  }
  lanMatchStarted = true;
  broadcastRosterFromHost();
  lanClient.send({
    type: 'start-match',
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
  });
  const mySeat =
    p0.clientId === lanClient.clientId
      ? 'player0'
      : p1.clientId === lanClient.clientId
        ? 'player1'
        : 'spectator';
  closeLanLobby(false);
  game.startLanMatch(mySeat, p0.name, p1.name, lanClient, p0.clientId, p1.clientId, {
    p0Avatar: p0.avatarEmoji || 'smile',
    p1Avatar: p1.avatarEmoji || 'cool',
    p0Halo: p0.haloColor || 'gold',
    p1Halo: p1.haloColor || 'emerald',
    matchFormat: game.matchFormat,
    callPocketMode: game.callPocketMode,
    ruleVariant: game.ruleVariant,
  });
});

btnLanLeaveRoom.addEventListener('click', async () => {
  lanMatchStarted = false;
  roomMembers = [];
  await lanClient.disconnect();
  lanHostIdle.classList.remove('hidden');
  lanHostActive.classList.add('hidden');
  lanRoomLobby.classList.add('hidden');
  showLanError(null);
});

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
  settingsModal.classList.remove('hidden');
});
btnHomeMute.addEventListener('click', () => game.toggleMute());

// ==================== CANVAS POINTER CONTROLS ====================
const activePointers = new Map<number, { x: number; y: number }>();
let lastPinchDist = 0;
let lastBihWorldPt: { x: number; z: number } | null = null;
let canvasTapStart: { pointerId: number; x: number; y: number; multi: boolean } | null = null;
const canvasEl = game.scene.renderer.domElement;

canvasEl.addEventListener('pointerdown', (e) => {
  if (game.inMenu) return;
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  game.sound.unlock();
  spinPopover.classList.add('hidden');
  emotePicker.classList.add('hidden');

  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvasEl.setPointerCapture(e.pointerId);

  if (activePointers.size === 1) {
    canvasTapStart = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, multi: false };
  } else if (canvasTapStart) {
    canvasTapStart.multi = true;
  }

  if (activePointers.size === 2) {
    const pts = Array.from(activePointers.values());
    lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    return;
  }

  if (game.phase === 'ball-in-hand') {
    // Trackpad-style relative placement: DO NOT jump the cue ball under the finger!
    // Simply record where the finger started on the table plane.
    lastBihWorldPt = game.scene.screenToTablePoint(e.clientX, e.clientY);
  } else if (game.phase === 'aiming' && game.scene.cameraMode === 'topdown') {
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

  if (activePointers.size >= 2) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (lastPinchDist > 0) {
      game.adjustCameraZoom((lastPinchDist - dist) * 0.0045);
    }
    lastPinchDist = dist;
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
  game.adjustAimAngle(dx * sens);
  game.adjustCameraElevation(dy * 0.0036);
});

const releaseCanvasPointer = (e: PointerEvent) => {
  if (
    e.type === 'pointerup' &&
    canvasTapStart &&
    canvasTapStart.pointerId === e.pointerId &&
    !canvasTapStart.multi
  ) {
    const moveDist = Math.hypot(e.clientX - canvasTapStart.x, e.clientY - canvasTapStart.y);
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
  if (canvasTapStart && canvasTapStart.pointerId === e.pointerId) {
    canvasTapStart = null;
  }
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
let fineDragging = false;
let fineLastY = 0;
let tickOffset = 0;

fineAimTrack.addEventListener('pointerdown', (e) => {
  fineDragging = true;
  fineLastY = e.clientY;
  fineAimTrack.setPointerCapture(e.pointerId);
});

fineAimTrack.addEventListener('pointermove', (e) => {
  if (!fineDragging) return;
  const dy = e.clientY - fineLastY;
  fineLastY = e.clientY;
  game.adjustAimAngle(dy * 0.0011);
  tickOffset = (tickOffset + dy) % 12;
  fineAimTicks.style.backgroundPosition = `center ${tickOffset}px`;
  const clampedThumb = Math.max(-55, Math.min(55, dy * 3.5));
  fineAimThumb.style.transform = `translateY(calc(-50% + ${clampedThumb * 0.25}px))`;
});

const stopFineAim = (e: PointerEvent) => {
  fineDragging = false;
  fineAimThumb.style.transform = 'translateY(-50%)';
  if (fineAimTrack.hasPointerCapture(e.pointerId)) {
    fineAimTrack.releasePointerCapture(e.pointerId);
  }
};
fineAimTrack.addEventListener('pointerup', stopFineAim);
fineAimTrack.addEventListener('pointercancel', stopFineAim);

// ==================== PULL-BACK CUE POWER BAR ====================
let powerDragging = false;
let powerStartY = 0;

powerTrack.addEventListener('pointerdown', (e) => {
  if (!game.isHumanTurn() || game.phase !== 'aiming') return;
  game.sound.unlock();
  spinPopover.classList.add('hidden');
  emotePicker.classList.add('hidden');
  powerDragging = true;
  powerStartY = e.clientY;
  powerTrack.setPointerCapture(e.pointerId);
  game.setChargingPower(0.05);
});

powerTrack.addEventListener('pointermove', (e) => {
  if (!powerDragging) return;
  const pullPx = e.clientY - powerStartY;
  const maxPullPx = Math.max(95, (powerTrack.clientHeight || 236) * 0.78);
  const p = Math.max(0, Math.min(1, pullPx / maxPullPx));
  game.setChargingPower(p);
});

const endPowerDrag = (e: PointerEvent) => {
  if (!powerDragging) return;
  powerDragging = false;
  if (powerTrack.hasPointerCapture(e.pointerId)) {
    powerTrack.releasePointerCapture(e.pointerId);
  }
  game.releaseShot();
};
powerTrack.addEventListener('pointerup', endPowerDrag);
powerTrack.addEventListener('pointercancel', () => {
  powerDragging = false;
  game.setChargingPower(0);
});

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
const updateSpinFromPointer = (clientX: number, clientY: number) => {
  const rect = spinPad.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const radius = rect.width * 0.44;
  const sx = (clientX - cx) / radius;
  const sy = -(clientY - cy) / radius;
  game.setSpin(sx, sy);
};

spinPad.addEventListener('pointerdown', (e) => {
  spinDragging = true;
  spinPad.setPointerCapture(e.pointerId);
  updateSpinFromPointer(e.clientX, e.clientY);
});
spinPad.addEventListener('pointermove', (e) => {
  if (!spinDragging) return;
  updateSpinFromPointer(e.clientX, e.clientY);
});
const endSpinDrag = (e: PointerEvent) => {
  spinDragging = false;
  if (spinPad.hasPointerCapture(e.pointerId)) {
    spinPad.releasePointerCapture(e.pointerId);
  }
};
spinPad.addEventListener('pointerup', endSpinDrag);
spinPad.addEventListener('pointercancel', endSpinDrag);

// ==================== EMOTES, HUD BUTTONS & SETTINGS ====================
btnEmoteToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  spinPopover.classList.add('hidden');
  emotePicker.classList.toggle('hidden');
});

emotePicker.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.emote) return;
  game.sendEmote(btn.dataset.emote);
  emotePicker.classList.add('hidden');
});

btnMute.addEventListener('click', () => game.toggleMute());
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
  settingsModal.classList.remove('hidden');
});
btnCloseSettings.addEventListener('click', () => settingsModal.classList.add('hidden'));
btnApplyClose.addEventListener('click', () => settingsModal.classList.add('hidden'));
btnRestartMatch.addEventListener('click', () => {
  settingsModal.classList.add('hidden');
  if (game.rules.mode === 'puzzle') {
    game.retryPuzzleLevel();
  } else if (game.rules.mode === 'lan') {
    game.requestLanRematch();
  } else {
    game.startNewMatch(game.rules.mode, game.ai.difficulty);
  }
});
btnBackHome.addEventListener('click', () => {
  settingsModal.classList.add('hidden');
  game.returnToMenu();
});

btnPlayAgain.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  if (game.rules.mode === 'puzzle' && game.activePuzzle) {
    if (game.puzzleResult === 'won' && game.activePuzzle.id < PUZZLE_LEVELS.length) {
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
  if (game.rules.mode === 'lan') {
    game.requestLanRematch();
  } else {
    game.startNewMatch(game.rules.mode, game.ai.difficulty);
  }
});
btnGameoverHome.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  game.returnToMenu();
});

btnReconnectAbort.addEventListener('click', () => {
  lanMatchStarted = false;
  roomMembers = [];
  game.returnToMenu();
});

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
  settingsModal.classList.add('hidden');
  spinPopover.classList.add('hidden');
  emotePicker.classList.add('hidden');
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
    if (isLanLobby && lanClient.role === 'host') {
      broadcastRosterFromHost();
    }
    const labelMap: Record<CallPocketMode, string> = {
      off: '关闭指袋',
      'eight-only': '仅黑 8 指袋',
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
    const rule = btn.dataset.rule as RuleVariant;
    if (rule !== '8ball' && rule !== '9ball' && rule !== 'snooker') return;
    game.setRuleVariant(rule, Boolean(opts.restartIfInGame));
    if (opts.isLanLobby && lanClient.role === 'host') {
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
  settingsModal.classList.add('hidden');
  game.concedeSnookerFrame();
});

btnSettingsReplays.addEventListener('click', () => {
  settingsModal.classList.add('hidden');
  openReplayLibrary();
});

btnDeclarePushout.addEventListener('click', () => game.declarePushOut());
btnPushoutShoot.addEventListener('click', () => game.resolvePushOutDecision('shoot'));
btnPushoutPass.addEventListener('click', () => game.resolvePushOutDecision('pass'));

// v1.4.0 15-Level Puzzle Mode Selector & HUD Controls
let activePuzzleCategory: PuzzleCategory | 'all' = 'all';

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

  const filtered =
    activePuzzleCategory === 'all'
      ? PUZZLE_LEVELS
      : PUZZLE_LEVELS.filter((l) => l.category === activePuzzleCategory);

  puzzleGrid.innerHTML = filtered
    .map((lvl) => {
      const entry = prog[lvl.id];
      const stars = entry?.stars ?? 0;
      const starStr = stars > 0 ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : '☆☆☆';
      const catLabel = PUZZLE_CATEGORY_LABELS[lvl.category] || lvl.chapter;
      return `
        <button type="button" class="puzzle-card ${stars > 0 ? 'cleared' : ''}" data-level="${lvl.id}">
          <div class="puzzle-card-top">
            <span class="puzzle-card-num">第 ${lvl.id} 关 · ${escapeHtml(catLabel)}</span>
            <span class="puzzle-card-stars">${starStr}</span>
          </div>
          <div class="puzzle-card-title">${escapeHtml(lvl.title)}</div>
          <div class="puzzle-card-meta">限 ${lvl.maxShots} 杆（${lvl.parShots} 杆满星）${entry ? ` · 最佳 ${entry.bestShots} 杆` : ''}</div>
          <div class="puzzle-card-desc">${escapeHtml(lvl.description)}</div>
        </button>`;
    })
    .join('');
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
  activePuzzleCategory = btn.dataset.cat as PuzzleCategory | 'all';
  renderPuzzleModal();
});

puzzleGrid.addEventListener('click', (e) => {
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
  achievementGrid.innerHTML = ACHIEVEMENTS.map((ach) => {
    const isDone = unlockedSet.has(ach.id);
    const prog = ach.progress(s, snap.puzzleTotalStars);
    const pct = Math.min(100, Math.round((prog.cur / Math.max(1, prog.target)) * 100));
    return `
      <div class="achievement-card ${isDone ? 'unlocked' : ''}">
        <div class="ach-icon">${ach.icon}</div>
        <div class="ach-body">
          <div class="ach-title-row">
            <span class="ach-title">${escapeHtml(ach.title)}</span>
            <span class="ach-status">${isDone ? '✓ 已解锁' : `${prog.cur}/${prog.target}`}</span>
          </div>
          <div class="ach-desc">${escapeHtml(ach.desc)}</div>
          ${ach.rewardText ? `<div class="ach-reward">🎁 ${escapeHtml(ach.rewardText)}</div>` : ''}
          <div class="ach-progress-track"><div class="ach-progress-fill" style="width:${isDone ? 100 : pct}%"></div></div>
        </div>
      </div>`;
  }).join('');
}

btnHomeCareer.addEventListener('click', () => {
  game.sound.unlock();
  renderCareerModal();
  careerModal.classList.remove('hidden');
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
    game.setMatchFormat(fmt);
    if (isLanLobby && lanClient.role === 'host') {
      broadcastRosterFromHost();
    }
    showToast(`赛制已切换为：${fmt === 1 ? '单局决胜' : `Bo${fmt} (${fmt}局${Math.ceil(fmt / 2)}胜)`}`, 'info');
  });
};
bindFormatSelector('format-selector', false);
bindFormatSelector('lan-format-selector', true);

const applyLocalEmojiChange = (emoji: AvatarEmoji) => {
  game.setAvatarEmoji(emoji);
  lanClient.setLocalAvatarProfile(game.avatarEmoji, game.avatarHalo);
  if (lanClient.role === 'host') {
    const me = roomMembers.find((m) => m.clientId === lanClient.clientId);
    if (me) {
      me.avatarEmoji = emoji;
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
  showToast(`已切换 3D 表情：${AVATAR_EMOJIS[emoji].icon} ${AVATAR_EMOJIS[emoji].name}`, 'info');
};

const applyLocalHaloChange = (halo: AvatarHaloColor) => {
  game.setAvatarHalo(halo);
  lanClient.setLocalAvatarProfile(game.avatarEmoji, game.avatarHalo);
  if (lanClient.role === 'host') {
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

document.getElementById('mode-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.mode) return;
  game.startNewMatch(btn.dataset.mode as GameMode, game.ai.difficulty);
});

document.getElementById('diff-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.diff) return;
  game.setDifficulty(btn.dataset.diff as AIDifficulty);
  showToast(`AI 难度已切换为：${btn.textContent}`, 'info');
});

document.getElementById('felt-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.felt) return;
  game.setFeltTheme(btn.dataset.felt as FeltTheme);
});

document.getElementById('cue-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.cue) return;
  if (game.setCueSkin(btn.dataset.cue as CueSkin)) {
    showToast(`已切换球杆：${btn.textContent}`, 'info');
  }
});

document.getElementById('aim-selector')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn?.dataset.aim) return;
  game.setAimGuideMode(btn.dataset.aim as AimGuideMode);
});
