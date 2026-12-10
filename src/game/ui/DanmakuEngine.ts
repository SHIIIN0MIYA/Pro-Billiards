/**
 * Right-to-left Sliding Danmaku (Bullet-Chat) Engine with Extensible Skin Registry!
 * - Renders sleek, low-occlusion translucent pills across 4 non-overlapping upper lanes (top 11%–31%)
 * - Never blocks pointer events (`pointer-events: none`) or center aiming sightlines
 * - Clean plugin-style Skin Interface (`DanmakuSkinDef`, `registerDanmakuSkin`) reserved for future custom/unlockable skins
 */

import { SecureWallet } from '../wallet/SecureWallet';

export type BuiltinDanmakuSkinId =
  | 'classic-glass'
  | 'neon-cyber'
  | 'champion-gold'
  | 'ink-scroll'
  | 'sakura-petal'
  | 'thunder-bolt'
  | 'phoenix-flame'
  | 'aurora-prism';

export type DanmakuSkinId = BuiltinDanmakuSkinId | (string & {});

export interface DanmakuSkinDef {
  id: DanmakuSkinId;
  name: string;
  badge: string;
  desc: string;
  /** CSS class suffix applied as `danmaku-skin-${className}` */
  className: string;
  /** If set, requires owning this encrypted Shop item ID */
  shopItemId?: string;
  /** Optional inline CSS overrides for dynamically registered third-party/event skins */
  customStyle?: {
    background?: string;
    borderColor?: string;
    textColor?: string;
    senderColor?: string;
    boxShadow?: string;
    prefixIcon?: string;
  };
}

export interface DanmakuPayload {
  text: string;
  senderName?: string;
  senderRole?: 'p0' | 'p1' | 'spectator' | 'system';
  skinId?: DanmakuSkinId;
}

const STORAGE_KEY = 'pro3dbilliards_danmaku_skin_v1';

const skinRegistry = new Map<string, DanmakuSkinDef>([
  [
    'classic-glass',
    {
      id: 'classic-glass',
      name: '半透轻纱',
      badge: '💬',
      desc: '经典极简毛玻璃，最不遮挡球台视线',
      className: 'classic-glass',
    },
  ],
  [
    'neon-cyber',
    {
      id: 'neon-cyber',
      name: '霓虹电音',
      badge: '⚡',
      desc: '赛博青紫微光描边，夜场氛围拉满',
      className: 'neon-cyber',
    },
  ],
  [
    'champion-gold',
    {
      id: 'champion-gold',
      name: '冠军金绶',
      badge: '👑',
      desc: '锦标赛鎏金质感，尊享金冠前缀',
      className: 'champion-gold',
    },
  ],
  [
    'ink-scroll',
    {
      id: 'ink-scroll',
      name: '水墨云笺',
      badge: '🖋️',
      desc: '素雅古风青墨半透明卷轴气泡',
      className: 'ink-scroll',
    },
  ],
  [
    'sakura-petal',
    {
      id: 'sakura-petal',
      name: '落樱绯语',
      badge: '🌸',
      desc: '绯樱渐变半透玻璃弹幕，柔和粉金镶边',
      className: 'sakura-petal',
      shopItemId: 'danmaku:sakura-petal',
    },
  ],
  [
    'thunder-bolt',
    {
      id: 'thunder-bolt',
      name: '雷霆电弧',
      badge: '⚡',
      desc: '深靛脉冲电流描边与冰蓝闪电前缀',
      className: 'thunder-bolt',
      shopItemId: 'danmaku:thunder-bolt',
    },
  ],
  [
    'phoenix-flame',
    {
      id: 'phoenix-flame',
      name: '炽焰流星',
      badge: '🔥',
      desc: '炽红熔金流火拖尾渐变，流星般划过球馆',
      className: 'phoenix-flame',
      shopItemId: 'danmaku:phoenix-flame',
    },
  ],
  [
    'aurora-prism',
    {
      id: 'aurora-prism',
      name: '极光幻彩',
      badge: '🌈',
      desc: '流动极光渐变边框与棱镜透亮尊享胶囊',
      className: 'aurora-prism',
      shopItemId: 'danmaku:aurora-prism',
    },
  ],
]);

let activeSkinId: DanmakuSkinId = 'classic-glass';
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && skinRegistry.has(saved)) {
    activeSkinId = saved;
  }
} catch {}

/**
 * Reserved extensible Skin API: register new event/achievement/shop danmaku skins at runtime!
 */
export function registerDanmakuSkin(skin: DanmakuSkinDef): void {
  skinRegistry.set(skin.id, skin);
}

export function listDanmakuSkins(): DanmakuSkinDef[] {
  return Array.from(skinRegistry.values());
}

export function getDanmakuSkin(id?: string): DanmakuSkinDef {
  if (id && skinRegistry.has(id)) {
    return skinRegistry.get(id)!;
  }
  return skinRegistry.get(activeSkinId) ?? skinRegistry.get('classic-glass')!;
}

export function getActiveDanmakuSkinId(): DanmakuSkinId {
  return activeSkinId;
}

export function setActiveDanmakuSkin(id: DanmakuSkinId, persist = true): DanmakuSkinDef {
  if (skinRegistry.has(id)) {
    activeSkinId = id;
    if (persist && !SecureWallet.isTestMode()) {
      try {
        localStorage.setItem(STORAGE_KEY, id);
      } catch {}
    }
  }
  return getDanmakuSkin(activeSkinId);
}

export class DanmakuEngine {
  private container: HTMLElement;
  private readonly laneCount = 4;
  private laneFreeAt: number[] = [0, 0, 0, 0];
  private maxConcurrent = 16;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  public fire(payload: DanmakuPayload): void {
    const cleanText = payload.text.trim();
    if (!cleanText) return;

    // Cap live DOM nodes so busy rooms never clutter the viewport
    while (this.container.childElementCount >= this.maxConcurrent && this.container.firstElementChild) {
      this.container.firstElementChild.remove();
    }

    const now = performance.now();
    // Pick the earliest free lane to prevent overlapping bullet messages
    let chosenLane = 0;
    let bestFreeTime = Infinity;
    for (let i = 0; i < this.laneCount; i++) {
      if (this.laneFreeAt[i] <= now) {
        chosenLane = i;
        break;
      }
      if (this.laneFreeAt[i] < bestFreeTime) {
        bestFreeTime = this.laneFreeAt[i];
        chosenLane = i;
      }
    }

    const skin = getDanmakuSkin(payload.skinId);
    const el = document.createElement('div');
    el.className = `danmaku-item danmaku-skin-${skin.className}`;
    if (payload.senderRole) {
      el.dataset.role = payload.senderRole;
    }

    // Apply custom inline style overrides if registered via external skin API
    if (skin.customStyle) {
      if (skin.customStyle.background) el.style.background = skin.customStyle.background;
      if (skin.customStyle.borderColor) el.style.borderColor = skin.customStyle.borderColor;
      if (skin.customStyle.textColor) el.style.color = skin.customStyle.textColor;
      if (skin.customStyle.boxShadow) el.style.boxShadow = skin.customStyle.boxShadow;
    }

    const prefixMap: Record<string, string> = {
      'champion-gold': '👑 ',
      'sakura-petal': '🌸 ',
      'thunder-bolt': '⚡ ',
      'phoenix-flame': '🔥 ',
      'aurora-prism': '✨ ',
    };
    const prefix = skin.customStyle?.prefixIcon ?? prefixMap[skin.id] ?? '';
    if (payload.senderName) {
      const nameSpan = document.createElement('span');
      nameSpan.className = 'danmaku-sender';
      if (skin.customStyle?.senderColor) {
        nameSpan.style.color = skin.customStyle.senderColor;
      }
      nameSpan.textContent = `${prefix}${payload.senderName}`;
      el.appendChild(nameSpan);
    }

    const msgSpan = document.createElement('span');
    msgSpan.className = 'danmaku-text';
    msgSpan.textContent = payload.senderName ? cleanText : `${prefix}${cleanText}`;
    el.appendChild(msgSpan);

    // Position in slim top-band lanes (4 tracks stacked with comfortable gap, zero table center occlusion)
    const laneTopPct = chosenLane * 24 + 4;
    el.style.top = `${laneTopPct}%`;

    // Slightly vary travel duration by length so longer comments remain easy to read (7.2s–9.4s)
    const charLen = cleanText.length + (payload.senderName?.length ?? 0);
    const durationSec = Math.max(7.2, Math.min(9.6, 7.0 + charLen * 0.08 + Math.random() * 0.55));
    el.style.setProperty('--danmaku-dur', `${durationSec.toFixed(2)}s`);

    // Reserve this lane briefly (~2.0–2.8s) until the pill clears the right entrance edge
    this.laneFreeAt[chosenLane] = now + Math.max(1900, Math.min(3100, 1450 + charLen * 65));

    const cleanup = () => {
      el.remove();
    };
    el.addEventListener('animationend', cleanup, { once: true });
    // Safety fallback timer in case tab was backgrounded
    window.setTimeout(cleanup, Math.ceil((durationSec + 0.8) * 1000));

    this.container.appendChild(el);
  }

  public clear(): void {
    this.container.innerHTML = '';
    this.laneFreeAt.fill(0);
  }
}
