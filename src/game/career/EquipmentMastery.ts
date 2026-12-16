import { CUE_SKINS, CueSkin, FELT_THEMES, FeltTheme } from '../constants';
import { getShopItemsByCategory, SHOP_PRICE_MAP } from '../shop/ShopCatalog';
import type { LanRoomMember } from '../net/LanClient';

export type EquipmentKind = 'felt' | 'cue';
export interface Equipment {
  badge?:import('./Life').Badge;
  slayerFrame?: boolean;
  felt: FeltTheme;
  cue: CueSkin;
  feltMastery: number;
  cueMastery: number;
}
type Award<T> = { owner: string; id: T; mastery: number; score: number };
export interface EquipmentShowcase {
  localOnly?: boolean;
  felt: Award<FeltTheme>;
  cue: Award<CueSkin>;
}

const storageKey = 'pro3dbilliards_equipment_mastery_v1';
const maximumPrice = (kind: EquipmentKind) => Math.max(1, ...getShopItemsByCategory(kind).map(item => item.price));
const maxima = { felt: maximumPrice('felt'), cue: maximumPrice('cue') };
const clamp = (n: number) => Number.isFinite(n) ? Math.round(Math.max(0, Math.min(n, 100))) : 0;

export class EquipmentMastery {
  private saved: Record<string, number> = {};
  private sandbox: Record<string, number> | null = null;

  constructor() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || '{}');
      if (data && typeof data === 'object' && !Array.isArray(data)) this.saved = data;
    } catch { /* Storage may be unavailable. */ }
  }

  public setSandbox(enabled: boolean): void {
    this.sandbox = enabled ? { ...this.saved } : null;
  }

  public read(kind: EquipmentKind, skin: string): number {
    return clamp((this.sandbox ?? this.saved)[kind + ':' + skin]);
  }

  public profile(felt: FeltTheme, cue: CueSkin): Equipment {
    return { felt, cue, feltMastery: this.read('felt', felt), cueMastery: this.read('cue', cue) };
  }

  public adjust(kind: EquipmentKind, skin: string, value: number): void {
    if (this.sandbox) this.sandbox[kind + ':' + skin] = clamp(value);
  }

  public record(felt: FeltTheme, cue: CueSkin, potted: boolean): void {
    const target = this.sandbox ?? this.saved;
    const points = potted ? 2 : 1;
    target['felt:' + felt] = clamp(this.read('felt', felt) + points);
    target['cue:' + cue] = clamp(this.read('cue', cue) + points);
    if (!this.sandbox) {
      try { localStorage.setItem(storageKey, JSON.stringify(target)); } catch { /* Keep session progress. */ }
    }
  }
}

// Only the host ranks entries. Price always comes from the local catalog.
function best<K extends EquipmentKind>(members: LanRoomMember[], kind: K, rack: number): Award<Equipment[K]> | undefined {
  const defs = kind === 'felt' ? FELT_THEMES : CUE_SKINS;
  const candidates = members.flatMap(m => {
    const e = m.equipment;
    if (m.isAI || !e || !Object.prototype.hasOwnProperty.call(defs, e[kind])) return [];
    const id = e[kind];
    const level = clamp(kind === 'felt' ? e.feltMastery : e.cueMastery);
    const price = SHOP_PRICE_MAP[kind + ':' + id] ?? 0;
    const score = Math.round(level * 0.7 + 30 * price / maxima[kind]);
    const seat = m.role === 'player0' ? '选手 1' : m.role === 'player1' ? '选手 2'
      : '观战席 ' + (members.filter(x => x.role === 'spectator').indexOf(m) + 1);
    const owner = members.some(x => x !== m && x.name === m.name) ? seat + ' · ' + m.name : m.name;
    return [{ owner, id, mastery: level, score }];
  });
  if (!candidates.length) return undefined;
  candidates.sort((a, b) => b.score - a.score || b.mastery - a.mastery);
  const tied = candidates.filter(a => a.score === candidates[0].score && a.mastery === candidates[0].mastery);
  return tied[(rack - 1) % tied.length];
}

export function selectShowcase(members: LanRoomMember[], rack: number): EquipmentShowcase | undefined {
  const felt = best(members, 'felt', rack);
  const cue = best(members, 'cue', rack);
  return felt && cue ? { felt, cue } : undefined;
}

// Older hosts send start-match without the ranked items. Show a personal intro without claiming a win.
export function localShowcase(equipment: Equipment, owner: string): EquipmentShowcase {
  return {
    localOnly: true,
    felt: { owner, id: equipment.felt, mastery: equipment.feltMastery, score: 0 },
    cue: { owner, id: equipment.cue, mastery: equipment.cueMastery, score: 0 },
  };
}

export const INTRO = { cue: 2.95, dim: 5.5, black: 6.05, reveal: 6.28, end: 6.95 };
