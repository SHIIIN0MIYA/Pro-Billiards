import type { PoolGame } from '../PoolGame';
import { AVATAR_EMOJIS } from '../constants';

const icons: Record<string, string> = {
  本场: 'M3 4h18v16H3z M12 4v16 M6 8h1 M17 16h1',
  操控: 'M4 7h16M4 17h16 M9 4v6 M16 14v6',
  声音: 'M4 9h4l5-5v16l-5-5H4z M16 8q4 4 0 8 M19 5q7 7 0 14',
  画面: 'M3 4h18v13H3z M8 21h8 M12 17v4',
  装扮: 'M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z',
  观战: 'M2 12Q12-2 22 12Q12 26 2 12Z M9 12a3 3 0 1 1 6 0a3 3 0 1 1-6 0',
  回放: 'M5 6v6h6 M5 12a8 8 0 1 1 2 6 M11 9l5 3-5 3z',
};
const byId = (id: string) => document.getElementById(id)!;
const set = (id: string, value: string) => {
  byId(id).textContent = value;
};
interface RoomInfo {
  voter: boolean;
  action: string;
  code: string;
  online: boolean;
  host: boolean;
  players: string;
  network: string;
  hasBet: boolean;
  seat: string;
}
export class MatchSettings {
  private root = byId('settings-modal');
  private nav = this.root.querySelector('nav')!;
  private article = this.root.querySelector('article')!;
  private parent = 'match';
  private confirmAction?: () => void;
  private timer = 0;
  constructor(
    private game: PoolGame,
    private room: () => RoomInfo,
  ) {
    this.root.addEventListener('click', (e) => {
      const b = (e.target as Element).closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.tab) {
        this.parent = d.tab;
        this.show(d.tab);
      }
      if (d.open) this.show(d.open);
      if ('up' in d) this.show(this.parent);
      if ('cancel' in d || 'confirm' in d) {
        const cb = this.confirmAction;
        this.confirmAction = undefined;
        byId('ms-confirm').hidden = true;
        if ('confirm' in d) cb?.();
      }
      if (d.link) {
        if (d.link !== 'btn-practice-coach') this.close();
        byId(d.link).click();
      }
      if (d.speed) this.game.setReplaySpeed(Number(d.speed));
      if (!this.root.classList.contains('hidden')) this.refresh();
    });
  }
  confirm(title: string, action: () => void) {
    this.confirmAction = action;
    const panel = byId('ms-confirm');
    panel.querySelector('h2')!.textContent = title;
    panel.hidden = false;
  }
  close() {
    window.clearInterval(this.timer);
    this.game.sound.stopAudiencePreview();
    this.root.classList.add('hidden');
    byId('ms-confirm').hidden = true;
    this.confirmAction = undefined;
  }
  open() {
    const g = this.game;
    const home = g.inMenu,
      replay = g.isReplaying,
      watch = !home && g.lanSeat === 'spectator';
    this.nav.replaceChildren();
    const tabs: Record<string, string> = {
      match: replay ? '回放' : watch ? '观战' : '本场',
      controls: '操控',
      audio: '声音',
      graphics: '画面',
      gear: '装扮',
    };
    if (watch || replay || (!home && g.phase === 'game-over')) delete tabs.controls;
    if (replay) delete tabs.gear;
    for (const [key, name] of Object.entries(tabs)) {
      const b = document.createElement('button');
      b.dataset.tab = key;
      b.innerHTML =
        '<svg viewBox="0 0 24 24"><path d="' +
        icons[name] +
        '"/></svg>' +
        (home && key === 'match' ? '通用' : name);
      this.nav.append(b);
    }
    this.root.classList.remove('hidden');
    this.parent = 'match';
    this.show('match');
    window.clearInterval(this.timer);
    const wasOver = g.phase === 'game-over';
    if (!home)
      this.timer = window.setInterval(() => {
        if (!replay && !wasOver && g.phase === 'game-over') this.close();
        else if (g.isReplaying !== replay) this.close();
        else if (!replay && g.rules.mode === 'lan') this.refreshNetwork(this.room());
      }, 1000);
  }
  private show(page: string) {
    this.game.sound.stopAudiencePreview();
    this.nav
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === this.parent)));
    this.article.querySelectorAll('section').forEach((s) => (s.hidden = s.dataset.page !== page));
    this.article.scrollTop = 0;
    this.refresh();
  }
  private refreshNetwork(room: RoomInfo) {
    set('ms-network', room.network);
    set(
      'ms-log',
      Array.from(byId('net-log').lastElementChild!.children)
        .map((el) => el.textContent)
        .join('\n') || '暂无连接记录',
    );
  }
  private refresh() {
    const g = this.game,
      s = g.getHudSnapshot();
    const home = s.inMenu,
      replay = s.isReplaying;
    const room = !home && !replay && (s.mode === 'lan' || s.arenaModeActive) ? this.room() : undefined;
    const watch = !!room && s.isSpectator;
    const end = !home && s.phase === 'game-over';
    const practice = !home && !replay && s.mode === 'practice',
      puzzle = !home && !replay && s.mode === 'puzzle';
    const snooker = s.ruleVariant === 'snooker';
    const flags: Record<string, boolean> = {
      home,
      replay,
      practice,
      puzzle,
      room: !!room,
      watch,
      online: !!room?.online,
      logs: !!room?.online && !!room.host,
      voter: !!room?.voter,
      defaults: !room && !replay && !practice && !puzzle,
      ai: home || s.mode === 'ai',
      pocket: !snooker,
      audience: home || !!room,
      referee: !practice && !puzzle && !replay,
      cue: !watch,
      library: !s.arenaModeActive && s.mode !== 'lan',
    };
    this.root
      .querySelectorAll<HTMLElement>('[data-show]')
      .forEach((el) => (el.hidden = !!el.dataset.show && !flags[el.dataset.show]));
    const rule = snooker ? '斯诺克' : s.ruleVariant === '9ball' ? '美式 9 球' : '美式 8 球';
    set(
      'ms-mode',
      home
        ? '主菜单'
        : replay
          ? '比赛回放'
          : room
            ? (room.online ? '联机' : '擂台') + ' · ' + (watch ? '观战' : '选手')
            : puzzle
              ? '残局挑战'
              : practice
                ? '自由练习'
                : s.mode === 'ai'
                  ? '人机对战'
                  : '双人同屏',
    );
    set(
      'ms-info',
      home
        ? '通用偏好'
        : replay
          ? '只读播放'
          : puzzle
            ? s.activePuzzle?.title || ''
            : rule +
              (room
                ? '　/　' +
                  (end ? '本局结束' : '第 ' + s.rackNumber + ' 局') +
                  (room.code ? '　·　房间 #' + room.code : '')
                : ''),
    );
    set(
      'ms-title',
      home
        ? '开局默认值'
        : replay
          ? '录像播放'
          : practice
            ? '练习工具'
            : puzzle
              ? '本关挑战'
              : room
                ? end
                  ? '本场赛果'
                  : '当前对局'
                : '对局设置',
    );
    set(
      'ms-description',
      home
        ? '用于下一场单机比赛'
        : room
          ? ['', '单局决胜', '', '三局两胜', '', '五局三胜'][s.matchFormat] + '　·　' + room.seat
          : flags.defaults
            ? '更换规则或赛制需重新开局'
            : '',
    );
    if (room) {
      byId('ms-players').innerHTML = room.players;
      this.refreshNetwork(room);
      set(
        'ms-rule',
        rule +
          (snooker
            ? ' · 15 红球'
            : ' · ' +
              (s.callPocketMode === 'all'
                ? '全程指袋'
                : s.callPocketMode === 'off'
                  ? '关闭指袋'
                  : s.ruleVariant === '9ball'
                    ? '仅剩 9 号时指袋'
                    : '仅黑 8 指袋')),
      );
      set('ms-scope', end ? '后续安排' : '重开范围');
      set(
        'ms-effect',
        end
          ? s.matchWinner === null
            ? '双方准备后进入下一局'
            : '双方同意后开始新比赛'
          : '仅第 ' +
              s.rackNumber +
              ' 局，保留 ' +
              s.matchScores.join(' : ') +
              (room.hasBet ? ' 和本场竞猜' : ' 的比分'),
      );
      for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-link^="btn-spec"]'))
        b.classList.toggle(
          'active',
          (b.dataset.link === 'btn-spec-follow') === (g.spectatorViewMode === 'follow'),
        );
    }
    if (s.activePuzzle) {
      set('ms-target', s.activePuzzle.description);
      set(
        'ms-par',
        '★ 标准 ' +
          s.activePuzzle.parShots +
          ' 杆　·　剩余 ' +
          Math.max(0, s.activePuzzle.maxShots - s.puzzleShotsTaken) +
          ' 杆',
      );
    }
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-speed]'))
      b.classList.toggle('active', Number(b.dataset.speed) === g.replaySpeed);
    this.root.querySelector('[data-link="btn-practice-coach"]')!.textContent = g.positionCoachEnabled
      ? '已开启'
      : '已关闭';
    this.root.querySelectorAll<HTMLButtonElement>('[data-selected]').forEach((b) => {
      const id = b.dataset.selected;
      const active = id ? byId(id).querySelector<HTMLButtonElement>('button.active') : null;
      const text =
        id === 'avatar-emoji-selector' ? AVATAR_EMOJIS[s.avatarEmoji].name : active?.textContent?.trim();
      b.textContent = (text || active?.title || '查看') + '  ›';
    });
    byId('btn-snooker-concede').hidden = home || !snooker || watch || replay || practice || puzzle || end;
    byId('btn-replay-shot').hidden = home || replay || !!room || !s.canReplay;
    byId('btn-back-home').hidden = home || replay;
    byId('btn-restart-match').hidden = home || replay || (!!room && !room.voter);
    set('btn-back-home', room?.online && !end ? (watch ? '暂离观战 20 秒' : '暂离 20 秒') : '返回主页');
    set('btn-restart-match', room?.action || (puzzle ? '重试本关' : '重新开局'));
    set(
      'btn-apply-close',
      home ? '返回主页' : replay ? '继续播放' : end ? '返回结算' : watch ? '继续观战' : '返回球桌',
    );
  }
}
