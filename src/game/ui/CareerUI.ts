import { Capacitor } from '@capacitor/core';
import { by, button, native } from './Fans';
import { badgeText } from '../career/Life';
import { slots, inspect, restore, readSlot, backup, describe, type Slot } from '../career/Archive';
import { SecureWallet } from '../wallet/SecureWallet';
import type { PoolGame, HudSnapshot } from '../PoolGame';
import type { LanRoomMember } from '../net/LanClient';
import { titles, level, ranks, threshold, colors, tasks, relationship } from '../career/Growth';
import { ratings, methods, zero, add } from '../career/Ability';
import { card, radar } from './PlayerCard';

const pages = ['我的档案', '能力分析', '成就殿堂', '称号收藏', '好友战绩', '任务中心', '存档管理'];
const marks = ['◈', '◎', '✦', '♛', '⚔', '✓', '▤'];
const rules = ['8ball', '9ball', 'snooker'] as const;
type Host = HTMLElement;
function put(parent: Host, tag: string, text = '', cls = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  parent.append(el);
  return el;
}
function act(parent: Host, text: string, run: () => void, active = false) {
  const b = button(text, run);
  b.classList.toggle('lit', active);
  parent.append(b);
  return b;
}
function gauge(p: Host, x: number) {
  const bar = put(p, 'div', '', 'xpbar');
  put(bar, 'i').style.width = Math.min(100, 100 * x) + '%';
}
function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}
const note = (text: string) => (by('life-message').textContent = text);
export class CareerUI {
  page = 0;
  range = 0;
  rule = 0;
  filter = 0;
  private generation = 0;
  private root = by('life-main');
  private get life() {
    return this.g.life;
  }
  private get d() {
    return this.life.data;
  }
  constructor(
    private g: PoolGame,
    private roster: () => LanRoomMember[],
    private change: () => void,
  ) {
    pages.forEach((label, i) => act(by('life-tabs'), marks[i] + '　' + label, () => this.open(i)));
    window.setInterval(() => {
      if (!by('career-modal').classList.contains('hidden') && this.page === 5 && !this.life.busy) {
        const key = this.d.day.key;
        if (this.life.refresh() && key !== this.d.day.key) this.open(5);
      }
    }, 10000);
  }
  update(s: HudSnapshot) {
    const before = this.life.badge;
    this.life.update(this.g, s, this.roster());
    if (s.mode === 'lan' && this.life.badge !== before) this.change();
    this.showLevel();
    by('xp-earned').hidden =
      s.phase !== 'game-over' ||
      s.matchWinner === null ||
      s.mode === 'practice' ||
      s.mode === 'puzzle' ||
      s.isReplaying;
  }
  private showLevel() {
    const l = this.life.badge.level,
      home = by('home-level');
    if (home.textContent !== 'Lv.' + l) {
      home.textContent = 'Lv.' + l;
      home.style.color = colors[Math.floor(l / 10)];
    }
  }
  intro() {
    const people = [0, 1].map((i) => this.roster().find((m) => m.role === 'player' + i));
    const panel = by('rival-intro');
    panel.replaceChildren();
    panel.hidden = true;
    if (!people.every(Boolean)) return;
    const other = people.find((m) => m?.equipment?.badge?.id !== this.life.id)?.equipment?.badge;
    const pair =
      other && people.some((m) => m?.equipment?.badge?.id === this.life.id)
        ? this.d.rivals[other.id]?.total
        : undefined;
    panel.hidden = false;
    if (pair && this.g.rackNumber === 1)
      put(
        panel,
        'b',
        (pair.played === 1 ? '再度相遇' : relationship(pair)) +
          ' · 第 ' +
          (pair.played + 1) +
          ' 次交手　你 ' +
          pair.won +
          ' 胜 ' +
          (pair.played - pair.won) +
          ' 负',
      );
    const row = put(panel, 'div', '', 'duel-players');
    for (const m of people) {
      const b = m?.equipment?.badge;
      const col = put(row, 'div');
      put(col, 'span', m!.name);
      put(col, 'small', badgeText(b), 'honor-name rarity' + Number(b?.rank || 0));
      if (b?.radar) {
        const scores = String(b.radar).split(' / ').map(Number);
        const values = ratings(zero());
        values.forEach((v, i) => {
          if (scores[i] >= 0 && scores[i] <= 100) v.score = scores[i];
        });
        if (values.some((v) => v.score !== null)) this.chart(col, values);
        else put(col, 'small', '六维 · 样本不足');
      }
    }
  }
  open(i = 0) {
    if (this.life.busy) return;
    const gen = ++this.generation;
    this.page = i;
    this.life.refresh();
    const modal = by('career-modal');
    modal.style.setProperty('--tier', colors[Math.floor(this.life.badge.level / 10)]);
    note(
      this.life.corrupt
        ? '档案异常 · 请恢复备份'
        : this.g.isTestMode()
          ? '调试模式 · 暂停成长'
          : this.life.archiveError,
    );
    Array.from(by('life-tabs').children).forEach((b, k) => b.classList.toggle('lit', k === i));
    by('old-stats').hidden = i !== 2;
    this.root.hidden = i === 2;
    this.root.replaceChildren();
    this.root.scrollTop = 0;
    if (i === 0) this.profile();
    if (i === 1) this.skills();
    if (i === 3) this.collection();
    if (i === 4) this.duels();
    if (i === 5) this.goals();
    if (i === 6) void this.files(gen).catch(() => note('暂时无法访问本地备份'));
  }
  private get locked() {
    return this.life.corrupt || this.g.isTestMode() || !this.life.ready;
  }
  private profile() {
    const d = this.d,
      s = this.g.careerStats,
      l = level(d.xp);
    const grid = put(this.root, 'div', '', 'profile-grid'),
      left = put(grid, 'div', '', 'card-column');
    const wrap = put(left, 'button', '', 'foil') as HTMLButtonElement;
    wrap.setAttribute('aria-label', '翻转球手卡');
    const face = card(this.g, false),
      reverse = card(this.g, true);
    wrap.append(face, reverse);
    wrap.onclick = () => wrap.classList.toggle('turn');
    wrap.onpointermove = (e) => {
      const r = wrap.getBoundingClientRect();
      wrap.style.setProperty('--tilt', ((e.clientX - r.x) / r.width) * 100 + '%');
    };
    const actions = put(left, 'div', '', 'life-row');
    act(actions, '翻面', () => wrap.click());
    act(actions, '保存卡片', async () => {
      const url = (wrap.classList.contains('turn') ? reverse : face).toDataURL('image/jpeg', 0.95);
      try {
        if (Capacitor.getPlatform() === 'android') await native.savePhoto({ jpeg: url.split(',')[1] });
        else download(url, 'Player-' + Date.now() + '.jpg');
        note('球手卡已导出');
      } catch {
        note('未保存，可重试');
      }
    });
    const right = put(grid, 'div', '', 'profile-right');
    const heading = put(right, 'div', '', 'life-row');
    put(heading, 'strong', 'Lv.' + l + '  /  ' + ranks[Math.floor(l / 10)]);
    put(heading, 'small', l === 100 ? '满级' : '还差 ' + (threshold(l + 1) - d.xp) + ' XP 升级');
    gauge(right, l === 100 ? 1 : (d.xp - threshold(l)) / (threshold(l + 1) - threshold(l)));
    const panel = put(right, 'div', '', 'profile-core');
    const attrs = put(panel, 'div', '', 'life-numbers');
    for (const [name, v] of [
      ['成长场次', d.played],
      ['整场胜率', d.played ? Math.round((d.won / d.played) * 100) + '%' : '—'],
      ['累计进球', s.totalPottedBalls],
      ['极限胜场', s.extremeWins],
    ]) {
      const field = put(attrs, 'div');
      put(field, 'b', String(v));
      put(field, 'small', String(name));
    }
    this.chart(panel, ratings(d.aggregate));
    const foot = put(right, 'div', '', 'life-row');
    act(foot, '成长明细  ›', () => this.migration());
    act(foot, '能力分析  ›', () => this.open(1));
    act(foot, '任务中心  ›', () => this.open(5), true);
    const pending = this.d.milestones.length < Math.floor(l / 10);
    if (pending) act(right, '有等级奖励可领取 ›', () => this.migration(), true);
  }
  private migration() {
    this.root.replaceChildren();
    act(this.root, '‹ 我的档案', () => this.open());
    put(this.root, 'h3', '旧档经验继承 · ' + Object.values(this.d.inherit).reduce((a, b) => a + b, 0) + ' XP');
    put(
      this.root,
      'p',
      '有效出杆并完成整场可获 20 XP，获胜再加 25 XP。基础经验按 AI 难度乘 0.7 至 2 倍，真人联机乘 1.4 倍。进球、连进、清台、MVP、击败极限大师另有加成。每日首胜 +50 XP，每日一题首次通过 +30 XP。',
    );
    const grid = put(this.root, 'div', '', 'life-tiles');
    for (const [label, x] of Object.entries(this.d.inherit))
      put(grid, 'div', label + '　+' + x + ' XP', 'life-tile');
    put(this.root, 'p', '历史按小局折算。已有成就和极限胜场保留，新版从有效整场开始记录六维与好友战绩。');
    put(this.root, 'h3', '等级里程碑 · 累计 ' + this.d.xp + ' XP');
    const badges = put(this.root, 'div', '', 'life-tiles');
    ranks.slice(1).forEach((name, i) => {
      const k = i + 1,
        slot = 'L' + k,
        b = put(badges, 'div', '', 'life-tile');
      put(b, 'b', 'Lv.' + 10 * k + '　' + name).style.color = colors[k];
      put(b, 'small', threshold(k * 10) + ' XP');
      const claimed = this.d.milestones.includes(slot);
      act(
        b,
        claimed ? '已领取' : '领取 ' + k * 100 + ' 币',
        () => this.claim(slot, 'once'),
        !claimed && level(this.d.xp) >= 10 * k,
      ).disabled = this.locked || claimed || level(this.d.xp) < 10 * k;
    });
  }
  private chart(p: Host, values: ReturnType<typeof ratings>) {
    const canvas = document.createElement('canvas');
    canvas.className = 'life-chart';
    canvas.width = 640;
    canvas.height = 536;
    p.append(canvas);
    const c = canvas.getContext('2d')!;
    c.translate(320, 268);
    radar(c, values, 175);
  }
  private skills() {
    const tabs = put(this.root, 'div', '', 'life-row');
    ['最近 20 场', '最近 50 场', '全部生涯'].forEach((x, i) =>
      act(
        tabs,
        x,
        () => {
          this.range = i;
          this.open(1);
        },
        this.range === i,
      ),
    );
    act(tabs, this.d.share ? '开场六维已开' : '开场六维已关', () => {
      this.d.share = !this.d.share;
      this.life.save();
      this.change();
      this.open(1);
    }).disabled = this.locked;
    const span = this.range ? 50 : 20,
      rows = this.d.recent;
    const vals = ratings(this.range === 2 ? this.d.aggregate : rows.slice(-span).reduce(add, zero()));
    const prev = ratings(rows.slice(-span * 2, -span).reduce(add, zero()));
    const grid = put(this.root, 'div', '', 'skill-grid');
    const left = put(grid, 'div');
    this.chart(left, vals);
    const valid = vals.filter((x) => x.score !== null).sort((a, b) => b.score! - a.score!);
    const style =
      valid.length < 3
        ? '正在采集球风'
        : valid.length === 6 && valid[5].score! >= 75
          ? '全能型选手'
          : {
              准度: '神射手',
              走位: '走位大师',
              力控: '控球专家',
              防守: '铁壁防守',
              解球: '极限救球手',
              稳定: '稳定发挥',
            }[valid[0].name] || '技术球手';
    put(left, 'h3', style);
    if (valid.length >= 3)
      put(
        left,
        'p',
        '优势 · ' + valid[0].name + ' ' + valid[0].score + ' 分　建议练习 · ' + valid[valid.length - 1].name,
      );
    const right = put(grid, 'div');
    vals.forEach((v, i) => {
      const item = put(right, 'div', '', 'axis-info');
      const delta =
        this.range !== 2 && rows.length >= span * 2 && prev[i].score !== null && v.score !== null
          ? v.score - prev[i].score!
          : null;
      put(
        item,
        'b',
        v.name +
          '  ' +
          (v.score ?? '样本不足') +
          (delta === null ? '' : '　较上期 ' + (delta > 0 ? '+' : '') + delta),
      );
      put(item, 'span', v.count + ' 杆');
      put(item, 'small', methods[i]);
    });
    put(
      this.root,
      'p',
      '每项至少 5 杆，稳定性至少 3 组同档样本。只统计本人正式参赛，双人同屏按选手 1。开场展示顺序与本页相同。',
    );
  }
  private collection() {
    const list = titles(this.d, this.g.careerStats),
      tabs = put(this.root, 'div', '', 'life-row');
    ['全部 ' + list.length, '可佩戴', '未解锁'].forEach((x, i) =>
      act(
        tabs,
        x,
        () => {
          this.filter = i;
          this.open(3);
        },
        this.filter === i,
      ),
    );
    act(
      tabs,
      this.d.show ? '隐藏称号' : '显示称号',
      () => {
        this.d.show = !this.d.show;
        this.life.save();
        this.change();
        this.open(3);
      },
      this.d.show,
    ).disabled = this.locked;
    const grid = put(this.root, 'div', '', 'life-tiles');
    for (const t of list.filter((t) => this.filter === 0 || t.ok === (this.filter === 1))) {
      const chosen = t.name === this.d.selected;
      const b = act(
        grid,
        '',
        () => {
          if (!t.ok) return;
          const top = this.root.scrollTop;
          this.d.selected = chosen ? '' : t.name;
          this.d.show = true;
          this.life.save();
          this.change();
          this.open(3);
          this.root.scrollTop = top;
        },
        chosen,
      );
      b.classList.add('life-tile');
      b.disabled = this.locked || !t.ok;
      put(
        b,
        'small',
        ['普通', '稀有', '史诗', '传说', '神话'][t.rarity] +
          '　' +
          (chosen ? '已佩戴' : t.ok ? '可佩戴' : '未解锁'),
      );
      put(b, 'b', t.name, 'honor-name rarity' + t.rarity);
      put(b, 'small', t.goal);
    }
  }
  private duels() {
    const tabs = put(this.root, 'div', '', 'life-row');
    ['全部赛制', '美式八球', '美式九球', '斯诺克'].forEach((name, i) =>
      act(
        tabs,
        name,
        () => {
          this.rule = i;
          this.open(4);
        },
        i === this.rule,
      ),
    );
    let n = 0;
    for (const [id, v] of Object.entries(this.d.rivals).sort((a, b) => b[1].total.played - a[1].total.played)) {
      const r = this.rule ? v.rules[rules[this.rule - 1]] : v.total;
      if (!r) continue;
      n++;
      const tile = put(this.root, 'section', '', 'life-tile duel');
      put(tile, 'b', v.name + '　#' + id.slice(-5) + '　·　' + relationship(r));
      put(
        tile,
        'span',
        r.played +
          ' 场　' +
          r.won +
          ' 胜 ' +
          (r.played - r.won) +
          ' 负　胜率 ' +
          Math.round((r.won * 100) / r.played) +
          '%',
      );
      gauge(tile, r.won / r.played);
      put(
        tile,
        'small',
        '当前连' +
          (r.run > 0 ? '胜' : '败') +
          ' ' +
          Math.abs(r.run) +
          '　·　最长连胜 ' +
          r.best +
          '　·　最近 ' +
          r.recent.length +
          ' 场',
      );
      const row = put(tile, 'div', '', 'life-row');
      r.recent.forEach((v) => put(row, 'i', v ? '胜' : '负', v ? 'victory' : 'defeat'));
    }
    if (!n) {
      put(this.root, 'h3', '等待第一次交锋');
      put(
        this.root,
        'p',
        '与真人好友完成局域网对战后，这里会记录你们的胜负、连胜和近十场表现。同名玩家按独立编号区分。',
      );
    }
  }
  private async claim(slot: string, period: string) {
    try {
      const coins = await this.life.claim(slot, period);
      this.showLevel();
      this.change();
      const top = this.root.scrollTop;
      if (this.page === 5) this.open(5);
      else this.migration();
      this.root.scrollTop = top;
      note(coins ? '已领取　+' + coins + ' 币' : '奖励已入账');
    } catch (e) {
      note(e instanceof Error ? e.message : '请稍后重试');
    }
  }
  private goals() {
    const ok = this.life.refresh(),
      list = tasks(this.d, this.life.id);
    if (!ok) note('系统日期回退，暂停任务');
    for (const weekly of [false, true]) {
      put(this.root, 'h3', weekly ? '每周挑战　·　周一刷新' : '每日任务　·　全部领取额外 +50 XP');
      const grid = put(this.root, 'div', '', 'goal-grid');
      for (const [i, t] of list.entries()) {
        if (weekly !== t.weekly) continue;
        const tile = put(grid, 'div', '', 'life-tile'),
          row = put(tile, 'div', '', 'life-row');
        put(row, 'b', t.label);
        put(row, 'small', t.done + ' / ' + t.target);
        gauge(tile, t.done / t.target);
        const foot = put(tile, 'div', '', 'life-row');
        put(foot, 'span', t.coins + ' 币 · ' + t.xp + ' XP');
        if (!weekly && this.d.day.swap < 0 && !t.taken && t.done < t.target)
          act(foot, '换一项', () => {
            if (!this.life.refresh() || this.d.day.key !== t.period || this.d.day.swap !== -1)
              return this.open(5);
            this.d.day.swap = i;
            this.life.save();
            this.open(5);
          }).disabled = this.locked || !ok;
        act(
          foot,
          t.taken ? '已领' : t.done < t.target ? '进行中' : '领取',
          () => this.claim(t.slot, t.period),
          !t.taken && t.done >= t.target,
        ).disabled = this.locked || !ok || t.taken || t.done < t.target;
      }
    }
    put(
      this.root,
      'p',
      '每日可免费更换一项。赛后结算，重复通关同一内置残局每天计一次。调试、认输、观战和回放不推进参赛任务。',
    );
  }

  private async files(gen: number) {
    const wallet = SecureWallet.getCachedSummary();
    if (!wallet.ok || wallet.testMode || this.g.isTestMode() || !this.life.ready) {
      put(this.root, 'p', '请在正式模式、钱包就绪后管理存档。');
      return;
    }
    const live = () => this.generation === gen && !this.g.isTestMode() && !this.life.busy;
    const row = put(this.root, 'div', '', 'life-row');
    const manual = async (out: boolean) => {
      if (!live() || this.locked) return;
      try {
        await backup('manual', SecureWallet.getCachedSummary());
        const data = await readSlot('manual');
        if (!data || !live()) return;
        if (out) {
          if (Capacitor.getPlatform() === 'android') await native.exportCareer({ data });
          else {
            const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
            download(url, 'Billiards-' + Date.now() + '.json');
            setTimeout(() => URL.revokeObjectURL(url), 5000);
          }
        }
        if (live()) {
          this.open(6);
          note(out ? '存档已导出' : '已手动备份');
        }
      } catch {
        note('未能保存，请检查空间或重试');
      }
    };
    act(row, '立即备份', () => manual(false), true).disabled = this.locked;
    act(row, '导出当前存档', () => manual(true)).disabled = this.locked;
    const compare = async (raw: string) => {
      try {
        const a = await inspect(raw),
          d = describe(a);
        if (!live()) return;
        this.root.replaceChildren();
        put(this.root, 'h3', '确认恢复 · ' + new Date(a.time).toLocaleString());
        const grid = put(this.root, 'div', '', 'life-tiles');
        for (const [k, v] of [
          ['昵称', d.nick],
          ['成长经验', d.xp ?? '重新折算'],
          ['成就数', d.ach],
          ['熟练度记录', d.mastery],
          ['备份时余额', a.balance],
          ['备份时藏品', a.owned],
        ])
          put(grid, 'div', k + '　' + v, 'life-tile');
        put(
          this.root,
          'p',
          '当前 ' +
            this.d.xp +
            ' XP · ' +
            this.g.careerStats.unlockedAchievements.length +
            ' 项成就。恢复将覆盖档案、装备、熟练度与残局进度，并重启游戏。当前 ' +
            wallet.balance +
            ' 币、' +
            wallet.ownedSkins.length +
            ' 件藏品、极限胜场及领取记录保持不变。',
        );
        const footer = put(this.root, 'div', '', 'life-row');
        act(footer, '取消', () => this.open(6));
        act(
          footer,
          '确认覆盖并重启',
          async () => {
            if (!live()) return;
            this.life.busy = true;
            try {
              await restore(raw);
              location.reload();
            } catch {
              this.life.busy = false;
              note('恢复失败，请检查存储空间');
            }
          },
          true,
        );
      } catch {
        note('备份损坏或来自其他安装，未写入');
      }
    };
    act(row, '导入文件', () => {
      const f = document.createElement('input');
      f.type = 'file';
      f.accept = '.json,application/json';
      f.onchange = async () => {
        const file = f.files?.[0];
        if (!file) return;
        if (file.size > 5000000) {
          note('文件过大');
          return;
        }
        try {
          await compare(await file.text());
        } catch {
          note('无法读取此文件');
        }
      };
      f.click();
    });
    put(
      this.root,
      'p',
      '仅限本机本次安装恢复。卸载或清除应用数据会丢失校验密钥。备份不含回放和自制关卡。奖励币、藏品和极限胜场始终以当前钱包为准。',
    );
    const grid = put(this.root, 'div', '', 'goal-grid');
    for (const slot of Object.keys(slots) as Slot[]) {
      const raw = await readSlot(slot);
      if (!live()) return;
      const tile = put(grid, 'div', '', 'life-tile');
      put(tile, 'b', slots[slot]);
      if (!raw) {
        put(tile, 'small', '暂无记录');
        continue;
      }
      try {
        const a = await inspect(raw);
        put(tile, 'small', new Date(a.time).toLocaleString() + ' · ' + describe(a).nick);
        act(tile, '查看并恢复', () => compare(raw));
      } catch {
        put(tile, 'small', '校验失败 · 请使用其他备份');
      }
    }
  }
}
