// node tests/comfort.mjs — exercise the frame budget and the Capacitor boundary without a phone.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      export * from './src/game/Comfort';
      export * from './src/game/native/MobileBridge';
    `,
  },
  platform: 'node',
  format: 'esm',
  bundle: true,
  write: false,
  plugins: [
    {
      name: 'fake-device',
      setup(b) {
        b.onResolve({ filter: /^@capacitor\// }, (args) => ({ path: args.path, namespace: 'native' }));
        b.onLoad({ filter: /.*/, namespace: 'native' }, () => ({
          contents: `
        export const Capacitor={isNativePlatform:()=>true},StatusBar={},Style={};
        export const ImpactStyle={Light:1,Medium:2,Heavy:3};
        export const Haptics={impact:async ({style})=>globalThis.impacts.push(style)};
      `,
        }));
      },
    },
  ],
});
let stored = '{"aim":400,"hold":false,"strength":"broken","wheel":35}';
globalThis.localStorage = { getItem: () => stored, setItem: (_, v) => (stored = v) };
const { FrameBudget, comfort, saveComfort, hapticImpact } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
);
assert.equal(comfort.aim, 100);
assert.equal(comfort.wheel, 35);
assert.equal(comfort.strength, 2);
assert.equal(comfort.hold, false);
saveComfort();
assert.deepEqual(JSON.parse(stored), comfort);
const budget = new FrameBudget();
function frames(n, ms) {
  for (let i = 0; i < n; i++) budget.sample(ms);
  return budget.level;
}
assert.equal(frames(25, 40), 0);
assert.equal(frames(1, 2000), 0); // suspension cancels an incomplete trend
assert.equal(frames(50, 40), 1);
assert.equal(frames(100, 40), 3);
assert.equal(frames(4 * 63, 16), 3);
assert.equal(frames(63, 16), 2);
assert.equal(frames(630, 16), 0);

globalThis.impacts = [];
globalThis.document = { hidden: false };
const timers = [];
globalThis.window = { setTimeout: (fn) => timers.push(fn) };
function flush() {
  while (timers.length) timers.shift()();
}
hapticImpact('break');
hapticImpact('cushion');
flush();
assert.deepEqual(impacts, [3, 1]);
impacts.length = 0;
hapticImpact('finish');
flush();
assert.deepEqual(impacts, [1, 2, 3]);
impacts.length = 0;
comfort.pot = false;
hapticImpact('pot');
comfort.strength = 0;
hapticImpact('finish');
flush();
assert.deepEqual(impacts, []);
comfort.strength = 1;
hapticImpact('scratch');
document.hidden = true;
flush();
assert.deepEqual(impacts, [2]);
console.log('FPS hysteresis, settings recovery, haptic groups, intensity, cooldown and suspension passed.');
