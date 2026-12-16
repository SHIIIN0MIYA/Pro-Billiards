import { SecureWallet, type WalletSummary } from '../wallet/SecureWallet';
import {
  type Profile,
  level,
  ranks,
  titles,
  create,
  rotate,
  settle,
  puzzle,
  tasks,
  threshold,
  colors,
} from './Growth';
import { backup, checkProfile, lifeKey, person, prior } from './Archive';
import type { CareerStats } from './CareerManager';
import type { PoolGame, HudSnapshot } from '../PoolGame';
import type { LanRoomMember } from '../net/LanClient';
import { ratings } from './Ability';
export type Badge = { id: string; level: number; title: string; rank: number; radar?: string };
export function badgeText(b?: Badge) {
  return b ? 'Lv.' + b.level + (b.title ? ' · ' + b.title : '') : '';
}
const fence = 'pb18.claims';
function historyOfClaims(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(fence) || '{}') || {};
  } catch {
    return {};
  }
}
export class Life {
  data: Profile;
  id = person();
  ready = false;
  busy = false;
  corrupt = false;
  archiveError = '';
  private timer = 0;
  private current = '';
  private done = '';
  private fromStart = false;
  private test = false;
  private levelTimer = 0;
  private badgeCache?: Badge;
  private stats?: CareerStats;

  private currentBadges: (Badge | undefined)[] = [];
  get badges() {
    return this.currentBadges;
  }
  constructor(s: CareerStats) {
    this.stats = s;
    this.data = create(s);
    const raw = localStorage.getItem(lifeKey);
    if (raw)
      try {
        const d = JSON.parse(raw) as Profile;
        checkProfile(d);
        this.data = d;
      } catch {
        this.corrupt = true;
      }
  }
  initialize(w: WalletSummary, s: CareerStats) {
    this.stats = s;
    if (w.testMode || !w.ok) return;
    this.ready = true;
    if (!prior[lifeKey] && !this.current) this.data = create(s);
    void backup('upgrade', w).catch(() => {
      this.archiveError = '升级前存档不可用，请检查本机储存空间';
    });
    if (!this.corrupt) {
      this.refresh();
      this.save();
    }
  }
  get badge(): Badge {
    if (this.badgeCache) return this.badgeCache;
    const d = this.data,
      item = titles(d, this.stats!).find((t) => t.name === d.selected && t.ok);
    return (this.badgeCache = {
      id: this.id,
      level: level(d.xp),
      title: d.show && item ? item.name : '',
      rank: item?.rarity ?? 0,
      radar: d.share
        ? ratings(d.aggregate)
            .map((x) => x.score ?? '–')
            .join(' / ')
        : undefined,
    });
  }
  refresh() {
    const d = this.data;
    if (!rotate(d)) return false;
    const receipts = historyOfClaims();
    for (const t of tasks(d, this.id))
      if (receipts[t.slot] === t.period && !t.taken) (t.weekly ? d.week : d.day).taken.push(t.slot);
    for (let i = 1; i <= 10; i++)
      if (receipts['L' + i] && !d.milestones.includes('L' + i)) d.milestones.push('L' + i);
    return true;
  }
  save() {
    if (this.corrupt || SecureWallet.isTestMode()) return;
    this.badgeCache = undefined;
    try {
      localStorage.setItem(lifeKey, JSON.stringify(this.data));
    } catch {
      this.archiveError = '本机存储空间不足，成长数据未写入';
      return;
    }
    this.schedule();
  }
  schedule() {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (!this.ready || this.corrupt || SecureWallet.isTestMode()) return;
      void backup('auto', SecureWallet.getCachedSummary()).catch(() => {
        this.archiveError = '自动备份失败，原存档已保留';
      });
    }, 1100);
  }
  private changed(old: number, g?: PoolGame) {
    this.save();
    const d = this.data,
      l = level(d.xp);
    if (l <= old) return;
    const big = Math.floor(l / 10) > Math.floor(old / 10);
    const el = document.getElementById('rise')!;
    el.replaceChildren();
    el.className = big ? (g?.scene.detailLevel ? 'major lite' : 'major') : '';
    el.style.setProperty('--tier', colors[Math.floor(l / 10)]);
    const img = document.getElementById('home-avatar-icon')!.cloneNode(true) as HTMLElement;
    img.removeAttribute('id');
    const text = document.createElement('div');
    text.innerHTML =
      '<small>LEVEL UP　 /　 ' +
      ranks[Math.floor(l / 10)] +
      '</small><b>Lv.' +
      old +
      '　→　Lv.' +
      l +
      '</b>' +
      (big ? '<small>新徽章已点亮 · 前往生涯领取里程碑奖励</small>' : '');
    el.append(img, text);
    el.hidden = false;
    if (big) g?.sound.playPotChime(5);
    el.onclick = () => (el.hidden = true);
    clearTimeout(this.levelTimer);
    this.levelTimer = window.setTimeout(() => (el.hidden = true), big ? 3200 : 1550);
  }
  update(g: PoolGame, s: HudSnapshot, members: LanRoomMember[]) {
    this.stats = s.careerStats;
    if (s.inMenu) {
      this.current = '';
      return;
    }
    if (s.isReplaying || s.mode === 'practice' || s.mode === 'puzzle') return;
    if (this.current !== g.currentMatchId) {
      this.current = g.currentMatchId;
      this.test = s.testModeActive;
      this.fromStart = !g.joinedLate && s.rackNumber === 1;
      this.currentBadges = [0, 1].map((i) =>
        s.mode === 'lan' || g.arenaModeActive
          ? members.find((m) => m.role === 'player' + i)?.equipment?.badge
          : i === 0
            ? this.badge
            : undefined,
      );
    }
    this.test ||= s.testModeActive;
    if (s.phase !== 'game-over' || s.matchWinner === null || this.done === this.current) return;
    this.done = this.current;
    const label = document.getElementById('xp-earned')!;
    label.textContent = '';
    if (this.corrupt || this.test || !this.ready) return;
    const old = level(this.data.xp),
      other = this.badges[1 - g.localPlayerIndex],
      op = g.localPlayerIndex === 0 ? 1 : 0;
    const target = g.party.active ? JSON.parse(JSON.stringify(this.data)) as typeof this.data : this.data
    if(g.party.active)target.first='9999-12-31'
    let xp = settle(target, {
      id: this.current,
      rows: g.book.rows,
      side: g.localPlayerIndex,
      winner: s.matchWinner,
      rule: g.ruleVariant,
      ai: g.lifeAI,
      lan: s.mode === 'lan',
      opponent: other ? { id: other.id, name: s.playerNames[op] } : undefined,
      conceded: g.concededSeries,
      sandbox: this.test,
      watch: this.fromStart,
    });
    if(g.party.active){
      this.data.seen=target.seen
      xp=xp&&!g.party.plan?.solo?Math.floor(xp/2):0
      this.data.xp+=xp
      this.data.lastXp=xp
      if(g.localPlayerIndex>=0&&!g.concededSeries){
        this.data.partyGames=(this.data.partyGames||0)+1
        if(g.localPlayerIndex===s.matchWinner&&!g.party.plan?.solo)this.data.partyWins=(this.data.partyWins||0)+1
        this.data.partyBest=Math.max(this.data.partyBest||0,g.party.d.bowling.scores[g.localPlayerIndex])
      }
    }
    if (xp) {
      const lv = level(this.data.xp);
      label.textContent =
        'Lv.' +
        lv +
        '　+' +
        xp +
        ' XP　·　' +
        (lv === 100 ? '台坛之神' : '升级还差 ' + (threshold(lv + 1) - this.data.xp) + ' XP');
    }
    this.changed(old, g);
  }
  recordPuzzle(day: string | null, id: number) {
    if (!this.ready || SecureWallet.isTestMode() || this.corrupt) return;
    const old = level(this.data.xp);
    const xp = puzzle(this.data, day, id);
    this.changed(old);
    return xp;
  }
  judge() {
    if (!this.ready || this.test || SecureWallet.isTestMode() || this.corrupt) return;
    this.data.signs++;
    this.save();
  }
  async claim(slot: string, period: string) {
    if (!this.ready || this.corrupt || this.busy || SecureWallet.isTestMode() || !this.refresh())
      throw Error('当前无法领取');
    const d = this.data,
      old = level(d.xp);
    const t = tasks(d, this.id).find((x) => x.slot === slot && x.period === period);
    if (
      t
        ? t.done < t.target || t.taken
        : !/^L([1-9]|10)$/.test(slot) ||
          period !== 'once' ||
          Number(slot.slice(1)) * 10 > old ||
          d.milestones.includes(slot)
    )
      throw Error('任务未完成或已经领取');
    this.busy = true;
    try {
      const res = await SecureWallet.claimCareerReward(slot, period);
      if (!res.ok || res.testMode) throw Error('奖励未到账');
      const receipts = historyOfClaims();
      if (t) {
        const c = t.weekly ? d.week : d.day;
        c.taken.push(slot);
        if (res.delta > 0) d.xp += t.xp;
        if (res.delta > 0 && !t.weekly && new Set(c.taken).size === 4) d.xp += 50;
      } else d.milestones.push(slot);
      this.changed(old);
      localStorage.setItem(fence, JSON.stringify({ ...receipts, [slot]: period }));
      return res.delta;
    } finally {
      this.busy = false;
    }
  }
}
