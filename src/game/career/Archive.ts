import type { WalletSummary } from '../wallet/SecureWallet';
export const lifeKey = 'pro3dbilliards_life_18';
export const careerKey = 'pro3dbilliards_career_v1';
const fields = [
  careerKey,
  lifeKey,
  ...[
    'nickname',
    'avatar_emoji',
    'avatar_halo',
    'equipment_mastery_v1',
    'puzzle_progress_v1',
    'felt_theme',
    'cue_skin',
    'arena_theme',
    'danmaku_skin_v1',
    'referee_style',
  ].map((k) => 'pro3dbilliards_' + k),
];
type Values = Record<string, string | null>;
const journal = 'pb18.recovery',
  identity = 'pb18.person';
const pick = () => Object.fromEntries(fields.map((k) => [k, localStorage.getItem(k)])) as Values;
function apply(v: Values) {
  for (const k of fields)
    if (k in v) {
      if (v[k] === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v[k]!);
    }
}
export function checkProfile(d: any) {
  const stats = (a: any) => Array.isArray(a) && a.length === 28 && a.every(Number.isFinite);
  const validPeriod = (c: any) => typeof c?.key === 'string' && !!c.metrics && Array.isArray(c.taken);
  const record = (r: any) =>
    r && Array.isArray(r.recent) && Number.isFinite(r.played) && Number.isFinite(r.won);
  if (
    d?.v !== 1 ||
    !Number.isFinite(d.xp) ||
    d.xp < 0 ||
    !validPeriod(d.day) ||
    !validPeriod(d.week) ||
    !Array.isArray(d.seen) ||
    !Array.isArray(d.milestones) ||
    !d.inherit ||
    !Array.isArray(d.recent) ||
    !d.recent.every(stats) ||
    !stats(d.aggregate) ||
    !stats(d.partial) ||
    !d.rivals ||
    !Object.values(d.rivals).every(
      (v: any) => record(v?.total) && v.rules && Object.values(v.rules).every(record),
    )
  )
    throw Error('生涯数据异常');
}
export function rollback() {
  const previous = localStorage.getItem(journal);
  if (previous) {
    let v: Values;
    try {
      v = JSON.parse(previous);
      if (
        !v ||
        typeof v !== 'object' ||
        !fields.every((k) => !(k in v) || v[k] === null || typeof v[k] === 'string')
      )
        return;
    } catch {
      return;
    }
    apply(v);
    localStorage.removeItem(journal);
  }
}
export function install(v: Values) {
  rollback();
  localStorage.setItem(journal, JSON.stringify(pick()));
  try {
    apply(v);
    localStorage.removeItem(journal);
  } catch (err) {
    rollback();
    throw err;
  }
}
export function person() {
  let id = localStorage.getItem(identity);
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (a) => a.toString(16).padStart(8, '0')).join(
      '',
    );
    localStorage.setItem(identity, id);
  }
  return id;
}
let old: Values = {};
if (typeof window !== 'undefined') {
  rollback();
  old = pick();
}
export const prior = old;
export const slots = {
  upgrade: '升级前存档',
  auto: '最近自动备份',
  previous: '上次有效备份',
  manual: '手动备份',
};
export type Slot = keyof typeof slots;
export type Archive = {
  version: 1;
  build: string;
  id: string;
  time: number;
  values: Values;
  balance: number;
  owned: number;
  extreme: number;
};
let dbPromise: Promise<IDBDatabase>;
function database() {
  return (dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('pb-career-archives', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
async function stored<T>(k: string, value?: T): Promise<T | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', value === undefined ? 'readonly' : 'readwrite'),
      store = tx.objectStore('files');
    const req = value === undefined ? store.get(k) : store.put(value, k);
    tx.oncomplete = () => resolve(value === undefined ? req.result : value);
    tx.onabort = () => reject(tx.error);
  });
}
let key: Promise<CryptoKey>;
async function createKey() {
  let value = await stored<CryptoKey>('localKey');
  if (!value) {
    value = await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    await stored('localKey', value);
  }
  return value;
}
const bytes = (s: string) => new TextEncoder().encode(s);
async function seal(a: Archive) {
  const payload = JSON.stringify(a);
  const sig = await crypto.subtle.sign('HMAC', await (key ??= createKey()), bytes(payload));
  return JSON.stringify({ payload, sig: Array.from(new Uint8Array(sig)) });
}
export async function inspect(raw: string): Promise<Archive> {
  if (raw.length > 5000000) throw Error('备份过大');
  const { payload, sig } = JSON.parse(raw);
  if (
    typeof payload !== 'string' ||
    !Array.isArray(sig) ||
    sig.length !== 32 ||
    !(await crypto.subtle.verify('HMAC', await (key ??= createKey()), new Uint8Array(sig), bytes(payload)))
  )
    throw Error('文件损坏或不是本机备份');
  const a: Archive = JSON.parse(payload);
  if (
    a.version !== 1 ||
    a.id !== person() ||
    !a.values ||
    fields.some((k) => !(k in a.values) || !(a.values[k] === null || typeof a.values[k] === 'string'))
  )
    throw Error('备份不兼容');
  for (const k of [careerKey, lifeKey, fields[5], fields[6]])
    if (a.values[k]) {
      const val = JSON.parse(a.values[k]!);
      if (k === lifeKey) checkProfile(val);
      if (!val || typeof val !== 'object' || Array.isArray(val)) throw Error('资料格式异常');
    }
  return a;
}
export const readSlot = (slot: Slot) => stored<string>(slot);
let tail = Promise.resolve();
export function backup(slot: 'upgrade' | 'auto' | 'manual', w: WalletSummary) {
  const values = slot === 'upgrade' ? old : pick();
  if (w.testMode || !w.ok) return Promise.reject(Error('正式钱包未就绪'));
  const a: Archive = {
    version: 1,
    build: slot === 'upgrade' ? '升级前' : '1.9.0',
    id: person(),
    time: Date.now(),
    values,
    balance: w.balance,
    owned: w.ownedSkins.length,
    extreme: w.extremeWins ?? 0,
  };
  const op = tail.then(async () => {
    if (
      slot === 'upgrade' &&
      (!!values[lifeKey] || !Object.values(values).some(Boolean) || (await readSlot(slot)))
    )
      return;
    const next = await seal(a);
    await inspect(next);
    if (slot === 'auto') {
      const last = await readSlot(slot);
      if (last && (await inspect(last).catch(() => null))) await stored('previous', last);
    }
    await stored(slot, next);
  });
  tail = op.catch(() => {});
  return op;
}
export async function restore(raw: string) {
  await tail;
  const a = await inspect(raw);
  // Wallet, identity and latest collection fences live outside the replayable snapshot.
  install(a.values);
}
export function describe(a: Archive) {
  const s = JSON.parse(a.values[careerKey] || '{}'),
    profile = JSON.parse(a.values[lifeKey] || '{}');
  const gear = JSON.parse(a.values['pro3dbilliards_equipment_mastery_v1'] || '{}');
  return {
    xp: profile.xp,
    ach: s.unlockedAchievements?.length || 0,
    mastery: Object.keys(gear).length,
    nick: a.values.pro3dbilliards_nickname || '球手',
  };
}
