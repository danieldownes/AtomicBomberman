// Qibla Court rules, rollback and the real game sound catalogue. No browser dependencies.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ctx = vm.createContext({ window: { AB: { gfx: { prewarm() {} }, input: {} } }, console, structuredClone });
const web = path.join(__dirname, '../web');
function load(f) { vm.runInContext(fs.readFileSync(path.join(web, f + '.js'), 'utf8'), ctx, { filename: f }); }
for (const f of ['data/gamedata', 'data/sounds', 'js/core', 'js/qibla', 'js/audio', 'js/game', 'js/badbomber', 'js/screens']) load(f);
const { AB: A, AB_DATA: { schemes } } = ctx.window;
const { T_BRICK, T_SOLID, T_BLANK } = A.Game;
const idx = (x, y) => x + y * A.COLS;
const face = (x, y) => A.DX.some((dx, d) => A.court.landmark(x + dx, y + A.DY[d]));
function game(scheme = schemes.basic, count = 2, seed = 1997, randomStart = false, level = A.QIBLA_LEVEL) {
  const settings = { ...A.defaultSettings(), countdown: false, randomStart };
  const players = Array.from({ length: count }, (_, slot) => ({ slot, color: slot }));
  return new A.Game({ settings, scheme, players, level, seed, match: {} });
}
function cleared(...args) {
  const g = game(...args);
  for (let i = 0; i < g.tiles.length; i++) if (g.tiles[i] === T_BRICK) g.tiles[i] = T_BLANK;
  g.hidden.fill(-1);
  return g;
}
const voices = g => g.events.filter(e => e.t === 'courtVoice').length;
const items = g => Array.from(g.items.keys()).filter(i => g.items[i] >= 0);
const tick = (g, n) => { for (let i = 0; i < n; i++) g.step(); };

let layouts = 0;
for (const [name, scheme] of Object.entries(schemes)) {
  const original = JSON.stringify(scheme);
  for (let count = 2; count <= A.MAXP; count++) for (let seed = 1; seed <= 8; seed++) for (const random of [false, true]) {
    const g = game(scheme, count, seed, random);
    for (const p of g.players) assert.ok(g.free(A.cellX(p.x), A.cellY(p.y)), name + ': invalid player start');
    for (let y = 3; y <= 7; y++) for (let x = 5; x <= 9; x++) {
      assert.equal(g.tile(x, y), x >= 6 && x <= 8 && y >= 4 && y <= 6 ? T_SOLID : T_BLANK);
      assert.equal(g.hidden[idx(x, y)], -1);
    }
    assert.equal(g.extras.filter(e => e && !e.small && e.t === 'arrow').length, 8);
    for (const a of A.court.arrows) if (!a.small) assert.ok(g.free(a.x, a.y));
    layouts++;
  }
  assert.equal(JSON.stringify(scheme), original);
}
assert.equal(game().extras.filter(Boolean).length, 20);
for (let seed = 1; seed <= 20; seed++) {
  const normal = game(schemes['4corners'], 4, seed, false, 0);
  const court = game(schemes['4corners'], 4, seed);
  assert.deepEqual(court.hidden.filter(t => t >= 0).sort(), normal.hidden.filter(t => t >= 0).sort());
}
console.log('PASS', layouts, 'setups, open walkway, player starts, arrows and Fortified pickups');

let kicks = 0, slowest = 0;
for (let y = 0; y < A.ROWS; y++) for (let x = 0; x < A.COLS; x++) for (let d = 0; d < 4; d++) {
  const g = cleared(), dx = A.DX[d], dy = A.DY[d];
  if (!g.free(x, y) || face(x, y) || !g.free(x - dx, y - dy) || !g.free(x + dx, y + dy)) continue;
  const p = g.players[0]; g.players.length = 1;
  p.x = A.cellCenterX(x - dx); p.y = A.cellCenterY(y - dy);
  const b = g.dropBomb(p, x, y);
  g.kickBomb(b, d, p);
  while (!b.dead && b.motion && b.t < b.fuse) g.updateBombs();
  assert.ok(!b.dead && face(b.cx, b.cy), 'kick ' + [x, y, d] + ' ended at ' + [b.cx, b.cy]);
  assert.equal(b.motion, 0);
  if (x === 1 && y === 0 && d === 1) assert.deepEqual([b.cx, b.cy], [6, 3]);
  slowest = Math.max(slowest, b.t); kicks++;
}
assert.equal(kicks, 276);
console.log('PASS', kicks, 'clear Basic kicks, longest', slowest, 'ticks of', A.K.FUSE);
{
  const g = cleared(schemes.happy), p = g.players[0];
  g.players.length = 1;
  p.x = A.cellCenterX(1); p.y = A.cellCenterY(4);
  p.pw[A.PW.KICK] = 1;
  const b = g.dropBomb(p, 1, 5);
  g.step([A.IN.DOWN]);
  assert.ok(b.motion && b.route);
  while (!b.dead && b.motion) g.updateBombs();
  assert.ok(!b.dead && face(b.cx, b.cy));
  assert.equal(b.fuse, A.K.FUSE);
}
{
  const g = cleared(), b = g.dropBomb(g.players[0], 3, 4);
  g.punchBomb(b, 1);
  for (let i = 0; i < 100 && b.motion; i++) g.updateBombs();
  assert.deepEqual([b.cx, b.cy, b.motion], [9, 4, 0], 'Fly over all three solid cells before landing');
}
{
  const g = cleared(), p = g.players[0], b = g.dropBomb(p, 1, 0);
  g.tiles[idx(4, 0)] = T_BRICK;
  g.kickBomb(b, 1, p);
  tick(g, 55);
  assert.deepEqual([b.cx, b.cy, b.motion], [3, 0, 0]);
  assert.ok(!b.route);
  g.kickBomb(b, 3, p);
  g.stopKicked(p); g.step();
  assert.equal(b.motion, 0);
  g.kickBomb(b, 3, p);
  g.punchBomb(b, 1);
  assert.ok(!b.route);
  assert.equal(b.motion, 2);
}
{
  const g = cleared(), p = g.players[0];
  const a = g.dropBomb(p, 5, 2), b = g.dropBomb(p, 7, 2);
  g.kickBomb(a, 1, p); g.kickBomb(b, 3, p);
  for (let i = 0; i < 45; i++) {
    g.step();
    for (const bomb of [a, b]) assert.equal(g.bombAtCell(bomb.cx, bomb.cy), bomb);
  }
  assert.ok(!a.motion && !b.motion);
  assert.ok(face(a.cx, a.cy) || face(b.cx, b.cy));
}
{
  const g = cleared(), b = g.dropBomb(g.players[0], 1, 0);
  g.kickBomb(b, 1, g.players[0]);
  tick(g, 28);
  const mid = g.saveState();
  const run = () => {
    const cues = [];
    for (let i = g.tick; i < b.fuse; i++) { g.step(); if (voices(g)) cues.push(g.tick); }
    assert.deepEqual(cues, [b.fuse - A.TPS / 4]);
    assert.equal(items(g).length, 1);
    assert.equal(g.events.filter(e => e.t === 'explode').length, 1);
    return g.saveState();
  };
  const end = run();
  g.loadState(mid);
  assert.deepEqual(run(), end);
}
console.log('PASS brick stop, manual stop, throw, two converging kicks and replay from mid-slide');

for (const scenario of ['hit', 'ranged', 'short', 'diagonal', 'brick', 'item', 'late block', 'late opening']) {
  const g = cleared(), b = g.dropBomb(g.players[0], scenario === 'diagonal' ? 5 : 6, scenario === 'hit' || scenario === 'diagonal' ? 3 : 2);
  b.range = scenario === 'short' ? 1 : 4;
  b.fuse = 18;
  const stop = idx(6, 3);
  if (scenario === 'brick' || scenario === 'late opening') g.tiles[stop] = T_BRICK;
  if (scenario === 'item') g.items[stop] = A.PW.KICK;
  const cues = [];
  while (!b.dead) {
    g.step();
    if (voices(g)) cues.push(g.tick);
    if (g.tick === 4 && scenario === 'late block') g.tiles[stop] = T_BRICK;
    if (g.tick === 4 && scenario === 'late opening') g.tiles[stop] = T_BLANK;
  }
  const hit = ['hit', 'ranged', 'late opening'].includes(scenario);
  assert.deepEqual(cues, scenario === 'late opening' ? [5] : hit || scenario === 'late block' ? [3] : [], scenario);
  assert.equal(items(g).length, +hit, scenario);
  for (let y = 4; y <= 6; y++) for (let x = 6; x <= 8; x++) assert.equal(g.flameT[idx(x, y)], 0);
}
for (const scenario of ['manual hit', 'manual miss', 'empty', 'other arena']) {
  const court = scenario !== 'other arena';
  const g = cleared(schemes.basic, 2, 23, false, court ? A.QIBLA_LEVEL : 0), p = g.players[0];
  p.pw[A.PW.TRIGGER] = 1;
  if (scenario !== 'empty') g.dropBomb(p, 6, scenario === 'manual miss' ? 0 : 3);
  g.step([A.IN.ACTION]);
  assert.equal(voices(g), +(court && scenario !== 'empty'), scenario);
  assert.equal(g.events.filter(e => e.t === 'explode').length, +(scenario !== 'empty'));
  assert.equal(items(g).length, +(scenario === 'manual hit'));
}
{
  const g = cleared(), p = g.players[0];
  const first = g.dropBomb(p, 6, 3), next = g.dropBomb(p, 7, 3);
  first.range = 3;
  first.fuse = 1;
  g.step();
  assert.ok(first.dead && next.dead);
  assert.equal(items(g).length, 2);
  assert.equal(voices(g), 1);
  for (const i of items(g)) {
    assert.ok(g.itemSafe[i] > 0);
    assert.ok(!g.flameT[i] && !g.extras[i] && !g.tiles[i]);
  }
}
console.log('PASS timed and manual cues, chain hits, blocked flames and late changes');
{
  const onlyKick = { ...schemes.basic, powers: schemes.basic.powers.map(p => ({ ...p, forbidden: p.id !== A.PW.KICK })) };
  const g = cleared(onlyKick);
  const start = g.players[0], x = A.cellX(start.x), y = A.cellY(start.y);
  const target = idx(x + 1, y);
  g.tiles.fill(T_SOLID);
  for (const p of g.players) g.tiles[idx(A.cellX(p.x), A.cellY(p.y))] = T_BLANK;
  g.tiles[idx(7, 0)] = T_BLANK; // unreachable
  g.courtDrops.push(17);
  g.step();
  assert.equal(g.courtDrops.length, 1);
  g.tiles[target] = T_BLANK;
  g.encUpcoming = () => [{ x: x + 1, y, in: 1 }];
  g.step();
  assert.equal(g.courtDrops.length, 1);
  delete g.encUpcoming;
  g.step();
  assert.deepEqual(items(g), [target]);
  assert.equal(g.items[target], A.PW.KICK);
  assert.equal(g.courtDrops.length, 0);
}
{
  const types = new Set(), places = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const g = cleared({ ...schemes.basic, powers: [] }, 2, seed);
    g.dropBomb(g.players[0], 6, 3).fuse = 1;
    g.step();
    const [i] = items(g);
    assert.ok(g.items[i] >= 0 && g.items[i] < A.PW_COUNT);
    types.add(g.items[i]); places.add(i);
    assert.equal(g.tile(6, 4), T_SOLID);
    g.S.enclosement = 2; assert.equal(g.wallDepth(), 3);
    g.S.enclosement = 3; assert.equal(g.wallDepth(), 99);
    g.slam(7, 5);
    assert.equal(g.tile(7, 5), T_SOLID);
    assert.equal(g.events.filter(e => e.t === 'slam').length, 0);
  }
  assert.ok(types.size >= 5 && places.size >= 10);
}
console.log('PASS deferred drops, reachability, scheme restrictions, randomisation and closing walls');

{
  let playing;
  ctx.Audio = class {
    constructor(src) { this.src = src; }
    play() { playing = this; return Promise.resolve(); }
    pause() { playing = null; }
  };
  A.screens.go('music');
  const picker = A.screens.current();
  picker.sel = picker.rows().findIndex(row => row.label === 'Arabesque Rush');
  assert.ok(picker.sel >= 0);
  for (let i = 0; i < 12; i++) picker.tick();
  assert.equal(playing.src, 'audio/music/arabesquerush.mp3');
  assert.ok(playing.loop && fs.existsSync(path.join(web, playing.src)));
  picker.key({ code: 'Enter' });
  assert.equal(A.trackOn(A.settings, 'arabesquerush'), false);
  picker.key({ code: 'Enter' });
  assert.equal(A.trackOn(A.settings, 'arabesquerush'), true);
  A.audio.stopMusic();
  assert.equal(playing, null);
  console.log('PASS Arabesque Rush menu preview, loop and track selection');
}

(async () => {
  const audio = A.audio, clips = audio.eventFor(audio.COURT).clipList;
  assert.equal(clips.length, 3);
  const calls = [], decoded = [];
  Object.assign(ctx, { atob, Promise, performance: { now: () => 0 }, AB_CLIP: ctx.window.AB_CLIP });
  ctx.window.AudioContext = class {
    createGain() { return { gain: {}, connect() {} }; }
    createAnalyser() { return {}; }
    createBufferSource() {
      return { playbackRate: {}, connect() {}, start() { calls.push(this); }, stop() { this.stopped = true; } };
    }
    async decodeAudioData(bytes) {
      assert.equal(Buffer.from(bytes).subarray(0, 3).toString(), 'ID3');
      decoded.push(bytes.byteLength);
      return { sampleRate: 22050, getChannelData() { return [1]; } };
    }
  };
  audio.unlock();
  audio.load = async (name, lane) => {
    if (clips.includes(name)) {
      assert.equal(lane, 0);
      load('audio/clips/' + name);
      assert.ok(audio.isLoaded(name));
    }
    return true;
  };
  A.settings.countdown = false;
  A.match = { players: [0, 1].map(slot => ({ slot, color: slot, control: 'key' + slot })) };
  A.screens.go('game', { level: A.QIBLA_LEVEL });
  const screen = A.screens.current(), g = screen.g;
  assert.equal(screen.track, 'arabesquerush');
  for (const [level, preset, count] of [[0, 'extended', 0], [A.QIBLA_LEVEL, 'off', 0], [A.QIBLA_LEVEL, 'original', 0], [A.QIBLA_LEVEL, 'extended', 3]]) {
    audio.forceProfile({ preset, variety: 'normal' });
    await audio.newRound(null, 1997, level).effects;
    assert.equal(audio.roundSelection()[audio.COURT].length, count);
    assert.equal(decoded.length, count);
    if (level !== A.QIBLA_LEVEL) continue;
    calls.length = 0;
    g.dropBomb(g.players[0], 6, 3).fuse = 1;
    g.step();
    for (const event of g.events) screen.onEvent(event);
    assert.equal(calls.length, count ? 1 : 0);
    if (count) {
      assert.equal(calls[0]._tag, 'court');
      audio.playRange(audio.COURT, audio.COURT, 1, 'next trigger');
      assert.equal(calls.length, 2);
      assert.ok(calls[0].stopped && !calls[1].stopped);
    }
  }
  assert.equal(items(g).length, 3, 'Voices off must not suppress rewards');
  console.log('PASS real voice clips, arena-specific preload, presets and game screen playback events');
})().catch(e => { console.error(e); process.exitCode = 1; });
