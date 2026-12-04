import { Capacitor, registerPlugin, PluginListenerHandle } from '@capacitor/core';
import { PlayerGroup } from '../rules/EightBallRules';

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
  | { type: 'hello'; clientId: string; name: string; isHost?: boolean }
  | { type: 'select-role'; clientId: string; desired: 'player' | 'spectator' }
  | { type: 'room-roster'; members: LanRoomMember[]; matchStarted: boolean }
  | {
      type: 'start-match';
      p0ClientId: string;
      p1ClientId: string;
      hostName: string;
      guestName: string;
    }
  | {
      type: 'midgame-sync';
      p0ClientId: string;
      p1ClientId: string;
      p0Name: string;
      p1Name: string;
      balls: SyncedBallData[];
      currentPlayer: number;
      playerGroups: [PlayerGroup, PlayerGroup];
      isBreakShot: boolean;
      streaks: [number, number];
    }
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
      ballInHand: boolean;
      behindHeadString: boolean;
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
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      active: boolean;
    }
  | { type: 'emote'; playerIndex: number; text: string; senderName?: string }
  | { type: 'rematch' }
  | { type: 'peer-left'; clientId?: string };

export interface LanClientCallbacks {
  onRoomsUpdated?: (rooms: DiscoveredRoom[]) => void;
  onMessage?: (msg: LanMessage) => void;
  onStatusChange?: (
    status: 'idle' | 'hosting' | 'connecting' | 'connected' | 'disconnected',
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

  constructor(private readonly callbacks: LanClientCallbacks) {}

  public async getLocalIp(): Promise<string> {
    if (!this.isNative) return '127.0.0.1';
    try {
      const res = await LanNative.getLocalInfo();
      return res.ip || '127.0.0.1';
    } catch {
      return '127.0.0.1';
    }
  }

  public async createHostRoom(hostName: string): Promise<HostInfo> {
    await this.disconnect();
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
    this.callbacks.onStatusChange?.('hosting', `${info.ip}:${info.port}`);

    await this.connectWebSocket(`ws://127.0.0.1:${info.port}`, hostName, true);
    return info;
  }

  public async joinRoom(address: string, myName: string): Promise<void> {
    await this.disconnect();
    let clean = address.trim();
    if (!clean) throw new Error('请输入房主的局域网 IP 地址');
    if (!clean.startsWith('ws://') && !clean.startsWith('wss://')) {
      if (!clean.includes(':')) clean += ':8765';
      clean = `ws://${clean}`;
    }

    this.role = 'guest';
    this.callbacks.onStatusChange?.('connecting', clean);
    await this.connectWebSocket(clean, myName, false);
  }

  private connectWebSocket(url: string, myName: string, isHost: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(url);
      this.ws = ws;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {}
          reject(new Error('连接超时，请确认双方在同一 Wi-Fi 或同一手机热点下'));
        }
      }, 6500);

      ws.onopen = () => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          this.connected = true;
          this.send({ type: 'hello', clientId: this.clientId, name: myName, isHost });
          if (!isHost) {
            this.callbacks.onStatusChange?.('connected', url);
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
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error('连接房间失败，请检查房主 IP 与网络状态'));
        }
      };

      ws.onclose = () => {
        clearTimeout(timer);
        const wasConnected = this.connected;
        this.connected = false;
        if (this.ws === ws) this.ws = null;
        if (wasConnected) {
          this.callbacks.onStatusChange?.('disconnected', '连接已断开');
        }
      };
    });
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
    mode: 'cue' | 'freeroam' | 'idle' = active ? 'freeroam' : 'idle'
  ): void {
    const now = performance.now();
    if (!force && now - this.lastPoseSentAt < 65) return; // ~15Hz smooth floating 😃 updates
    this.lastPoseSentAt = now;
    this.send({
      type: 'spectator-pose',
      clientId: this.clientId,
      name,
      role,
      mode,
      x,
      y,
      z,
      yaw,
      pitch,
      active,
    });
  }

  public async disconnect(): Promise<void> {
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
    this.callbacks.onStatusChange?.('idle');
  }
}
