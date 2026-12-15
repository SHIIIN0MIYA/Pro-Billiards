// Run with node tests/career.mjs. Each import gets a fresh memory-only vault.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `
      export * from './src/game/career/CareerManager';
      export { getShopItemsByCategory } from './src/game/shop/ShopCatalog';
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
  assert.equal(wallet.hasMasterSkin(), false);
  wallet.enterTestMode();
  await wallet.claimAiWinReward('extreme', format, 'sandbox-match');
  assert.equal(wallet.hasMasterSkin(), false);
  await wallet.exitTestMode();
  const results = await Promise.all(['match_1', 'match_1', 'match_2'].map(id =>
    wallet.claimAiWinReward('extreme', format, id)));
  assert.deepEqual(results.map(r => r.delta), [base + 1000, 0, base]);
  assert.equal(results[2].extremeWins, 2);
  assert.equal(wallet.hasMasterSkin(), true);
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
// Even a stale host paying 5x must not bypass the AI-only flag stored at lock time.
for (const sandbox of [false, true]) {
  if (sandbox) SecureWallet.enterTestMode();
  const before = SecureWallet.getCachedSummary().balance;
  for (const stake of [20, 50, 100, 200]) {
    const id = 'ai_table_' + stake;
    const lock = await SecureWallet.lockBet(id, stake, 0, true);
    assert.equal(lock.delta, -stake);
    assert.equal((await SecureWallet.lockBet(id, stake, 1, false)).ok, false);
    const paid = await SecureWallet.settleBet(id, true, stake * 5);
    assert.equal(paid.delta, stake + 1);
    assert.match(paid.recentLedger[0].note, /税后净赚 1 币/);
    assert.equal((await SecureWallet.settleBet(id, true, stake * 5)).delta, 0);
  }
  await SecureWallet.lockBet('human_table', 100, 0, false);
  assert.equal((await SecureWallet.settleBet('human_table', true, 180)).delta, 180);
  await SecureWallet.lockBet('miss_table', 50, 1, true);
  assert.equal((await SecureWallet.settleBet('miss_table', false, 250)).delta, 0);
  if (!sandbox) assert.equal(SecureWallet.getCachedSummary().balance, before + 34);
  else await SecureWallet.exitTestMode();
}
const full = loadCareerStats();
for (const key of Object.keys(full)) if (typeof full[key] === 'number') full[key] = 999;
full.defeatedAI = ['easy', 'normal', 'pro', 'grandmaster', 'extreme'];
evaluateCareerAchievements(full);
assert.equal(full.unlockedAchievements.length, 40);
console.log('Career milestones, migration, sandbox isolation and all three reward formats passed.');

const { SecureWallet: shop, getShopItemsByCategory } = await import(code + '#players');
const native = readFileSync('android/app/src/main/java/com/probilliards/pool/SecureWalletPlugin.java','utf8');
const players = getShopItemsByCategory('avatar');
assert.equal(new Set(players.map(it => it.id)).size, 12);
assert.deepEqual(players.map(it => it.price), [280,420,620,880].flatMap(p => [p,p,p]));
await shop.init();
assert.equal((await shop.purchaseShopItem(players[0].id)).ok, false);
assert.equal((await shop.purchaseShopItem('avatar:eclipse')).ok, false);
shop.enterTestMode();
const sandboxItems = shop.unlockAllSandboxShopItems().ownedSkins;
assert.ok(players.every(it => sandboxItems.includes(it.id)));
assert.equal(shop.hasMasterSkin(), false);
assert.deepEqual((await shop.exitTestMode()).ownedSkins, []);
for (let i=0; i<6; i++) await shop.claimAiWinReward('extreme',5,'fund_players_'+i);
for (const it of players) {
  assert.ok(native.includes(`case "${it.id}": return ${it.price};`),it.id);
  assert.ok(readFileSync('public/avatars/' + it.skinId + '.png').length > 1000);
  assert.equal((await shop.purchaseShopItem(it.id)).delta, -it.price);
  assert.equal((await shop.purchaseShopItem(it.id)).delta, 0);
}
assert.equal(shop.getCachedSummary().balance, 400);
assert.equal(shop.getCachedSummary().ownedSkins.length,12);
console.log('12 player skins, native prices, portraits, test-mode isolation and duplicate purchases passed.');
