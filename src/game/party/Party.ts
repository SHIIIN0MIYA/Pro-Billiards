import type { PoolGame } from '../PoolGame';
import type { LanClient } from '../net/LanClient';
import type { ShotOutcome } from '../rules/EightBallRules';
import { hapticImpact } from '../native/MobileBridge';
import { TABLE } from '../constants';
import {
  fresh,
  rng,
  rackPins,
  bowl,
  resolveCard,
  cards,
  type State,
  type Config,
  type Card,
  type Result,
} from './Rules';

type Stroke = [number, number, number, number, number, number];
type Request = { card: Card } | { stroke: Stroke } | { skip: true };
export type Packet = { id: string; rack: number; rev: number; seq: number } & (
  | { type: 'party-action'; clientId: string; request: Request }
  | { type: 'party'; state: State }
);
const plain: Config = { seconds: 0, cards: false, rules: [], rounds: 0 };
export const POCKET_NAMES = ['左上底袋', '右上底袋', '右下底袋', '左下底袋', '上中袋', '下中袋'] as const;
export type PottableShot = {
  ballId: number;
  pocketId: number;
  aimAngle: number;
  ballX: number;
  ballZ: number;
  pocketX: number;
  pocketZ: number;
  score: number;
};
export class Party {
  plan?: Config;
  active = false;
  d = fresh(plain, '', 1);
  client: LanClient | null = null;
  eyeHint = '';
  precisionHint = '';
  private scanKey = '';
  private cachedScan: { shots: PottableShot[]; pocketIds: number[] } = { shots: [], pocketIds: [] };
  private normal?: { rule: PoolGame['ruleVariant']; format: PoolGame['matchFormat'] };
  lockBowl() {
    this.normal ??= { rule: this.g.ruleVariant, format: this.g.matchFormat };
    this.g.ruleVariant = '8ball';
    this.g.matchFormat = 1;
  }
  private last = 0;
  private published = 0;
  private pending = 0;
  private beat = 0;
  private clockOpen = false;
  private aiPlayed = -1;
  private previous = '';
  notify = (s: string) => {};
  frame = () => {};
  result = (r: Result) => {};
  resetUI = () => {};
  constructor(readonly g: PoolGame) {}
  get guest() {
    return this.client?.role === 'guest';
  }
  get blocked() {
    return this.active && !!(this.d.stage || this.pending || (this.guest && this.d.frozen));
  }
  get timed() {
    return this.active && !!this.plan?.seconds;
  }
  get current() {
    return this.g.rules.currentPlayer;
  }
  has(k: Card) {
    return this.active && this.d.effects[this.current]?.includes(k);
  }
  get mirror() {
    return this.d.surface === 'mirror' || this.has('mirror');
  }
  get boosted() {
    return this.active && (this.has('power') || !!this.plan?.rounds);
  }
  get paused() {
    return (
      (this.guest && this.d.frozen) ||
      this.g.partyPaused ||
      (!this.client &&
        (document.hidden || !document.getElementById('settings-modal')?.classList.contains('hidden')))
    );
  }
  get stamp() {
    return { id: this.g.currentMatchId, rack: this.g.rackNumber, rev: this.g.book.rev, seq: this.d.seq };
  }
  stop() {
    if (this.normal) {
      this.g.ruleVariant = this.normal.rule;
      this.g.matchFormat = this.normal.format;
      this.normal = undefined;
    }
    this.plan = undefined;
    this.active = false;
    this.d = fresh(plain, '', 1);
    this.client = null;
    this.pending = 0;
    this.previous = '';
    this.eyeHint = '';
    this.precisionHint = '';
    this.scanKey = '';
    this.cachedScan = { shots: [], pocketIds: [] };
    this.g.physics.configure();
    this.g.scene.setPartyPockets();
    this.g.scene.setPartyAtmosphere('', false);
    this.g.scene.partyGuide = '';
    this.g.scene.partyDark = false;
    this.g.scene.partyBoost = false;
    this.g.scene.partyEyePockets = [];
    this.g.scene.partyEyeBest = null;
    this.g.scene.partyPrecisionLock = null;
    this.g.sound.stopParty();
    this.resetUI();
  }
  start(client: LanClient | null) {
    const g = this.g;
    this.client = client;
    this.active = !!this.plan;
    this.d = fresh(this.plan ?? plain, g.currentMatchId, g.rackNumber);
    this.aiPlayed = -1;
    this.last = performance.now();
    this.pending = this.published = this.beat = 0;
    this.previous = '';
    this.eyeHint = '';
    this.precisionHint = '';
    this.scanKey = '';
    this.cachedScan = { shots: [], pocketIds: [] };
    this.clockOpen = false;
    this.resetUI();
    g.sound.stopParty();
    g.physics.configure(this.d.surface, this.boosted, this.d.surface === 'mirror', false);
    g.scene.setPartyPockets(this.d.surface);
    g.scene.setPartyAtmosphere(this.d.surface, false);
    g.scene.partyGuide = '';
    g.scene.partyDark = false;
    g.scene.partyBoost = false;
    g.scene.partyEyePockets = [];
    g.scene.partyEyeBest = null;
    g.scene.partyPrecisionLock = null;
    if (!this.active) return;
    g.sound.prepareParty();
    if (this.plan?.rounds) rackPins(g.physics);
    else g.physics.setupRack(g.ruleVariant, rng(g.currentMatchId + '/' + g.rackNumber));
  }
  restore(d?: State) {
    if (!d || !this.active) return;
    if (this.d.stage === 'wheel' && d.stage !== 'wheel') this.g.sound.stopParty(4);
    if (this.d.stage === 'use' && !d.stage && this.d.card) this.notify(cards[this.d.card][0] + ' · 已生效');
    this.d = d;
    this.pending = 0;
    this.scanKey = '';
    this.last = performance.now();
    this.g.physics.configure(d.surface, this.boosted, this.mirror, this.has('precision'));
    this.g.scene.setPartyPockets(d.surface);
  }
  publish() {
    if (!this.active || !this.client || this.guest) return;
    this.published = performance.now();
    this.client.send({ type: 'party', ...this.stamp, state: this.d });
  }
  private ask(request: Request) {
    if (!this.client || !this.guest) return;
    if (!('skip' in request)) this.pending = performance.now() + 1600;
    this.client.send({ type: 'party-action', ...this.stamp, clientId: this.client.clientId, request });
  }
  receive(m: Packet, actor: string) {
    if (
      !this.active ||
      m.id !== this.g.currentMatchId ||
      m.rack !== this.g.rackNumber ||
      m.rev !== this.g.book.rev ||
      m.seq !== this.d.seq
    )
      return;
    if (m.type === 'party') {
      if (this.guest && this.g.phase !== 'shooting') this.restore(m.state);
      return;
    }
    if (this.guest || !actor || m.clientId !== actor || this.g.phase !== 'remote-turn' || this.paused) return;
    const r = m.request;
    if ('skip' in r) {
      this.skip();
      return;
    }
    if (this.blocked || this.g.lanPlacing) return;
    if ('card' in r) this.play(r.card);
    else if (
      Array.isArray(r.stroke) &&
      r.stroke.length === 6 &&
      r.stroke.every(Number.isFinite) &&
      r.stroke[2] > 0 &&
      r.stroke[2] <= 1 &&
      Math.abs(Math.hypot(r.stroke[0], r.stroke[1]) - 1) < 0.01
    )
      this.g.partyStrike(...r.stroke);
  }
  skip() {
    if (this.d.stage !== 'wheel') return;
    if (this.guest) {
      this.ask({ skip: true });
      return;
    }
    this.g.sound.stopParty(4);
    this.d.elapsed = 4000;
    this.advance(0);
  }
  play(k: Card) {
    const d = this.d,
      who = this.current;
    if (
      !this.active ||
      !this.plan?.cards ||
      this.paused ||
      this.blocked ||
      d.used ||
      !d.hands[who].includes(k) ||
      !['aiming', 'remote-turn', 'ai-thinking'].includes(this.g.phase)
    )
      return;
    if (this.guest) {
      if (this.g.isHumanTurn()) this.ask({ card: k });
      return;
    }
    if (!this.checkTime()) return;
    d.used = true;
    d.owner = who;
    d.card = k;
    d.stage = 'use';
    d.elapsed = 0;
    d.hands[who].splice(d.hands[who].indexOf(k), 1);
    this.g.sound.stopParty(5);
    this.last = performance.now();
    this.beat = 0;
    this.publish();
  }
  private checkTime() {
    const now = performance.now();
    if (this.timed && this.clockOpen && !this.paused && this.d.ms <= Math.max(0, now - this.last)) {
      this.d.ms = 0;
      this.clockOpen = false;
      this.last = now;
      this.g.partyExpired();
      return false;
    }
    if (this.timed && this.clockOpen) {
      this.d.ms -= Math.max(0, now - this.last);
      this.last = now;
    }
    return true;
  }
  strike(stroke: Stroke, remote: boolean) {
    if (!this.active) return true;
    if (!remote) {
      if (this.blocked || this.paused || this.g.phase === 'shooting' || this.g.phase === 'game-over')
        return false;
      if (this.guest) {
        this.ask({ stroke });
        return false;
      }
      if (!this.checkTime()) return false;
    }
    this.pending = 0;
    this.clockOpen = false;
    this.g.sound.stopParty(5);
    this.g.physics.boost = this.boosted;
    this.g.physics.mirror = this.mirror;
    this.g.physics.precision = this.has('precision');
    return true;
  }
  bowling(who: number, res: Result) {
    const g = this.g;
    const { result, next, reset, strike } = bowl(this.d.bowling, who, res.pot, res.scratch, this.plan!);
    if (strike) g.sound.party(6);
    g.rules.currentPlayer = next;
    g.rules.isBreakShot = reset;
    g.rules.winner = result.winner;
    if (reset) {
      rackPins(g.physics);
      g.scene.resetBallReturnTray();
    } else if (res.scratch) {
      const spot = g.physics.findSafeCueSpot(false, false);
      g.physics.placeCueBall(spot.x, spot.z);
    }
    return result;
  }
  finish(who: number, out: ShotOutcome) {
    if (!this.active) return;
    const g = this.g,
      d = this.d;
    if (
      d.effects[who].includes('retry') &&
      !out.foul &&
      !out.continueTurn &&
      out.winner === null &&
      !out.awaitPushOutDecision &&
      !out.pottedOwnCount &&
      !g.physics.telemetry.pocketedBallIds.length
    ) {
      g.rules.currentPlayer = who;
      out.continueTurn = true;
      out.message = '再来一次 · 继续出杆';
    }
    d.seq++;
    d.used = false;
    d.effects[who] = [];
    d.card = null;
    d.stage = '';
    d.elapsed = 0;
    d.placing = false;
    d.ms = this.plan!.seconds * 1000;
    d.frozen = false;
    this.clockOpen = false;
    this.beat = this.pending = 0;
    this.eyeHint = '';
    this.precisionHint = '';
    this.scanKey = '';
    this.last = performance.now();
    g.physics.boost = !!this.plan?.rounds;
    g.physics.mirror = d.surface === 'mirror';
    g.physics.precision = false;
    g.scene.partyEyePockets = [];
    g.scene.partyEyeBest = null;
    g.scene.partyPrecisionLock = null;
    g.sound.stopParty(5);
  }
  private advance(dt: number) {
    const d = this.d,
      stage = d.stage,
      g = this.g;
    const name = stage + '/' + d.seq;
    if (name !== this.previous) {
      this.previous = name;
      if (d.elapsed < 500 && stage)
        g.sound.party(stage === 'wheel' ? 4 : stage === 'deal' ? 1 : 2, d.elapsed / 1000);
    }
    const prev = d.elapsed;
    d.elapsed += dt;
    if (stage === 'use' && prev < 1420 && d.elapsed >= 1420) g.sound.party(3);
    if (d.elapsed < (stage === 'wheel' ? 4000 : stage === 'deal' ? 2650 : 1880)) return;
    if (this.guest) return;
    if (stage === 'use' && d.card) {
      this.notify(resolveCard(d, d.card, d.owner));
      this.scanKey = '';
      g.physics.boost = this.boosted;
      g.physics.mirror = this.mirror;
      g.physics.precision = this.has('precision');
    }
    d.stage = stage === 'wheel' && this.plan?.cards ? 'deal' : '';
    d.elapsed = 0;
    this.previous = '';
    this.publish();
  }
  tick(now: number) {
    const g = this.g,
      d = this.d;
    const elapsed = Math.max(0, now - this.last);
    this.last = now;
    if (!this.active || g.inMenu || g.isReplaying) {
      this.clockOpen = false;
      g.scene.partyDark = false;
      g.scene.partyBoost = false;
      g.scene.partyEyePockets = [];
      g.scene.partyEyeBest = null;
      g.scene.partyPrecisionLock = null;
      if (g.isReplaying || g.inMenu) g.scene.setPartyAtmosphere('', false);
      this.frame();
      return;
    }
    if (this.pending && now > this.pending) this.pending = 0;
    const ready = !this.paused;
    if (!this.guest && this.client && d.frozen === ready) {
      d.frozen = !ready;
      if (g.phase !== 'shooting' && g.phase !== 'game-over') this.publish();
    }
    this.clockOpen = false;
    if (ready && d.stage) this.advance(elapsed);
    else if (ready && g.phase !== 'shooting' && g.phase !== 'game-over' && !g.rules.awaitingPushOutDecision) {
      if (this.timed) {
        const placing = g.lanPlacing || g.phase === 'ball-in-hand';
        if (placing !== d.placing) {
          d.ms = placing ? 8000 : this.plan!.seconds * 1000;
          d.placing = placing;
          this.beat = 0;
        }
      }
      if (!this.guest && g.phase === 'ai-thinking' && !g.lanPlacing && this.aiPlayed !== d.seq) {
        this.aiPlayed = d.seq;
        const hand = d.hands[this.current],
          best = hand.find((k) => !['time', 'shield'].includes(k)) ?? hand[0];
        if (best) this.play(best);
      }
      if (!d.stage && this.timed) {
        this.clockOpen = true;
        d.ms = Math.max(0, d.ms - elapsed);
        if (!d.ms && !this.guest) {
          this.clockOpen = false;
          g.partyExpired();
        } else if (d.ms > 0 && d.ms <= 3000 && Math.ceil(d.ms / 1000) !== this.beat) {
          if (!this.beat) g.sound.party(5, (3000 - d.ms) / 1000);
          this.beat = Math.ceil(d.ms / 1000);
          if (g.isHumanTurn()) hapticImpact('tap');
        }
      }
    }
    if (!this.clockOpen) {
      g.sound.stopParty(5);
      this.beat = 0;
    }
    if (this.timed && this.clockOpen && this.client && now - this.published >= 500 && !this.guest)
      this.publish();
    g.scene.partyGuide = this.has('eye')
      ? 'eye'
      : d.surface === 'blind'
        ? 'blind'
        : this.has('fake')
          ? 'fake'
          : '';
    const activeVisual =
      !d.stage && g.phase !== 'shooting' && g.phase !== 'game-over' && g.lanSeat !== 'spectator';
    const isDarkNow = activeVisual && (d.surface === 'dark' || this.has('dark'));
    g.scene.partyDark = isDarkNow;
    g.scene.partyBoost = activeVisual && this.boosted;
    g.scene.setPartyAtmosphere(d.surface, isDarkNow);

    // Eye of Insight: scan & highlight pottable pockets + best target ball!
    if (activeVisual && this.has('eye') && g.phase === 'aiming') {
      const scan = this.findPottableShots();
      g.scene.partyEyePockets = scan.pocketIds;
      const best = scan.shots[0] ?? null;
      g.scene.partyEyeBest = best;
      this.eyeHint = best
        ? `洞察之眼 · 可打 ${best.ballId}号球 → ${POCKET_NAMES[best.pocketId]}（共 ${scan.pocketIds.length} 洞可进）`
        : '洞察之眼 · 当前无直进袋口，建议翻袋或防守';
    } else {
      g.scene.partyEyePockets = [];
      g.scene.partyEyeBest = null;
      this.eyeHint = '';
    }

    // Precision Strike: live ±10° magnetic pocket lock!
    if (activeVisual && this.has('precision') && g.phase === 'aiming' && g.isHumanTurn()) {
      const lock = this.findPrecisionLock(g.scene.aimAngle);
      g.scene.partyPrecisionLock = lock;
      this.precisionHint = lock
        ? `精准已锁袋 · ${lock.ballId}号球 → ${POCKET_NAMES[lock.pocketId]}`
        : '精准打击 · 瞄向目标球自动锁袋';
    } else {
      g.scene.partyPrecisionLock = null;
      this.precisionHint = '';
    }
    this.frame();
  }

  private isSegmentClear(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    ignoreA: number,
    ignoreB: number
  ): boolean {
    const p = this.g.physics;
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-8) return true;
    const blockR = TABLE.BALL_RADIUS * 1.94;
    const blockRSq = blockR * blockR;
    for (const o of p.balls) {
      if (o.pocketed || o.pocketing || o.id === ignoreA || o.id === ignoreB) continue;
      const t = ((o.x - ax) * abx + (o.z - az) * abz) / lenSq;
      if (t <= 0.01 || t >= 0.99) continue;
      const cx = ax + abx * t;
      const cz = az + abz * t;
      const dx = o.x - cx;
      const dz = o.z - cz;
      if (dx * dx + dz * dz < blockRSq) return false;
    }
    return true;
  }

  public findPottableShots(): { shots: PottableShot[]; pocketIds: number[] } {
    const p = this.g.physics;
    const c = p.getCueBall();
    const key = `${this.d.seq}/${this.current}/${c.x.toFixed(3)},${c.z.toFixed(3)}/${p.surface}`;
    if (key === this.scanKey) return this.cachedScan;
    this.scanKey = key;

    const shots: PottableShot[] = [];
    const pocketSet = new Set<number>();
    const legal = this.g.rules.getLegalTargetBallIds(this.current, p.balls);
    const maxX = TABLE.HALF_LENGTH - TABLE.BALL_RADIUS * 0.55;
    const maxZ = TABLE.HALF_WIDTH - TABLE.BALL_RADIUS * 0.55;

    for (const id of legal) {
      const b = p.balls[id];
      if (!b || b.pocketed || b.pocketing) continue;
      for (const pk of p.pockets) {
        const toPx = pk.x - b.x;
        const toPz = pk.z - b.z;
        const objDist = Math.hypot(toPx, toPz);
        if (objDist < 0.02) continue;
        const ux = toPx / objDist;
        const uz = toPz / objDist;
        const gx = b.x - ux * (2 * TABLE.BALL_RADIUS);
        const gz = b.z - uz * (2 * TABLE.BALL_RADIUS);
        if (Math.abs(gx) > maxX || Math.abs(gz) > maxZ) continue;
        const toGx = gx - c.x;
        const toGz = gz - c.z;
        const cueDist = Math.hypot(toGx, toGz);
        if (cueDist < 0.02) continue;
        const cx = toGx / cueDist;
        const cz = toGz / cueDist;
        const cosCut = cx * ux + cz * uz;
        if (cosCut < 0.24) continue; // >76° cut is too thin
        if (!this.isSegmentClear(c.x, c.z, gx, gz, 0, id)) continue;
        if (!this.isSegmentClear(b.x, b.z, pk.x, pk.z, 0, id)) continue;
        const score = cosCut * 100 - (cueDist + objDist) * 18;
        shots.push({
          ballId: id,
          pocketId: pk.id,
          aimAngle: Math.atan2(toGz, toGx),
          ballX: b.x,
          ballZ: b.z,
          pocketX: pk.x,
          pocketZ: pk.z,
          score,
        });
        pocketSet.add(pk.id);
      }
    }
    shots.sort((a, b) => b.score - a.score);
    this.cachedScan = { shots, pocketIds: Array.from(pocketSet) };
    return this.cachedScan;
  }

  public findPrecisionLock(aimAngle: number): { angle: number; pocketId: number; ballId: number } | null {
    if (!this.has('precision')) return null;
    const scan = this.findPottableShots();
    let bestDiff = 0.175; // ±10 degrees magnetic lock cone
    let chosen: PottableShot | null = null;
    for (const s of scan.shots) {
      const diff = Math.acos(Math.max(-1, Math.min(1, Math.cos(s.aimAngle - aimAngle))));
      if (diff < bestDiff) {
        bestDiff = diff;
        chosen = s;
      }
    }
    if (!chosen) return null;
    return { angle: chosen.aimAngle, pocketId: chosen.pocketId, ballId: chosen.ballId };
  }

  // Snap within ±10 degrees to the closest unobstructed legal pottable cut!
  corrected(x: number, z: number) {
    if (!this.has('precision')) return [x, z];
    const lock = this.findPrecisionLock(Math.atan2(z, x));
    if (!lock) return [x, z];
    return [Math.cos(lock.angle), Math.sin(lock.angle)];
  }
}
