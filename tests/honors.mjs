import assert from 'node:assert/strict';
import { build } from 'esbuild';
const out = await build({
  stdin: {
    contents: "export * from './src/game/Honors';export * from './src/game/net/RoomOptions'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
});
const { Scorebook, awards, summarize, full, defaults, allowedSign, signs, phrases } = await import(
  'data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64')
);
const book = new Scorebook(),
  peer = new Scorebook();
const shot = (who, value, extra = {}) => ({
  who,
  value,
  foul: false,
  scratch: false,
  power: 0.27,
  aim: null,
  hand: false,
  key: 0,
  ...extra,
});
for (const b of [book, peer]) b.begin('a', 1);
const first = book.add(shot(0, 1, { aim: 15 }));
assert.ok(peer.accept(first));
assert.ok(!peer.accept(first));
book.add(shot(0, 2, { key: 9 }));
book.begin('a', 2);
const stale = book.add(shot(0, 4));
book.begin('a', 2, true);
assert.equal(book.rows.length, 2);
assert.ok(!book.accept(stale));
book.add(shot(0, 1));
book.add(shot(0, 0));
book.add(shot(1, 0, { scratch: true, hand: true, foul: true }));
const stats = summarize(book.rows);
assert.equal(stats[0].best, 3);
assert.equal(stats[0].value, 4);
assert.equal(stats[0].rate, 0.75);
assert.equal(stats[0].defense, 1);
assert.equal(stats[0].timed, 1);
assert.equal(stats[1].scratch, 1);
assert.equal(stats[1].hand, 1);
assert.ok(stats.every((p) => p.score <= 100 && Number.isFinite(p.score)));
const calc = (votes) => awards(book.rows, ['A', 'B'], 0, false, votes, ['C']);
assert.equal(calc([0, 6]).mvp, calc([6, 0]).mvp);
assert.ok(calc([0, 6]).list.includes('人气之星 · B'));
book.begin('b', 1);
assert.equal(book.rows.length, 0);
assert.equal(calc([0, 0]).mvp, '');
book.add(shot(0, 1));
book.add(shot(1, 1));
assert.equal(calc([0, 0]).mvp, 'A & B');
assert.equal(signs.flat().length, 18);
assert.equal(phrases.flat().length, 18);
for (const [i, key] of ['praise', 'funny', 'banter'].entries()) {
  for (const t of signs[i]) {
    assert.ok(allowedSign(t, defaults));
    assert.ok(!allowedSign(t, { ...defaults, [key]: false }));
    assert.ok(!allowedSign(t, { ...defaults, cards: false }));
  }
}
assert.ok(!allowedSign('未知', defaults));
assert.ok(full({ ...defaults, watch: false }, 2));
assert.ok(full(defaults, 6));
assert.ok(!full(defaults, 5));
console.log('PASS · honors, rack rollback, message deduplication, tie, vote isolation, signs and capacity');
