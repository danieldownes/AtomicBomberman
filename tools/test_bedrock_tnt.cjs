// Headless Bedrock placement, explosions and AI. See net_check.cjs --only tnt for rollback.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ctx = vm.createContext({ window: {}, structuredClone });
for (const file of ['data/gamedata', 'js/core', 'js/game', 'js/badbomber', 'js/ai', 'js/original', 'js/dangerous']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../web', file + '.js'), 'utf8'), ctx, { filename: file });
}
const { AB: A, AB_DATA: { schemes } } = ctx.window;
const { T_BLANK: floor, T_SOLID: wall, T_BRICK: brick, T_TNT: tnt } = A.Game;
const at = (x, y) => y * A.COLS + x;
function game(scheme = schemes.basic, count = 4, seed = 1997, level = A.BEDROCK_LEVEL) {
  return new A.Game({ scheme, level, seed, settings: { ...A.defaultSettings(), randomStart: true },
    players: Array.from({ length: count }, (_, slot) => ({ slot, color: slot })), match: {} });
}
function clear() {
  const g = game();
  g.tiles.fill(floor); g.hidden.fill(-1);
  return g;
}
function bomb(g, x, y, range, owner = 0) {
  const b = g.dropBomb(g.players[owner], x, y);
  b.range = range;
  return b;
}

// The original wall positions and actual, shuffled player starts determine how many fit.
for (const [key, scheme] of Object.entries(schemes)) {
  for (let count = 2; count <= A.MAXP; count++) {
    const g = game(scheme, count, 400 + count);
    let eligible = 0, placed = 0;
    for (let y = 0; y < A.ROWS; y++) for (let x = 0; x < A.COLS; x++) {
      const safe = scheme.rows[y][x] === '#' && g.players.every(p =>
        Math.max(Math.abs(x - A.cellX(p.x)), Math.abs(y - A.cellY(p.y))) > 1);
      if (safe) eligible++;
      if (g.tile(x, y) !== tnt) continue;
      assert.ok(safe, key);
      assert.equal(g.free(x, y), false);
      placed++;
    }
    assert.equal(placed, Math.min(4, eligible), key + ' with ' + count + ' players');
  }
}
for (let level = 0; level < A.BEDROCK_LEVEL; level++) assert.ok(!game(schemes.basic, 4, 1997, level).tiles.includes(tnt));
const positions = seed => Array.from(game(schemes.basic, 4, seed).tiles, (t, i) => t === tnt ? i : -1).filter(i => i >= 0);
assert.deepEqual(positions(1), positions(1));
assert.notDeepEqual(positions(1), positions(2));
console.log('PASS Bedrock placement across all schemes, 2-10 players, seeded variation and arena isolation');

{
  const g = clear(), victim = g.players[1];
  g.tiles[at(7, 5)] = tnt;
  g.tiles[at(6, 4)] = g.tiles[at(8, 5)] = g.tiles[at(9, 4)] = wall;
  g.tiles[at(7, 6)] = brick; g.hidden[at(7, 6)] = A.PW.FLAME;
  g.items[at(8, 6)] = A.PW.KICK;
  victim.x = A.cellCenterX(8); victim.y = A.cellCenterY(4);
  const b = bomb(g, 4, 5, 9);
  const before = g.saveState();
  g.explode(b); g.checkDeaths();
  assert.equal(g.events.filter(e => e.tnt).length, 1);
  for (let y = 4; y <= 6; y++) for (let x = 6; x <= 8; x++) {
    const i = at(x, y);
    assert.equal(g.flameT[i], A.K.FLAME);
    assert.equal(g.flameOwner[i], b.owner);
    assert.equal(g.flameColor[i], b.color);
  }
  assert.equal(g.tile(7, 5), floor);
  assert.equal(g.tile(6, 4), floor);
  assert.equal(g.tile(8, 5), floor);
  assert.equal(g.tile(9, 4), wall);
  assert.equal(g.flameT[at(9, 5)], 0, 'The original flame stops at the TNT');
  assert.equal(g.items[at(8, 6)], -1);
  assert.equal(victim.alive, false);
  assert.equal(g.players[0].kills, 1);
  const after = g.saveState();
  g.loadState(before);
  g.explode(g.bombs[b.i]); g.checkDeaths();
  assert.deepEqual(g.saveState(), after);
  for (let i = 0; i < Math.max(A.K.FLAME, A.K.BRICK); i++) g.updateFlames();
  assert.equal(g.items[at(7, 6)], A.PW.FLAME);
  assert.equal(g.free(6, 4), true);
  assert.ok(!g.flameT.some(Boolean));
}
{
  const g = clear();
  g.tiles[at(0, 0)] = g.tiles[at(1, 1)] = tnt;
  const second = bomb(g, 2, 2, 2, 1);
  g.explode(bomb(g, 0, 3, 3));
  assert.equal(g.events.filter(e => e.tnt).length, 2);
  assert.ok(second.dead);
  assert.equal(g.flameOwner[at(4, 2)], 1, 'Chained bombs retain their own owner');
  assert.equal(g.flameT[at(14, 0)], 0, 'Edge blast wrapped to the next row');
}
{
  const g = clear();
  g.tiles[at(5, 5)] = wall; g.tiles[at(6, 5)] = tnt;
  g.explode(bomb(g, 4, 5, 8));
  assert.equal(g.tile(5, 5), wall);
  assert.equal(g.tile(6, 5), tnt);
  g.slam(6, 5);
  assert.equal(g.tile(6, 5), wall);
  assert.ok(!g.events.some(e => e.tnt));
}
console.log('PASS 3x3 blast, solid walls, kill credit, powerups, replay, chains, map edges and closing walls');

for (const aiLevel of ['hard', 'dangerous']) {
  const g = clear(), p = g.players[1];
  p.aiLevel = aiLevel; p.isAI = true;
  g.tiles[at(6, 5)] = tnt;
  const b = bomb(g, 4, 5, 7);
  A.AI.think(g, p);
  const danger = aiLevel === 'hard' ? g._danger : A.AI.dangerousSeen.S0;
  assert.equal(danger[at(7, 4)], b.fuse);
  assert.ok(danger[at(8, 5)] > b.fuse);
}
console.log('PASS computer players predict diagonal fire and the end of the bomb ray');
