// Run with node tools/test_trigger_balance.cjs. No browser or packages needed.
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../web/data/gamedata.js');
require('../web/js/core.js');
require('../web/js/game.js');
const { AB, AB_DATA: { schemes } } = window;
const { Game, PW, K, TPS } = AB;
const players = [0, 1, 2, 3].map(slot => ({ slot, color: slot }));
function game(seed, scheme = schemes.basic, level = 0, net = false, countdown = false) {
  return new Game({ seed, scheme, level, players, match: { net }, settings: { ...AB.defaultSettings(), countdown } });
}

// VALUELST #409 and BM95 0x4258e5: four independent 1-in-10 rolls per board.
assert.equal(AB.val(400 + PW.TRIGGER), -4);
const rounds = 20000;
let withTrigger = 0, total = 0;
for (let seed = 1; seed <= rounds; seed++) {
  const g = game(seed);
  const count = g.hidden.filter(t => t === PW.TRIGGER).length;
  assert.ok(count <= 4);
  if (count) withTrigger++;
  total += count;
}
assert.ok(Math.abs(withTrigger / rounds - (1 - 0.9 ** 4)) < 0.015);
assert.ok(Math.abs(total / rounds - 0.4) < 0.015);
console.log('PASS Basic', withTrigger, 'of', rounds, 'boards with a Trigger,', total, 'Triggers in total');

// Fortified has 48 bricks. Clearing the arrows or belts up front left 24 or 40,
// all taken by the 40 guaranteed pickups that precede Trigger in the table.
for (const level of [2, 3, 10]) {
  const g = game(5, schemes['4corners'], level);
  assert.equal(g.tiles.filter(t => t === Game.T_BRICK).length, 48);
  assert.ok(g.hidden.includes(PW.TRIGGER));
  assert.ok(g.extras.some((extra, i) => extra && g.tiles[i] === Game.T_BRICK && g.hidden[i] >= 0));
}
for (const key of ['airchaos', 'airmail', 'bman93', 'purist']) {
  for (let seed = 1; seed <= 32; seed++) assert.ok(!game(seed, schemes[key]).hidden.includes(PW.TRIGGER), key);
}
console.log('PASS Fortified on the Hockey Rink, Ancient Egypt and Inner City Trash, and scheme exclusions');

// Isolate a blast at (6,5) with just one other brick, out of blast range.
const hit = 5 * AB.COLS + 6, spare = 5 * AB.COLS + 12;
function pair(power, other, net = false) {
  const g = game(1, schemes.basic, 0, net, true);
  g.tiles.fill(Game.T_BLANK);
  g.hidden.fill(-1);
  g.tiles[hit] = g.tiles[spare] = Game.T_BRICK;
  g.hidden[hit] = power;
  g.hidden[spare] = other;
  g.tick = g.startDelay + 40 * TPS - 1;
  g.startDelay = 0;
  g.rng = new AB.Rng(1); // visits the spare in each 200-attempt search
  return g;
}
function blast(g) {
  g.explode(g.dropBomb(g.players[0], 5, 5));
  for (let t = 0; t < K.BRICK; t++) g.updateFlames();
  return [g.items[hit], g.hidden[spare]];
}
for (const power of [PW.PUNCH, PW.GRAB, PW.BADDISEASE]) {
  const g = pair(power, PW.TRIGGER);
  const before = g.saveState();
  assert.deepEqual(blast(g), [PW.TRIGGER, power]);
  const after = g.saveState();
  g.loadState(before);
  assert.deepEqual(blast(g), [PW.TRIGGER, power]);
  assert.deepEqual(g.saveState(), after);
  const p = g.players[0];
  p.x = AB.cellCenterX(6); p.y = AB.cellCenterY(5);
  g.pickupAt(p);
  assert.equal(g.dropBomb(p, 6, 5).kind, 1);

  const late = pair(power, PW.TRIGGER);
  late.tick++;
  assert.deepEqual(blast(late), [power, PW.TRIGGER]);
  assert.deepEqual(blast(pair(power, PW.TRIGGER, true)), [power, PW.TRIGGER]);
}
assert.deepEqual(blast(pair(PW.TRIGGER, PW.FLAME)), [PW.TRIGGER, PW.FLAME]);
assert.deepEqual(blast(pair(PW.GRAB, -1)), [-1, PW.GRAB]);
assert.deepEqual(blast(pair(PW.GRAB, PW.PUNCH)), [PW.GRAB, PW.PUNCH]);
console.log('PASS local swaps, pickup and remote bomb, replay, 40-second boundary, network and fallback');
