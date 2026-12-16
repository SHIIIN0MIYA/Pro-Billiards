import type { Equipment, EquipmentShowcase } from '../career/EquipmentMastery';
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
  locked?:boolean; limit?:number; watch?:boolean; bets?:boolean; rule?:string; live?:boolean;
}

export interface HostInfo {
  ip: string;
  port: number;
  roomCode: string;
  roomName: string;
}

export type LanSeatRole = 'player0' | 'player1' | 'spectator';

export interface LanRoomMember {
  partyVersion?:number; consent?: boolean;
  equipment?: Equipment;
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
  startHost(opts: { pin:string; options:RoomOptions; hostName: string; roomName?: string; port?: number }): Promise<HostInfo>;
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

export const LAN_GRACE_MS = 20_000;

import type { RoomOptions, FanMsg } from './RoomOptions';
export type FanState={support:[string,number][];activity:[string,number][];members?:LanRoomMember[]};
export type LanMessage =
  | import('../party/Party').Packet
  | FanMsg
  | ({type:'support-counts'|'honor-final';matchId:string} & FanState)
  | {type:'room-denied'; reason:string;target?:string}
  | { type:'intro-skip' | 'intro-end'; matchId:string; rackNumber:number }
  | { type: 'equipment'; clientId: string; equipment: Equipment }
  | import('./MatchConsent').ConsentMessage
  | { type: 'room-closed' }
  | { type: 'seat-away' | 'seat-back' | 'leave-room'; clientId: string }
  | { type: 'heartbeat' | 'heartbeat-ack'; clientId?:string; sent?:number; rtt?:number }
  | {
      type: 'hello'; partyVersion?:number;
      honors?:boolean;
      pin?:string; ticket?:string;
      consent?: boolean;
      equipment?: Equipment;
      heartbeatEnabled?: boolean;
      roomCode?: string;
      clientId: string;
      name: string;
      isHost?: boolean;
      avatarEmoji?: AvatarEmoji;
      haloColor?: AvatarHaloColor;
    }
  | {
      type: 'reconnect-request'; partyVersion?:number;
      honors?:boolean;
      pin?:string; ticket?:string;
      consent?: boolean;
      equipment?: Equipment;
      heartbeatEnabled?: boolean;
      roomCode?: string;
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
      options?:RoomOptions;
      consent?: boolean;
      hostId?:string;
      roomCode?: string;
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
      type: 'start-match'; party?:import('../party/Rules').Config;
      aiSeats?: [AIDifficulty | undefined, AIDifficulty | undefined];
      showcase?: EquipmentShowcase;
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
      type: 'midgame-sync'; party?:import('../party/Rules').State; plan?:import('../party/Rules').Config; activeStroke?:import('../replay/ReplayManager').RecordedShot; fans?:FanState; book?:ReturnType<import('../Honors').Scorebook['snapshot']>;
      generation?: number;
      opening?:boolean;
      aiSeats?: [AIDifficulty | undefined, AIDifficulty | undefined];
      shotInProgress?: boolean;
      matchId?: string;
      judgeLimitPerMatch?: number;
      turnCount?: number;
      winner?: number | null;
      matchWinner?: number | null;
      winReason?: string | null;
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
      type: 'strike'; partySeq?:number;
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
      type: 'state-sync'; party?:import('../party/Rules').State; result?:import('../party/Rules').Result; report?:import('../Honors').ShotRow;
      matchId?:string;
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
      targetClientId?: string;
      matchId: string;
      p0ClientId: string;
      p1ClientId: string;
      p0Name: string;
      p1Name: string;
      p0Avatar?: AvatarEmoji;
      p1Avatar?: AvatarEmoji;
      aiOnly?: boolean;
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
      type: 'spectator-judge-intent';
      clientId: string;
      name: string;
      open: boolean;
    }
  | {
      type: 'spectator-judge'; matchId?:string;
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

  | { type: 'peer-left'; clientId?: string };

export interface LanClientCallbacks {
  onLatency?:(id:string,rtt:number)=>void;
  getEquipment?: () => Equipment;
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
  public syncedIntro = false;
  public readonly isNative = Capacitor.isNativePlatform();

  private ws: WebSocket | null = null;
  private discoveryListener: PluginListenerHandle | null = null;
  private lastAimSentAt = 0;
  private lastPoseSentAt = 0;

  // Seamless auto-reconnect state (for guests backgrounding/locking phone mid-match)
  private lastUrl = '';
  private roomCode?: string;
  private pin='';
  private ticket=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  get activeCode(){return this.hostInfo?.roomCode || this.roomCode || '';}
  private lastName = '球手';
  private lastAvatar: AvatarEmoji = 'smile';
  private lastHalo: AvatarHaloColor = 'gold';
  private manualDisconnect = false;
  private reconnecting = false;
  private reconnectTimer: number | null = null;
  private reconnectDeadline = 0;
  private generation = 0;
  private scanGeneration = 0;
  private heartbeatTimer: number | null = null;
  private lastReply = 0;
  private rtt?:number;
  private attemptReconnect?:()=>void;
  private retryImmediately=false;
  public get secondsLeft():number { return Math.max(0,Math.ceil((this.reconnectDeadline-Date.now())/1000)); }
  public retryNow():void {
    if(!this.reconnecting||this.connected)return;
    if(this.reconnectTimer!==null){
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer=null;
      this.attemptReconnect?.();
    } else if(this.ws) {
      this.retryImmediately=true;
      this.ws.close();
    }
  }
  private ping(){
    this.send({type:'heartbeat',clientId:this.clientId,sent:performance.now(),rtt:this.rtt});
  }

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
    } else if (this.connected) {
      this.lastReply = Date.now();
      this.ping();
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
    haloColor: AvatarHaloColor,
    room:{options:RoomOptions;name:string;pin:string}
  ): Promise<HostInfo> {
    const closing = this.disconnect();
    const generation = this.generation;
    await closing;
    if (generation !== this.generation) throw new Error('已取消连接');
    this.manualDisconnect = false;
    this.lastName = hostName;
    this.lastAvatar = avatarEmoji;
    this.lastHalo = haloColor;

    if (!this.isNative) {
      throw new Error('电脑浏览器无法作为本地服务器建房，请在安卓手机端点击创建房间，或输入手机IP直接加入！');
    }

    const info = await LanNative.startHost({
      hostName,
      pin:room.pin, options:room.options,
      roomName: room.name || `${hostName} 的球桌`,
      port: 8765,
    });
    if (generation !== this.generation) {
      await LanNative.stopHost();
      throw new Error('已取消建房');
    }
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
    haloColor: AvatarHaloColor = this.lastHalo,
    roomCode?: string, pin=''
  ): Promise<void> {
    const closing = this.disconnect();
    const generation = this.generation;
    await closing;
    if (generation !== this.generation) throw new Error('已取消连接');
    this.manualDisconnect = false;
    let clean = address.trim();
    if (!clean) throw new Error('请输入房主的局域网 IP 地址');
    if (!clean.startsWith('ws://') && !clean.startsWith('wss://')) {
      if (!clean.includes(':')) clean += ':8765';
      clean = `ws://${clean}`;
    }

    this.role = 'guest';
    this.roomCode = roomCode;
    this.pin=pin;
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

      const fail = (reason: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (this.ws === ws) this.ws = null;
        ws.close();
        reject(new Error(reason));
      };
      const timer = window.setTimeout(() => fail('房主未响应，请刷新房间列表或检查网络'),
        isReconnect ? Math.min(3200, Math.max(1, this.reconnectDeadline - Date.now())) : 6500);

      const accept = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.connected = true;
        this.reconnecting = false;
        this.reconnectDeadline = 0;
        if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
        if (!isHost) {
          this.startHeartbeat(ws);
          this.callbacks.onStatusChange?.('connected', isReconnect ? '重连成功' : url);
        }
        resolve();
      };

      ws.onopen = () => {
        if (this.ws !== ws) return fail('已取消连接');
        const profile = {
          clientId: this.clientId, name: myName, avatarEmoji: this.lastAvatar, haloColor: this.lastHalo,
          equipment: this.callbacks.getEquipment?.(),
          honors:true,pin:isHost?undefined:this.pin,ticket:this.ticket,
          partyVersion:1, consent:true, heartbeatEnabled: !isHost, roomCode: this.roomCode,
        };
        this.send(isReconnect ? { type: 'reconnect-request', ...profile } : { type: 'hello', isHost, ...profile });
        if (isHost) accept();
      };

      ws.onmessage = (ev) => {
        if (this.ws !== ws) return;
        let msg: LanMessage;
        try { msg = JSON.parse(String(ev.data)); } catch { return; }
        if (msg.type === 'heartbeat') {
          if(msg.clientId && typeof msg.rtt==='number' && Number.isFinite(msg.rtt)){
            this.callbacks.onLatency?.(msg.clientId,msg.rtt);
          }
          if (isHost) this.send({ type: 'heartbeat-ack',clientId:msg.clientId,sent:msg.sent });
          return;
        }
        if (msg.type === 'heartbeat-ack') {
          if(msg.clientId && msg.clientId!==this.clientId)return;
          if(typeof msg.sent==='number'){
            this.rtt=Math.max(1,Math.round(performance.now()-msg.sent));
            this.callbacks.onLatency?.(this.clientId,this.rtt);
          }
          this.lastReply = Date.now();
          return;
        }
        // The TCP upgrade alone cannot confirm that the host still has this room or seat.
        if(msg.type==='room-roster' && !isHost)this.syncedIntro=!!msg.hostId;
        if (!settled) {
          if(msg.type==='room-denied' && (!msg.target||msg.target===this.clientId)){
            if(isReconnect)this.reconnectDeadline=0;
            return fail(msg.reason);
          }
          if (msg.type === 'room-closed') {
            if (isReconnect) this.reconnectDeadline = 0;
            return fail('房间已解散');
          }
          if (msg.type !== 'room-roster' || !msg.members.some(m => m.clientId === this.clientId)) return;
          this.roomCode = msg.roomCode;
          accept();
        }
        this.callbacks.onMessage?.(msg);
      };

      ws.onerror = () => fail('连接房间失败，请检查房主 IP 与网络状态');
      ws.onclose = () => {
        if (!settled) return fail('房间已关闭或连接中断');
        if (this.ws !== ws) return;
        this.ws = null;
        this.connected = false;
        this.stopHeartbeat();
        if (this.manualDisconnect) return;
        if (this.role === 'guest') this.startAutoReconnect();
        else this.callbacks.onStatusChange?.('disconnected', '连接已断开');
      };
    });
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }

  private startHeartbeat(ws: WebSocket): void {
    this.stopHeartbeat();
    this.lastReply = Date.now();
    this.rtt=undefined;
    this.ping();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws !== ws) return;
      if (Date.now() - this.lastReply > 6500) {
        this.stopHeartbeat();
        this.ws = null;
        this.connected = false;
        ws.close();
        this.startAutoReconnect();
      } else this.ping();
    }, 2000);
  }

  private startAutoReconnect(): void {
    if (this.manualDisconnect || this.role !== 'guest' || !this.lastUrl || this.reconnecting) return;
    this.reconnecting = true;
    this.reconnectDeadline = Date.now() + LAN_GRACE_MS;
    const generation = this.generation;
    const attempt = () => {
      this.reconnectTimer=null;
      if (generation !== this.generation || this.connected) return;
      const remaining = this.reconnectDeadline - Date.now();
      if (remaining <= 0) {
        this.reconnecting = false;
        this.reconnectTimer = null;
        this.callbacks.onStatusChange?.('disconnected', '重连超时，已离开房间');
        return;
      }
      this.callbacks.onStatusChange?.('reconnecting', `正在重连房主，剩余 ${Math.ceil(remaining / 1000)} 秒…`);
      this.connectWebSocket(this.lastUrl, this.lastName, false, true).catch(() => {
        if (generation === this.generation && !this.connected) {
          const delay=this.retryImmediately?0:Math.max(0,Math.min(1000,this.reconnectDeadline-Date.now()));
          this.retryImmediately=false;
          this.reconnectTimer=window.setTimeout(attempt,delay);
        }
      });
    };
    this.attemptReconnect=attempt;
    attempt();
  }

  public async startDiscovery(): Promise<void> {
    const stopping = this.stopDiscovery();
    const scan = this.scanGeneration;
    await stopping;
    if (!this.isNative || scan !== this.scanGeneration) return;
    const listener = await LanNative.addListener('roomsUpdated', (data) => {
      if (scan === this.scanGeneration) this.callbacks.onRoomsUpdated?.(data.rooms || []);
    });
    if (scan !== this.scanGeneration) return listener.remove();
    this.discoveryListener = listener;
    await LanNative.startDiscovery();
  }

  public async stopDiscovery(): Promise<void> {
    const scan = ++this.scanGeneration;
    this.callbacks.onRoomsUpdated?.([]);
    const listener = this.discoveryListener;
    this.discoveryListener = null;
    if (listener) await listener.remove().catch(() => {});
    if (this.isNative && scan === this.scanGeneration) await LanNative.stopDiscovery().catch(() => {});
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
    this.syncedIntro = false;
    this.reconnecting = false;
    this.generation++;
    this.retryImmediately=false;
    this.stopHeartbeat();
    this.reconnectDeadline = 0;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connected) {
      this.send(this.role === 'host' ? { type: 'room-closed' } : { type: 'leave-room', clientId: this.clientId });
    }
    this.connected = false;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    const stopServer = this.role === 'host' && this.isNative;
    this.role = 'none';
    this.hostInfo = null;
    this.lastUrl = '';
    this.roomCode = undefined;
    this.pin='';
    this.callbacks.onStatusChange?.('idle');
    if (stopServer) await LanNative.stopHost().catch(() => {});
  }
}
