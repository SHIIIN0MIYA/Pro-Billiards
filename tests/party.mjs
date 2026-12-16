import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({
  stdin: {
    contents: ['party/Rules', 'physics/BilliardsPhysics', 'wallet/SecureWallet', 'replay/ReplayManager']
      .map((s) => "export * from './src/game/" + s + "'")
      .join('\n'),
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const mem = new Map();
globalThis.localStorage = {
  setItem: (k, v) => mem.set(k, v),
  getItem: (k) => mem.get(k) ?? null,
  removeItem: (k) => mem.delete(k),
};
const {
  pool,
  cards,
  fresh,
  rng,
  resolveCard,
  bowl,
  rackPins,
  BilliardsPhysics,
  SecureWallet,
  observe,
  captureBallsSnapshot,
  bakeReplayTimeline,
} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const cfg = { rules: pool, cards: true, seconds: 10, rounds: 0 };
for (let n = 0; n < 32; n++) {
  const a = fresh(cfg, 'match' + n, 1),
    b = fresh(cfg, 'match' + n, 1);
  assert.deepEqual(a, b);
  assert.equal(new Set(pool.map((_, i) => fresh(cfg, 'match' + n, i + 1).surface)).size, 8);
  for (const hand of a.hands) assert.equal(new Set(hand).size, 3);
  assert.ok(fresh({ ...cfg, seconds: 0 }, String(n), 1).hands.every((h) => !h.includes('time')));
}
const d = fresh(cfg, 'match', 1);
assert.equal(Object.keys(cards).length, 10);
resolveCard(d, 'shield', 0);
resolveCard(d, 'mirror', 1);
assert.deepEqual(d.effects[0], []);
resolveCard(d, 'mirror', 1);
assert.deepEqual(d.effects[0], ['mirror']);
resolveCard(d, 'time', 0);
assert.equal(d.ms, 15000);
const p = new BilliardsPhysics();
const radius = p.pockets[0].dropRadius,
  normal = p.cushions.length;
for (const [surface, r] of [
  ['wide', 1.65],
  ['narrow', 0.68],
  ['', 1],
]) {
  p.configure(surface);
  assert.ok(Math.abs(p.pockets[0].dropRadius - radius * r) < 1e-9);
  assert.equal(p.cushions.length, normal);
}
const sim = (surface, boost = false, mirror = false, precision = false) => {
  p.configure(surface, boost, mirror, precision);
  p.setupRack('8ball', rng('seed'));
  const ballsBefore = captureBallsSnapshot(p.balls);
  p.strikeCueBall(1, 0, 0.11, 0, 0, 5);
  const v = p.balls[0].vx;
  let i = 0;
  while (p.isMoving() && ++i < 4000) p.step(1 / 60);
  assert.ok(!p.isMoving());
  return { v, x: p.balls[0].x, ballsBefore };
};
const ice = sim('ice'),
  sand = sim('sand'),
  plain = sim('');
assert.ok(ice.x > plain.x && plain.x > sand.x);
assert.ok(Math.abs(sim('', true).v / plain.v - 1.85) < 0.001);
assert.deepEqual(plain, sim(''));

// Verify Spring 1.26x trampoline cushion boosts speed and still settles cleanly (zero infinite loop)
p.configure('spring');
p.setupRack('8ball', rng('spring'));
for (const b of p.balls.slice(1)) {
  b.pocketed = true;
  b.y = -2;
}
p.placeCueBall(-0.55, 0.52);
p.strikeCueBall(0.2, 0.98, 0.45, 0, 0, 5);
let spPreHit = Math.hypot(p.balls[0].vx, p.balls[0].vz);
let spMax = spPreHit;
let spSteps = 0;
while (p.isMoving() && ++spSteps < 5000) {
  p.step(1 / 60);
  const cur = Math.hypot(p.balls[0].vx, p.balls[0].vz);
  if (cur > spMax) spMax = cur;
}
assert.ok(!p.isMoving(), 'spring rail shot must settle cleanly');
assert.ok(spMax > spPreHit * 1.08 && spMax <= 12.25, 'spring rail must accelerate on rebound within safety cap');

// Verify Mirror physics (Scheme A): spin inversion + cushion tangential reversal + ball-ball cut mirror
const runMirrorCheck = (mirrorOn) => {
  p.configure(mirrorOn ? 'mirror' : '');
  p.setupRack('8ball', rng('mirror'));
  for (const b of p.balls.slice(2)) {
    b.pocketed = true;
    b.y = -2;
  }
  p.placeCueBall(-0.3, 0);
  p.balls[1].x = 0.2;
  p.balls[1].z = 0.025; // slight off-center cut
  p.balls[1].pocketed = false;
  p.balls[1].y = 0.028575;
  p.strikeCueBall(1, 0, 0.45, 0.5, 0.5, 5);
  const initWy = p.balls[0].wy;
  let objVzAfterHit = 0;
  for (let k = 0; k < 40; k++) {
    p.step(1 / 60);
    if (!objVzAfterHit && Math.hypot(p.balls[1].vx, p.balls[1].vz) > 0.2) {
      objVzAfterHit = p.balls[1].vz;
    }
  }
  // Also test angled cushion tangential reversal
  p.configure(mirrorOn ? 'mirror' : '');
  p.placeCueBall(0, 0.4);
  p.balls[1].pocketed = true;
  p.balls[1].y = -2;
  p.strikeCueBall(0.7, 0.714, 0.35, 0, 0, 5);
  for (let k = 0; k < 25; k++) p.step(1 / 60);
  return { initWy, objVzAfterHit, railVx: p.balls[0].vx };
};
const mNormal = runMirrorCheck(false);
const mFlip = runMirrorCheck(true);
assert.ok(mNormal.initWy * mFlip.initWy < 0, 'mirror must invert sidespin');
assert.ok(mNormal.objVzAfterHit * mFlip.objVzAfterHit < 0, 'mirror must flip cut-shot lateral direction');
assert.ok(mNormal.railVx > 0 && mFlip.railVx < 0, 'mirror must reverse cushion tangential rebound');
p.configure('');
const replay = (surface) =>
  bakeReplayTimeline({
    shots: [
      {
        surface,
        ballsBefore: plain.ballsBefore,
        dirX: 1,
        dirZ: 0,
        power: 0.11,
        spinX: 0,
        spinY: 0,
        elevationDeg: 5,
        aimAngle: 0,
        shotIndex: 0,
        shooterIndex: 0,
        pottedBallIds: [],
      },
    ],
  });
assert.ok(replay('ice').totalDuration > replay('sand').totalDuration);
rackPins(p);
assert.equal(p.balls.filter((b) => !b.pocketed).length, 11);
const pins = captureBallsSnapshot(p.balls);
rackPins(p);
assert.deepEqual(captureBallsSnapshot(p.balls), pins);
p.telemetry.pocketedBallIds = [0, 2];
p.telemetry.cushionHitBallIds.add(2);
const r = observe(p, 0, 0.63);
assert.equal(r.scratch, true);
assert.equal(r.pot, 1);
assert.equal(r.bank, true);
assert.equal(r.zone, -1);
const b = d.bowling,
  config = { ...cfg, rounds: 3 };
for (let i = 0; i < 3; i++)
  for (let who of [0, 1]) assert.equal(bowl(b, who, 10, false, config).result.winner, null);
assert.deepEqual(b.scores, [510, 510]);
assert.equal(b.round, 4);
assert.equal(bowl(b, 0, 6, false, config).reset, false);
assert.equal(bowl(b, 0, 4, false, config).next, 1);
bowl(b, 1, 5, false, config);
assert.equal(bowl(b, 1, 5, true, config).result.winner, 0);
assert.deepEqual(b.scores, [635, 615]);
await SecureWallet.init();
const win = (id) => SecureWallet.claimParty(id, 'extreme', 1);
const wins = await Promise.all([win('one'), win('one'), win('two'), win('three')]);
assert.deepEqual(
  wins.map((x) => x.delta),
  [150, 0, 50, 0],
);
assert.equal(SecureWallet.hasMasterSkin(), false);
console.log('Party rules, cards, physics, replays, bowling, spectator telemetry and wallet checks passed.');
