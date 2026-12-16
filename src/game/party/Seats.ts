import type { PoolGame } from '../PoolGame';
import type { Result } from './Rules';
export const predictions = [
  '下一杆进球',
  '白球洗袋',
  '目标球翻袋',
  '连进三球',
  '一杆清台',
  '选手 1 胜',
  '选手 2 胜',
];
const labels = ['趣味预测', '停球区', '猜力度', '拼反应', '角度猜袋'];
const choices = [
  predictions,
  ['左上', '中上', '右上', '左中', '正中', '右中', '左下', '中下', '右下'],
  ['轻 < 35%', '中', '重 ≥ 70%'],
  [],
  ['左上', '上中', '右上', '左下', '下中', '右下'],
];
export class Seats {
  page = 0;
  open = false;
  points = 0;
  streak = 0;
  best = 0;
  hits = 0;
  match = '';
  note = '每杆锁定一次 · 只计积分';
  pick?: { page: number; n: number };
  winner = -1;
  private reaction = 0;
  private timer = 0;
  private key = '';
  private visible = false;
  constructor(
    readonly g: PoolGame,
    readonly root: HTMLElement,
  ) {
    root.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      const value = Number(b.value);
      if (value === -1) {
        this.open = !this.open;
        if (!this.open) this.clearReaction();
      } else if (value < 0) {
        this.page = -value - 2;
        this.clearReaction();
      } else if (this.page === 3) {
        if (this.reaction) {
          this.note =
            this.reaction < 0 ? '抢跑 · 等亮绿再点' : Math.round(performance.now() - this.reaction) + ' 毫秒';
          this.clearReaction();
        } else {
          this.reaction = -1;
          this.timer = window.setTimeout(
            () => {
              this.reaction = performance.now();
              this.paint();
            },
            900 + Math.random() * 2300,
          );
        }
      } else if (this.available() && !this.pick && !(this.page === 0 && value >= 5 && this.winner >= 0)) {
        if (!this.page && value >= 5) {
          this.winner = value - 5;
          this.note = '胜负已锁定 · 整局结束揭晓';
        } else this.pick = { page: this.page, n: value };
      }
      this.paint();
    };
  }
  clearReaction() {
    window.clearTimeout(this.timer);
    this.reaction = 0;
  }
  available() {
    return (
      this.visible &&
      this.g.phase !== 'shooting' &&
      this.g.phase !== 'game-over' &&
      !this.g.party.blocked &&
      !this.g.showingIntro &&
      !this.g.watchWaiting
    );
  }
  reset() {
    this.open = false;
    this.clearReaction();
    this.pick = undefined;
    this.key = '';
    this.root.hidden = true;
    this.visible = false;
    if (this.g.currentMatchId !== this.match) {
      this.match = this.g.currentMatchId;
      this.winner = -1;
      this.note = '每杆锁定一次 · 只计积分';
      this.points = this.best = this.streak = this.hits = 0;
    }
  }
  award(correct: boolean, hard: boolean) {
    this.streak = correct ? this.streak + 1 : 0;
    this.best = Math.max(this.best, this.streak);
    const inc = correct ? (hard ? 25 : 10) + (this.streak === 3 ? 20 : this.streak === 5 ? 50 : 0) : 0;
    this.points += inc;
    if (correct) {
      this.hits++;
      this.g.sound.party(7);
    }
    this.note = inc ? '命中 ＋' + inc + '　·　连中 ' + this.streak : '未命中 · 下杆再试';
  }
  result(r: Result) {
    if (this.g.lanSeat !== 'spectator') return;
    const pick = this.pick;
    if (!pick) return;
    const { page, n } = pick;
    const good =
      page === 0
        ? [r.pot > 0, r.scratch, r.bank, r.chain >= 3, r.runout][n]
        : page === 1
          ? r.zone === n
          : page === 2
            ? (r.power < 0.35 ? 0 : r.power >= 0.7 ? 2 : 1) === n
            : [0, 4, 1, 3, 5, 2][n] === r.pocket;
    this.award(good, page === 1 || page === 4 || (page === 0 && n >= 1));
    this.pick = undefined;
  }
  tick() {
    const g = this.g;
    const visible =
      !g.tableAway &&
      !g.inMenu &&
      !g.isReplaying &&
      g.lanSeat === 'spectator' &&
      (g.rules.mode === 'lan' || g.arenaModeActive) &&
      !g.showingIntro &&
      !g.party.blocked;
    if (!visible) {
      if (this.visible) {
        this.clearReaction();
        this.visible = false;
        this.root.hidden = true;
        this.open = false;
        this.key = '';
      }
      return;
    }
    this.visible = true;
    const over = g.phase === 'game-over';
    if (over && g.matchWinner !== null && this.winner !== -1) {
      this.award(this.winner === g.matchWinner, false);
      this.winner = -1;
    }
    this.root.hidden = over;
    if (over) {
      const end = document.getElementById('party-results')!;
      const title =
        this.best >= 5 ? '预言之王' : this.best >= 3 ? '连中高手' : this.hits ? '球桌先知' : '场边观察员';
      const msg = title + '　' + this.points + ' 分 · 最长连中 ' + this.best;
      if (end.textContent !== msg) end.textContent = msg;
      return;
    }
    const key = String(this.available()) + '/' + this.points + '/' + this.note;
    if (this.key !== key) {
      this.key = key;
      this.paint();
    }
  }
  paint() {
    const btn = (id: number, str: string, on = false, disabled = false) =>
      '<button value="' +
      id +
      '" class="' +
      (on ? 'lit' : '') +
      '" ' +
      (disabled ? 'disabled' : '') +
      '>' +
      str +
      '</button>';
    const content =
      this.page === 3
        ? btn(0, this.reaction < 0 ? '等绿灯…' : this.reaction ? '现在点！' : '开始反应挑战', this.reaction > 0)
        : choices[this.page]
            .map((s, i) =>
              btn(
                i,
                s,
                (this.pick?.page === this.page && this.pick.n === i) ||
                  (this.page === 0 && this.winner === i - 5 && i >= 5),
                !!this.pick || !this.available() || (!this.page && i >= 5 && this.winner >= 0),
              ),
            )
            .join('');
    this.root.innerHTML =
      btn(-1, (this.open ? '收起' : '看台') + '　' + this.points + ' 分') +
      (this.open
        ? '<section><nav>' +
          labels.map((s, i) => btn(-i - 2, s, this.page === i)).join('') +
          '</nav><div>' +
          content +
          '</div><small>' +
          (this.pick ? '已锁定 · ' + choices[this.pick.page][this.pick.n] : this.note) +
          (this.page === 1 || this.page === 4 ? ' · 按俯视图' : '') +
          '</small></section>'
        : '');
  }
}
