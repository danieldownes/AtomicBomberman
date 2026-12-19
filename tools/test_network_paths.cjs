// Exercise the actual lobby, host, mesh and rollback code without a public room.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const peers = new Map();
let time = 30000;
const flush = () => new Promise(resolve => setImmediate(resolve));

class RTC {
  setConfiguration(config) { this.config = config; }
}
class Channel extends EventEmitter {
  constructor(metadata) {
    super();
    this.metadata = metadata;
    this.dataChannel = { bufferedAmount: 0 };
    this.peerConnection = new RTC();
    this.sent = [];
  }
  send(msg) {
    this.sent.push(msg);
    if (!this.silent) queueMicrotask(() => this.other.emit('data', structuredClone(msg)));
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.emit('close');
    this.other?.close();
  }
}
class Peer extends EventEmitter {
  constructor(id) {
    super();
    this.id = typeof id === 'string' ? id : 'guest' + peers.size;
    peers.set(this.id, this);
    queueMicrotask(() => this.emit('open', this.id));
  }
  connect(id, { metadata }) {
    const a = new Channel(metadata), b = new Channel(metadata);
    a.peer = id; b.peer = this.id;
    a.other = b; b.other = a;
    if (metadata.role !== 'probe') queueMicrotask(() => {
      peers.get(id).emit('connection', b);
      a.open = b.open = true;
      b.emit('open'); a.emit('open');
    });
    return a;
  }
}
function client(name) {
  const keys = new EventEmitter(), pads = [];
  const window = { AB: { voice: {} }, addEventListener: keys.on.bind(keys), Peer, RTCPeerConnection: RTC };
  const noop = () => {};
  const ctx = vm.createContext({ window, performance: { now: () => time }, console,
    URLSearchParams, location: { search: '' }, Uint8Array, ArrayBuffer, DataView,
    navigator: { getGamepads: () => pads }, setInterval: noop, clearInterval: noop,
    setTimeout: noop, clearTimeout: noop });
  for (const file of ['data/gamedata.js', 'js/core.js', 'js/input.js', 'js/net.js', 'js/netroutes.js', 'js/netplay.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../web', file), 'utf8'), ctx, { filename: file });
  }
  const { AB } = window, np = AB.netplay;
  np.loadLib = async () => {};
  Object.assign(AB, {
    settings: { ...AB.defaultSettings(), netLocal: ['key0'], netName: name, netCid: name, netAIs: 0 },
    AI: { LEVELS: ['hard'] }, voice: { active: () => false, start: noop, remoteIds: () => [] },
    audio: { PRESETS: ['extended'], VARIETY: ['normal'], unlock: noop },
  });
  return { AB, np, keys, pads, ctx };
}
function clock() {
  return { players: [{}, {}, {}], tick: 0, events: [],
    saveState() { return { tick: this.tick }; }, loadState(s) { this.tick = s.tick; },
    step() { this.tick++; }, checksum() { return this.tick; } };
}
function inputs({ AB, keys, pads }) {
  const packets = [];
  const batched = new AB.net.RollbackSession(clock(), { computers: 2, me: 0,
    slotsOf: [[0], [1]], inputDelay: 1, maxRollback: 15, round: 1,
    readLocal: () => 16, send: packet => packets.push(packet) });
  for (let i = 0; i < 5; i++) batched.frame(true);
  assert.equal(packets.length, 0);
  batched.flushPacket(); batched.flushPacket();
  assert.equal(packets.length, 1);
  const remote = new AB.net.RollbackSession(clock(), { ...batched.o, me: 1 });
  remote.onPacket(packets[0]);
  assert.equal(remote.contig[0], 6);
  assert.equal(remote.inp[0][2][0], 16);
  for (const inputDelay of [0, 1, 2, 3, 4]) {
    let frame;
    const s = new AB.net.RollbackSession(clock(), { computers: 2, me: 0,
      slotsOf: [[0], [1]], inputDelay, maxRollback: 15, round: 1,
      readLocal: () => frame === 5 ? 16 : 0, send() {} });
    for (frame = 1; frame <= 12; frame++) s.frame();
    assert.equal(s.used.findIndex(bits => bits?.[0] === 16), 5 + inputDelay);
  }
  function tap(code) {
    keys.emit('keydown', { code, preventDefault() {} });
    keys.emit('keyup', { code });
  }
  const read = (type = 'key') => AB.input.read({ type, n: 0 });
  tap('Space'); tap('Enter');
  assert.equal(read(), AB.IN.BOMB | AB.IN.ACTION);
  assert.equal(read(), 0);
  tap('Space'); keys.emit('blur');
  assert.equal(read(), 0);
  pads.push({ connected: true, buttons: [{ pressed: true }] });
  AB.input.pollPadsForMenu(); pads[0].buttons[0].pressed = false; AB.input.pollPadsForMenu();
  assert.equal(read('joy'), AB.IN.BOMB);
  assert.equal(read('joy'), 0);
}
// Feed actual five-byte echo packets into both ends of the chooser with a
// virtual clock. No network service or randomness is involved.
function routeTimings(Routes) {
  const direct = new Channel(), relay = new Channel();
  direct.silent = relay.silent = true;
  const set = new Routes({ dual: true, config: name => name, listen: (c, handler) => c.on('data', handler),
    receive: () => assert.fail('probe reached rollback') });
  for (const [name, c] of [['direct', direct], ['relay', relay]]) {
    set.attach(c, name); c.open = true; c.emit('open');
  }
  function measure(d, r) {
    const t = time;
    set.tick();
    for (const [c, delay] of [[direct, d], [relay, r]].sort((a, b) => a[1] - b[1])) {
      if (delay == null) continue;
      const msg = c.sent.at(-1).slice();
      assert.equal(msg[0], 4);
      msg[0] = 5;
      time = t + delay;
      c.emit('data', msg);
    }
    time = t + 1000;
  }
  for (let i = 0; i < 7; i++) measure(28, 25);
  assert.equal(set.active.path, 'direct', 'near ties should keep direct');
  measure(420, 30); measure(25, 30);
  assert.equal(set.active.path, 'direct', 'one delay spike must not cause a switch');
  for (let i = 0; i < 10; i++) measure(270, 120);
  assert.equal(set.active.path, 'relay');
  const before = direct.sent.length;
  assert.ok(set.send(Uint8Array.of(1, 2, 3)));
  assert.equal(direct.sent.length, before, 'standby must not duplicate gameplay');
  assert.equal(relay.sent.at(-1)[0], 1);
  for (let i = 0; i < 14; i++) measure(20, 100);
  assert.equal(set.active.path, 'direct', 'healthy direct connection recovers');
  for (let i = 0; i < 12; i++) measure(i % 2 ? 20 : null, 100);
  assert.equal(set.active.path, 'relay', 'loss outweighs a low RTT');
  for (let i = 0; i < 4; i++) measure(40, null);
  assert.equal(set.active.path, 'direct', 'silent channel must fail over');
  measure(20, 25);
  direct.dataChannel.bufferedAmount = 5000;
  assert.ok(set.send(Uint8Array.of(1, 2, 3)));
  assert.equal(set.active.path, 'relay', 'send queue must fail over');
  direct.dataChannel.bufferedAmount = 0;
  relay.close();
  assert.equal(set.active.path, 'direct');
  set.close();
  assert.equal(set.legs.size, 0);
  assert.ok(!direct.open);
}

async function automatic() {
  peers.clear();
  const clients = ['Host', 'A', 'B'].map(client);
  const [host, a, b] = clients.map(c => c.np);
  for (const { np, ctx } of clients) {
    ctx.window.AB_NET_CONFIG = { turnCredentialsUrl: 'offline' };
    ctx.AbortController = AbortController;
    ctx.fetch = async () => ({ ok: true, json: async () => ({ iceServers: [
      { urls: ['stun:example.test', 'turn:example.test'], username: 'demo', credential: 'demo' },
    ] }) });
    await np.refreshIce();
    assert.ok(np.autoRoutes());
  }
  await host.join(1);
  for (const np of [a, b]) {
    await np.enterLobby();
    np.lobby.rooms[0].state = 'waiting';
    await np.join(1); await flush();
  }
  const mesh = a.room.links.get(b.room.me).routes;
  for (const routes of [host.room.members[1].routes, a.room.routes, mesh, b.room.links.get(a.room.me).routes]) {
    const direct = routes.legs.get('direct').c.peerConnection.config;
    const relay = routes.legs.get('relay').c.peerConnection.config;
    assert.equal(direct.iceTransportPolicy, 'all');
    assert.ok(direct.iceServers.length && direct.iceServers.every(s => s.urls.every(u => /^stun:/.test(u))));
    assert.equal(relay.iceTransportPolicy, 'relay');
    assert.ok(relay.iceServers.some(s => s.urls.includes('turn:example.test')));
  }
  const status = a.links().find(l => l.name === 'B');
  assert.equal(status.choice.send, 'direct');
  assert.equal(status.choice.relay, 0);
  mesh.legs.get('direct').c.close();
  assert.equal(mesh.active.path, 'relay');
  assert.equal(b.room.links.get(a.room.me).routes.active.path, 'relay');
  time += 61000; mesh.tick(); await flush();
  assert.ok(mesh.legs.get('direct').c.open, 'only the caller reconnects the spare');
  for (const mode of ['none', 'relay']) {
    clients[0].AB.params = new URLSearchParams('ice=' + mode);
    assert.equal(host.autoRoutes(), false);
  }
  routeTimings(clients[0].AB.net.GameRoutes);
  console.log('PASS direct and TURN isolation, mesh, overrides, delay, loss, congestion, failover and recovery');
}

async function run() {
  const clients = ['Host', 'A', 'B'].map(client);
  const [host, a, b] = clients.map(c => c.np);
  await host.join(1);
  for (const np of [a, b]) {
    await np.enterLobby();
    np.lobby.rooms[0].state = 'waiting';
    await np.join(1);
    await flush();
  }
  const sessions = clients.map(({ AB, np }, me) => {
    np.beginRound();
    const session = new AB.net.RollbackSession(clock(), {
      computers: 3, me, slotsOf: [[0], [1], [2]], inputDelay: 1, maxRollback: 15,
      round: 1, readLocal: () => 0, send: np.sendGame,
    });
    AB.netmatch = { session, onGamePacket: data => session.onPacket(data), roundLive: () => true };
    return session;
  });
  inputs(clients[0]);
  async function advance(frames) {
    for (let f = 0; f < frames; f++) {
      time += 1000 / 60;
      for (const s of sessions) s.frame();
      await flush();
    }
    for (const s of sessions) {
      assert.equal(s.stats.stalls, 0);
      assert.ok(Math.min(...s.contig) >= s.game.tick - 4, 'missing inputs after recovery');
    }
  }
  const [, ha, hb] = host.room.members;
  const ab = a.room.links.get(b.room.me).routes.active.c;
  const via = (np, name) => np.links().find(row => row.name === name).via;
  const forwards = () => hb.routes.active.c.sent.filter(p => p[0] === 2 && p[2] === 1).length;
  await advance(30);
  assert.equal(via(b, 'A'), 'peer');
  assert.equal(ha.routes.ping(), 0);
  const before = forwards();
  await advance(30);
  assert.equal(forwards(), before);
  b.room.conn.silent = true; // stale health reports expire even if data still flows
  await advance(100);
  assert.ok(forwards() > before);
  b.room.conn.silent = false;
  await advance(40);
  const restored = forwards();
  ab.silent = true; // A can still hear B, but B gets nothing from A.
  await advance(120);
  assert.equal(via(b, 'A'), 'via host');
  assert.equal(via(a, 'B'), 'peer');
  assert.ok(forwards() > restored);
  ab.silent = false;
  await advance(30);
  assert.equal(via(b, 'A'), 'peer');
  ha.routes.active.c.silent = true;
  await advance(120);
  assert.equal(via(a, 'Host'), 'reliable');
  assert.equal(via(host, 'A'), 'backup');
  ha.routes.active.c.silent = false;
  await advance(30);
  assert.equal(via(host, 'A'), 'game');
  const channel = a.room.routes.active.c, sent = channel.sent.length;
  channel.dataChannel.bufferedAmount = 5000;
  await advance(40);
  assert.equal(channel.sent.length, sent);
  assert.equal(via(host, 'A'), 'reliable');
  channel.dataChannel.bufferedAmount = 0;
  await advance(30);
  assert.equal(via(host, 'A'), 'game');
  sessions[1].resend();
  await flush();
  assert.ok(hb.routes.active.c.sent.some(p => p[0] === 3 && p[2] === 1));
  console.log('PASS input timing, taps, one-way mesh loss, reliable backup, queue pressure, recovery and resends');
}
run().then(automatic).catch(e => { console.error(e); process.exitCode = 1; });
