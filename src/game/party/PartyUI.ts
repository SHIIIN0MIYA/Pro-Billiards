import type { PoolGame } from '../PoolGame';
import { cards, pool, surfaces, describe, type Config, type Card, type Surface } from './Rules';
import { makeStage } from './CardStage';
import { Seats } from './Seats';
import './party.css';

const $ = (id: string) => document.getElementById('party-' + id)!;
const presets = [
  ['✧', '随机乱斗', '8 种规则 · 每局一抽', '#5ce3ff'],
  ['◴', '限时极速', '倒计时 · 超时换人', '#ffab64'],
  ['♢', '道具台球', '3 张手牌 · 每杆一张', '#cd9cff'],
  ['⋮', '台球保龄球', '10 球阵 · 两杆一轮', '#74efbf'],
];
const button = (v: string, t: string, on = false) =>
  '<button value="' + v + '" class="' + (on ? 'lit' : '') + '">' + t + '</button>';
const preset = (i: number): Config => ({
  rules: i === 0 ? pool.slice() : [],
  cards: i === 2,
  seconds: i === 1 ? 10 : 0,
  rounds: i === 3 ? 3 : 0,
});
export class PartyUI {
  plan = preset(0);
  chosen = 0;
  private seats: Seats;
  private drawer = false;
  private selected?: Card;
  private handKey = '';
  private draw?: ReturnType<typeof makeStage>;
  private fallback = false;
  private wasVisible = false;
  private lastStage = '';
  constructor(
    readonly g: PoolGame,
    lan: (c: Config) => void,
  ) {
    document.body.insertAdjacentHTML(
      'beforeend',
      `
 <div id="party-menu" class="pr" hidden></div>
 <div id="party-shade" hidden></div>
 <div id="party-bar" hidden></div>
 <div id="party-hand" class="pr" hidden></div>
 <div id="party-seats" class="pr" hidden></div>
 <div id="party-stage" class="pr" hidden><canvas></canvas><div id="party-flash"></div><div id="party-wheel"></div><b id="party-caption"></b><button id="party-skip">跳过 ›</button></div>`,
    );
    $('open').onclick = () => {
      g.sound.prepareParty();
      this.menu();
      $('menu').hidden = false;
    };
    $('menu').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      const key = b.value,
        c = this.plan;
      if (key === 'close') {
        $('menu').hidden = true;
        return;
      }
      if (key.startsWith('preset')) {
        this.chosen = +key.slice(-1);
        this.plan = preset(this.chosen);
      }
      if (key === 'cards') c.cards = !c.cards;
      if (key === 'all') c.rules = pool.slice();
      if (key === 'none') c.rules = [];
      if (pool.includes(key as Surface)) {
        const k = key as Surface;
        c.rules = c.rules.includes(k) ? c.rules.filter((x) => x !== k) : [...c.rules, k];
      }
      if (key.startsWith('sec')) c.seconds = +key.slice(3) as Config['seconds'];
      if (key.startsWith('rd')) c.rounds = +key.slice(2) as Config['rounds'];
      if (['solo', 'pvp', 'ai', 'lan'].includes(key)) {
        if (!describe(c)) return;
        const plan = { ...c, rules: c.rules.slice(), solo: key === 'solo' };
        $('menu').hidden = true;
        if (key === 'lan') lan(plan);
        else {
          g.party.plan = plan;
          if (plan.rounds) g.party.lockBowl();
          g.startNewMatch(key === 'ai' ? 'ai' : 'pvp', g.ai.difficulty);
        }
        return;
      }
      this.menu();
    };
    this.seats = new Seats(g, $('seats'));
    const p = g.party;
    p.result = (r) => this.seats.result(r);
    p.frame = () => this.tick();
    p.resetUI = () => {
      this.clear();
      this.seats.reset();
      $('results').textContent = '';
    };
    $('skip').onclick = () => p.skip();
    $('hand').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b || !g.isHumanTurn() || p.paused || g.phase !== 'aiming') return;
      const key = b.value;
      if (key === 'show') {
        this.drawer = !this.drawer;
        this.selected = undefined;
      } else if (key === 'yes' && this.selected) {
        p.play(this.selected);
        this.drawer = false;
        this.selected = undefined;
      } else if (key === 'back') this.selected = undefined;
      else if (key in cards) this.selected = key as Card;
      this.handKey = '';
    };
  }
  menu() {
    const c = this.plan,
      d = this.g.life.data;
    const nav = presets
      .map(
        ([icon, title, sub, color], i) =>
          '<button value="preset' +
          i +
          '" style="--h:' +
          color +
          '" class="tile ' +
          (this.chosen === i ? 'active' : '') +
          '"><i>' +
          icon +
          '</i><strong>' +
          title +
          '</strong><small>' +
          sub +
          '</small></button>',
      )
      .join('');
    const bowl = c.rounds > 0;
    $('menu').innerHTML =
      `<div class="party-body"><header><div><small>PRO 3D　 /　PARTY</small><h2>疯狂球房</h2></div>
 <span>已玩 ${d?.partyGames || 0} 场　胜 ${d?.partyWins || 0}　保龄最高 ${d?.partyBest || 0}</span>${button('close', '✕')}</header>
 <nav>${nav}</nav>
 <article>${
   bowl
     ? `<div><b>挑战轮数</b>${[3, 5, 10].map((n) => button('rd' + n, n + ' 轮', c.rounds === n)).join('')}</div>
 <p>每轮两杆，每球 10 分。全中 +50，连续全中再加 30，补中 +25，洗袋 −20。平分加赛。</p>`
     : `<div><b>规则池</b>${button('none', '关闭', !c.rules.length)}${button('all', '全选', c.rules.length === pool.length)}${pool.map((k) => button(k, surfaces[k][0], c.rules.includes(k))).join('')}</div>
 <div><b>每杆限时</b>${[0, 5, 10, 15].map((n) => button('sec' + n, n ? n + ' 秒' : '关闭', c.seconds === n)).join('')}<b>技能卡</b>${button('cards', c.cards ? '已开' : '关闭', c.cards)}</div>
 <p>${c.rules.length === 1 ? surfaces[c.rules[0]][1] : c.rules.length ? '每局从勾选项抽一条，相邻两局不重复。' : '可单独开限时或道具。'}${c.seconds ? ' 超时判负该杆，对方有 8 秒摆球。' : ''}${c.cards ? ' 每人抽 3 张，出牌暂停计时。' : ''}</p>`
 }</article>
 <footer><div><strong>${describe(c) || '请至少启用一项'}</strong><small>对战胜奖 30% · 每日最多 200 币 · 经验减半 · 独立战绩</small></div>
 ${bowl ? button('solo', '单人挑战') : ''}${button('pvp', '同屏双人')}${button('ai', '人机对战')}${button('lan', '创建联机房　›', true)}</footer></div>`;
  }
  clear() {
    for (const id of ['stage', 'bar', 'hand', 'shade']) $(id).hidden = true;
    this.drawer = this.wasVisible = false;
    this.selected = undefined;
    this.handKey = this.lastStage = '';
    document.body.classList.remove('pr-blind', 'pr-bowl');
  }
  tick() {
    const g = this.g,
      p = g.party,
      d = p.d;
    this.seats.tick();
    if (!p.active || g.tableAway || g.inMenu || g.isReplaying || g.showingIntro || g.phase === 'game-over') {
      if (this.wasVisible) this.clear();
      return;
    }
    this.wasVisible = true;
    const stage = d.stage,
      config = p.plan!,
      b = d.bowling;
    $('stage').hidden = !stage;
    if (stage !== this.lastStage) {
      this.lastStage = stage;
      $('stage').dataset.stage = stage;
      $('skip').hidden = stage !== 'wheel';
      ($('skip') as HTMLButtonElement).disabled = !!p.guest && g.lanSeat === 'spectator';
    }
    if (stage) {
      $('bar').hidden = $('hand').hidden = $('shade').hidden = true;
      if (stage === 'wheel' && d.surface) {
        const last = d.elapsed >= 2400;
        const k = last
          ? d.surface
          : config.rules[Math.floor(30 * (1 - (1 - d.elapsed / 2400) ** 2)) % config.rules.length];
        const name = surfaces[k];
        if ($('wheel').dataset.k !== k) {
          $('wheel').dataset.k = k;
          $('wheel').innerHTML = '<small>✦　HOUSE RULE　✦</small><strong>' + name[0] + '</strong>' + name[1];
        }
        $('wheel').classList.toggle('settled', last);
        $('caption').textContent = last ? '本局规则已锁定' : '抽取本局规则';
      } else {
        const who = g.rules.mode === 'pvp' ? p.current : g.localPlayerIndex;
        const hand =
          stage === 'use' ? ['back', d.card!, 'back'] : who < 0 ? ['back', 'back', 'back'] : d.hands[who];
        let label =
          stage === 'deal'
            ? who < 0
              ? '双方获得手牌'
              : '获得手牌　·　选手 ' + (who + 1)
            : '选手 ' + (d.owner + 1) + '　·　' + cards[d.card!][0];
        try {
          if (!this.fallback) {
            this.draw ??= makeStage($('stage').querySelector('canvas')!, $('flash'));
            this.draw(hand, (stage === 'use' ? 2.85 : 0) + d.elapsed / 1000);
          }
        } catch {
          this.fallback = true;
        }
        if (this.fallback && stage === 'deal' && who >= 0)
          label = hand.map((k) => cards[k as Card][0]).join('　');
        if ($('caption').textContent !== label) $('caption').textContent = label;
      }
      return;
    }
    const visible = g.phase !== 'shooting';
    const shade =
      !visible || g.lanSeat === 'spectator'
        ? ''
        : p.has('smoke')
          ? 'smoke'
          : p.has('dark') || d.surface === 'dark'
            ? 'dark'
            : '';
    const shadeEl = $('shade');
    shadeEl.hidden = !shade;
    if (shade === 'dark') {
      const cue = g.physics.getCueBall();
      const proj = g.scene.projectCueToViewport(cue.x, cue.z);
      shadeEl.style.setProperty('--cx', proj.xPct.toFixed(1) + '%');
      shadeEl.style.setProperty('--cy', proj.yPct.toFixed(1) + '%');
      const cls = proj.topdown ? 'dark dark-top' : 'dark';
      if (shadeEl.className !== cls) shadeEl.className = cls;
    } else if (shade === 'smoke') {
      const cls = g.graphicsQuality === 'saver' ? 'smoke smoke-lite' : 'smoke';
      if (shadeEl.className !== cls) shadeEl.className = cls;
    } else if (shadeEl.className !== '') {
      shadeEl.className = '';
    }
    document.body.classList.toggle('pr-blind', d.surface === 'blind');
    document.body.classList.toggle('pr-bowl', !!config.rounds);
    const clock = d.frozen
      ? '已暂停'
      : config.seconds && visible
        ? (d.placing ? '摆球 ' : '') + (Math.ceil(d.ms / 100) / 10).toFixed(1) + ' s'
        : '';
    const status = config.rounds
      ? (b.round > config.rounds ? '加赛' : '第 ' + b.round + '/' + config.rounds + ' 轮') +
        '　' +
        (b.tries + 1) +
        '/2 杆　' +
        (config.solo ? b.scores[0] + ' 分' : b.scores.join(' ∶ ')) +
        '　' +
        b.last
      : [
          d.surface ? surfaces[d.surface][0] : '',
          clock,
          d.shield[p.current] ? '护盾' : '',
          p.eyeHint || '',
          p.precisionHint || '',
          ...d.effects[p.current]
            .filter((k) => !(k === 'eye' && p.eyeHint) && !(k === 'precision' && p.precisionHint))
            .map((k) => cards[k][0]),
        ]
          .filter(Boolean)
          .join('　');
    $('bar').hidden = !status;
    if ($('bar').textContent !== status) $('bar').textContent = status;
    $('bar').classList.toggle('urgent', !!clock && d.ms <= 3000);
    const enabled = config.cards && g.isHumanTurn() && g.phase === 'aiming' && !p.paused;
    $('hand').hidden = !enabled;
    if (!enabled) {
      this.drawer = false;
      this.selected = undefined;
      this.handKey = '';
      return;
    }
    const hand = d.hands[p.current],
      key =
        d.seq + '/' + p.current + '/' + hand.length + '/' + d.used + '/' + this.drawer + '/' + this.selected;
    if (key === this.handKey) return;
    this.handKey = key;
    const pick = this.selected;
    $('hand').innerHTML =
      button('show', this.drawer ? '收起' : d.used ? '已出牌' : '手牌　' + hand.length, true) +
      (this.drawer && !d.used
        ? pick
          ? '<strong>' +
            cards[pick][0] +
            '　' +
            cards[pick][1] +
            '</strong>' +
            button('back', '返回') +
            button('yes', '确认出牌', true)
          : hand.map((k) => button(k, cards[k][2] + ' ' + cards[k][0])).join('')
        : '');
  }
}
