// Run with node tests/career.mjs. Each import gets a fresh memory-only vault.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `
      export * from './src/game/career/CareerManager';
      export { SecureWallet, getAiWinCoinReward } from './src/game/wallet/SecureWallet';
    `,
    resolveDir: process.cwd(),
  },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const code = 'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64');
const stored = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: key => stored.get(key) ?? null,
  setItem: (key, value) => stored.set(key, value),
} });

for (const [format, base, grand] of [[1, 500, 180], [3, 750, 270], [5, 1000, 360]]) {
  const { SecureWallet: wallet, getAiWinCoinReward } = await import(code + '#' + format);
  await wallet.init();
  assert.equal(getAiWinCoinReward('grandmaster', format), grand);
  assert.equal(getAiWinCoinReward('extreme', format), base);
  wallet.enterTestMode();
  await wallet.claimAiWinReward('extreme', format, 'sandbox-match');
  await wallet.exitTestMode();
  const results = await Promise.all(['match_1', 'match_1', 'match_2'].map(id =>
    wallet.claimAiWinReward('extreme', format, id)));
  assert.deepEqual(results.map(r => r.delta), [base + 1000, 0, base]);
  assert.equal(results[2].extremeWins, 2);
  assert.equal(results[2].recentLedger.filter(l => l.reason === 'achievement').length, 1);
  assert.equal(results[2].balance, 2 * base + 1000);
}

const {
  ACHIEVEMENTS, loadCareerStats, evaluateCareerAchievements, SecureWallet,
} = await import(code + '#career');
assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, 40);
assert.equal(ACHIEVEMENTS.length, 40);
stored.set('pro3dbilliards_career_v1', JSON.stringify({
  matchesWon: 9, eightBallWins: 5, nineBallWins: 3, snookerWins: 1,
  bankPots: 8, unlockedAchievements: ['first_win'], freeUnlockAll: false,
}));
stored.set('pro3dbilliards_puzzle_progress_v1', JSON.stringify(
  Object.fromEntries(Array.from({length: 15}, (_, i) => [i + 1, {stars: 3, bestShots: 1}]))));
const stats = loadCareerStats();
const added = evaluateCareerAchievements(stats).map(a => a.id);
assert.equal(stats.freeUnlockAll, false);
assert.equal(stats.matchesWon, 9);
for (const id of ['bank', 'perfect_puzzles', 'all_rules', 'grandmaster']) assert.ok(added.includes(id), id);
assert.ok(!added.includes('first_win') && !added.includes('god_slayer'));
assert.deepEqual(evaluateCareerAchievements(loadCareerStats()), []);
await SecureWallet.claimAiWinReward('extreme', 1, 'first-match');
assert.deepEqual(evaluateCareerAchievements(stats).map(a => a.id), ['god_slayer']);
assert.equal(stats.slayerFrame, true);
assert.deepEqual(evaluateCareerAchievements(loadCareerStats()), []);
const full = loadCareerStats();
for (const key of Object.keys(full)) if (typeof full[key] === 'number') full[key] = 999;
full.defeatedAI = ['easy', 'normal', 'pro', 'grandmaster', 'extreme'];
evaluateCareerAchievements(full);
assert.equal(full.unlockedAchievements.length, 40);
console.log('Career milestones, migration, sandbox isolation and all three reward formats passed.');
