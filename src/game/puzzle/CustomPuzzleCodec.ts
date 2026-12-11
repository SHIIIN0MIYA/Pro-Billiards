import { TABLE } from '../constants';
import { PuzzleBallPlacement, PuzzleLevel } from './PuzzleLevels';

export type CustomBallRole = 'cue' | 'target' | 'obstacle';

export interface CustomPuzzleBall {
  id: number; // 0 = cue ball, 1..15 = object balls
  x: number;
  z: number;
  role: CustomBallRole;
}

export interface CustomPuzzleRules {
  strictOrder: boolean;
  forbidObstacleContact: boolean;
  requireBankShot: boolean;
  requireCueRailFirst: boolean;
}

export interface CustomPuzzleDef {
  /** Local library unique ID (not encoded into share code) */
  uid: string;
  title: string;
  author: string;
  hint: string;
  maxShots: number;
  parShots: number;
  rules: CustomPuzzleRules;
  balls: CustomPuzzleBall[];
  verifiedClear?: boolean;
  createdAt: number;
  /** Optional local clear progress for this custom/imported puzzle */
  bestStars?: 1 | 2 | 3;
  bestShots?: number;
}

export interface DecodedPuzzleResult {
  ok: true;
  puzzle: CustomPuzzleDef;
  code: string;
}

export interface DecodePuzzleError {
  ok: false;
  error: string;
}

export const SHARE_CODE_PREFIX = 'PB1-';
const CUSTOM_LIBRARY_KEY = 'pro3dbilliards_custom_puzzles_v1';
const MAX_SAVED_CUSTOM_PUZZLES = 32;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function fnv1a16(bytes: Uint8Array): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 16) ^ (hash & 0xffff)) & 0xffff;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const bin = atob(normalized + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

interface CompactWirePayload {
  v: 1;
  t: string; // title
  a: string; // author
  m: number; // maxShots
  p: number; // parShots
  f: number; // rule bitmask + bit4 verified
  b: Array<[number, number, number, number]>; // [id, qx_mm, qz_mm, roleCode: 0=cue, 1=target, 2=obstacle]
  h?: string; // optional hint
}

function clampCoord(val: number, maxAbs: number): number {
  return Math.max(-maxAbs, Math.min(maxAbs, val));
}

export function validateCustomPuzzle(puzzle: CustomPuzzleDef): string | null {
  const R = TABLE.BALL_RADIUS;
  const maxX = TABLE.HALF_LENGTH - R - 0.004;
  const maxZ = TABLE.HALF_WIDTH - R - 0.004;

  const cue = puzzle.balls.find((b) => b.id === 0);
  if (!cue) return '台面上必须包含白球（母球）！';

  const targets = puzzle.balls.filter((b) => b.id !== 0 && b.role === 'target');
  if (targets.length === 0) return '至少需要放置 1 颗「🎯 目标球」才能生成残局！';

  if (puzzle.balls.length > 16) return '台面球数超出限制（最多 16 颗）。';

  const seenIds = new Set<number>();
  for (const b of puzzle.balls) {
    if (!Number.isInteger(b.id) || b.id < 0 || b.id > 15) {
      return `存在无效球号：${b.id}`;
    }
    if (seenIds.has(b.id)) return `存在重复球号：${b.id}`;
    seenIds.add(b.id);
    if (!Number.isFinite(b.x) || !Number.isFinite(b.z)) {
      return `球 ${b.id} 坐标无效`;
    }
    if (Math.abs(b.x) > maxX + 0.015 || Math.abs(b.z) > maxZ + 0.015) {
      return `球 ${b.id} 超出球台范围`;
    }
  }

  // Ensure no overlapping balls
  const minDist = R * 1.92;
  for (let i = 0; i < puzzle.balls.length; i++) {
    for (let j = i + 1; j < puzzle.balls.length; j++) {
      const a = puzzle.balls[i];
      const b = puzzle.balls[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) < minDist) {
        return `球 ${a.id} 与球 ${b.id} 距离过近重叠，请稍微拉开后再试！`;
      }
    }
  }

  if (!Number.isInteger(puzzle.maxShots) || puzzle.maxShots < 1 || puzzle.maxShots > 12) {
    return '限杆数须在 1–12 杆之间';
  }
  if (!Number.isInteger(puzzle.parShots) || puzzle.parShots < 1 || puzzle.parShots > puzzle.maxShots) {
    return '三星标准杆数须在 1 与限杆数之间';
  }
  return null;
}

/**
 * Encodes a CustomPuzzleDef into a compact, checksum-verified share code (`PB1-...`).
 */
export function encodeCustomPuzzleCode(puzzle: CustomPuzzleDef): string {
  const err = validateCustomPuzzle(puzzle);
  if (err) {
    throw new Error(err);
  }
  const R = TABLE.BALL_RADIUS;
  const maxX = TABLE.HALF_LENGTH - R - 0.008;
  const maxZ = TABLE.HALF_WIDTH - R - 0.008;

  let flags = 0;
  if (puzzle.rules.strictOrder) flags |= 1;
  if (puzzle.rules.forbidObstacleContact) flags |= 2;
  if (puzzle.rules.requireBankShot) flags |= 4;
  if (puzzle.rules.requireCueRailFirst) flags |= 8;
  if (puzzle.verifiedClear) flags |= 16;

  const wire: CompactWirePayload = {
    v: 1,
    t: (puzzle.title || '自创残局').trim().slice(0, 16) || '自创残局',
    a: (puzzle.author || '球手').trim().slice(0, 12) || '球手',
    m: Math.max(1, Math.min(12, Math.round(puzzle.maxShots))),
    p: Math.max(1, Math.min(puzzle.maxShots, Math.round(puzzle.parShots))),
    f: flags,
    b: puzzle.balls.map((b) => [
      b.id,
      Math.round(clampCoord(b.x, maxX) * 1000),
      Math.round(clampCoord(b.z, maxZ) * 1000),
      b.id === 0 ? 0 : b.role === 'obstacle' ? 2 : 1,
    ]),
  };
  const cleanHint = (puzzle.hint || '').trim().slice(0, 48);
  if (cleanHint) {
    wire.h = cleanHint;
  }

  const jsonBytes = encoder.encode(JSON.stringify(wire));
  const crc = fnv1a16(jsonBytes);
  const packed = new Uint8Array(jsonBytes.length + 2);
  packed[0] = (crc >> 8) & 0xff;
  packed[1] = crc & 0xff;
  packed.set(jsonBytes, 2);
  return `${SHARE_CODE_PREFIX}${bytesToBase64Url(packed)}`;
}

/**
 * Extracts a `PB1-...` code even when pasted inside a full WeChat / QQ chat message or URL!
 */
export function extractShareCodeFromText(raw: string): string | null {
  const cleaned = raw.trim();
  const match = cleaned.match(/PB1-[A-Za-z0-9_-]{12,}/);
  return match ? match[0] : null;
}

/**
 * Decodes and strictly validates a `PB1-...` share code (or chat snippet / URL containing one).
 */
export function decodeCustomPuzzleCode(rawInput: string): DecodedPuzzleResult | DecodePuzzleError {
  const code = extractShareCodeFromText(rawInput);
  if (!code) {
    return { ok: false, error: '未识别到有效分享码（应以 PB1- 开头，可直接粘贴整段分享文字）' };
  }
  try {
    const body = code.slice(SHARE_CODE_PREFIX.length);
    const packed = base64UrlToBytes(body);
    if (packed.length < 10) {
      return { ok: false, error: '分享码不完整或已损坏' };
    }
    const storedCrc = (packed[0] << 8) | packed[1];
    const jsonBytes = packed.subarray(2);
    const computedCrc = fnv1a16(jsonBytes);
    if (storedCrc !== computedCrc) {
      return { ok: false, error: '分享码校验未通过，请确认是否漏复制了末尾字符' };
    }

    const parsed = JSON.parse(decoder.decode(jsonBytes)) as Partial<CompactWirePayload>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.b)) {
      return { ok: false, error: '分享码版本不受支持或格式有误' };
    }

    const R = TABLE.BALL_RADIUS;
    const maxX = TABLE.HALF_LENGTH - R - 0.008;
    const maxZ = TABLE.HALF_WIDTH - R - 0.008;

    const balls: CustomPuzzleBall[] = [];
    for (const tuple of parsed.b) {
      if (!Array.isArray(tuple) || tuple.length < 4) continue;
      const [id, qx, qz, roleCode] = tuple;
      if (
        typeof id !== 'number' ||
        typeof qx !== 'number' ||
        typeof qz !== 'number' ||
        typeof roleCode !== 'number'
      ) {
        continue;
      }
      balls.push({
        id: Math.round(id),
        x: clampCoord(qx / 1000, maxX),
        z: clampCoord(qz / 1000, maxZ),
        role: id === 0 ? 'cue' : roleCode === 2 ? 'obstacle' : 'target',
      });
    }

    const flags = typeof parsed.f === 'number' ? parsed.f : 0;
    const maxShots = Math.max(1, Math.min(12, Math.round(Number(parsed.m) || 3)));
    const parShots = Math.max(1, Math.min(maxShots, Math.round(Number(parsed.p) || 1)));

    const def: CustomPuzzleDef = {
      uid: `cp_${computedCrc.toString(16)}_${Date.now().toString(36)}`,
      title: String(parsed.t || '好友分享残局').trim().slice(0, 16) || '好友分享残局',
      author: String(parsed.a || '神秘球手').trim().slice(0, 12) || '神秘球手',
      hint: String(parsed.h || '').trim().slice(0, 48),
      maxShots,
      parShots,
      rules: {
        strictOrder: Boolean(flags & 1),
        forbidObstacleContact: Boolean(flags & 2),
        requireBankShot: Boolean(flags & 4),
        requireCueRailFirst: Boolean(flags & 8),
      },
      balls,
      verifiedClear: Boolean(flags & 16),
      createdAt: Date.now(),
    };

    const validationErr = validateCustomPuzzle(def);
    if (validationErr) {
      return { ok: false, error: validationErr };
    }
    return { ok: true, puzzle: def, code };
  } catch {
    return { ok: false, error: '分享码解析失败，请确认内容完整无误' };
  }
}

/**
 * Formats a human-readable summary of active special rules on a custom puzzle.
 */
export function describeCustomPuzzleRules(puzzle: CustomPuzzleDef): string[] {
  const tags: string[] = [];
  if (puzzle.rules.strictOrder) tags.push('🔢 按号顺序进袋');
  if (puzzle.rules.forbidObstacleContact) tags.push('🚫 禁碰障碍球');
  if (puzzle.rules.requireBankShot) tags.push('↩️ 目标球须翻袋');
  if (puzzle.rules.requireCueRailFirst) tags.push('🧱 母球先碰库边');
  return tags;
}

/**
 * Converts a CustomPuzzleDef into a runtime PuzzleLevel consumed directly by PoolGame.
 */
export function customPuzzleToLevel(def: CustomPuzzleDef): PuzzleLevel {
  const targets = def.balls.filter((b) => b.id !== 0 && b.role === 'target');
  const obstacles = def.balls.filter((b) => b.id !== 0 && b.role === 'obstacle');
  const targetIds = def.rules.strictOrder
    ? [...targets].sort((a, b) => a.id - b.id).map((b) => b.id)
    : targets.map((b) => b.id);
  const obstacleIds = obstacles.map((b) => b.id);
  const ruleTags = describeCustomPuzzleRules(def);
  const ruleDesc = ruleTags.length > 0 ? ` · ${ruleTags.join(' / ')}` : '';
  const placements: PuzzleBallPlacement[] = def.balls.map((b) => ({
    id: b.id,
    x: b.x,
    z: b.z,
  }));

  return {
    id: -1,
    title: def.title,
    chapter: `自创残局 · 作者：${def.author}`,
    category: def.rules.requireBankShot
      ? 'bank'
      : def.rules.forbidObstacleContact
        ? 'masse'
        : targetIds.length >= 3
          ? 'runout'
          : 'basic',
    description: `作者「${def.author}」· 限 ${def.maxShots} 杆（${def.parShots} 杆满星）· 目标球 ${targetIds.join('、')}${ruleDesc}`,
    hint:
      def.hint ||
      `目标球：${targetIds.join('、')} 号${obstacleIds.length > 0 ? `；障碍球：${obstacleIds.join('、')} 号` : ''}${ruleDesc}。`,
    maxShots: def.maxShots,
    parShots: def.parShots,
    targetIds,
    obstacleIds: obstacleIds.length > 0 ? obstacleIds : undefined,
    strictOrder: def.rules.strictOrder || undefined,
    forbidObstacleContact: def.rules.forbidObstacleContact || undefined,
    requireBankShot: def.rules.requireBankShot || undefined,
    requireCueRailFirst: def.rules.requireCueRailFirst || undefined,
    balls: placements,
    demoShot: { aimAngle: 0, power: 0.5, spinX: 0, spinY: 0, elevationDeg: 5 },
  };
}

// ==================== BUILT-IN STARTER TEMPLATES FOR QUICK CREATION ====================

export interface CustomPuzzleTemplate {
  key: string;
  icon: string;
  label: string;
  build: (author: string) => CustomPuzzleDef;
}

export const CUSTOM_PUZZLE_TEMPLATES: CustomPuzzleTemplate[] = [
  {
    key: 'classic_8',
    icon: '🎱',
    label: '经典黑八绝杀',
    build: (author) => ({
      uid: `cp_${Date.now().toString(36)}`,
      title: '经典黑八绝杀',
      author,
      hint: '中低杆控制白球停位，一杆将黑 8 稳稳送入右上角袋！',
      maxShots: 2,
      parShots: 1,
      rules: {
        strictOrder: false,
        forbidObstacleContact: false,
        requireBankShot: false,
        requireCueRailFirst: false,
      },
      balls: [
        { id: 0, x: -0.25, z: 0.12, role: 'cue' },
        { id: 8, x: 0.68, z: -0.32, role: 'target' },
      ],
      createdAt: Date.now(),
    }),
  },
  {
    key: 'curve_guard',
    icon: '🌀',
    label: '弧线绕障模板',
    build: (author) => ({
      uid: `cp_${Date.now().toString(36)}`,
      title: '红墙弧线绝杀',
      author,
      hint: '抬高扎杆角加侧旋绕过 3 号障碍球，或尝试跳球越障！',
      maxShots: 2,
      parShots: 1,
      rules: {
        strictOrder: false,
        forbidObstacleContact: true,
        requireBankShot: false,
        requireCueRailFirst: false,
      },
      balls: [
        { id: 0, x: -0.52, z: 0.0, role: 'cue' },
        { id: 3, x: 0.05, z: 0.0, role: 'obstacle' },
        { id: 8, x: 0.82, z: -0.26, role: 'target' },
      ],
      createdAt: Date.now(),
    }),
  },
  {
    key: 'three_runout',
    icon: '🔥',
    label: '三球清台模板',
    build: (author) => ({
      uid: `cp_${Date.now().toString(36)}`,
      title: '三球连续走位',
      author,
      hint: '按 1 ➔ 2 ➔ 8 顺序连续清台，精准控力做好下一杆角度！',
      maxShots: 4,
      parShots: 3,
      rules: {
        strictOrder: true,
        forbidObstacleContact: false,
        requireBankShot: false,
        requireCueRailFirst: false,
      },
      balls: [
        { id: 0, x: -0.68, z: 0.14, role: 'cue' },
        { id: 1, x: -0.08, z: -0.28, role: 'target' },
        { id: 2, x: 0.48, z: 0.28, role: 'target' },
        { id: 8, x: 0.92, z: -0.36, role: 'target' },
      ],
      createdAt: Date.now(),
    }),
  },
];

// ==================== LOCAL CUSTOM PUZZLE WORKSHOP LIBRARY ====================

export function loadCustomPuzzles(): CustomPuzzleDef[] {
  try {
    const raw = localStorage.getItem(CUSTOM_LIBRARY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (item): item is CustomPuzzleDef =>
        Boolean(item && typeof item.uid === 'string' && Array.isArray(item.balls))
    );
  } catch {
    return [];
  }
}

export function saveCustomPuzzle(def: CustomPuzzleDef): CustomPuzzleDef[] {
  const list = loadCustomPuzzles();
  const idx = list.findIndex((x) => x.uid === def.uid);
  const copy: CustomPuzzleDef = {
    ...def,
    rules: { ...def.rules },
    balls: def.balls.map((b) => ({ ...b })),
  };
  if (idx >= 0) {
    list[idx] = copy;
  } else {
    list.unshift(copy);
  }
  const trimmed = list.slice(0, MAX_SAVED_CUSTOM_PUZZLES);
  try {
    localStorage.setItem(CUSTOM_LIBRARY_KEY, JSON.stringify(trimmed));
  } catch {}
  return trimmed;
}

export function deleteCustomPuzzle(uid: string): CustomPuzzleDef[] {
  const filtered = loadCustomPuzzles().filter((x) => x.uid !== uid);
  try {
    localStorage.setItem(CUSTOM_LIBRARY_KEY, JSON.stringify(filtered));
  } catch {}
  return filtered;
}

export function recordCustomPuzzleClear(
  uid: string,
  stars: 1 | 2 | 3,
  shots: number
): CustomPuzzleDef[] {
  const list = loadCustomPuzzles();
  const entry = list.find((x) => x.uid === uid);
  if (entry) {
    entry.verifiedClear = true;
    if (!entry.bestStars || stars > entry.bestStars || (stars === entry.bestStars && shots < (entry.bestShots ?? 99))) {
      entry.bestStars = stars;
      entry.bestShots = shots;
    }
    try {
      localStorage.setItem(CUSTOM_LIBRARY_KEY, JSON.stringify(list));
    } catch {}
  }
  return list;
}

export function buildShareMessage(puzzle: CustomPuzzleDef, code: string): string {
  const rules = describeCustomPuzzleRules(puzzle);
  const ruleLine = rules.length > 0 ? ` | ${rules.join(' · ')}` : '';
  const verifiedTag = puzzle.verifiedClear ? ' ✅作者实测可解' : '';
  return `🎱 来挑战我设计的 Pro Billiards 台球残局《${puzzle.title}》（限${puzzle.maxShots}杆${ruleLine}${verifiedTag}）！复制整段话进游戏「残局闯关 → 导入分享码」即可开打：\n${code}`;
}
