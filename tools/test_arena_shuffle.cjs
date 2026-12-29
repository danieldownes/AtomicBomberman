// Exercise local round starts and the host/guest handoff without a browser or a public room.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const noop = () => {};

function client(id) {
  const c = vm.createContext({
    window: { addEventListener: noop }, location: { search: '', protocol: 'file:', hostname: '' },
    URLSearchParams, performance: { now: () => 0 }, console, setInterval: noop, clearInterval: noop,
  });
  const load = file => vm.runInContext(fs.readFileSync(path.join(__dirname, '../web', file), 'utf8'), c, { filename: file });
  load('data/gamedata.js');
  load('js/core.js');
  load('js/qibla.js');
  const A = c.window.AB;
  A.gfx = { prewarm: noop };
  A.input = { layouts: [], takePresses: () => [] };
  A.audio = { PRESETS: ['extended'], VARIETY: ['normal'], setVolumes: noop, forceProfile: noop, stopMusic: noop, predecode: noop };
  A.voice = {};
  for (const name of ['game', 'badbomber', 'ai', 'screens', 'net', 'netplay', 'netscreens']) load('js/' + name + '.js');
  A.netplay.room = {
    host: id === 'host', me: id, ais: 0, teams: 'off',
    members: ['host', 'guest'].map((name, color) => ({ id: name, name, players: [{ name, color, control: 'key0' }] })),
  };
  A.netplay.setState = noop;
  A.netmatch.makeSession = () => null;
  // Skip asset loading, checking the actual game uses the arena selected for the loading screen.
  const go = A.screens.go;
  A.screens.go = (name, arg) => {
    if (name !== 'glue') return go(name, arg);
    arg.then();
    assert.equal(A.curGame.level, arg.level);
  };
  return A;
}

const host = client('host'), guest = client('guest');
const all = Array.from({ length: host.LEVELS }, (_, i) => i);
const pair = [host.CLASSIC_LEVEL, host.BEDROCK_LEVEL];
const select = levels => { host.settings.arenas = all.map(i => levels.includes(i)); };
guest.pickArena = () => assert.fail('Guests must use the host level');
host.netplay.send = msg => {
  assert.equal(msg.t, 'start');
  guest.netmatch.start(structuredClone(msg.cfg));
};
function network(round) {
  host.netmatch.hostStart(round);
  assert.equal(guest.curGame.level, host.curGame.level);
  return host.curGame.level;
}
function local(round) {
  if (round === 1) host.startMatch();
  else host.screens.uiLate().nextRound();
  return host.curGame.level;
}

for (const start of [local, network]) {
  for (const levels of [pair, [0, 4, ...pair], all, [host.BEDROCK_LEVEL], [host.QIBLA_LEVEL], []]) {
    select(levels);
    const expected = levels.length ? levels : all; // empty saved selection falls back to all
    let previous, round = 0;
    for (let cycle = 0; cycle < 10; cycle++) {
      const seen = new Set();
      for (const _ of expected) {
        const level = start(++round);
        if (expected.length > 1) assert.notEqual(level, previous, 'Repeat across reshuffles');
        seen.add(level);
        previous = level;
      }
      assert.deepEqual(seen, new Set(expected));
    }
  }
  // With a fixed first draw, restarting an unfinished match must start a fresh bag.
  const random = host.crand;
  host.crand = () => 0;
  select(pair);
  assert.equal(start(1), pair[0]);
  assert.equal(start(1), pair[0]);
  select([2, 3]);
  assert.equal(start(2), 2);
  assert.equal(start(3), 3);
  host.crand = n => n - 1;
  select(pair);
  assert.equal(start(1), pair[1]);
  host.crand = random;
  console.log('PASS', start.name, 'arena cycles, reshuffles, single arena, fallback, selection changes and restarts');
}
