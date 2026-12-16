import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PoolGame } from '../PoolGame';
import type { FanState, LanMessage, LanClient, LanRoomMember } from '../net/LanClient';
import {
  allowedSign,
  phrases,
  signs,
  signGroup,
  defaults,
  type RoomOptions,
  type FanMsg,
} from '../net/RoomOptions';

export const native = registerPlugin<{
  say(args: { words: string }): Promise<void>;
  exportCareer(args: { data: string }): Promise<void>;
  savePhoto(args: { jpeg: string }): Promise<void>;
}>('Honors');
export const by = (id: string) => document.getElementById(id)!;
export const enabled = (id: string) => (by(id) as HTMLInputElement).checked;
export function button(text: string, run: () => void) {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = (e) => {
    e.stopPropagation();
    run();
  };
  return b;
}
export function voice(words = '') {
  if (Capacitor.getPlatform() === 'android') {
    void native.say({ words }).catch(() => {});
    return;
  }
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  if (!words) return;
  const v = speechSynthesis.getVoices().find((v) => v.localService && /^zh/i.test(v.lang));
  if (!v) return;
  const u = new SpeechSynthesisUtterance(words);
  u.voice = v;
  u.lang = v.lang;
  speechSynthesis.speak(u);
}
export class Fans {
  private id = '';
  private last = new Map<string, number>();
  private support = new Map<string, number>();
  private activity = new Map<string, number>();
  private frozen?: LanRoomMember[];
  private speechTime = 0;
  private picker = by('emote-picker');
  private board = by('judge-score-btns');
  private tabs = document.createElement('div');
  private numeric = Array.from(this.board.children);
  private emotes = Array.from(this.picker.children);
  private voiceOn = false;
  constructor(
    private g: PoolGame,
    private l: LanClient,
    private roster: () => LanRoomMember[],
    private settings: () => RoomOptions,
    private toast: (msg: string) => void,
  ) {
    this.tabs.className = 'honor-tabs';
    this.board.before(this.tabs);
    document.body.append(this.picker);
    this.picker.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('pointerdown', (e) => {
      if (
        !this.picker.classList.contains('hidden') &&
        !(e.target as Element).closest('#emote-picker,#btn-emote-toggle')
      )
        this.picker.classList.add('hidden');
    });
    g.onScore = (who) => {
      if (this.support.size && this.votes()[who] && this.id === g.currentMatchId && !g.inMenu) {
        this.burst('✦ ' + g.rules.getPlayerName(who) + ' 应援团 · ' + this.votes()[who] + ' 人喝彩！', who);
      }
    };
  }
  get room() {
    return this.g.rules.mode === 'lan' || this.g.arenaModeActive;
  }
  get options() {
    return this.room ? this.settings() : defaults;
  }
  get members() {
    return this.frozen || this.roster();
  }
  begin(id = this.g.currentMatchId) {
    if (this.id === id) return;
    this.id = id;
    this.frozen = undefined;
    this.support.clear();
    this.last.clear();
    this.activity.clear();
    this.picker.classList.add('hidden');
    this.cards(0);
  }
  stop() {
    if (this.voiceOn) {
      voice();
      this.voiceOn = false;
    }
  }
  votes() {
    return [0, 1].map((side) => [...this.support.values()].filter((v) => v === side).length);
  }
  leaders() {
    const n = Math.max(1, ...this.activity.values());
    return this.members.filter((m) => this.activity.get(m.clientId) === n).map((m) => m.name);
  }
  state(): FanState {
    return { support: [...this.support], activity: [...this.activity], members: this.frozen };
  }
  restore(id: string, msg: FanState) {
    this.begin(id);
    this.support = new Map(msg.support);
    this.activity = new Map(msg.activity);
    this.frozen = msg.members;
  }
  allowEmote() {
    const now = performance.now(),
      id = this.l.clientId;
    if (!this.options.chat || now - (this.last.get(id) ?? -3000) < 1500) {
      this.toast('稍等一下再发送');
      return false;
    }
    this.last.set(id, now);
    return true;
  }
  snapshot() {
    if (this.l.role === 'host')
      this.l.send({ type: this.frozen ? 'honor-final' : 'support-counts', matchId: this.id, ...this.state() });
  }
  finish() {
    this.begin();
    if (!this.frozen) {
      this.frozen = this.roster().map((m) => ({ ...m }));
      this.snapshot();
    }
  }
  onMessage(msg: LanMessage) {
    if (msg.type === 'emote') return !this.options.chat;
    if (msg.type === 'support-counts' || msg.type === 'honor-final') {
      if (this.l.role === 'guest' && msg.matchId === this.g.currentMatchId) {
        this.begin();
        if (!this.frozen || msg.type === 'honor-final') {
          this.restore(msg.matchId, msg);
        }
      }
      return true;
    }
    if (msg.type === 'fan') {
      this.apply(msg);
      return true;
    }
    if (msg.type === 'spectator-judge' || msg.type === 'spectator-judge-intent') {
      if (!this.members.some((m) => m.clientId === msg.clientId && m.role === 'spectator')) return true;
      if (msg.type === 'spectator-judge') {
        if (msg.matchId !== this.g.currentMatchId) return true;
        if (msg.score < 0 && (!allowedSign(msg.tag, this.options) || msg.score !== -1 - signGroup(msg.tag)))
          return true;
        this.count(msg.clientId);
      }
    }
    return false;
  }
  private count(id: string) {
    if (this.frozen || this.g.matchWinner !== null) return;
    this.activity.set(id, (this.activity.get(id) || 0) + 1);
    this.snapshot();
  }
  judge() {
    this.g.life.judge()
    this.count(this.l.clientId);
  }
  cards(tab: number) {
    const opt = this.options;
    if (tab && !allowedSign(signs[tab - 1][0], opt)) tab = 0;
    this.tabs.replaceChildren();
    this.tabs.hidden = !opt.cards || (!opt.praise && !opt.funny && !opt.banter);
    ['数字', '夸赞', '搞笑', '吐槽'].forEach((name, i) => {
      if (i && !allowedSign(signs[i - 1][0], opt)) return;
      const b = button(name, () => this.cards(i));
      b.classList.toggle('chosen', tab === i);
      this.tabs.append(b);
    });
    this.board.replaceChildren(
      ...(!tab
        ? this.numeric
        : signs[tab - 1].map((tag) => {
            const b = document.createElement('button');
            b.dataset.score = String(-tab);
            b.dataset.tag = tag;
            b.textContent = tag;
            return b;
          })),
    );
  }
  open(tab = 1) {
    const opt = this.options;
    const spec = this.g.lanSeat === 'spectator' && this.room;
    this.picker.replaceChildren();
    const tabs = document.createElement('div');
    tabs.className = 'honor-tabs';
    if (opt.chat)
      ['弹幕', '常用', '趣味', '挑战'].forEach((name, i) => {
        if (i === 3 && !opt.banter) return;
        const b = button(name, () => this.open(i));
        b.classList.toggle('chosen', i === tab);
        tabs.append(b);
      });
    tabs.append(button('收起', () => this.picker.classList.add('hidden')));
    this.picker.append(tabs);
    if (opt.chat) {
      if (!tab) this.picker.append(...this.emotes);
      else
        phrases[tab - 1].forEach((line, j) =>
          this.picker.append(button(line, () => this.send('say', (tab - 1) * 6 + j))),
        );
    }
    if (spec) {
      const votes = this.votes();
      if (this.g.matchWinner === null) {
        for (const i of [0, 1, -1]) {
          const b = button(
            i < 0 ? '中立' : (i ? '🔴 ' : '🔵 ') + this.g.rules.getPlayerName(i) + ' · ' + votes[i],
            () => this.send('support', i),
          );
          b.classList.toggle('chosen', (this.support.get(this.l.clientId) ?? -1) === i);
          this.picker.append(b);
        }
      }
      this.picker.append(button('👏 鼓掌', () => this.send('clap', 0)));
    }
    if (spec && this.g.matchWinner !== null && this.g.getJudgeAvailability().canJudge) {
      const choose = button('🪧 赛后举牌', () => {
        this.picker.replaceChildren();
        const group = document.createElement('div');
        group.className = 'honor-tabs';
        group.append(button('返回', () => this.open()));
        this.picker.append(group);
        const pick = (score: number, tag: string) =>
          button(score < 0 ? tag : score + ' ' + tag, () => {
            if (this.g.submitSpectatorJudge(score, tag)) this.judge();
            this.picker.classList.add('hidden');
          });
        for (const b of this.numeric as HTMLElement[])
          this.picker.append(pick(Number(b.dataset.score), b.dataset.tag!));
        signs.forEach((group, i) => {
          if (allowedSign(group[0], opt)) for (const tag of group) this.picker.append(pick(-1 - i, tag));
        });
      });
      this.picker.append(choose);
    }
    this.picker.classList.remove('hidden');
  }
  private send(action: FanMsg['action'], value: number) {
    const msg: FanMsg = { type: 'fan', matchId: this.id, clientId: this.l.clientId, action, value };
    if (!this.apply(msg, true)) {
      this.toast('稍等一下再发送');
      return;
    }
    if (this.g.rules.mode === 'lan') this.l.send(msg);
    this.picker.classList.add('hidden');
  }
  private apply(msg: FanMsg, local = false) {
    const { g } = this,
      { clientId: id, action, value } = msg;
    if (g.inMenu || g.isReplaying || msg.matchId !== g.currentMatchId || !Number.isInteger(value)) return false;
    const m = this.room ? this.members.find((m) => m.clientId === id) : undefined;
    if (!m && (!local || this.room)) return false;
    const idx = m ? ['player0', 'player1'].indexOf(m.role) : g.rules.mode === 'pvp' ? g.rules.currentPlayer : 0;
    const name = m?.name || g.rules.getPlayerName(idx);
    const now = performance.now();
    if (now - (this.last.get(id) ?? -3000) < 1500) return false;
    if (action === 'support') {
      if (idx >= 0 || this.frozen || ![-1, 0, 1].includes(value)) return false;
      if (value < 0) this.support.delete(id);
      else this.support.set(id, value);
      this.burst(name + (value < 0 ? ' 保持中立' : ' 支持 ' + g.rules.getPlayerName(value)), value);
      this.snapshot();
    } else {
      const line = action === 'say' ? phrases.flat()[value] : action === 'clap' && idx < 0 ? '👏 👏 👏' : '';
      if (!line || (action === 'say' && (!this.options.chat || (value >= 12 && !this.options.banter))))
        return false;
      this.count(id);
      const side = this.support.get(id) ?? idx;
      if (action === 'clap') this.burst(name + '  ' + line, side);
      else {
        if (idx >= 0) g.triggerPlayerMood(idx, 'happy', 1.65);
        this.bubble(idx >= 0 ? '__player_' + idx + '__' : id, name + ' · ' + line, side);
        if (
          this.options.voice &&
          enabled('fan-voice') &&
          !g.sound.muted &&
          !document.hidden &&
          now > this.speechTime
        ) {
          this.speechTime = now + 2100;
          this.voiceOn = true;
          voice(line);
        }
      }
    }
    this.last.set(id, now);
    return true;
  }
  private node(cls: string, text: string, side: number) {
    const el = document.createElement('div');
    el.className = cls;
    el.textContent = text;
    el.style.setProperty('--side', side === 0 ? '#77d4ff' : side === 1 ? '#ff8a9e' : '#fce4a0');
    document.body.append(el);
    return el;
  }
  private bubble(id: string, text: string, side: number) {
    const el = this.node('fan-line', text, side),
      start = performance.now(),
      match = this.id;
    const tick = () => {
      if (this.g.inMenu || this.id !== match || performance.now() - start > 2450) {
        el.remove();
        return;
      }
      const [x, y] = (this.g.matchWinner === null && this.g.scene.bubbleAnchor(id)) || [
        side === 0 ? 22 : side === 1 ? 78 : 50,
        34,
      ];
      el.style.left = Math.min(82, Math.max(18, x)) + '%';
      el.style.top = Math.min(90, Math.max(17, y)) + '%';
      requestAnimationFrame(tick);
    };
    tick();
  }
  private burst(text: string, side: number) {
    const el = this.node('fan-burst', text, side);
    for (let i = 0; i < (this.g.scene.detailLevel ? 3 : 9); i++) {
      const star = document.createElement('i');
      star.textContent = '✦';
      star.style.left = 10 + i * 10 + '%';
      star.style.animationDelay = i * 0.055 + 's';
      el.append(star);
    }
    setTimeout(() => el.remove(), 2400);
  }
}
