import { CueSkin, FeltTheme, TABLE } from './constants';
import { BilliardsAI, AIShotDecision } from './ai/BilliardsAI';
import { SoundEngine } from './audio/SoundEngine';
import { AimGuideMode, CameraMode, PoolScene } from './graphics/PoolScene';
import { hapticImpact, initMobileNativeUI } from './native/MobileBridge';
import { LanClient, LanMessage, LanSeatRole, SyncedBallData } from './net/LanClient';
import { BallState, BilliardsPhysics } from './physics/BilliardsPhysics';
import { AIDifficulty, EightBallRules, GameMode, PlayerGroup, ShotOutcome } from './rules/EightBallRules';

export type TurnPhase = 'aiming' | 'ball-in-hand' | 'shooting' | 'ai-thinking' | 'remote-turn' | 'game-over';
export type SpectatorViewMode = 'follow' | 'freeroam';

export interface HudSnapshot {
  inMenu: boolean;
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
  eightAlive: boolean;
  streaks: [number, number];
  isBreakShot: boolean;
  cameraMode: CameraMode;
  aimGuideMode: AimGuideMode;
  feltTheme: FeltTheme;
  cueSkin: CueSkin;
  muted: boolean;
  spinX: number;
  spinY: number;
  elevationDeg: number;
  power: number;
  lastShotPower: number | null;
  powerLockMode: boolean;
  placementValid: boolean;
  behindHeadString: boolean;
  slowMoLabel: string | null;
  winner: number | null;
  winReason: string | null;
}

export interface GameCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (message: string, variant?: 'info' | 'good' | 'foul' | 'win') => void;
  onEmote: (playerIndex: number, text: string) => void;
}

export class PoolGame {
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
  public feltTheme: FeltTheme = 'tournament-blue';
  public cueSkin: CueSkin = 'classic-maple';
  public aimGuideMode: AimGuideMode = 'full';

  // LAN multiplayer state
  private lanClient: LanClient | null = null;
  private lanP0ClientId = '';
  private lanP1ClientId = '';
  private lanWaitingForSync = false;
  private pendingRemoteSync: Extract<LanMessage, { type: 'state-sync' }> | null = null;
  private remoteTargetAngle = 0;
  private lastBihSentAt = 0;
  private remotePlayerFreePoses = new Map<
    number,
    { x: number; y: number; z: number; yaw: number; pitch: number; freeroam: boolean }
  >();

  // Virtual joystick walk input (mobile first-person free-roam)
  private joyForward = 0;
  private joyRight = 0;
  private joyVertical = 0;

  private behindHeadString = false;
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

  // AI animation state
  private aiPendingDecision: AIShotDecision | null = null;
  private aiStage: 'wait' | 'aim' | 'pull' = 'wait';
  private aiTimer = 0;
  private aiStartAngle = 0;
  private aiTargetAngle = 0;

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
        if (speed > 2.4) hapticImpact('light');
      },
      onCushionHit: (_id, speed, isJaw) => {
        this.sound.playCushionHit(speed, isJaw);
      },
      onBallPocketed: (ballId, pocketId) => {
        this.sound.playPocketDrop(ballId === 0);
        hapticImpact('medium');
        if (ballId !== 0) {
          this.potCountThisShot++;
          const baseStreak = this.rules.streaks[this.rules.currentPlayer] || 0;
          const totalCombo = baseStreak + this.potCountThisShot;
          this.sound.playPotChime(totalCombo);
        }

        // Only trigger slow-motion close-up for 8-ball (black) or cue ball (white scratch)!
        if (
          (ballId === 8 || ballId === 0) &&
          !this.slowMoTriggeredThisShot &&
          this.scene.cameraMode === 'orbit3d'
        ) {
          const pk = this.physics.pockets[pocketId];
          if (pk) {
            this.slowMoTriggeredThisShot = true;
            this.slowMoTimer = 0.62;
            this.slowMoFocus = { x: pk.x, z: pk.z };
            this.slowMoLabel = ballId === 8 ? '✦ 黑八绝杀特写' : '✦ 母球洗袋特写';
            this.emitHud();
          }
        }
      },
    };

    initMobileNativeUI();
    this.loadSavedNickname();
    this.bindKeyboard();
    this.physics.setupRack();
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
    } catch {}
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

  public returnToMenu(): void {
    this.inMenu = true;
    this.lanSeat = 'player0';
    this.localPlayerIndex = 0;
    this.spectatorViewMode = 'follow';
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    this.remotePlayerFreePoses.clear();
    if (this.lanClient) {
      this.lanClient.disconnect().catch(() => {});
      this.lanClient = null;
    }
    this.scene.cameraMode = 'orbit3d';
    this.scene.clearAllSpectatorAvatars();
    this.physics.setupRack();
    this.scene.resetBallReturnTray();
    this.scene.syncBalls(this.physics.balls, 0);
    this.emitHud();
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.scene.dispose();
  }

  public startNewMatch(mode: GameMode, difficulty?: AIDifficulty): void {
    if (difficulty) {
      this.ai.difficulty = difficulty;
    }
    if (mode !== 'lan' && this.lanClient) {
      this.lanClient.disconnect().catch(() => {});
      this.lanClient = null;
    }
    this.inMenu = false;
    this.lanSeat = 'player0';
    this.localPlayerIndex = 0;
    this.spectatorViewMode = 'follow';
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    this.remotePlayerFreePoses.clear();
    this.scene.cameraMode = 'orbit3d';
    this.scene.clearAllSpectatorAvatars();
    this.physics.setupRack();

    const names: [string | null, string | null] =
      mode === 'ai'
        ? [this.playerNickname, 'AI 对手']
        : mode === 'pvp'
          ? [this.playerNickname, '玩家 2']
          : [this.playerNickname, null];
    this.rules.reset(mode, names);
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
    this.behindHeadString = true;
    this.placementValid = true;
    this.winReason = null;
    this.aiPendingDecision = null;
    this.scene.resetBallReturnTray();
    this.scene.aimAngle = 0; // Point straight at rack apex
    this.scene.camElevation = 0.42;
    this.scene.camDistance = 1.38;
    this.scene.setCuePullBack(0);
    this.scene.syncBalls(this.physics.balls, 0);

    const modeTitle =
      mode === 'ai'
        ? `人机对战 (${this.getDifficultyLabel()}) · ${this.playerNickname} 先开球！`
        : mode === 'pvp'
          ? `双人同屏对战 · ${this.playerNickname} 开球！`
          : '自由练习模式 · 随时练习高低杆与加塞走位';
    this.callbacks.onToast(modeTitle, 'info');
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
    p1ClientId = ''
  ): void {
    this.lanClient = client;
    this.inMenu = false;
    this.lanSeat = seat;
    this.localPlayerIndex = seat === 'player0' ? 0 : seat === 'player1' ? 1 : -1;
    this.lanP0ClientId = p0ClientId;
    this.lanP1ClientId = p1ClientId;
    this.spectatorViewMode = 'follow';
    this.joyForward = this.joyRight = this.joyVertical = 0;
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;
    this.remotePlayerFreePoses.clear();

    this.physics.setupRack();
    this.rules.reset('lan', [p0Name || '选手 1', p1Name || '选手 2']);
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

    const welcomeMsg =
      seat === 'spectator'
        ? `已进入观战模式：${p0Name} VS ${p1Name}（可自由切换跟随或自由漫游视角）`
        : seat === 'player0'
          ? `联机开始！你先开球（对手：${p1Name}）`
          : `联机开始！等待 ${p0Name} 开球…`;
    this.callbacks.onToast(welcomeMsg, 'good');
    this.emitHud();
  }

  public joinLanMidgameAsSpectator(
    msg: Extract<LanMessage, { type: 'midgame-sync' }>,
    client: LanClient
  ): void {
    this.startLanMatch('spectator', msg.p0Name, msg.p1Name, client, msg.p0ClientId, msg.p1ClientId);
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
    this.scene.syncBalls(this.physics.balls, 0);
    this.emitHud();
  }

  public createMidgameSyncPacket(): Extract<LanMessage, { type: 'midgame-sync' }> {
    return {
      type: 'midgame-sync',
      p0ClientId: this.lanP0ClientId,
      p1ClientId: this.lanP1ClientId,
      p0Name: this.rules.getPlayerName(0),
      p1Name: this.rules.getPlayerName(1),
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
    };
  }

  public requestLanRematch(): void {
    if (this.rules.mode !== 'lan' || !this.lanClient) {
      this.startNewMatch(this.rules.mode, this.ai.difficulty);
      return;
    }
    this.lanClient.send({ type: 'rematch' });
    this.startLanMatch(
      this.lanSeat,
      this.rules.getPlayerName(0),
      this.rules.getPlayerName(1),
      this.lanClient,
      this.lanP0ClientId,
      this.lanP1ClientId
    );
  }

  public sendEmote(text: string): void {
    const senderIdx =
      this.rules.mode === 'lan' ? this.localPlayerIndex : this.rules.currentPlayer;
    if (senderIdx === -1) {
      this.callbacks.onToast(`😃 观战 · ${this.playerNickname}：${text}`, 'info');
    } else {
      this.callbacks.onEmote(senderIdx, text);
    }
    if (this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({
        type: 'emote',
        playerIndex: senderIdx,
        text,
        senderName: this.playerNickname,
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
        active ? 'freeroam' : 'idle'
      );
      return;
    }

    // Participating LAN players broadcast their live pose when in Free-Roam and notify immediately when returning to cue!
    const inFree = this.scene.cameraMode === 'freeroam' && !this.inMenu;
    const isMyTurn = this.rules.currentPlayer === this.localPlayerIndex;
    const mode: 'cue' | 'freeroam' | 'idle' = inFree ? 'freeroam' : isMyTurn ? 'cue' : 'idle';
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
      mode
    );
  }

  public toggleFreeRoam(): void {
    if (this.inMenu || this.phase === 'ball-in-hand') return;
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
        if (this.phase !== 'remote-turn') return;
        this.physics.placeCueBall(msg.x, msg.z);
        break;
      }
      case 'strike': {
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
          'spectator'
        );
        break;
      }
      case 'emote': {
        if (msg.playerIndex === -1) {
          this.callbacks.onToast(`😃 观战 · ${msg.senderName || '观众'}：${msg.text}`, 'info');
        } else {
          this.callbacks.onEmote(msg.playerIndex, msg.text);
        }
        break;
      }
      case 'rematch': {
        if (this.lanClient) {
          this.startLanMatch(
            this.lanSeat,
            this.rules.getPlayerName(0),
            this.rules.getPlayerName(1),
            this.lanClient,
            this.lanP0ClientId,
            this.lanP1ClientId
          );
          this.callbacks.onToast('新一局联机对战已开始！', 'info');
        }
        break;
      }
      case 'peer-left': {
        if (msg.clientId) {
          this.scene.removeSpectatorAvatar(msg.clientId);
          // Only abort the match if one of the two active players left! Spectators can come and go freely!
          const isActivePlayer =
            msg.clientId === this.lanP0ClientId || msg.clientId === this.lanP1ClientId;
          if (!isActivePlayer) {
            this.callbacks.onToast('一位观战好友离开了房间', 'info');
            return;
          }
        }
        this.callbacks.onToast('参赛选手已离开房间', 'foul');
        this.returnToMenu();
        break;
      }
    }
  }

  private applyRemoteStateSync(msg: Extract<LanMessage, { type: 'state-sync' }>): void {
    this.lanWaitingForSync = false;
    this.pendingRemoteSync = null;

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

    this.rules.currentPlayer = msg.currentPlayer;
    this.rules.playerGroups = [msg.playerGroups[0], msg.playerGroups[1]];
    this.rules.isBreakShot = msg.isBreakShot;
    this.rules.streaks = [msg.streaks[0], msg.streaks[1]];
    this.rules.winner = msg.winner;
    this.winReason = msg.winReason;
    this.elevationDeg = 5;
    this.spinX = 0;
    this.spinY = 0;
    this.power = 0;
    this.scene.setCuePullBack(0);

    if (msg.foul) {
      this.sound.playFoulTone();
      this.scene.triggerArenaReaction('foul');
    } else if (msg.winner !== null) {
      this.scene.triggerArenaReaction('win');
    } else if (msg.pottedOwnCount > 0) {
      this.scene.triggerArenaReaction('pot');
    }

    if (msg.winner !== null) {
      this.phase = 'game-over';
      this.callbacks.onToast(msg.message, 'win');
      this.emitHud();
      return;
    }

    const isMyTurn = this.rules.currentPlayer === this.localPlayerIndex;
    const variant = msg.foul ? 'foul' : msg.pottedOwnCount > 0 ? 'good' : 'info';
    this.callbacks.onToast(msg.message, variant);

    if (msg.ballInHand) {
      this.behindHeadString = msg.behindHeadString;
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
    return this.ai.difficulty === 'easy'
      ? '新手 AI'
      : this.ai.difficulty === 'pro'
        ? '大师 AI'
        : '进阶 AI';
  }

  public setDifficulty(diff: AIDifficulty): void {
    this.ai.difficulty = diff;
    this.emitHud();
  }

  public setFeltTheme(theme: FeltTheme): void {
    this.feltTheme = theme;
    this.scene.setFeltTheme(theme);
    this.emitHud();
  }

  public setCueSkin(skin: CueSkin): void {
    this.cueSkin = skin;
    this.scene.setCueSkin(skin);
    this.emitHud();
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
    if (wasFree) this.broadcastSpectatorPose(true);
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.muted = !this.sound.muted;
    this.emitHud();
  }

  public setSpin(sx: number, sy: number): void {
    const mag = Math.hypot(sx, sy);
    if (mag > 0.88) {
      sx = (sx / mag) * 0.88;
      sy = (sy / mag) * 0.88;
    }
    this.spinX = sx;
    this.spinY = sy;
    this.broadcastAimIfLan();
    this.emitHud();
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
    this.scene.setCuePullBack(0);
    this.emitHud();
  }

  public fireLockedShot(): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    if (this.power < 0.04) return;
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
    if (
      this.inMenu ||
      this.lanSeat === 'spectator' ||
      this.phase === 'game-over' ||
      this.phase === 'shooting' ||
      this.phase === 'ai-thinking' ||
      this.phase === 'remote-turn'
    ) {
      return false;
    }
    if (this.rules.mode === 'ai' && this.rules.currentPlayer === 1) {
      return false;
    }
    if (this.rules.mode === 'lan' && this.rules.currentPlayer !== this.localPlayerIndex) {
      return false;
    }
    return true;
  }

  public adjustAimAngle(deltaRad: number): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    this.scene.aimAngle = this.normalizeAngle(this.scene.aimAngle + deltaRad);
    this.broadcastAimIfLan();
  }

  public aimTowardTablePoint(worldX: number, worldZ: number): void {
    if (!this.isHumanTurn() || this.phase !== 'aiming') return;
    const cue = this.physics.getCueBall();
    const dx = worldX - cue.x;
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
      this.scene.setCuePullBack(0);
      this.emitHud();
      return;
    }
    // In Power-Lock mode, lifting pointer keeps power locked for fine tuning instead of firing!
    if (this.powerLockMode) {
      this.emitHud();
      return;
    }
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
    const maxX = this.behindHeadString ? TABLE.HEAD_STRING_X : TABLE.HALF_LENGTH - margin;
    const x = Math.max(-TABLE.HALF_LENGTH + margin, Math.min(maxX, worldX));
    const z = Math.max(-TABLE.HALF_WIDTH + margin, Math.min(TABLE.HALF_WIDTH - margin, worldZ));

    const cue = this.physics.getCueBall();
    cue.x = x;
    cue.z = z;
    cue.y = TABLE.BALL_RADIUS;
    cue.pocketed = false;
    cue.pocketing = false;

    this.placementValid = this.physics.isValidCuePlacement(x, z, this.behindHeadString);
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
    if (!this.physics.isValidCuePlacement(cue.x, cue.z, this.behindHeadString)) {
      this.callbacks.onToast('该位置与其他球重叠，请挪动到绿色有效区', 'foul');
      return false;
    }
    this.physics.placeCueBall(cue.x, cue.z);
    if (this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({ type: 'bih-confirm', x: cue.x, z: cue.z });
    }
    this.phase = 'aiming';
    this.behindHeadString = false;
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
    this.potCountThisShot = 0;
    this.slowMoTimer = 0;
    this.slowMoFocus = null;
    this.slowMoLabel = null;
    this.slowMoTriggeredThisShot = false;
    this.hadClearedGroupBeforeShot = this.rules.isPlayerOnEightBall(
      this.rules.currentPlayer,
      this.physics.balls
    );

    const cue = this.physics.getCueBall();
    if (!fromRemote && this.rules.mode === 'lan' && this.lanClient) {
      this.lanClient.send({
        type: 'strike',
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

    this.shotStartCueX = cue.x;
    this.shotStartCueZ = cue.z;
    this.scene.triggerStrikeAnimation(power01, cue.x, cue.z);
    this.sound.playCueStrike(power01);
    hapticImpact(power01 > 0.65 ? 'heavy' : power01 > 0.25 ? 'medium' : 'light');

    this.physics.strikeCueBall(dirX, dirZ, power01, spinX, spinY, elevationDeg);
    this.phase = 'shooting';
    this.power = 0;
    this.spaceCharging = false;
    this.emitHud();
  }

  private handleShotFinished(): void {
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

    const outcome: ShotOutcome = this.rules.evaluateShot(
      this.physics.telemetry,
      this.physics.balls,
      this.hadClearedGroupBeforeShot
    );

    if (outcome.foul) {
      this.sound.playFoulTone();
      this.scene.triggerArenaReaction('foul');
    } else if (outcome.winner !== null) {
      this.scene.triggerArenaReaction('win');
    } else if (outcome.pottedOwnCount > 0) {
      this.scene.triggerArenaReaction('pot');
    }

    this.elevationDeg = 5;
    if (!outcome.continueTurn) {
      this.spinX = 0;
      this.spinY = 0;
    }

    const cue = this.physics.getCueBall();
    const needsBallInHand =
      outcome.winner === null && (outcome.ballInHand || cue.pocketed || cue.pocketing);
    if (needsBallInHand) {
      this.behindHeadString = outcome.behindHeadString;
      const safe = this.physics.findSafeCueSpot(this.behindHeadString);
      this.physics.placeCueBall(safe.x, safe.z);
      this.placementValid = true;
    }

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
        type: 'state-sync',
        balls: syncedBalls,
        currentPlayer: this.rules.currentPlayer,
        playerGroups: [this.rules.playerGroups[0], this.rules.playerGroups[1]],
        isBreakShot: this.rules.isBreakShot,
        streaks: [this.rules.streaks[0], this.rules.streaks[1]],
        winner: outcome.winner,
        winReason: outcome.winReason,
        ballInHand: needsBallInHand,
        behindHeadString: outcome.behindHeadString,
        message: outcome.message,
        foul: outcome.foul,
        pottedOwnCount: outcome.pottedOwnCount,
      });
    }

    if (outcome.winner !== null) {
      this.phase = 'game-over';
      this.winReason = outcome.winReason;
      this.callbacks.onToast(outcome.message, 'win');
      this.emitHud();
      return;
    }

    if (needsBallInHand) {
      const isAITurn = this.rules.mode === 'ai' && this.rules.currentPlayer === 1;
      const isRemoteTurn =
        this.rules.mode === 'lan' && this.rules.currentPlayer !== this.localPlayerIndex;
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
    this.callbacks.onToast(outcome.message, variant);

    if (this.rules.mode === 'ai' && this.rules.currentPlayer === 1) {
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

  private beginAITurn(hasBallInHand: boolean, behindHeadString: boolean): void {
    this.phase = 'ai-thinking';
    this.aiPendingDecision = this.ai.chooseShot(
      this.physics,
      this.rules,
      hasBallInHand,
      behindHeadString
    );
    if (this.aiPendingDecision.placeCue) {
      this.physics.placeCueBall(
        this.aiPendingDecision.placeCue.x,
        this.aiPendingDecision.placeCue.z
      );
    }
    this.aiStage = 'wait';
    this.aiTimer = 0.45;
    this.aiStartAngle = this.scene.aimAngle;
    this.aiTargetAngle = Math.atan2(this.aiPendingDecision.dirZ, this.aiPendingDecision.dirX);
    this.spinX = this.aiPendingDecision.spinX;
    this.spinY = this.aiPendingDecision.spinY;
    this.emitHud();
  }

  private updateAI(dt: number): void {
    if (this.phase !== 'ai-thinking' || !this.aiPendingDecision) return;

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
      this.scene.setCuePullBack(pullPower);
      if (this.aiTimer <= 0) {
        const d = this.aiPendingDecision;
        this.aiPendingDecision = null;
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
    if (this.rules.mode === 'practice' || this.rules.isBreakShot) return false;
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
    const dt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;

    this.updateKeyboard(dt);
    this.updateAI(dt);

    if (this.phase === 'shooting') {
      let simDt = dt;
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
      this.physics.step(simDt);
      if (!this.physics.isMoving()) {
        this.slowMoTimer = 0;
        this.slowMoFocus = null;
        this.slowMoLabel = null;
        this.handleShotFinished();
      }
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

    this.scene.syncBalls(this.physics.balls, dt);
    this.updatePlayerSmileyAvatars();

    const showCue =
      !this.inMenu &&
      (this.phase === 'aiming' ||
        this.phase === 'remote-turn' ||
        (this.phase === 'ai-thinking' && this.aiStage !== 'wait'));
    const showAim = !this.inMenu && this.phase === 'aiming' && this.isHumanTurn();
    const isIllegal = showAim ? this.checkAimTargetIllegal() : false;
    // Spectator in 'follow' mode sees the active shooter's behind-cue angle cleanly (not forced sideways)
    const spectatorFollowing =
      this.lanSeat === 'spectator' && this.spectatorViewMode === 'follow';

    this.scene.updateVisuals(dt, this.physics, {
      showCue,
      showAim,
      spinX: this.spinX,
      spinY: this.spinY,
      elevationDeg: this.phase === 'ai-thinking' ? 5 : this.elevationDeg,
      power: this.power,
      lastShotPower: this.lastShotPower,
      isIllegalTarget: isIllegal,
      ballInHand: !this.inMenu && this.phase === 'ball-in-hand',
      behindHeadString: this.behindHeadString,
      placementValid: this.placementValid,
      ballsMoving: !this.inMenu && this.phase === 'shooting',
      slowMoFocus: this.inMenu ? null : this.slowMoFocus,
      menuShowcase: this.inMenu,
      remoteSpectate: !this.inMenu && this.phase === 'remote-turn' && !spectatorFollowing,
    });

    this.scene.render();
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
    const playerIndices: Array<0 | 1> = this.rules.mode === 'practice' ? [0] : [0, 1];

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
        this.rules.mode === 'practice'
          ? pIdx === 0
          : this.rules.mode === 'ai'
            ? pIdx === 0
            : this.rules.mode === 'pvp'
              ? pIdx === this.rules.currentPlayer
              : pIdx === this.localPlayerIndex;

      const remoteFree =
        !isLocal && this.rules.mode === 'lan' ? this.remotePlayerFreePoses.get(pIdx) : undefined;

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
          bobAmp: 0.014,
          isLocalPlayer: isLocal,
          hideLocally: false,
        });
      }
    }
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.inMenu) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    this.keysHeld.add(e.code);

    if (e.code === 'KeyC' || e.code === 'Tab') {
      e.preventDefault();
      this.toggleCameraMode();
    } else if (e.code === 'KeyF') {
      this.toggleFreeRoam();
    } else if (e.code === 'KeyR') {
      this.resetCameraView();
    } else if (e.code === 'KeyL') {
      this.togglePowerLock();
    } else if (e.code === 'KeyQ' && this.scene.cameraMode !== 'freeroam' && this.isHumanTurn() && this.phase === 'aiming') {
      this.setElevation(this.elevationDeg - 5);
    } else if (e.code === 'KeyE' && this.scene.cameraMode !== 'freeroam' && this.isHumanTurn() && this.phase === 'aiming') {
      this.setElevation(this.elevationDeg + 5);
    } else if (e.code === 'Enter') {
      if (this.phase === 'ball-in-hand') {
        this.confirmBallInHand();
      } else if (this.phase === 'aiming' && this.powerLockMode && this.power >= 0.04) {
        this.fireLockedShot();
      }
    } else if (e.code === 'Escape' && (this.spaceCharging || (this.powerLockMode && this.power > 0))) {
      this.spaceCharging = false;
      this.setChargingPower(0);
    } else if (e.code === 'Space' && this.isHumanTurn() && this.phase === 'aiming') {
      e.preventDefault();
      if (this.powerLockMode && this.power >= 0.04) {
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
    const eightAlive = Boolean(balls[8] && !balls[8].pocketed && !balls[8].pocketing);

    return {
      inMenu: this.inMenu,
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
      eightAlive,
      streaks: [this.rules.streaks[0], this.rules.streaks[1]],
      isBreakShot: this.rules.isBreakShot,
      cameraMode: this.scene.cameraMode,
      aimGuideMode: this.aimGuideMode,
      feltTheme: this.feltTheme,
      cueSkin: this.cueSkin,
      muted: this.sound.muted,
      spinX: this.spinX,
      spinY: this.spinY,
      elevationDeg: this.elevationDeg,
      power: this.power,
      lastShotPower: this.lastShotPower,
      powerLockMode: this.powerLockMode,
      placementValid: this.placementValid,
      behindHeadString: this.behindHeadString,
      slowMoLabel: this.slowMoLabel,
      winner: this.rules.winner,
      winReason: this.winReason,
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
      snap.mode === 'lan'
        ? 'PRO 3D BILLIARDS · LAN MATCH'
        : snap.mode === 'pvp'
          ? 'PRO 3D BILLIARDS · 2P MATCH'
          : snap.mode === 'practice'
            ? 'PRO 3D BILLIARDS · PRACTICE'
            : 'PRO 3D BILLIARDS · 8-BALL';

    const practiceRem =
      snap.remainingSolids.length + snap.remainingStripes.length + (snap.eightAlive ? 1 : 0);

    this.scene.updateArenaScoreboard({
      p0Name: snap.playerNames[0],
      p1Name: snap.playerNames[1],
      p0GroupLabel: fmtGroup(snap.playerGroups[0]),
      p1GroupLabel: fmtGroup(snap.playerGroups[1]),
      p0Remaining: snap.mode === 'practice' ? practiceRem : remFor(snap.playerGroups[0]),
      p1Remaining: remFor(snap.playerGroups[1]),
      statusText,
      modeText,
      activePlayer: snap.currentPlayer,
      isPractice: snap.mode === 'practice',
    });
  }
}
