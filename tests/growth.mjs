// Run with node tests/growth.mjs. No access to user data or external services.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({
  stdin: {
    contents: [
      'career/Growth',
      'career/Ability',
      'career/Archive',
      'career/CareerManager',
      'wallet/SecureWallet',
    ]
      .map((name) => "export * from './src/game/" + name + "'")
      .join('\n'),
    resolveDir: process.cwd(),
  },
  platform: 'node',
  format: 'esm',
  write: false,
  bundle: true,
});
const db = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k) => db.get(k) ?? null,
    setItem: (k, v) => db.set(k, v),
    removeItem: (k) => db.delete(k),
  },
});
const api = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const {
  level,
  threshold,
  titles,
  create,
  cycle,
  settle,
  tasks,
  rotate,
  puzzle,
  ratings,
  SecureWallet: w,
} = api;
const baseline = api.loadCareerStats();
const stats = {
  ...baseline,
  matchesPlayed: 10,
  matchesWon: 6,
  unlockedAchievements: ['a'],
  extremeWins: 2,
  totalPottedBalls: 42,
};
const monday = new Date(2026, 11, 14, 12);
const g = create(stats, monday);
assert.equal(g.xp, 180 + 90 + 50 + 200 + 84);
assert.equal(titles(g, stats).length, 30);
assert.equal(titles(g, baseline).find((t) => t.name === '弑神者').ok, false);
assert.equal(titles(g, stats).find((t) => t.name === '弑神者').ok, true);
assert.equal(api.poolSize, 35);
for (let i = 1; i <= 100; i++) {
  assert.equal(level(threshold(i)), i);
  if (i > 1) assert.equal(level(threshold(i) - 1), i - 1);
}
assert.equal(level(1e8), 100);
api.checkProfile(g);
assert.throws(() => api.checkProfile({ ...g, day: null }));
const skill = {
  attack: true,
  breakShot: false,
  difficulty: 0,
  bank: 0,
  long: 0,
  pots: 1,
  stop: 0.8,
  position: true,
};
const row = { skill, who: 0, key: 0, value: 1, rack: 1, aim: 1, power: 0.5, foul: false, scratch: false };
const opponent = { name: '球手', id: 'a'.repeat(32) };
const match = { id: 'm1', rows: [row], winner: 0, side: 0, rule: '8ball', lan: true, opponent };
for (const data of [{ sandbox: true }, { conceded: true }, { rows: [] }, { side: -1, watch: true }])
  assert.equal(settle(g, { ...match, ...data, id: JSON.stringify(data) }, monday), null);
assert.equal(g.played, 0);
assert.equal(g.watch, 1);
const xp = settle(g, match, monday);
assert.ok(xp > 0);
assert.equal(settle(structuredClone(g), match, monday), null);
assert.equal(ratings(g.aggregate)[0].score, null);
for (let i = 2; i <= 15; i++)
  settle(g, { ...match, id: 'm' + i, winner: i % 2, opponent: { ...opponent, name: '改名' } }, monday);
assert.equal(g.rivals[opponent.id].name, '改名');
assert.equal(g.rivals[opponent.id].total.recent.length, 10);
assert.equal(g.rivals[opponent.id].rules['8ball'].played, 15);
assert.deepEqual(
  ratings(g.aggregate).map((v) => v.score),
  [100, 100, 80, null, null, 100],
);
settle(g, { ...match, id: 'next', opponent: { name: '改名', id: 'b'.repeat(32) }, rule: '9ball' }, monday);
assert.equal(Object.keys(g.rivals).length, 2);
const denied = { ...match, id: 'shutout', side: 1 };
assert.equal(settle(g, denied, monday), null);
assert.equal(g.rivals[opponent.id].total.played, 16);
assert.equal(g.played, 16);
assert.equal(puzzle(g, g.day.key, 0, monday), 30);
assert.equal(puzzle(g, g.day.key, 0, monday), 0);
puzzle(g, null, 1, monday);
puzzle(g, null, 1, monday);
assert.equal(g.day.metrics.puzzle, 1);
const test = create(baseline, monday);
let coins = 0,
  extra = 0;
for (let day = 0; day < 7; day++) {
  const date = new Date(2026, 11, 14 + day, 12);
  assert.ok(rotate(test, date));
  assert.equal(test.week.key, '2026-12-14');
  for (let seed = 0; seed < 120; seed++) {
    test.day.swap = -1;
    const defaults = tasks(test, String(seed))
      .slice(0, 4)
      .map((t) => t.metric);
    for (let i = 0; i < 4; i++) {
      test.day.swap = i;
      const changed = tasks(test, String(seed))
        .slice(0, 4)
        .map((t) => t.metric);
      assert.equal(new Set(changed).size, 4);
      assert.notEqual(changed[i], defaults[i]);
      changed[i] = defaults[i];
      assert.deepEqual(changed, defaults);
    }
  }
  test.day.swap = -1;
  for (let n = 0; n < 4; n++)
    settle(
      test,
      {
        ...match,
        id: day + '-' + n,
        lan: false,
        ai: 'grandmaster',
        rows: Array.from({ length: 8 }, (_, i) => ({
          ...row,
          key: i === 7 ? 8 : 0,
          skill: { ...skill, long: 1, bank: 1, blocked: true },
        })),
        rule: ['8ball', '9ball', 'snooker', '8ball'][n],
      },
      date,
    );
  const list = tasks(test, 'sample');
  for (const t of list) {
    if (t.weekly && day < 6) continue;
    assert.equal(api.careerReward(t.slot, t.period, date), t.coins);
    coins += t.coins;
    extra += t.xp;
  }
  extra += 50;
}
assert.equal(coins, 1260);
assert.equal(extra, 2110);
assert.ok(!rotate(test, monday));
assert.ok(rotate(test, new Date(2026, 11, 21)));
assert.deepEqual(test.week.metrics, {});
assert.equal(cycle(new Date(2027, 0, 1)).week, '2026-12-28');
await w.init();
for (const [slot, key, amount] of [
  ['D0', cycle().day, 25],
  ['W1', cycle().week, 200],
  ['L1', 'once', 100],
]) {
  const res = await Promise.all([w.claimCareerReward(slot, key), w.claimCareerReward(slot, key)]);
  assert.deepEqual(
    res.map((r) => r.delta),
    [amount, 0],
  );
}
await assert.rejects(w.claimCareerReward('D3', '2001-01-01'));
w.enterTestMode();
await assert.rejects(w.claimCareerReward('L2', 'once'));
await w.exitTestMode();
api.install({ [api.lifeKey]: 'old' });
db.set('pb18.recovery', JSON.stringify({ [api.lifeKey]: 'old' }));
db.set(api.lifeKey, 'partial');
api.rollback();
assert.equal(db.get(api.lifeKey), 'old');
assert.equal(db.has('pb18.recovery'), false);
console.log('Growth OK: 28 matches in 7 days, maximum additional mission rewards', coins, 'coins', extra, 'XP');
