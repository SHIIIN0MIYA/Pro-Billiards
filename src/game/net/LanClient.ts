import { Capacitor, registerPlugin, PluginListenerHandle } from '@capacitor/core';
import {
  AvatarEmoji,
  AvatarHaloColor,
  AvatarMood,
  CallPocketMode,
  MatchFormat,
  RuleVariant,
} from '../constants';
import { AIDifficulty, PlayerGroup, SnookerTargetPhase } from '../rules/EightBallRules';
import {
  MiniGameParticipant,
  MiniGameRankEntry,
  MiniGameSubmission,
  QueueMiniGameKind,
  QueueMiniGamePoolMode,
} from '../minigame/QueueMiniGames';

export interface DiscoveredRoom {
  id: string;
  ip: string;
  port: number;
  hostName: string;
  roomName: string;
  roomCode: string;
  players: number;
}

export interface HostInfo {
  ip: string;
  port: number;
  roomCode: string;
  roomName: string;
}

export type LanSeatRole = 'player0' | 'player1' | 'spectator';

export interface LanRoomMember {
  clientId: string;
  name: string;
  role: LanSeatRole;
  avatarEmoji?: AvatarEmoji;
  haloColor?: AvatarHaloColor;
  isAI?: boolean;
  difficulty?: AIDifficulty;
}

interface LanNativePlugin {
  getLocalInfo(): Promise<{ ip: string }>;
  startHost(opts: { hostName: string; roomName?: string; port?: number }): Promise<HostInfo>;
  stopHost(): Promise<void>;
  startDiscovery(): Promise<void>;
  stopDiscovery(): Promise<void>;
  addListener(
    eventName: 'roomsUpdated',
    listenerFunc: (data: { rooms: DiscoveredRoom[] }) => void
  ): Promise<PluginListenerHandle>;
}

const LanNative = registerPlugin<LanNativePlugin>('LanMultiplayer');

export interface SyncedBallData {
  id: number;
  x: number;
  y: number;
  z: number;
  pocketed: boolean;
  pocketIndex: number;
}

export type LanMessage =
  | {
      type: 'hello';
      clientId: string;
      name: string;
      isHost?: boolean;
      avatarEmoji?: AvatarEmoji;
      haloColor?: AvatarHaloColor;
    }
  | {
      type: 'reconnect-request';
      clientId: string;
      name: string;
      avatarEmoji?: AvatarEmoji;
      haloColor?: AvatarHaloColor;
    }
  | {
      type: 'update-avatar';
      clientId: string;
      avatarEmoji: AvatarEmoji;
      haloColor: AvatarHaloColor;
    }
  | { type: 'select-role'; clientId: string; desired: 'player' | 'spectator' }
  | {
      type: 'room-roster';
      members: LanRoomMember[];
      matchStarted: boolean;
      matchFormat?: MatchFormat;
      callPocketMode?: CallPocketMode;
      ruleVariant?: RuleVariant;
      kothEnabled?: boolean;
      miniGamePool?: QueueMiniGamePoolMode;
      kothQueue?: string[];
      kothDefenderId?: string | null;
      kothDefenderStreak?: number;
      judgeLimitPerMatch?: number;
    }
  | {
      type: 'start-match';
      matchId?: string;
      p0ClientId: string;
      p1ClientId: string;
      hostName: string;
      guestName: string;
      p0Avatar?: AvatarEmoji;
      p1Avatar?: AvatarEmoji;
      p0Halo?: AvatarHaloColor;
      p1Halo?: AvatarHaloColor;
      matchFormat?: MatchFormat;
      callPocketMode?: CallPocketMode;
      ruleVariant?: RuleVariant;
      kothEnabled?: boolean;
      kothDefenderStreak?: number;
      judgeLimitPerMatch?: number;
    }
  | {
      type: 'midgame-sync';
      targetClientId?: string;
      p0ClientId: string;
      p1ClientId: string;
      p0Name: string;
      p1Name: string;
      p0Avatar?: AvatarEmoji;
      p1Avatar?: AvatarEmoji;
      p0Halo?: AvatarHaloColor;
      p1Halo?: AvatarHaloColor;
      matchFormat?: MatchFormat;
      callPocketMode?: CallPocketMode;
      ruleVariant?: RuleVariant;
      calledPocket?: number | null;
      matchScores?: [number, number];
      rackNumber?: number;
      balls: SyncedBallData[];
      currentPlayer: number;
      playerGroups: [PlayerGroup, PlayerGroup];
      isBreakShot: boolean;
      streaks: [number, number];
      consecutiveFouls?: [number, number];
      pushOutAvailable?: boolean;
      pushOutActive?: boolean;
      awaitingPushOutDecision?: boolean;
      pushOutShooter?: number;
      ballInHand?: boolean;
      behindHeadString?: boolean;
      inSnookerD?: boolean;
      snookerScores?: [number, number];
      snookerBreak?: number;
      snookerTargetPhase?: SnookerTargetPhase;
    }
  | { type: 'call-pocket'; pocketIndex: number | null }
  | { type: 'push-out-declare' }
  | { type: 'push-out-decision'; action: 'shoot' | 'pass' }
  | { type: 'snooker-concede'; playerIndex: number }
  | {
      type: 'aim';
      angle: number;
      spinX: number;
      spinY: number;
      elevationDeg: number;
      power: number;
    }
  | { type: 'bih-move'; x: number; z: number }
  | { type: 'bih-confirm'; x: number; z: number }
  | {
      type: 'strike';
      dirX: number;
      dirZ: number;
      power: number;
      spinX: number;
      spinY: number;
      elevationDeg: number;
      cueX: number;
      cueZ: number;
    }
  | {
      type: 'state-sync';
      balls: SyncedBallData[];
      currentPlayer: number;
      playerGroups: [PlayerGroup, PlayerGroup];
      isBreakShot: boolean;
      streaks: [number, number];
      winner: number | null;
      winReason: string | null;
      matchScores?: [number, number];
      matchWinner?: number | null;
      rackNumber?: number;
      ballInHand: boolean;
      behindHeadString: boolean;
      inSnookerD?: boolean;
      snookerScores?: [number, number];
      snookerBreak?: number;
      snookerTargetPhase?: SnookerTargetPhase;
      consecutiveFouls?: [number, number];
      pushOutAvailable?: boolean;
      awaitingPushOutDecision?: boolean;
      pushOutShooter?: number;
      message: string;
      foul: boolean;
      pottedOwnCount: number;
    }
  | {
      type: 'next-rack';
      rackNumber: number;
      breaker: number;
      matchScores: [number, number];
    }
  | {
      type: 'spectator-pose';
      clientId: string;
      name: string;
      role?: LanSeatRole;
      mode?: 'cue' | 'freeroam' | 'idle';
      avatarEmoji?: AvatarEmoji;
      haloColor?: AvatarHaloColor;
      mood?: AvatarMood;
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      active: boolean;
    }
  | { type: 'emote'; playerIndex: number; text: string; senderName?: string; danmakuSkin?: string }
  | {
      type: 'minigame-start';
      roundId: string;
      roundSeed: number;
      kind: QueueMiniGameKind;
      participants: MiniGameParticipant[];
      durationSec: number;
    }
  | {
      type: 'minigame-ready';
      roundId: string;
      clientId: string;
    }
  | {
      type: 'minigame-ready-sync';
      roundId: string;
      readyClientIds: string[];
      go?: boolean;
    }
  | {
      type: 'minigame-submit';
      roundId: string;
      submission: MiniGameSubmission;
    }
  | {
      type: 'minigame-resolve';
      roundId: string;
      roundSeed: number;
      kind: QueueMiniGameKind;
      submissions: MiniGameSubmission[];
      rankings: MiniGameRankEntry[];
      orderedClientIds: string[];
    }
  | {
      type: 'bet-open';
      matchId: string;
      p0ClientId: string;
      p1ClientId: string;
      p0Name: string;
      p1Name: string;
      p0Avatar?: AvatarEmoji;
      p1Avatar?: AvatarEmoji;
      p0Streak?: number;
      durationSec: number;
    }
  | {
      type: 'bet-place';
      matchId: string;
      clientId: string;
      name: string;
      pick: 0 | 1;
      amount: number;
    }
  | {
      type: 'bet-pool-update';
      matchId: string;
      bets: Array<{ clientId: string; name: string; pick: 0 | 1; amount: number }>;
      secondsLeft: number;
    }
  | {
      type: 'bet-settle';
      matchId: string;
      winnerIndex: 0 | 1;
      payouts: Array<{
        clientId: string;
        name: string;
        pick: 0 | 1;
        wager: number;
        won: boolean;
        payout: number;
      }>;
    }
  | {
      type: 'spectator-judge';
      clientId: string;
      name: string;
      score: number;
      tag: string;
      requestCloseUp?: boolean;
      pose?: { x: number; y: number; z: number; yaw: number; pitch: number };
    }
  | {
      type: 'director-closeup';
      targetKind: 'judge' | 'pocket' | 'shooter';
      targetClientId?: string;
      pocketIndex?: number;
      label: string;
      durationSec?: number;
    }
  | { type: 'rematch' }
  | { type: 'peer-left'; clientId?: string };

export interface LanClientCallbacks {
  onRoomsUpdated?: (rooms: DiscoveredRoom[]) => void;
  onMessage?: (msg: LanMessage) => void;
  onStatusChange?: (
    status: 'idle' | 'hosting' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected',
    detail?: string
  ) => void;
}

export class LanClient {
  public readonly clientId = `c_${Math.random().toString(36).slice(2, 9)}`;
  public role: 'none' | 'host' | 'guest' = 'none';
  public hostInfo: HostInfo | null = null;
  public connected = false;
  public readonly isNative = Capacitor.isNativePlatform();

  private ws: WebSocket | null = null;
  private discoveryListener: PluginListenerHandle | null = null;
  private lastAimSentAt = 0;
  private lastPoseSentAt = 0;

  // Seamless auto-reconnect state (for guests backgrounding/locking phone mid-match)
  private lastUrl = '';
  private lastName = '球手';
  private lastAvatar: AvatarEmoji = 'smile';
  private lastHalo: AvatarHaloColor = 'gold';
  private manualDisconnect = false;
  private reconnecting = false;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 10; // ~15 seconds total

  constructor(private readonly callbacks: LanClientCallbacks) {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this.checkConnectionOnResume();
        }
      });
    }
  }

  public setLocalAvatarProfile(avatarEmoji: AvatarEmoji, haloColor: AvatarHaloColor): void {
    this.lastAvatar = avatarEmoji;
    this.lastHalo = haloColor;
  }

  private checkConnectionOnResume(): void {
    if (this.manualDisconnect || this.role !== 'guest' || !this.lastUrl) return;
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      this.startAutoReconnect();
    }
  }

  public async getLocalIp(): Promise<string> {
    if (!this.isNative) return '127.0.0.1';
    try {
      const res = await LanNative.getLocalInfo();
      return res.ip || '127.0.0.1';
    } catch {
      return '127.0.0.1';
    }
  }

  public async createHostRoom(
    hostName: string,
    avatarEmoji: AvatarEmoji = this.lastAvatar,
    haloColor: AvatarHaloColor = this.lastHalo
  ): Promise<HostInfo> {
    await this.disconnect();
    this.manualDisconnect = false;
    this.lastName = hostName;
    this.lastAvatar = avatarEmoji;
    this.lastHalo = haloColor;

    if (!this.isNative) {
      throw new Error('电脑浏览器无法作为本地服务器建房，请在安卓手机端点击创建房间，或输入手机IP直接加入！');
    }

    const info = await LanNative.startHost({
      hostName,
      roomName: `${hostName} 的球桌`,
      port: 8765,
    });
    this.role = 'host';
    this.hostInfo = info;
    this.lastUrl = `ws://127.0.0.1:${info.port}`;
    this.callbacks.onStatusChange?.('hosting', `${info.ip}:${info.port}`);

    await this.connectWebSocket(this.lastUrl, hostName, true, false);
    return info;
  }

  public async joinRoom(
    address: string,
    myName: string,
    avatarEmoji: AvatarEmoji = this.lastAvatar,
    haloColor: AvatarHaloColor = this.lastHalo
  ): Promise<void> {
    await this.disconnect();
    this.manualDisconnect = false;
    let clean = address.trim();
    if (!clean) throw new Error('请输入房主的局域网 IP 地址');
    if (!clean.startsWith('ws://') && !clean.startsWith('wss://')) {
      if (!clean.includes(':')) clean += ':8765';
      clean = `ws://${clean}`;
    }

    this.role = 'guest';
    this.lastUrl = clean;
    this.lastName = myName;
    this.lastAvatar = avatarEmoji;
    this.lastHalo = haloColor;
    this.callbacks.onStatusChange?.('connecting', clean);
    await this.connectWebSocket(clean, myName, false, false);
  }

  private connectWebSocket(
    url: string,
    myName: string,
    isHost: boolean,
    isReconnect: boolean
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(url);
      this.ws = ws;

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {}
          reject(new Error('连接超时，请确认双方在同一 Wi-Fi 或同一手机热点下'));
        }
      }, isReconnect ? 3200 : 6500);

      ws.onopen = () => {
        window.clearTimeout(timer);
        if (!settled) {
          settled = true;
          this.connected = true;
          this.reconnecting = false;
          this.reconnectAttempts = 0;
          if (this.reconnectTimer !== null) {
            window.clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
          }
          if (isReconnect) {
            this.send({
              type: 'reconnect-request',
              clientId: this.clientId,
              name: myName,
              avatarEmoji: this.lastAvatar,
              haloColor: this.lastHalo,
            });
            this.callbacks.onStatusChange?.('connected', '重连成功');
          } else {
            this.send({
              type: 'hello',
              clientId: this.clientId,
              name: myName,
              isHost,
              avatarEmoji: this.lastAvatar,
              haloColor: this.lastHalo,
            });
            if (!isHost) {
              this.callbacks.onStatusChange?.('connected', url);
            }
          }
          resolve();
        }
      };

      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as LanMessage;
          this.callbacks.onMessage?.(parsed);
        } catch {}
      };

      ws.onerror = () => {
        window.clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error('连接房间失败，请检查房主 IP 与网络状态'));
        }
      };

      ws.onclose = () => {
        window.clearTimeout(timer);
        const wasConnected = this.connected;
        this.connected = false;
        if (this.ws === ws) this.ws = null;

        if (!this.manualDisconnect && this.role === 'guest' && this.lastUrl && (wasConnected || this.reconnecting)) {
          this.startAutoReconnect();
          return;
        }
        if (wasConnected && !this.manualDisconnect) {
          this.callbacks.onStatusChange?.('disconnected', '连接已断开');
        }
      };
    });
  }

  private startAutoReconnect(): void {
    if (this.manualDisconnect || this.role !== 'guest' || !this.lastUrl) return;
    if (this.reconnectTimer !== null) return;
    this.reconnecting = true;

    const attempt = () => {
      if (this.manualDisconnect || this.connected) {
        this.reconnecting = false;
        this.reconnectTimer = null;
        return;
      }
      this.reconnectAttempts++;
      if (this.reconnectAttempts > this.maxReconnectAttempts) {
        this.reconnecting = false;
        this.reconnectTimer = null;
        this.callbacks.onStatusChange?.('disconnected', '重连超时，与房主断开连接');
        return;
      }
      this.callbacks.onStatusChange?.(
        'reconnecting',
        `网络中断，正在自动重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts})…`
      );
      this.connectWebSocket(this.lastUrl, this.lastName, false, true).catch(() => {
        if (!this.manualDisconnect && !this.connected) {
          this.reconnectTimer = window.setTimeout(attempt, 1500);
        }
      });
    };

    this.reconnectTimer = window.setTimeout(attempt, 600);
  }

  public async startDiscovery(): Promise<void> {
    if (!this.isNative) {
      this.callbacks.onRoomsUpdated?.([]);
      return;
    }
    await this.stopDiscovery();
    this.discoveryListener = await LanNative.addListener('roomsUpdated', (data) => {
      this.callbacks.onRoomsUpdated?.(data.rooms || []);
    });
    await LanNative.startDiscovery();
  }

  public async stopDiscovery(): Promise<void> {
    if (this.discoveryListener) {
      await this.discoveryListener.remove().catch(() => {});
      this.discoveryListener = null;
    }
    if (this.isNative) {
      await LanNative.stopDiscovery().catch(() => {});
    }
  }

  public send(msg: LanMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {}
  }

  public sendAimThrottled(
    angle: number,
    spinX: number,
    spinY: number,
    elevationDeg: number,
    power: number
  ): void {
    const now = performance.now();
    if (now - this.lastAimSentAt < 48) return;
    this.lastAimSentAt = now;
    this.send({ type: 'aim', angle, spinX, spinY, elevationDeg, power });
  }

  public sendSpectatorPoseThrottled(
    name: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    active: boolean,
    force = false,
    role: LanSeatRole = 'spectator',
    mode: 'cue' | 'freeroam' | 'idle' = active ? 'freeroam' : 'idle',
    avatarEmoji: AvatarEmoji = this.lastAvatar,
    haloColor: AvatarHaloColor = this.lastHalo,
    mood: AvatarMood = 'base'
  ): void {
    const now = performance.now();
    if (!force && now - this.lastPoseSentAt < 65) return; // ~15Hz smooth floating avatar updates
    this.lastPoseSentAt = now;
    this.send({
      type: 'spectator-pose',
      clientId: this.clientId,
      name,
      role,
      mode,
      avatarEmoji,
      haloColor,
      mood,
      x,
      y,
      z,
      yaw,
      pitch,
      active,
    });
  }

  public async disconnect(): Promise<void> {
    this.manualDisconnect = true;
    this.reconnecting = false;
    this.reconnectAttempts = 0;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.connected = false;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    if (this.role === 'host' && this.isNative) {
      await LanNative.stopHost().catch(() => {});
    }
    this.role = 'none';
    this.hostInfo = null;
    this.lastUrl = '';
    this.callbacks.onStatusChange?.('idle');
  }
}
