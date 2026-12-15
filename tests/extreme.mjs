// Run from the project root with node tests/extreme.mjs.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const bundle = await build({
  stdin: { contents: `
    export { BilliardsPhysics } from './src/game/physics/BilliardsPhysics';
    export { EightBallRules } from './src/game/rules/EightBallRules';
    export { BilliardsAI } from './src/game/ai/BilliardsAI';
  `, resolveDir: process.cwd() },
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { BilliardsAI, BilliardsPhysics, EightBallRules } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);
let seed = 83641;
Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const layouts = [];
for (const [variant, ids] of [
  ['8ball', [0,1,2,3,8,9,10,11,12,13]], ['9ball', [0,1,2,3,4,5,6,7,8,9]],
  ['snooker', [0,1,2,3,4,5,6,16,17,18,19,20,21]],
]) {
  for (let i = 0; i < 12; i++) {
    const balls = [];
    for (const id of ids) {
      let x,z;
      do {
        x = (Math.random() - 0.5) * 2.4;
        z = (Math.random() - 0.5) * 1.16;
      } while (balls.some(b => Math.hypot(b.x - x,b.z - z) < 0.083));
      balls.push({id,x,z});
    }
    layouts.push({variant, balls, inHand: i === 11, call: i % 2 ? 'all' : 'off'});
  }
}
function play(ai, {variant, balls, inHand, call}) {
  const physics = new BilliardsPhysics();
  physics.setupCustomLayout(balls,variant === 'snooker');
  const rules = new EightBallRules();
  rules.reset('ai', undefined, variant);
  rules.isBreakShot = false;
  rules.currentPlayer = 1;
  if (variant === '8ball') rules.playerGroups = ['stripe','solid'];
  const before = JSON.stringify([physics.balls,rules]);
  const start = performance.now();
  const shot = ai.chooseShot(physics,rules,inHand,false,call);
  const ms = performance.now() - start;
  assert.equal(JSON.stringify([physics.balls,rules]), before, 'preview mutated live table');
  assert.ok(Math.abs(Math.hypot(shot.dirX, shot.dirZ) - 1) < 1e-6);
  assert.ok(shot.power > 0 && shot.power <= 1);
  if (inHand) {
    const {x,z} = shot.placeCue;
    assert.ok(physics.isValidCuePlacement(x,z,false,variant === 'snooker'));
    physics.placeCueBall(x,z);
  }
  const cleared = rules.isPlayerOnEightBall(1,physics.balls);
  const low = rules.getLowestBallId(physics.balls);
  physics.strikeCueBall(shot.dirX,shot.dirZ,shot.power,shot.spinX,shot.spinY);
  for (let i = 0; i < 1800 && physics.isMoving(); i++) physics.step(1/60);
  assert.ok(!physics.isMoving());
  const result = rules.evaluateShot(physics.telemetry,physics.balls,cleared,call,call === 'all' ? shot.targetPocket ?? 1 : null,low);
  return { ms, pot: !result.foul && (result.winner === 1 || result.continueTurn), foul:result.foul, winner:result.winner };
}
for (const difficulty of ['grandmaster','extreme']) {
  const ai = new BilliardsAI();
  ai.difficulty = difficulty;
  const rows = layouts.map(l => play(ai,l));
  const times = rows.map(r => r.ms).sort((a,b) => a-b);
  console.log(difficulty, rows.map(r => r.pot ? '+' : r.foul ? 'F' : '-').join(''),
    { legalPots: rows.filter(r => r.pot).length, fouls: rows.filter(r => r.foul).length,
      medianMs: Math.round(times[18]), maxMs: Math.round(times.at(-1)) });
  if (difficulty !== 'extreme') continue;
  for (const [variant,id] of [['8ball',8],['9ball',9]]) {
    const result = play(ai,{variant, balls:[{id:0,x:0,z:-0.3},{id,x:0,z:0.3}], inHand:false,call:'all'});
    assert.equal(result.winner,1,'must win straight called shot');
  }
  const blocked = play(ai,{variant:'9ball',balls:[
    {id:0,x:-0.6,z:0},{id:1,x:0.6,z:0},{id:3,x:0,z:0},{id:9,x:0.8,z:0.35}
  ],inHand:false,call:'all'});
  assert.equal(blocked.foul,false,'must escape via rail');
}
