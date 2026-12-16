import {badgeText} from '../career/Life'
import { Capacitor } from '@capacitor/core';
import type { PoolGame, HudSnapshot } from '../PoolGame';
import type { LanClient } from '../net/LanClient';
import { awards } from '../Honors';
import { by, button, enabled, Fans, native } from './Fans';
const poses = ['冠军时刻', '好友聚会', '胜者为王', '全员整活'];
function node(parent: HTMLElement, tag: string, text: string, cls = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  parent.append(el);
  return el;
}
export class Results {
  private id = '';
  private panel = node(document.body, 'div', '', 'honor-layer');
  private song = new Audio('audio/champion.mp3');
  private raf = 0;
  private fade = 0;
  private playing = false;
  private photoFlags = [true, true, true, true, true];
  private pose = 0;
  private date = '';

  private summary = by('honor-summary');
  constructor(
    private g: PoolGame,
    private l: LanClient,
    private fans: Fans,
  ) {
    this.panel.hidden = true;
    this.song.preload = 'auto';
    by('gameover-coin-card').before(this.summary);
    by('show-honors').onclick = () => this.details();
    by('show-photo').onclick = () => this.photo();
    for (const id of ['win-audio', 'fun-lines', 'fan-voice']) {
      const box = by(id) as HTMLInputElement;
      const key = 'billiards.' + id;
      if (localStorage.getItem(key) !== null) box.checked = localStorage.getItem(key) === '1';
      box.onchange = () => {
        localStorage.setItem(key, box.checked ? '1' : '0');
        if (!box.checked && id === 'fan-voice') fans.stop();
        if (!box.checked && id === 'win-audio') this.stopMusic();
      };
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.close(true);
    });
    window.addEventListener('probilliards-app-state', (e) => {
      if (!(e as CustomEvent).detail?.active) this.close(true);
    });
    this.song.onended = () => this.stopMusic(true);
  }
  update(s: HudSnapshot) {
    const g = this.g;
    if (!s.inMenu) this.fans.begin();
    if (g.sound.muted) this.fans.stop();
    if (this.playing) {
      if (g.sound.muted || g.sound.bgm.track === 'off' || this.id !== g.currentMatchId) this.stopMusic(true);
      else this.song.volume = Math.min(1, g.sound.bgm.volume * 1.4);
    }
    const end =
      !s.inMenu &&
      !s.isReplaying &&
      s.phase === 'game-over' &&
      s.matchWinner !== null &&
      s.mode !== 'practice' &&
      s.mode !== 'puzzle';
    for (const id of ['show-photo', 'show-honors']) by(id).classList.toggle('hidden', !end);
    this.summary.hidden = !end;
    if (!end || g.votePending || g.reconnectNotice) {
      if (!this.panel.hidden || this.playing) this.close();
      if (s.inMenu) this.fans.stop();
      return;
    }
    if (this.id === g.currentMatchId) return;
    this.id = g.currentMatchId;
    this.date = new Date().toLocaleDateString();
    this.pose = 0;
    this.fans.finish();
    by('emote-picker').classList.add('hidden');
    const { mvp, list } = this.data();
    this.summary.textContent =
      (mvp ? '★ MVP　' + mvp + '　 · 　' : '') + list.length + ' 项荣誉　 / 　' + g.book.rows.length + ' 杆';
    if (!g.finaleAlreadySeen) this.ceremony();
  }
  private data() {
    const g = this.g;
    const names = [g.rules.getPlayerName(0), g.rules.getPlayerName(1)];
    if (names[0] === names[1]) {
      names[0] += ' ①';
      names[1] += ' ②';
    }
    return {
      ...awards(
        g.book.rows,
        names,
        g.matchWinner!,
        g.ruleVariant === 'snooker',
        this.fans.votes(),
        this.fans.leaders(),
      ),
      names,
    };
  }
  private startMusic() {
    const b = this.g.sound.bgm,
      s = this.song;
    if (!enabled('win-audio') || document.hidden || b.track === 'off' || !b.volume || this.g.sound.muted)
      return;
    cancelAnimationFrame(this.fade);
    s.currentTime = 0;
    s.volume = Math.min(1, b.volume * 1.4);
    this.playing = true;
    b.duckForFinale(true);
    void s.play().catch(() => this.stopMusic(true));
  }
  private stopMusic(immediate = false) {
    const s = this.song;
    if (!this.playing && !immediate) return;
    this.playing = false;
    this.g.sound.bgm.duckForFinale(false);
    cancelAnimationFrame(this.fade);
    const start = performance.now(),
      v = s.volume;
    const tick = () => {
      const t = immediate ? 1 : Math.min(1, (performance.now() - start) / 320);
      s.volume = v * (1 - t);
      if (t >= 1) s.pause();
      else this.fade = requestAnimationFrame(tick);
    };
    tick();
  }
  close(immediate = false, letMusicFinish = false) {
    cancelAnimationFrame(this.raf);
    this.fans.stop();
    if (this.panel.classList.contains('cinema') && !this.panel.hidden) {
      this.g.stopFinale();
      this.g.sound.stopJudgeReaction();
    }
    if (!letMusicFinish) this.stopMusic(immediate);
    document.body.classList.remove('honor-running');
    this.panel.hidden = true;
    this.panel.replaceChildren();
    by('emote-picker').classList.add('hidden');
  }
  private open(cls: string) {
    this.panel.className = 'honor-layer ' + cls;
    this.panel.hidden = false;
    this.panel.replaceChildren();
  }
  private ceremony() {
    const g = this.g,
      clip = g.startClip(),
      { mvp, names, p, list } = this.data(),
      winner = g.matchWinner!;
    this.open('cinema');
    document.body.classList.add('honor-running');
    const subtitle = node(this.panel, 'div', clip ? '制胜一杆  /  REPLAY' : '荣耀时刻  /  FINAL', 'ribbon');
    const title = node(this.panel, 'div', '', 'honor-title');
    const skip = button('跳过  ›', () => this.close());
    this.panel.append(skip);
    const start = performance.now(),
      delay = clip ? 4200 : 0;
    let phase = -1,
      music = false;
    const tick = () => {
      if (
        g.inMenu ||
        g.votePending ||
        g.isReplaying ||
        g.currentMatchId !== this.id ||
        g.phase !== 'game-over'
      ) {
        this.close();
        return;
      }
      const t = performance.now() - start - delay;
      if (!music && t >= (clip ? -480 : 0)) {
        music = true;
        this.startMusic();
      }
      if (this.playing && (g.sound.muted || g.sound.bgm.track === 'off')) this.stopMusic(true);
      if (t >= 0 && phase === -1) {
        if (this.fans.room && (this.fans.options.chat || g.lanSeat === 'spectator')) {
          const chat = button('互动', () => this.fans.open());
          chat.className = 'celebrate-chat';
          this.panel.append(chat);
        }
        phase = 0;
        subtitle.textContent = '荣耀时刻  /  FINAL';
        this.panel.classList.add('gold');
        node(title, 'small', g.party.plan?.solo?'个人挑战 · 完成':'C H A M P I O N   ·   全场冠军');
        node(title, 'strong', names[winner]);
        if(g.life.badges[winner])node(title,'small',badgeText(g.life.badges[winner]));
        node(title, 'b', g.party.plan?.rounds?(g.party.plan.solo?g.party.d.bowling.scores[0]+' 分':g.party.d.bowling.scores.join('  :  ')):g.matchScores.join('  :  '));
        if (clip) g.sound.playJudgeReaction(9.5);
        for (let i = 0; i < (g.scene.detailLevel ? 10 : 32); i++) {
          const part = node(this.panel, 'i', '', 'confetti');
          part.style.left = ((i * 47) % 100) + '%';
          part.style.animationDelay = (i % 8) * 0.19 + 's';
        }
      }
      if (t > 3400 && phase === 0) {
        if(g.party.plan?.rounds){this.close();return}
        phase = 1;
        title.replaceChildren();
        title.classList.add('awards');
        node(title, 'small', mvp ? '★  全场 MVP  ★' : '全场冠军');
        node(title, 'strong', mvp || names[winner]);
        if (mvp) node(title, 'b', p.map((a, i) => names[i] + '  ' + a.score.toFixed(1) + ' 分').join('　　 '));
        else node(title, 'b', '本场没有可评选的击球记录');
        node(title, 'p', list.slice(mvp ? 2 : 1, 5).join('　 /  '));
      }
      if (t > 6350) {
        this.close(false, true);
        return;
      }
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  }
  private header(name: string) {
    const row = node(this.panel, 'header', '');
    node(row, 'b', name);
    if (this.fans.room && (this.fans.options.chat || this.g.lanSeat === 'spectator'))
      row.append(button('💬 互动', () => this.fans.open()));
    row.append(button('返回结算', () => this.close()));
  }
  private details() {
    this.open('report');
    this.header('本场荣誉  /  全场数据');
    const grid = node(this.panel, 'div', '', 'report-grid'),
      left = node(grid, 'section', ''),
      right = node(grid, 'section', '');
    const { list, names, p, quips } = this.data(),
      sn = this.g.ruleVariant === 'snooker';
    list.forEach((x) => node(left, 'div', x, 'medal'));
    if (enabled('fun-lines') && this.fans.options.banter) quips.forEach((x) => node(left, 'p', x));
    const table = node(right, 'table', '');
    const line = (items: string[]) => {
      const tr = node(table, 'tr', '');
      items.forEach((v) => node(tr, 'td', v));
    };
    line(['选手', ...names]);
    const fields: [string, (a: (typeof p)[number]) => string | number][] = [
      ['MVP 分', (a) => a.score.toFixed(1)],
      ['出杆', (a) => a.shots],
      [sn ? '进球得分' : '有效进球', (a) => a.value],
      [sn ? '单杆最高' : '最长连进', (a) => a.best],
      ['成功率', (a) => (a.shots ? Math.round(a.rate * 100) + '%' : '—')],
      ['防守压力', (a) => a.defense],
      ['合法制胜球', (a) => a.key],
      ['犯规', (a) => a.foul],
      ['白球落袋', (a) => a.scratch],
      ['送自由球', (a) => a.hand],
      ['平均瞄准', (a) => (a.timed ? (a.aim / a.timed).toFixed(1) + ' 秒' : '—')],
      ['最长瞄准', (a) => (a.timed ? a.maxAim.toFixed(1) + ' 秒' : '—')],
      ['平均力度', (a) => (a.shots ? Math.round((a.power / a.shots) * 100) + '%' : '—')],
    ];
    fields.forEach(([k, f]) => line([k, ...p.map((a) => String(f(a)))]));
    if (this.fans.room) line(['应援人数', ...this.fans.votes().map(String)]);
    node(
      right,
      'p',
      'MVP 按双方最高值折算，进球或得分 30、连进 20、成功率 20、防守压力 15、制胜球 5，另按无犯规杆占比计 10 分。同分共享。',
    );
    node(
      right,
      'p',
      '成功率按有效得分杆数计算。防守压力指合法未进球后对手下一杆犯规。瞄准仅统计真人有效操作时间。应援与荣誉不影响奖励币。',
    );
  }
  private photo() {
    this.open('photo');
    this.header('赛后合影');
    const box = node(this.panel, 'div', '', 'photo-box'),
      canvas = document.createElement('canvas'),
      opts = node(box, 'aside', '');
    box.prepend(canvas);
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d')!,
      g = this.g,
      w = g.matchWinner!,
      { names } = this.data();
    const people = [w, 1 - w].map((i) => ({ name: names[i], kind: g.portraits[i],badge:g.life.badges[i] }));
    if (this.fans.room)
      for (const m of this.fans.members.filter((m) => m.role === 'spectator'))
        people.push({ name: m.name, kind: m.avatarEmoji || 'smile',badge:m.equipment?.badge });
    const note = node(opts, 'small', '仅保存在本机');
    const paint = () => {
      const pose = this.pose;
      try {
        g.scene.render();
        ctx.drawImage(g.scene.renderer.domElement, 0, 0, 1280, 720);
        const bg = ctx.createLinearGradient(0, 0, 0, 720);
        bg.addColorStop(0, '#04091bfa');
        bg.addColorStop(0.55, ['#0f254288', '#04495488', '#4c270988', '#39184d88'][pose]);
        bg.addColorStop(1, '#05091afc');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 1280, 720);
        ctx.strokeStyle = '#facd7388';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 24, 1232, 672);
        ctx.fillStyle = '#ffdf94';
        ctx.textAlign = 'center';
        ctx.font = 'bold 26px system-ui';
        ctx.fillText('PRO  3D  BILLIARDS     /     ' + poses[pose], 640, 80);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 44px system-ui';
        ctx.fillText(
          this.photoFlags[1]
            ? names[0] + '    ' + g.matchScores.join(' : ') + '    ' + names[1]
            : '✦   荣 耀 时 刻   ✦',
          640,
          152,
          1040,
        );
        const labels = g.scene.matchStage.photograph(
          g.scene.renderer,
          people.map((m) => m.kind),
          pose,
          ctx,
        );
        if (this.photoFlags[0])
          labels.forEach(([x, y, width], i) => {
            ctx.fillStyle = i ? '#fff' : '#ffe09a';
            ctx.font = 'bold 26px system-ui';
            ctx.fillText(
              (i === 0 ? '♛ ' : '') +
                (people[i].name.length > 9
                  ? Array.from(people[i].name).slice(0, 8).join('') + '…'
                  : people[i].name),
              x,
              Math.min(605, y),
              width,
            );
          });
        if(this.photoFlags[4])labels.forEach(([x,y,width],i)=>{
          ctx.fillStyle='#abebff';ctx.font='bold 18px system-ui'
          ctx.fillText(badgeText(people[i].badge),x,Math.min(605,y)+21,width)
        })
        ctx.fillStyle = '#ffdf94';
        ctx.font = '24px system-ui';
        ctx.fillText(
          [
            this.photoFlags[2] ? this.date : '',
            this.photoFlags[3] && this.fans.room && this.l.activeCode ? '房间 #' + this.l.activeCode : '',
          ]
            .filter(Boolean)
            .join('     ·     '),
          640,
          655,
        );
      } catch {
        note.textContent = '设备无法生成合影，请返回结算';
        save.disabled = true;
      }
    };
    const styles = node(opts, 'div', '', 'poses');
    poses.forEach((name, i) => {
      const b = button(name, () => {
        this.pose = i;
        Array.from(styles.children).forEach((el) => el.classList.toggle('chosen', el === b));
        paint();
      });
      b.classList.toggle('chosen', i === this.pose);
      styles.append(b);
    });
    ['昵称', '比分', '日期', '房间号','等级称号'].forEach((name, i) => {
      if (i === 3 && (!this.fans.room || !this.l.activeCode)) return;
      const label = node(opts, 'label', name),
        box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = this.photoFlags[i];
      box.onchange = () => {
        this.photoFlags[i] = box.checked;
        paint();
      };
      label.prepend(box);
    });
    const save = button('保存合影', async () => {
      save.disabled = true;
      try {
        const data = canvas.toDataURL('image/jpeg', 0.94);
        if (Capacitor.getPlatform() === 'android') await native.savePhoto({ jpeg: data.split(',')[1] });
        else {
          const link = document.createElement('a');
          link.download = 'Billiards-' + Date.now() + '.jpg';
          link.href = data;
          link.click();
        }
        note.textContent = Capacitor.getPlatform() === 'android' ? '已保存合影' : '已发起下载';
      } catch {
        note.textContent = '未保存，可重试或返回结算';
      } finally {
        save.disabled = false;
      }
    });
    opts.append(save);
    paint();
  }
}
