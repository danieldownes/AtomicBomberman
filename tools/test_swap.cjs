// Exercise disease rolls, the game screen and the real sound catalogue without a browser.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ctx = vm.createContext({ window: { AB: { gfx: { prewarm() {} }, input: {} } }, console, structuredClone });
const web = path.join(__dirname, '..', 'web');
for (const file of ['data/gamedata.js', 'data/sounds.js', 'js/core.js', 'js/audio.js', 'js/game.js', 'js/screens.js']) {
  vm.runInContext(fs.readFileSync(path.join(web, file), 'utf8'), ctx, { filename: file });
}
const { AB } = ctx.window, A = AB.audio, SC = AB.screens;
const swap = A.eventFor(3350), takes = swap.groups.find(g => g.label === 'Swap').clips;
const played = [], playName = A.playName;
A.playName = name => played.push(name);
A.load = async (name, lane) => {
  if (takes.includes(name)) {
    assert.equal(lane, 0, 'Swap must load before the round starts');
    assert.ok(fs.existsSync(path.join(web, 'audio/clips', name + '.js')));
  }
  return true;
};
AB.settings.countdown = false;
AB.match = { players: [0, 1].map(slot => ({ slot, color: slot, control: 'key' + slot })) };
SC.go('game', { level: 0 });
const screen = SC.current(), g = screen.g, p = g.players[0];

// Seed 7 would normally give a generic groan. The triples put Swap second,
// third, or twice. Even two swaps on one pickup only need one call.
const { DISEASE, BADDISEASE } = AB.PW;
for (const [seed, item, swaps] of [[1, DISEASE, 1], [7, DISEASE, 1], [0, BADDISEASE, 1], [6, BADDISEASE, 1], [53, BADDISEASE, 2]]) {
  const other = g.players[1], destination = swaps === 1 ? other : p;
  const expected = [destination.x, destination.y];
  p.dis.fill(false); p.disT = 0;
  g.rng = new AB.Rng(seed);
  g.items[AB.cellY(p.y) * AB.COLS + AB.cellX(p.x)] = item;
  g.step([0, 0]);
  assert.deepEqual([p.x, p.y], expected);
  assert.equal(g.events.filter(e => e.lo === 1330).length, swaps, 'Keep the warp effect for each move');
  played.length = 0;
  for (const e of g.events) screen.onEvent(e);
  assert.equal(played.filter(n => takes.includes(n)).length, 1);
  assert.equal(played.length, swaps + 1, 'No competing disease voices');
}

(async () => {
  for (const preset of A.PRESETS) for (const variety of A.VARIETY) {
    A.forceProfile({ preset, variety });
    await A.newRound(null, 1997);
    const chosen = A.roundSelection()[swap.lo];
    assert.equal(chosen.length > 0, preset !== 'off');
    assert.ok(chosen.every(n => takes.includes(n)));
    played.length = 0;
    for (const key of [undefined, '1997:21:0', '1997:21:0']) A.playRange(3350, 3399, 1, key);
    assert.equal(played.length, preset === 'off' ? 0 : 3);
    assert.ok(played.every(n => takes.includes(n)));
    assert.equal(played[1], played[2], 'The same network event plays the same take');
  }
  A.forceProfile(null);
  for (const n of takes) A.setOn(swap, n, n === 'dis16b');
  await A.newRound(null, 3);
  played.length = 0;
  AB.match.bonus = { slot: 0, pw: DISEASE };
  AB.netmatch = { makeSession() {} };
  SC.go('game', { net: { seed: 3, level: 0, sim: { goldBomberman: true } } });
  assert.deepEqual(played, ['dis16b'], 'A round-start prize announces Swap and respects custom takes');
  console.log('PASS: Swap pickups, triple diseases, warp effects, voice presets, variety, network keys and round-start prizes.');

  // Simulate a slow first decode followed by enough effects to fill the mixer.
  const sources = [], flush = () => new Promise(resolve => setImmediate(resolve));
  let now = 0;
  Object.assign(ctx, { atob, Promise, performance: { now: () => now }, AB_CLIP: ctx.window.AB_CLIP });
  ctx.window.AudioContext = class {
    createGain() { return { gain: {}, connect() {} }; }
    createAnalyser() { return {}; }
    createBufferSource() {
      return { playbackRate: {}, connect() {}, start() { sources.push(this); }, stop() { this.stopped = true; } };
    }
    async decodeAudioData() { return { sampleRate: 22050, getChannelData() { return [1]; } }; }
  };
  A.playName = playName;
  A.unlock();
  for (const n of ['dis16b', 'warp1']) vm.runInContext(fs.readFileSync(path.join(web, 'audio/clips', n + '.js'), 'utf8'), ctx);
  A.playRange(3350, 3399);
  now = 500;
  await flush();
  assert.equal(sources.length, 1, 'A slow decode must still play the call');
  for (let i = 0; i < 10; i++) A.play(1330);
  await flush();
  assert.equal(sources.length, 11);
  assert.equal(sources.filter(s => !s.stopped).length, 8);
  assert.ok(!sources[0].stopped, 'Later effects must not cut off the call');
  console.log('PASS: Swap survives a delayed decode and a full mixer.');
})().catch(e => { console.error(e); process.exitCode = 1; });
