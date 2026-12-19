// Run after build_pages.cjs. No browser or npm packages required.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const root = path.resolve(process.argv[2] || '_site', 'web');
const read = src => fs.readFileSync(path.join(root, src), 'utf8');
const html = read('index.html');
assert.ok(!fs.existsSync(path.join(root, 'server')));
assert.match(html, /build: '\d+', commit: '[a-f0-9]{7,}', date: '\d{4}-\d\d-\d\d'/);
const { boot, effects } = JSON.parse(html.match(/const BUNDLES = (.+?);/)[1]);
assert.equal(boot.length, 3);
for (const [src, size] of boot.concat([[effects]])) {
  const body = read(src);
  if (size !== undefined) assert.equal(Buffer.byteLength(body), size);
  assert.ok(src.endsWith('-' + createHash('sha256').update(body).digest('hex').slice(0, 16) + '.js'));
  new vm.Script(body, { filename: src });
}
const pause = () => new Promise(resolve => setImmediate(resolve));
async function checkLoader(page, protocol, expected) {
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const pending = [], executed = [], window = {}, element = { style: {} };
  const document = {
    getElementById: () => element, querySelector: () => element, createElement: () => ({}),
    head: { appendChild(s) {
      if (s.src) {
        assert.ok(fs.existsSync(path.join(root, s.src)));
        executed.push(s.src); s.onload();
      } else {
        const src = s.text.split('//# sourceURL=').at(-1);
        executed.push(src);
        if (src !== boot[2][0]) vm.runInNewContext(s.text, { window });
      }
    } },
  };
  const ctx = vm.createContext({ window, document, location: { protocol }, URL, TextDecoder, console,
    fetch: src => new Promise(resolve => pending.push({ src, resolve })) });
  for (const script of scripts) vm.runInContext(script[1], ctx);
  if (protocol === 'https:') {
    assert.deepEqual(pending.map(r => r.src), expected);
    for (const { src, resolve } of pending.reverse()) resolve(new Response(read(src)));
  } else assert.equal(pending.length, 0);
  await pause();
  assert.deepEqual(executed, expected);
  return window;
}
async function checkSound(assets, fail) {
  const requests = [], window = { ...assets, AB: {} };
  const document = { createElement: () => ({ remove() {} }), head: { appendChild(s) {
    requests.push(s.src);
    if (fail && s.src === effects) { s.onerror(); return; }
    vm.runInContext(read(s.src), ctx); s.onload();
  } } };
  const ctx = vm.createContext(Object.assign(window, { window, document, clearTimeout, setTimeout }));
  vm.runInContext(read('js/audio.js'), ctx);
  const clips = [...new Set(window.AB_SOUNDS.events.filter(e => e.kind === 'sfx' && !e.limit)
    .flatMap(e => e.clipList))];
  assert.ok(clips.length > 0);
  const test = fail ? clips.slice(0, 1) : clips;
  const loaded = await Promise.all(test.map(name => window.AB.audio.load(name)));
  assert.ok(loaded.every(Boolean));
  assert.deepEqual(requests, fail ? [effects, 'audio/clips/' + test[0] + '.js'] : [effects]);
}
// Keep advancing during a two-second pause in drawing, then resume without
// double-counting the elapsed time or waking the loop after leaving a round.
async function checkClock() {
  let time = 0, frame, pulse, wakes = 0, ticks = 0, draws = 0, playing = true, stopped = false;
  const noop = () => {};
  const element = { style: {}, getContext: () => ({}) };
  const AB = {
    TPS: 60, W: 640, H: 480, settings: { playIntro: false },
    audio: { configure: noop, loadMenuSounds: noop }, input: { pollPadsForMenu: noop },
    gfx: { load: noop, loadTitleFont: noop, loadMenuFont: noop, preloadImages: noop, prefetch: noop, applyDisplay: noop },
    screens: { start: noop, name: () => playing ? 'game' : 'results', tick() { ticks++; }, render() { draws++; } },
    netmatch: { roundLive: () => playing, tickPeak: 0, framePeak: 0 },
  };
  class Worker {
    constructor(src) {
      const worker = this.scope = {
        onmessage: null, setInterval(fn) { pulse = fn; },
        postMessage: () => { wakes++; queueMicrotask(() => this.onmessage()); },
      };
      vm.runInNewContext(read(src), worker, { filename: src });
    }
    postMessage(data) { this.scope.onmessage({ data }); }
    terminate() { stopped = true; }
  }
  vm.runInNewContext(read('js/main.js'), {
    window: { AB, addEventListener: noop }, setTimeout: noop, console, Worker, URLSearchParams,
    location: { protocol: 'https:', search: '' }, document: { querySelector: () => element, getElementById: () => element },
    performance: { now: () => time }, requestAnimationFrame(fn) { frame = fn; },
  });
  await pause();
  AB.startNetClock();
  for (time = 16; time <= 2000; time += 16) {
    pulse(); pulse(); // the worker must wait for an acknowledgement
    await pause();
  }
  assert.equal(wakes, 125);
  assert.equal(draws, 0);
  assert.ok(ticks >= 119 && ticks <= 120);
  time = 2001; frame();
  assert.equal(ticks, 120);
  assert.equal(draws, 1);
  assert.equal(AB.netmatch.framePeak, 2001);
  assert.ok(AB.netmatch.tickPeak < 50);
  playing = false; pulse(); await pause();
  assert.ok(stopped);
}
async function run() {
  const assets = await checkLoader(html, 'https:', boot.map(([src]) => src));
  assert.ok(assets.AB_SPRITES && assets.AB_DATA && assets.AB_SOUNDS);
  assert.equal(assets.AB_EFFECTS_URL, effects);
  await checkSound(assets, false);
  await checkSound(assets, true);
  const dev = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
  const expected = [...dev.matchAll(/'((?:data|js)\/[\w-]+\.js)'/g)].map(m => m[1]);
  assert.equal(expected.at(-1), 'js/main.js');
  await checkLoader(dev, 'file:', expected);
  await checkClock();
  console.log('PASS version, hashes, concurrent fetch, ordered boot, disk scripts, packed effects, fallback and slow draws');
}
run().catch(e => { console.error(e); process.exitCode = 1; });
