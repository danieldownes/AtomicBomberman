// Classic egg placement, pickups, damage and rollback. Runs without browser dependencies.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ctx = vm.createContext({ window: {}, structuredClone });
for (const file of ['data/gamedata', 'js/core', 'js/qibla', 'js/game', 'js/badbomber', 'js/ai', 'js/original', 'js/dangerous']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../web', file + '.js'), 'utf8'), ctx, { filename: file });
}
const { AB: A, AB_DATA: { schemes } } = ctx.window;
const { MOUNT, SKATE } = A.PW;
function game(scheme = schemes.basic, count = 3, seed = 1997, level = A.CLASSIC_LEVEL) {
  return new A.Game({ scheme, level, seed, settings: { ...A.defaultSettings(), randomStart: false, badBomber: 2 },
    players: Array.from({ length: count }, (_, slot) => ({ slot, color: slot })), match: {} });
}
const eggs = g => Array.from(g.hidden.keys()).filter(i => g.hidden[i] === MOUNT);
const advance = (g, n, input = 0) => { for (let i = 0; i < n; i++) g.step([input]); };

for (const [name, scheme] of Object.entries(schemes)) {
  for (let count = 2; count <= A.MAXP; count++) {
    const g = game(scheme, count, 321 + count);
    const spots = eggs(g);
    assert.equal(spots.length, Math.min(2, g.tiles.filter(t => t === A.Game.T_BRICK).length), name);
    assert.ok(spots.every(i => g.tiles[i] === A.Game.T_BRICK && g.items[i] === -1));
    assert.ok(g.players.every(p => !p.pw[MOUNT]));
  }
}
for (let level = 0; level < A.LEVELS; level++) {
  if (level !== A.CLASSIC_LEVEL) assert.equal(eggs(game(schemes.basic, 3, 1997, level)).length, 0);
}
assert.deepEqual(eggs(game()), eggs(game()));
assert.notDeepEqual(eggs(game()), eggs(game(schemes.basic, 3, 1)));
// On Wallybom the first five players start left of an unbreakable dividing wall.
for (let seed = 1; seed <= 20; seed++) {
  const spots = eggs(game(schemes.wallybom, 2, seed));
  assert.equal(spots.length, 2);
  assert.ok(spots.every(i => i % A.COLS < 6));
}
const ordinary = game(schemes.basic, 3, 1997, 0), classic = game();
assert.equal(ordinary.rng.s, classic.rng.s);
assert.deepEqual(classic.hidden.map(t => t === MOUNT ? -1 : t), ordinary.hidden);
console.log('PASS Classic-only seeded placement, all layouts and player counts, normal drops preserved on Basic');

// Two bricks, both in range of the same bomb. Only walk onto the eggs after the bricks crumble.
const lane = { ...schemes.basic, density: 100, rows: ['..:.:..........'] };
assert.equal(eggs(game({ ...lane, rows: ['..:............'] })).length, 1);
function reveal() {
  const g = game(lane);
  g.explode(g.dropBomb(g.players[1], 3, 0));
  advance(g, A.K.BRICK - 1);
  assert.ok(!g.items.includes(MOUNT));
  advance(g, 1);
  for (const i of [2, 4]) {
    assert.equal(g.hidden[i], -1);
    assert.equal(g.items[i], MOUNT);
    assert.ok(g.itemSafe[i] > 0);
  }
  return g;
}
{
  const g = reveal(), [p, other] = g.players;
  advance(g, 51, A.IN.RIGHT);
  assert.equal(A.cellX(p.x), 4);
  assert.equal(g.items[2], -1);
  assert.equal(p.pw[MOUNT], 1);
  assert.equal(g.items[4], MOUNT, 'A rider leaves the other egg available');
  assert.ok(!p.collected.includes(MOUNT));
  other.x = A.cellCenterX(4); other.y = A.cellCenterY(0);
  advance(g, 1, A.IN.BOMB);
  assert.equal(other.pw[MOUNT], 1);
  assert.equal(g.items[4], -1);
  assert.equal(g.bombAtCell(4, 0).owner, p.slot);
  g.collect(p, SKATE);
  g.bonk(p);
  assert.equal(p.pw[MOUNT], 1, 'A thrown bomb can knock off ordinary pickups only');
  assert.ok(!g.items.includes(MOUNT));
  g.slam(4, 0);
  assert.ok(!p.alive && !other.alive);
  g.spillPowerups(p);
  assert.ok(!g.items.includes(MOUNT));
}
console.log('PASS bomb reveal, walking pickup, two riders, bomb controls, stun and crushing');

{
  const g = reveal(), start = g.saveState();
  function replay() {
    const [p, enemy] = g.players;
    advance(g, 26, A.IN.RIGHT);
    assert.equal(p.pw[MOUNT], 1);
    g.collect(p, SKATE);
    const hit = () => { g.explode(g.dropBomb(enemy, 1, 0)); g.checkDeaths(); };
    hit();
    assert.ok(p.alive && !p.cart && !p.pw[MOUNT]);
    assert.equal(p.pw[SKATE], 1);
    assert.equal(enemy.kills, 0);
    assert.ok(!g.events.some(e => e.t === 'death'));
    assert.equal(p.dismountT, A.TPS * 0.75);
    const protectedHash = g.checksum();
    p.dismountT--;
    assert.notEqual(g.checksum(), protectedHash);
    p.dismountT++;
    advance(g, p.dismountT);
    assert.ok(p.alive && !p.dismountT);
    hit();
    assert.ok(!p.alive && p.cart);
    assert.equal(enemy.kills, 1);
    return g.saveState();
  }
  const end = replay();
  g.loadState(start);
  assert.deepEqual(replay(), end);
}
{
  const g = reveal(), p = g.players[0];
  advance(g, 26, A.IN.RIGHT);
  g.setFlame(3, 0, 'center', 1, 1, false);
  advance(g, 12, A.IN.RIGHT);
  assert.equal(A.cellX(p.x), 3);
  assert.ok(p.alive && !p.pw[MOUNT] && p.dismountT > 0);
  g.step([A.IN.FORFEIT]);
  assert.ok(!p.alive);
}
console.log('PASS stationary and moving hits, grace period, kill credit, Bad Bomber, forfeit and replay');

for (const aiLevel of ['easy', 'medium', 'hard', 'original', 'dangerous']) {
  const g = reveal(), p = g.players[0];
  p.x = A.cellCenterX(2);
  p.aiLevel = aiLevel; p.isAI = true; p.ai = { plan: null, t: 0 };
  advance(g, 1);
  assert.equal(p.pw[MOUNT], 1, aiLevel);
  assert.ok(!g.canPickup(p, g.items[4]));
  advance(g, 30);
}
console.log('PASS all computer skill levels can ride');
