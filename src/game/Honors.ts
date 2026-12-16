export type ShotRow = {
  skill?:import('./career/Ability').Skill;
  who: number;
  value: number;
  foul: boolean;
  scratch: boolean;
  power: number;
  aim: number | null;
  key: number;
  hand: boolean;
  rack: number;
  rev: number;
  seq: number;
};
export class Scorebook {
  id = '';
  rack = 0;
  rev = 0;
  rows: ShotRow[] = [];
  begin(id: string, rack: number, restart = false) {
    if (this.id !== id) {
      this.id = id;
      this.rows = [];
      this.rev = 0;
    } else if (restart) {
      this.rows = this.rows.filter((x) => x.rack !== rack);
      this.rev++;
    }
    this.rack = rack;
  }
  snapshot() {
    return { rows: this.rows, rev: this.rev };
  }
  add(data: Omit<ShotRow, 'rack' | 'seq' | 'rev'>) {
    const shot = { ...data, rack: this.rack, seq: this.rows.length, rev: this.rev };
    this.rows.push(shot);
    return shot;
  }
  accept(row: ShotRow) {
    if (row.rack !== this.rack || row.rev !== this.rev || row.seq !== this.rows.length) return false;
    this.rows.push(row);
    return true;
  }
}
export function summarize(rows: ShotRow[]) {
  const players = [0, 1].map(() => ({
    shots: 0,
    success: 0,
    value: 0,
    run: 0,
    best: 0,
    foul: 0,
    scratch: 0,
    aim: 0,
    timed: 0,
    maxAim: 0,
    power: 0,
    key: 0,
    defense: 0,
    hand: 0,
    peak: 0,
    rate: 0,
    score: 0,
  }));
  let prev: ShotRow | undefined;
  for (const r of rows) {
    const a = players[r.who];
    a.shots++;
    a.power += r.power;
    if (r.foul) a.foul++;
    if (r.scratch) a.scratch++;
    if (r.hand) a.hand++;
    if (r.key) a.key++;
    if (r.aim !== null) {
      a.aim += r.aim;
      a.maxAim = Math.max(a.maxAim, r.aim);
      a.timed++;
    }
    if (prev && prev.rack === r.rack && prev.who !== r.who && !prev.foul && !prev.value && r.foul)
      players[prev.who].defense++;
    a.run = r.value + (prev?.who === r.who && prev.rack === r.rack ? a.run : 0);
    if (!r.value) a.run = 0;
    a.best = Math.max(a.best, a.run);
    a.value += r.value;
    a.peak = Math.max(a.peak, r.value);
    if (r.value) a.success++;
    prev = r;
  }
  for (const p of players) p.rate = p.success / Math.max(1, p.shots);
  const metrics = [
    ['value', 30],
    ['best', 20],
    ['rate', 20],
    ['defense', 15],
    ['key', 5],
  ] as const;
  for (const a of players) {
    if (!a.shots) continue;
    a.score = 10 * (1 - a.foul / a.shots);
    for (const [k, w] of metrics) a.score += (w * a[k]) / Math.max(players[0][k], players[1][k], 0.00001);
    a.score = Math.round(a.score * 10) / 10;
  }
  return players;
}
export function awards(
  rows: ShotRow[],
  names: string[],
  winner: number,
  snooker: boolean,
  votes: number[],
  fans: string[],
) {
  const p = summarize(rows),
    list: string[] = ['🏆 冠军 · ' + names[winner]];
  function top(label: string, values: number[], min = 1) {
    const max = Math.max(...values);
    if (max < min) return '';
    const who = names.filter((_, i) => values[i] === max).join(' & ');
    list.push(label + ' · ' + who);
    return who;
  }
  const mvp = top(
    '★ MVP',
    p.map((a) => a.score),
    0.1,
  );
  top(
    snooker ? '单杆之王' : '连进之王',
    p.map((a) => a.best),
    snooker ? 8 : 2,
  );
  top(
    '精准球手',
    p.map((a) => (a.shots >= 3 ? a.rate : 0)),
    0.5,
  );
  top(
    '关键先生',
    p.map((a) => a.key),
  );
  top(
    '防守压力',
    p.map((a) => a.defense),
  );
  top(
    '快枪手',
    p.map((a) => (a.timed >= 3 && a.aim > 0 ? a.timed / a.aim : 0)),
    0.001,
  );
  top(
    '高光一击',
    p.map((a) => a.peak),
    snooker ? 6 : 2,
  );
  top('人气之星', votes);
  if (fans.length) list.push('气氛担当 · ' + fans.join(' & '));
  const quips = p
    .map((a, i) =>
      a.scratch
        ? names[i] + ' 的白球也想得分，自己进袋 ' + a.scratch + ' 次。'
        : a.hand >= 2
          ? names[i] + ' 送出 ' + a.hand + ' 次自由球，今天很有分享精神。'
          : a.maxAim >= 10
            ? names[i] + ' 最长瞄了 ' + a.maxAim.toFixed(1) + ' 秒，球桌都屏住了呼吸。'
            : a.shots >= 3 && !a.foul
              ? names[i] + ' 打了 ' + a.shots + ' 杆零犯规，裁判可以歇一歇了。'
              : '',
    )
    .filter(Boolean);
  return { p, mvp, list, quips };
}
