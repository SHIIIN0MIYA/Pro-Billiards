import { Capacitor, registerPlugin } from '@capacitor/core';
import { MatchFormat } from '../constants';
import { AI_LABELS, AIDifficulty } from '../rules/EightBallRules';
import { getShopItemById, SHOP_CATALOG, SHOP_PRICE_MAP } from '../shop/ShopCatalog';

// Only the two competitors matter. Freeze this flag at lock time, before any seat rotation.
export function betReturn(amount: number, gross: number, aiOnly: boolean): number {
  const cap = aiOnly ? amount + 1 : Math.min(amount * 5, 2500);
  return Math.max(amount, Math.min(Math.round(gross), cap));
}

function betReceipt(amount: number, paid: number, aiOnly: boolean): string {
  return aiOnly ? `全 AI 竞猜 · 返还本金 ${amount} 币 · 税后净赚 ${paid - amount} 币`
    : `观战竞猜猜中！派彩 +${paid} 币`;
}

export const TEST_MODE_INFINITE_COINS = 9_999_999;

export interface WalletLedgerItem {
  seq: number;
  reason: string;
  delta: number;
  balanceAfter: number;
  note: string;
  ts: number;
}

export interface WalletSummary {
  ok: boolean;
  delta: number;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  dailyStreak: number;
  lastDailyClearDate: string;
  tamperDetected: boolean;
  storageBackend: 'android-keystore-aes256gcm' | 'webcrypto-indexeddb-hmac' | 'memory-fallback';
  claimedPuzzleStars: Record<string, number>;
  claimedDailyStars: Record<string, number>;
  extremeWins?: number;
  ownedSkins: string[];
  recentLedger: WalletLedgerItem[];
  /** Pure RAM-only QA/Creator sandbox flag (never persisted; exit restores exact real vault) */
  testMode?: boolean;
  message?: string;
}

interface SecureWalletNativePlugin {
  claimParty(opts:{id:string;tier:string;format:number}):Promise<WalletSummary>;
  claimCareerReward(opts: {slot:string; period:string}):Promise<WalletSummary>;
  getSummary(): Promise<WalletSummary>;
  claimPuzzleReward(opts: { levelId: number; stars: number }): Promise<WalletSummary>;
  claimAiWinReward(opts: {
    difficulty: AIDifficulty;
    matchFormat: MatchFormat;
    matchId: string;
  }): Promise<WalletSummary>;
  claimPvpWinReward(opts: {
    mode: 'lan' | 'pvp';
    matchFormat: MatchFormat;
    matchId: string;
    dateKey: string;
  }): Promise<WalletSummary>;
  claimDailyReward(opts: { dateKey: string; stars: number }): Promise<WalletSummary>;
  lockBet(opts: { matchId: string; amount: number; pick: 0 | 1; aiOnly: boolean }): Promise<WalletSummary>;
  settleBet(opts: { matchId: string; won: boolean; payout: number }): Promise<WalletSummary>;
  purchaseShopItem(opts: { itemId: string }): Promise<WalletSummary>;
}

const NativeWallet = registerPlugin<SecureWalletNativePlugin>('SecureWallet');

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPuzzleMaxCoinReward(levelId: number): number {
  if (levelId <= 3) return 30;
  if (levelId <= 6) return 50;
  if (levelId <= 9) return 70;
  if (levelId <= 12) return 90;
  return 120;
}

export function computePuzzleCoinTier(levelId: number, stars: number): number {
  if (stars <= 0) return 0;
  const maxCoins = getPuzzleMaxCoinReward(levelId);
  // Non-linear reward curve: 1★ = 20% (lowest), 2★ = 50% (medium), 3★ = 100% (highest)
  if (stars === 1) return Math.round(maxCoins * 0.20);
  if (stars === 2) return Math.round(maxCoins * 0.50);
  return maxCoins;
}

export function getAiWinCoinReward(difficulty: AIDifficulty, matchFormat: MatchFormat = 1): number {
  const base = { easy: 20, normal: 45, pro: 85, grandmaster: 180, extreme: 500 }[difficulty];
  const mult = matchFormat === 5 ? 2.0 : matchFormat === 3 ? 1.5 : 1.0;
  return Math.round(base * mult);
}

export function getPvpWinCoinReward(mode: 'lan' | 'pvp', matchFormat: MatchFormat = 1): number {
  const base = mode === 'lan' ? 80 : 30;
  const mult = matchFormat === 5 ? 2.0 : matchFormat === 3 ? 1.5 : 1.0;
  return Math.round(base * mult);
}

// ==================== WEB CRYPTO + INDEXEDDB TAMPER-RESISTANT VAULT ====================

interface InternalLedgerEntry extends WalletLedgerItem {
  refId: string;
  hash: string;
}

interface InternalVaultState {
  careerClaims?:Record<string,string>;
  version: 1;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  seq: number;
  chainHash: string;
  lastTs: number;
  maxSeenDate: string;
  dailyStreak: number;
  lastDailyClearDate: string;
  claimedPuzzleStars: Record<string, number>;
  claimedDailyStars: Record<string, number>;
  extremeWins?: number;
  ownedSkins?: string[];
  localPvpDailyCount: Record<string, number>;
  pendingBets: Record<string, { amount: number; pick: 0 | 1; aiOnly?: boolean; ts: number }>;
  processedIds: string[];
  ledger: InternalLedgerEntry[];
  mac: string;
}

const IDB_NAME = 'pb_secure_vault_v1';
const IDB_KEY_STORE = 'keys';
const IDB_DATA_STORE = 'vault';
const MAX_PROCESSED_IDS = 400;
const MAX_LEDGER_ENTRIES = 60;
const MAX_LOCAL_PVP_REWARDS_PER_DAY = 5;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeUtf8Base64(str: string): string {
  const bytes = encoder.encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function decodeUtf8Base64(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return decoder.decode(bytes);
}

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
    return toHex(digest);
  }
  // Deterministic fallback hash only if subtle crypto is unavailable (non-HTTPS LAN IP preview)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
}

function getBrowserBindingSalt(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'node';
  const lang = typeof navigator !== 'undefined' ? navigator.language : 'zh';
  const origin = typeof location !== 'undefined' ? location.origin : 'local';
  return `PB_VAULT_BIND_V1:${origin}:${lang}:${ua.slice(0, 64)}`;
}

function isNextCalendarDay(prev: string, curr: string): boolean {
  const p = new Date(`${prev}T00:00:00Z`).getTime();
  const c = new Date(`${curr}T00:00:00Z`).getTime();
  if (!Number.isFinite(p) || !Number.isFinite(c)) return false;
  return Math.round((c - p) / 86400000) === 1;
}

function isValidDateKey(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function canonicalRecord(obj: Record<string, unknown>): string {
  const keys = Object.keys(obj).sort();
  return (
    '{' +
    keys
      .map((k) => {
        const v = obj[k];
        const val =
          v && typeof v === 'object' && !Array.isArray(v)
            ? canonicalRecord(v as Record<string, unknown>)
            : JSON.stringify(v);
        return `${JSON.stringify(k)}:${val}`;
      })
      .join(',') +
    '}'
  );
}

class WebSecureVault {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private hmacKey: CryptoKey | null = null;
  private memState: InternalVaultState | null = null;
  private tamperDetected = false;
  private opQueue: Promise<unknown> = Promise.resolve();
  private backend: WalletSummary['storageBackend'] = 'webcrypto-indexeddb-hmac';

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.opQueue.then(fn, fn);
    this.opQueue = next.catch(() => {});
    return next;
  }

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_KEY_STORE)) {
          db.createObjectStore(IDB_KEY_STORE);
        }
        if (!db.objectStoreNames.contains(IDB_DATA_STORE)) {
          db.createObjectStore(IDB_DATA_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IDB open failed'));
    });
    return this.dbPromise;
  }

  private idbGet<T>(store: string, key: string): Promise<T | undefined> {
    return this.openDb().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(store, 'readonly');
          const req = tx.objectStore(store).get(key);
          req.onsuccess = () => resolve(req.result as T | undefined);
          req.onerror = () => reject(req.error);
        })
    );
  }

  private idbPut(store: string, key: string, value: unknown): Promise<void> {
    return this.openDb().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).put(value, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        })
    );
  }

  private async getOrCreateHmacKey(): Promise<CryptoKey | null> {
    if (this.hmacKey) return this.hmacKey;
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      this.backend = 'memory-fallback';
      return null;
    }
    try {
      const existing = await this.idbGet<CryptoKey>(IDB_KEY_STORE, 'hmac_v1');
      if (existing) {
        this.hmacKey = existing;
        return existing;
      }
      // Non-extractable key! Raw secret bytes can NEVER be inspected via JS or DevTools.
      const generated = await crypto.subtle.generateKey(
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign', 'verify']
      );
      await this.idbPut(IDB_KEY_STORE, 'hmac_v1', generated);
      this.hmacKey = generated;
      return generated;
    } catch {
      this.backend = 'memory-fallback';
      return null;
    }
  }

  private canonicalPayload(st: InternalVaultState): string {
    return [
      st.version,
      st.balance,
      st.totalEarned,
      st.totalSpent,
      st.seq,
      st.chainHash,
      st.maxSeenDate,
      st.dailyStreak,
      st.lastDailyClearDate,
      canonicalRecord(st.claimedPuzzleStars),
      canonicalRecord(st.claimedDailyStars),
      canonicalRecord(st.localPvpDailyCount),
      canonicalRecord(st.pendingBets),
      getBrowserBindingSalt(),
      // Omit the new suffix until the first win to preserve v1 wallet signatures.
      ...(st.careerClaims ? ['career='+canonicalRecord(st.careerClaims)] : []),
      ...(st.extremeWins ? ['extremeWins=' + st.extremeWins] : []),
    ].join('|');
  }

  private async signState(st: InternalVaultState): Promise<string> {
    const payload = this.canonicalPayload(st);
    const key = await this.getOrCreateHmacKey();
    if (key && typeof crypto !== 'undefined' && crypto.subtle) {
      const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
      return toHex(sig);
    }
    return sha256Hex(`FALLBACK_MAC:${payload}`);
  }

  private async verifyState(st: InternalVaultState): Promise<boolean> {
    if (!st || st.version !== 1) return false;
    if (
      !Number.isInteger(st.balance) ||
      !Number.isInteger(st.totalEarned) ||
      !Number.isInteger(st.totalSpent) ||
      st.balance < 0 ||
      st.totalEarned < 0 ||
      st.totalSpent < 0 ||
      st.balance !== st.totalEarned - st.totalSpent
    ) {
      return false;
    }
    const expectedMac = await this.signState(st);
    if (!constantTimeEqual(st.mac || '', expectedMac)) {
      return false;
    }
    if (st.ledger.length > 0) {
      const last = st.ledger[st.ledger.length - 1];
      if (last.seq !== st.seq || last.balanceAfter !== st.balance || last.hash !== st.chainHash) {
        return false;
      }
    }
    return true;
  }

  private async createGenesis(): Promise<InternalVaultState> {
    const st: InternalVaultState = {
      version: 1,
      balance: 0,
      totalEarned: 0,
      totalSpent: 0,
      seq: 0,
      chainHash: await sha256Hex(`PRO_BILLIARDS_GENESIS_V1:${getBrowserBindingSalt()}`),
      lastTs: Date.now(),
      maxSeenDate: '',
      dailyStreak: 0,
      lastDailyClearDate: '',
      claimedPuzzleStars: {},
      claimedDailyStars: {},
      ownedSkins: [],
      localPvpDailyCount: {},
      pendingBets: {},
      processedIds: [],
      ledger: [],
      mac: '',
    };
    st.mac = await this.signState(st);
    return st;
  }

  private async loadOrCreate(): Promise<InternalVaultState> {
    if (this.memState) {
      // Cross-check against persisted vault on every read to catch external IndexedDB edits live!
      try {
        const persisted = await this.idbGet<string>(IDB_DATA_STORE, 'primary');
        if (persisted) {
          const parsed = JSON.parse(decodeUtf8Base64(persisted)) as InternalVaultState;
          if (!(await this.verifyState(parsed))) {
            this.tamperDetected = true;
            await this.persist(this.memState);
          }
        }
      } catch {
        // Ignore IDB transient issues
      }
      return this.memState;
    }

    if(typeof indexedDB==='undefined'){
      this.backend='memory-fallback'
      return this.memState=await this.createGenesis()
    }
    const encoded=await this.idbGet<string>(IDB_DATA_STORE,'primary')
    const backup=await this.idbGet<string>(IDB_DATA_STORE,'backup')
    for(const raw of [encoded,backup]){
      if(raw===undefined)continue
      try{
        const st=JSON.parse(decodeUtf8Base64(raw)) as InternalVaultState
        if(await this.verifyState(st)){
          if(raw!==encoded){
            this.tamperDetected=true
            await this.idbPut(IDB_DATA_STORE,'primary',raw)
          }
          return this.memState=st
        }
      }catch{}
    }
    if(encoded!==undefined||backup!==undefined)throw Error('钱包校验失败，已保留原始文件')
    const fresh=await this.createGenesis()
    await this.persist(fresh)
    return fresh
  }

  private async persist(st: InternalVaultState): Promise<void> {
    st.mac = await this.signState(st);
    if(typeof indexedDB==='undefined'){this.memState=st;return}
    try {
      const prev = await this.idbGet<string>(IDB_DATA_STORE, 'primary');
      if (prev) {
        let valid=false
        try{valid=await this.verifyState(JSON.parse(decodeUtf8Base64(prev)))}catch{}
        if(valid)await this.idbPut(IDB_DATA_STORE, 'backup', prev);
      }
      const encoded = encodeUtf8Base64(JSON.stringify(st));
      await this.idbPut(IDB_DATA_STORE, 'primary', encoded);
      this.memState=st
    } catch (error) {
      this.memState=null
      throw error
    }
  }

  private async applyMutation(
    st: InternalVaultState,
    reason: string,
    refId: string,
    delta: number,
    note: string
  ): Promise<void> {
    const newBal = Math.max(0, st.balance + delta);
    const seq = st.seq + 1;
    const ts = Math.max(Date.now(), st.lastTs);
    const entryHash = await sha256Hex(
      `${seq}|${st.chainHash}|${reason}|${refId}|${delta}|${newBal}|${ts}`
    );
    st.balance = newBal;
    if (delta > 0) st.totalEarned += delta;
    else if (delta < 0) st.totalSpent += -delta;
    st.seq = seq;
    st.chainHash = entryHash;
    st.lastTs = ts;
    st.ledger.push({
      seq,
      reason,
      refId,
      delta,
      balanceAfter: newBal,
      note,
      ts,
      hash: entryHash,
    });
    if (st.ledger.length > MAX_LEDGER_ENTRIES) {
      st.ledger = st.ledger.slice(st.ledger.length - MAX_LEDGER_ENTRIES);
    }
  }

  private toSummary(
    st: InternalVaultState,
    delta: number,
    ok: boolean,
    message?: string
  ): WalletSummary {
    return {
      ok,
      delta,
      balance: st.balance,
      totalEarned: st.totalEarned,
      totalSpent: st.totalSpent,
      dailyStreak: st.dailyStreak,
      lastDailyClearDate: st.lastDailyClearDate,
      tamperDetected: this.tamperDetected,
      storageBackend: this.backend,
      claimedPuzzleStars: { ...st.claimedPuzzleStars },
      claimedDailyStars: { ...st.claimedDailyStars },
      extremeWins: st.extremeWins ?? 0,
      ownedSkins: Array.isArray(st.ownedSkins) ? [...st.ownedSkins] : [],
      recentLedger: st.ledger
        .slice(-25)
        .reverse()
        .map(({ seq, reason, delta: d, balanceAfter, note, ts }) => ({
          seq,
          reason,
          delta: d,
          balanceAfter,
          note,
          ts,
        })),
      message,
    };
  }

  claimParty(id:string,tier:AIDifficulty|'lan'|'pvp',format:MatchFormat){
    return this.runSerialized(async()=>{
      const st=await this.loadOrCreate(),claims={...st.careerClaims},day=getLocalDateKey(new Date());
      const seen=(claims.partyIds||'').split('|').filter(Boolean)
      if(seen.includes(id)||claims.partyDay>day)return this.toSummary(st,0,true)
      const used=claims.partyDay===day?Number(claims.partyCoins||0):0
      const base=tier==='pvp'||tier==='lan'?getPvpWinCoinReward(tier,format):getAiWinCoinReward(tier,format)
      const delta=Math.min(200-used,Math.round(base*.3))
      if(!(delta>0))return this.toSummary(st,0,true)
      claims.partyDay=day;claims.partyCoins=String(used+delta);claims.partyIds=[...seen.slice(-79),id].join('|')
      const next={...st,ledger:st.ledger.slice(),careerClaims:claims}
      await this.applyMutation(next,'party',id,delta,'疯狂球房')
      await this.persist(next)
      return this.toSummary(next,delta,true)
    })
  }

  claimCareerReward(slot:string,period:string){
    return this.runSerialized(async()=>{
      const st=await this.loadOrCreate()
      const delta=careerReward(slot,period)
      if(!delta)throw Error('无效奖励')
      const last=st.careerClaims?.[slot]
      if(last&&last>period)throw Error('周期已过')
      if(last===period)return this.toSummary(st,0,true)
      const next:InternalVaultState={...st,ledger:st.ledger.slice(),careerClaims:{...st.careerClaims,[slot]:period}}
      await this.applyMutation(next,'career',slot+':'+period,delta,slot[0]==='L'?'等级里程碑':'生涯任务')
      await this.persist(next)
      return this.toSummary(next,delta,true)
    })
  }

  public getSummary(): Promise<WalletSummary> {
    return this.runSerialized(async () => {
      const st = await this.loadOrCreate();
      return this.toSummary(st, 0, true);
    });
  }

  public claimPuzzleReward(levelId: number, stars: number): Promise<WalletSummary> {
    return this.runSerialized(async () => {
      const st = await this.loadOrCreate();
      if (levelId < 1 || levelId > 15 || stars < 1 || stars > 3) {
        return this.toSummary(st, 0, false, '无效关卡奖励参数');
      }
      const key = String(levelId);
      const prevStars = st.claimedPuzzleStars[key] ?? 0;
      if (stars <= prevStars) {
        return this.toSummary(st, 0, true, '该关卡对应星级奖励已领取');
      }
      const delta = Math.max(
        0,
        computePuzzleCoinTier(levelId, stars) - computePuzzleCoinTier(levelId, prevStars)
      );
      st.claimedPuzzleStars[key] = stars;
      if (delta > 0) {
        await this.applyMutation(
          st,
          'puzzle_clear',
          `pzl_${levelId}_s${stars}`,
          delta,
          `第 ${levelId} 关残局 ${stars} 星奖励`
        );
      }
      await this.persist(st);
      return this.toSummary(st, delta, true);
    });
  }

  public claimAiWinReward(
    difficulty: AIDifficulty,
    matchFormat: MatchFormat,
    matchId: string
  ): Promise<WalletSummary> {
    return this.runSerialized(async () => {
      const st = await this.loadOrCreate();
      const dedupeKey = `ai:${matchId}`;
      if (st.processedIds.includes(dedupeKey)) {
        return this.toSummary(st, 0, true, '该对局奖励已结算');
      }
      let delta = getAiWinCoinReward(difficulty, matchFormat);
      st.processedIds.push(dedupeKey);
      if (st.processedIds.length > MAX_PROCESSED_IDS) {
        st.processedIds = st.processedIds.slice(-MAX_PROCESSED_IDS);
      }
      const diffLabel = AI_LABELS[difficulty] + ' AI';
      await this.applyMutation(st, 'ai_win', dedupeKey, delta, `击败${diffLabel}获胜`);
      if (difficulty === 'extreme') {
        st.extremeWins = (st.extremeWins ?? 0) + 1;
        if (st.extremeWins === 1) {
          await this.applyMutation(st, 'achievement', 'god_slayer', 1000, '弑神者 · 极限大师首胜');
          delta += 1000;
        }
      }
      await this.persist(st);
      return this.toSummary(st, delta, true);
    });
  }

  public claimPvpWinReward(
    mode: 'lan' | 'pvp',
    matchFormat: MatchFormat,
    matchId: string,
    dateKey: string
  ): Promise<WalletSummary> {
    return this.runSerialized(async () => {
      const st = await this.loadOrCreate();
      const dedupeKey = `${mode}:${matchId}`;
      if (st.processedIds.includes(dedupeKey)) {
        return this.toSummary(st, 0, true, '该对战奖励已结算');
      }
      if (mode === 'pvp') {
        if (!isValidDateKey(dateKey)) {
          return this.toSummary(st, 0, false, '日期格式无效');
        }
        if (st.maxSeenDate && dateKey < st.maxSeenDate) {
          return this.toSummary(st, 0, false, '检测到系统日期回退，无法领取');
        }
        if (dateKey > st.maxSeenDate) st.maxSeenDate = dateKey;
        const countToday = st.localPvpDailyCount[dateKey] ?? 0;
        if (countToday >= MAX_LOCAL_PVP_REWARDS_PER_DAY) {
          return this.toSummary(st, 0, true, '今日同屏对战奖励已达上限（5 场）');
        }
        st.localPvpDailyCount[dateKey] = countToday + 1;
      }
      const delta = getPvpWinCoinReward(mode, matchFormat);
      st.processedIds.push(dedupeKey);
      if (st.processedIds.length > MAX_PROCESSED_IDS) {
        st.processedIds = st.processedIds.slice(-MAX_PROCESSED_IDS);
      }
      await this.applyMutation(
        st,
        `${mode}_win`,
        dedupeKey,
        delta,
        mode === 'lan' ? '局域网真人对战胜利' : '双人同屏对战胜利'
      );
      await this.persist(st);
      return this.toSummary(st, delta, true);
    });
  }

  public claimDailyReward(dateKey: string, stars: number): Promise<WalletSummary> {
    return this.runSerialized(async () => {
      const st = await this.loadOrCreate();
      if (!isValidDateKey(dateKey) || stars < 1 || stars > 3) {
        return this.toSummary(st, 0, false, '无效每日一题奖励参数');
      }
      if (st.maxSeenDate && dateKey < st.maxSeenDate) {
        return this.toSummary(st, 0, false, '检测到系统时间回退，每日一题奖励已锁定');
      }
      if (dateKey > st.maxSeenDate) st.maxSeenDate = dateKey;

      const prevStars = st.claimedDailyStars[dateKey] ?? 0;
      if (stars <= prevStars) {
        return this.toSummary(st, 0, true, '今日该星级奖励已领取');
      }
      const tier = (s: number) => (s === 0 ? 0 : s === 1 ? 20 : s === 2 ? 50 : 100);
      const baseDelta = Math.max(0, tier(stars) - tier(prevStars));
      let streakBonus = 0;

      if (prevStars === 0) {
        if (st.lastDailyClearDate && isNextCalendarDay(st.lastDailyClearDate, dateKey)) {
          st.dailyStreak += 1;
        } else if (st.lastDailyClearDate !== dateKey) {
          st.dailyStreak = 1;
        }
        st.lastDailyClearDate = dateKey;
        if (st.dailyStreak === 3) streakBonus = 50;
        else if (st.dailyStreak > 0 && st.dailyStreak % 7 === 0) streakBonus = 150;
      }

      st.claimedDailyStars[dateKey] = stars;
      const totalDelta = baseDelta + streakBonus;
      if (totalDelta > 0) {
        const note = `每日一题 (${dateKey}) ${stars} 星${streakBonus > 0 ? ' + 连胜加成' : ''}`;
        await this.applyMutation(st, 'daily_clear', `daily:${dateKey}:s${stars}`, totalDelta, note);
      }
      await this.persist(st);
      return this.toSummary(st, totalDelta, true);
    });
  }

  public lockBet(matchId: string, amount: number, pick: 0 | 1, aiOnly = false): Promise<WalletSummary> {
    return this.runSerialized(async () => {
      const st = await this.loadOrCreate();
      if (!matchId || amount < 10 || amount > 500 || !Number.isInteger(amount)) {
        return this.toSummary(st, 0, false, '下注金额须为 10–500 币整数');
      }
      if (st.pendingBets[matchId]) {
        return this.toSummary(st, 0, false, '本局已完成下注，不可重复下注');
      }
      if (st.balance < amount) {
        return this.toSummary(st, 0, false, '奖励币余额不足');
      }
      st.pendingBets[matchId] = { amount, pick, aiOnly, ts: Date.now() };
      await this.applyMutation(
        st,
        'bet_lock',
        `betlock:${matchId}`,
        -amount,
        `开局竞猜下注（支持选手 ${pick + 1}）`
      );
      await this.persist(st);
      return this.toSummary(st, -amount, true);
    });
  }

  public settleBet(matchId: string, won: boolean, payout: number): Promise<WalletSummary> {
    return this.runSerialized(async () => {
      const st = await this.loadOrCreate();
      const pending = st.pendingBets[matchId];
      if (!pending) {
        return this.toSummary(st, 0, true);
      }
      delete st.pendingBets[matchId];
      let safePayout = 0;
      if (won && payout > 0) {
        safePayout = betReturn(pending.amount, payout, !!pending.aiOnly);
        await this.applyMutation(
          st,
          'bet_win',
          `betwin:${matchId}`,
          safePayout,
          betReceipt(pending.amount, safePayout, !!pending.aiOnly)
        );
      } else {
        await this.applyMutation(
          st,
          'bet_loss',
          `betloss:${matchId}`,
          0,
          `观战竞猜未中（下注 ${pending.amount} 币）`
        );
      }
      await this.persist(st);
      return this.toSummary(st, safePayout, true);
    });
  }

  public purchaseShopItem(itemId: string): Promise<WalletSummary> {
    return this.runSerialized(async () => {
      const st = await this.loadOrCreate();
      const price = SHOP_PRICE_MAP[itemId];
      if (!price || price <= 0) {
        return this.toSummary(st, 0, false, '无效的商店商品编号');
      }
      if (!Array.isArray(st.ownedSkins)) {
        st.ownedSkins = [];
      }
      if (st.ownedSkins.includes(itemId)) {
        return this.toSummary(st, 0, true, '已拥有该皮肤，无需重复购买');
      }
      if (st.balance < price) {
        return this.toSummary(st, 0, false, `奖励币不足（需要 ${price} 币，当前 ${st.balance} 币）`);
      }
      st.ownedSkins.push(itemId);
      const itemMeta = getShopItemById(itemId);
      const label = itemMeta ? `${itemMeta.icon} ${itemMeta.name}` : itemId;
      await this.applyMutation(st, 'shop_buy', `shop:${itemId}`, -price, `精品商店兑换：${label}`);
      await this.persist(st);
      return this.toSummary(st, -price, true);
    });
  }
}

// ==================== SEALED SINGLETON WALLET FACADE ====================

const webVault = new WebSecureVault();
const isNative = Capacitor.isNativePlatform();
let realSummaryCache: WalletSummary = {
  ok: true,
  delta: 0,
  balance: 0,
  totalEarned: 0,
  totalSpent: 0,
  dailyStreak: 0,
  lastDailyClearDate: '',
  tamperDetected: false,
  storageBackend: isNative ? 'android-keystore-aes256gcm' : 'webcrypto-indexeddb-hmac',
  claimedPuzzleStars: {},
  claimedDailyStars: {},
  ownedSkins: [],
  recentLedger: [],
  testMode: false,
};

// Pure RAM-only Sandbox Test Mode state (NEVER written to IndexedDB / Android Keystore / localStorage)
let testModeActive = false;
let sandboxSummary: WalletSummary | null = null;
let sandboxSeq = 0;
let sandboxPendingBets: Record<string, { amount: number; pick: 0 | 1; aiOnly: boolean }> = {};

const listeners = new Set<(summary: WalletSummary) => void>();

function notifyListeners(summary: WalletSummary): WalletSummary {
  for (const fn of listeners) {
    try {
      fn(summary);
    } catch {}
  }
  return summary;
}

function updateRealCacheAndNotify(summary: WalletSummary): WalletSummary {
  realSummaryCache = { ...summary, testMode: false };
  if (testModeActive && sandboxSummary) {
    return sandboxSummary;
  }
  return notifyListeners(realSummaryCache);
}

function pushSandboxLedger(reason: string, delta: number, note: string): WalletSummary {
  if (!sandboxSummary) {
    return realSummaryCache;
  }
  sandboxSeq += 1;
  if (delta < 0) {
    sandboxSummary.totalSpent += Math.abs(delta);
  }
  // Balance stays permanently infinite in Sandbox Test Mode
  sandboxSummary.balance = TEST_MODE_INFINITE_COINS;
  sandboxSummary.ok = true;
  sandboxSummary.delta = delta;
  sandboxSummary.message = undefined;
  sandboxSummary.recentLedger = [
    {
      seq: sandboxSeq,
      reason,
      delta,
      balanceAfter: TEST_MODE_INFINITE_COINS,
      note: `[测试沙盒] ${note}`,
      ts: Date.now(),
    },
    ...sandboxSummary.recentLedger,
  ].slice(0, 25);
  return notifyListeners({ ...sandboxSummary, ownedSkins: [...sandboxSummary.ownedSkins] });
}

export function careerReward(slot:string,period:string,now=new Date()){
 if(/^L([1-9]|10)$/.test(slot)&&period==='once')return Number(slot.slice(1))*100
 if(!/^(D[0-3]|W[01])$/.test(slot))return 0
 const week=slot[0]==='W'
 now=new Date(now)
 if(week)now.setDate(now.getDate()-((now.getDay()+6)%7))
 if(period!==getLocalDateKey(now))return 0
 return (week?[150,200]:[25,30,35,40])[+slot[1]]
}
export const SecureWallet = Object.freeze({
  async claimParty(id:string,tier:AIDifficulty|'lan'|'pvp',format:MatchFormat){
    if(testModeActive||!/^[a-zA-Z0-9_-]{1,100}$/.test(id))throw Error('无效对局')
    const res=isNative?await NativeWallet.claimParty({id,tier,format}):await webVault.claimParty(id,tier,format)
    return updateRealCacheAndNotify(res)
  },
  async claimCareerReward(slot:string,period:string){
    if(testModeActive||!careerReward(slot,period))throw Error('当前不能领取')
    const res=isNative?await NativeWallet.claimCareerReward({slot,period}):await webVault.claimCareerReward(slot,period)
    return updateRealCacheAndNotify(res)
  },
  hasMasterSkin(): boolean {
    return (realSummaryCache.extremeWins ?? 0) > 0;
  },

  isTestMode(): boolean {
    return testModeActive;
  },

  enterTestMode(): WalletSummary {
    if (testModeActive && sandboxSummary) {
      return sandboxSummary;
    }
    testModeActive = true;
    sandboxSeq = 0;
    sandboxPendingBets = {};
    sandboxSummary = {
      ok: true,
      delta: 0,
      balance: TEST_MODE_INFINITE_COINS,
      totalEarned: TEST_MODE_INFINITE_COINS,
      totalSpent: 0,
      dailyStreak: realSummaryCache.dailyStreak,
      lastDailyClearDate: realSummaryCache.lastDailyClearDate,
      tamperDetected: false,
      storageBackend: realSummaryCache.storageBackend,
      claimedPuzzleStars: { ...realSummaryCache.claimedPuzzleStars },
      claimedDailyStars: { ...realSummaryCache.claimedDailyStars },
      ownedSkins: [...(realSummaryCache.ownedSkins ?? [])],
      recentLedger: [
        {
          seq: 0,
          reason: 'test_enter',
          delta: 0,
          balanceAfter: TEST_MODE_INFINITE_COINS,
          note: '🧪 已进入纯内存测试沙盒（无限奖励币 · 全皮肤畅玩 · 不写入真实金库）',
          ts: Date.now(),
        },
      ],
      testMode: true,
    };
    return notifyListeners({ ...sandboxSummary, ownedSkins: [...sandboxSummary.ownedSkins] });
  },

  unlockAllSandboxShopItems(): WalletSummary {
    if (!testModeActive || !sandboxSummary) {
      return this.getCachedSummary();
    }
    const set = new Set(sandboxSummary.ownedSkins);
    let added = 0;
    for (const item of SHOP_CATALOG) {
      if (!set.has(item.id)) {
        set.add(item.id);
        added++;
      }
    }
    sandboxSummary.ownedSkins = Array.from(set);
    if (added > 0) {
      return pushSandboxLedger('shop_buy_all', 0, `一键解锁全部 ${added} 款限定商店皮肤`);
    }
    return notifyListeners({ ...sandboxSummary, ownedSkins: [...sandboxSummary.ownedSkins] });
  },

  async exitTestMode(): Promise<WalletSummary> {
    if (!testModeActive) {
      return realSummaryCache;
    }
    testModeActive = false;
    sandboxSummary = null;
    sandboxSeq = 0;
    sandboxPendingBets = {};
    // Re-read real encrypted vault to guarantee 100% authentic restoration
    try {
      const fresh = isNative ? await NativeWallet.getSummary() : await webVault.getSummary();
      return updateRealCacheAndNotify(fresh);
    } catch {
      return notifyListeners(realSummaryCache);
    }
  },

  getCachedSummary(): WalletSummary {
    return testModeActive && sandboxSummary ? sandboxSummary : realSummaryCache;
  },

  subscribe(fn: (summary: WalletSummary) => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  async init(): Promise<WalletSummary> {
    const res = isNative ? await NativeWallet.getSummary() : await webVault.getSummary();
    return updateRealCacheAndNotify(res);
  },

  async claimPuzzleReward(levelId: number, stars: 1 | 2 | 3): Promise<WalletSummary> {
    if (testModeActive && sandboxSummary) {
      const key = String(levelId);
      const prev = sandboxSummary.claimedPuzzleStars[key] ?? 0;
      const gain = stars > prev ? computePuzzleCoinTier(levelId, stars) - computePuzzleCoinTier(levelId, prev) : 0;
      if (stars > prev) sandboxSummary.claimedPuzzleStars[key] = stars;
      return pushSandboxLedger('puzzle', gain, `第 ${levelId} 关残局 ${stars}★（未写入真实金库）`);
    }
    const res = isNative
      ? await NativeWallet.claimPuzzleReward({ levelId, stars })
      : await webVault.claimPuzzleReward(levelId, stars);
    return updateRealCacheAndNotify(res);
  },

  async claimAiWinReward(
    difficulty: AIDifficulty,
    matchFormat: MatchFormat,
    matchId: string
  ): Promise<WalletSummary> {
    if (testModeActive && sandboxSummary) {
      const gain = getAiWinCoinReward(difficulty, matchFormat);
      return pushSandboxLedger('ai_win', gain, `击败 ${difficulty} AI（未写入真实金库）`);
    }
    const res = isNative
      ? await NativeWallet.claimAiWinReward({ difficulty, matchFormat, matchId })
      : await webVault.claimAiWinReward(difficulty, matchFormat, matchId);
    return updateRealCacheAndNotify(res);
  },

  async claimPvpWinReward(
    mode: 'lan' | 'pvp',
    matchFormat: MatchFormat,
    matchId: string
  ): Promise<WalletSummary> {
    if (testModeActive && sandboxSummary) {
      const gain = getPvpWinCoinReward(mode, matchFormat);
      return pushSandboxLedger('pvp_win', gain, `${mode === 'lan' ? '局域网' : '同屏'}获胜（未写入真实金库）`);
    }
    const dateKey = getLocalDateKey();
    const res = isNative
      ? await NativeWallet.claimPvpWinReward({ mode, matchFormat, matchId, dateKey })
      : await webVault.claimPvpWinReward(mode, matchFormat, matchId, dateKey);
    return updateRealCacheAndNotify(res);
  },

  async claimDailyReward(dateKey: string, stars: 1 | 2 | 3): Promise<WalletSummary> {
    if (testModeActive && sandboxSummary) {
      sandboxSummary.claimedDailyStars[dateKey] = Math.max(sandboxSummary.claimedDailyStars[dateKey] ?? 0, stars);
      return pushSandboxLedger('daily', 100, `每日一题 ${dateKey} ${stars}★（未写入真实金库）`);
    }
    const res = isNative
      ? await NativeWallet.claimDailyReward({ dateKey, stars })
      : await webVault.claimDailyReward(dateKey, stars);
    return updateRealCacheAndNotify(res);
  },

  async lockBet(matchId: string, amount: number, pick: 0 | 1, aiOnly = false): Promise<WalletSummary> {
    if (testModeActive && sandboxSummary) {
      if (!matchId || amount < 10 || amount > 500 || !Number.isInteger(amount)) {
        return { ...sandboxSummary, ok: false, delta: 0, message: '下注金额须为 10–500 币整数' };
      }
      if (sandboxPendingBets[matchId]) {
        return { ...sandboxSummary, ok: false, delta: 0, message: '本局已完成下注，不可重复下注' };
      }
      sandboxPendingBets[matchId] = { amount, pick, aiOnly };
      return pushSandboxLedger('bet_lock', -amount, `观战竞猜下注 ${amount} 币（支持选手 ${pick + 1}）`);
    }
    const res = isNative
      ? await NativeWallet.lockBet({ matchId, amount, pick, aiOnly })
      : await webVault.lockBet(matchId, amount, pick, aiOnly);
    return updateRealCacheAndNotify(res);
  },

  async settleBet(matchId: string, won: boolean, payout: number): Promise<WalletSummary> {
    if (testModeActive && sandboxSummary) {
      const pending = sandboxPendingBets[matchId];
      if (!pending) return { ...sandboxSummary, delta: 0 };
      delete sandboxPendingBets[matchId];
      const safePayout = won && payout > 0 ? betReturn(pending.amount, payout, pending.aiOnly) : 0;
      return pushSandboxLedger(
        won ? 'bet_win' : 'bet_loss',
        safePayout,
        won ? betReceipt(pending.amount, safePayout, !!pending.aiOnly) : `观战竞猜未中（下注 ${pending.amount} 币）`
      );
    }
    const res = isNative
      ? await NativeWallet.settleBet({ matchId, won, payout })
      : await webVault.settleBet(matchId, won, payout);
    return updateRealCacheAndNotify(res);
  },

  async purchaseShopItem(itemId: string): Promise<WalletSummary> {
    if (testModeActive && sandboxSummary) {
      const price = SHOP_PRICE_MAP[itemId];
      if (!price || price <= 0) {
        return { ...sandboxSummary, ok: false, delta: 0, message: '无效的商店商品编号' };
      }
      if (!sandboxSummary.ownedSkins.includes(itemId)) {
        sandboxSummary.ownedSkins.push(itemId);
      }
      const itemMeta = getShopItemById(itemId);
      const label = itemMeta ? `${itemMeta.icon} ${itemMeta.name}` : itemId;
      return pushSandboxLedger('shop_buy', -price, `商店体验兑换：${label}`);
    }
    const res = isNative
      ? await NativeWallet.purchaseShopItem({ itemId })
      : await webVault.purchaseShopItem(itemId);
    return updateRealCacheAndNotify(res);
  },
});
