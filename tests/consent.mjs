import assert from 'node:assert/strict';
import { build } from 'esbuild';
const bundle = await build({
  entryPoints: ['src/game/net/MatchConsent.ts'],
  write: false,
  format: 'esm',
  bundle: true,
});
const { MatchConsent, canAsk } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);

for (const kind of ['restart', 'next', 'rematch']) {
  const table = { key: 'rack-1', kind, players: ['a', 'b'], humans: ['a', 'b'], host: 'watcher' };
  const consent = new MatchConsent();
  function send(clientId, vote = 'ask', time = 0, id = consent.pending?.id, key = table.key) {
    return consent.receive({ type: 'table-request', clientId, vote, id, key, kind }, table, time);
  }
  assert.equal(send('watcher')[0].type, 'table-notice');
  assert.equal(consent.pending, undefined);
  const first = send('a')[0];
  assert.equal(first.type, 'table-invite');
  assert.deepEqual(send('a', 'yes'), []);
  assert.deepEqual(send('b', 'yes', 1, 'stale'), []);
  assert.deepEqual(send('b', 'withdraw'), []);
  assert.deepEqual(send('watcher', 'yes'), []);
  assert.equal(send('b', 'no', 10)[0].outcome, 'declined');
  assert.equal(send('a', 'ask', 29999)[0].type, 'table-notice');
  assert.equal(send('a', 'ask', 30010)[0].type, 'table-invite');
  assert.equal(send('a', 'withdraw', 30020)[0].outcome, 'cancelled');
  send('b', 'ask', 30030);
  assert.equal(consent.check(table, 45029), undefined);
  assert.equal(send('a', 'yes', 45030)[0].outcome, 'expired');
  send('a', 'ask', 46000);
  assert.equal(consent.check(null, 46001).outcome, 'cancelled');
  consent.reset();
  send('a');
  const id = consent.pending.id;
  assert.equal(send('b', 'ask', 1, undefined)[0].outcome, 'approved');
  table.key = 'rack-2';
  assert.deepEqual(send('b', 'yes', 2, id, 'rack-1'), []);
  assert.equal(send('a', 'ask', 3, undefined, 'rack-1')[0].type, 'table-notice');
  send('a');
  assert.equal(send('b', 'yes')[0].outcome, 'approved');
  send('a');
  table.players = ['b', 'watcher'];
  table.humans = [...table.players];
  assert.equal(consent.check(table, 2).outcome, 'cancelled');
  assert.equal(canAsk(table, 'a'), false);
  table.humans = ['b'];
  assert.equal(canAsk(table, 'watcher'), false);
  assert.equal(send('b')[1].outcome, 'approved');
  table.humans = [];
  assert.equal(canAsk(table, 'b'), false);
  assert.equal(send('watcher')[1].outcome, 'approved');
}
console.log(
  'Consent passed: restart, next, rematch, rejection, withdrawal, expiry, cooldown, simultaneous requests, disconnect, rotation, AI seats and stale votes.',
);
