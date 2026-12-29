// Offline integration checks and previews for the Bedrock arena, using the real game renderer and a
// native Canvas. Requires @napi-rs/canvas (npm i @napi-rs/canvas, or NODE_PATH to a copy of it).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { createCanvas, Image } = require('@napi-rs/canvas');
const root = path.resolve(__dirname, '..'), web = path.join(root, 'web');
const output = path.join(root, 'output', 'tilesets');
// the renderer before the texture-set code (js/tilesets.js) existed: the original arenas must still
// draw exactly as they did then
const originalRendererCommit = 'c77e4b4e5a515795b067bc3355ad98beb2ed50f3';
const hash = canvas => crypto.createHash('sha256').update(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data).digest('hex');
// the arena only: below the status bar (y 48 on), whose player names and scores are drawn differently now
const arenaHash = canvas => crypto.createHash('sha256').update(canvas.getContext('2d').getImageData(0, 48, canvas.width, canvas.height - 48).data).digest('hex');
const source = file => fs.readFileSync(path.join(web, file), 'utf8');

async function environment(saved = {}) {
  let imageRequests = 0;
  const storage = new Map(Object.entries(saved));
  class LocalImage extends Image {
    constructor() {
      super();
      this.browserComplete = false;
      this.listeners = { load: [], error: [] };
      Object.defineProperty(this, 'complete', { get: () => this.browserComplete });
      for (const event of ['load', 'error']) {
        let handler;
        Object.defineProperty(this, 'on' + event, {
          set: fn => { handler = fn; },
          get: () => (...args) => {
            this.browserComplete = true;
            if (handler) handler(...args);
            for (const fn of this.listeners[event]) fn(...args);
          },
        });
      }
    }
    set src(value) {
      imageRequests++;
      if (value.startsWith('data:image/png;base64,')) super.src = Buffer.from(value.split(',')[1], 'base64');
      else super.src = fs.readFileSync(path.join(web, value.split('?')[0]));
    }
    addEventListener(event, fn) {
      this.listeners[event].push(fn);
    }
  }
  const c = {
    window: {}, console, Image: LocalImage, setTimeout, clearTimeout, structuredClone,
    document: { createElement: name => { assert.equal(name, 'canvas'); return createCanvas(1, 1); } },
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
  };
  vm.createContext(c);
  for (const file of ['data/gamedata.js', 'data/fonts.js', 'data/sprites.js', 'data/classic.js', 'data/badbomber.js', 'data/poopbombs.js',
    'js/core.js', 'js/qibla.js', 'js/gfx.js', 'js/victory.js', 'js/qibla-art.js', 'js/tilesets.js', 'js/game.js', 'js/badbomber.js', 'js/ai.js', 'js/bedrock.js', 'js/render.js']) vm.runInContext(source(file), c, { filename: file });
  const A = c.window.AB;
  A.audio = { setVolumes() {}, play() {}, PRESET_LABEL: { extended: 'Extended' }, preset: () => 'extended', isCustom: () => false };
  A.input = { layouts: [], takePresses: () => [] };
  for (const file of ['js/screens.js', 'js/screens2.js']) vm.runInContext(source(file), c, { filename: file });
  await A.gfx.load();
  A.gfx.setEnhanced(false);
  return { c, A, storage, requests: () => imageRequests };
}
function game(A, level) {
  const settings = { ...A.defaultSettings(), randomStart: false };
  return new A.Game({ settings, level, scheme: globalThis.testScheme, seed: 1997,
    players: Array.from({ length: 10 }, (_, i) => ({ slot: i, color: i, team: i % 2, ai: false })), match: {} });
}
function picture(draw, g, tick = 0) {
  const canvas = createCanvas(640, 480), ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false; draw(ctx, g, tick);
  return canvas;
}
function save(name, canvas) { fs.writeFileSync(path.join(output, name), canvas.toBuffer('image/png')); }

(async () => {
  fs.mkdirSync(output, { recursive: true });
  // Native image decoding runs off-thread; keep the process alive until every check completes.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const env = await environment(), { A, c } = env, T = A.tilesets, BR = A.BEDROCK_LEVEL;
    globalThis.testScheme = c.window.AB_DATA.schemes.basic;
    assert.equal(A.levelName(BR), 'Bedrock');
    assert.equal(A.levelName(A.QIBLA_LEVEL), 'Qibla Court');
    assert.equal(A.QIBLA_LEVEL, A.LEVELS - 1);
    assert.ok(!A.arenaOn(A.settings, A.QIBLA_LEVEL));
    assert.ok(A.arenaOn(A.settings, BR), 'Bedrock is in the random set by default');

    // The two arena-specific themes stay in their own levels on shuffle and fallback.
    {
      const s = A.defaultSettings();
      assert.equal(A.gameTrack(s, 4), 'mineshft');
      for (const [arena, id] of [[BR, 'bedrock'], [A.QIBLA_LEVEL, 'arabesquerush']]) {
        assert.equal(A.gameTrack(A.defaultSettings(), arena), id);
        for (const track of A.MUSIC_TRACKS) s.gameMusic[track.id] = track.id === id;
        for (const order of ['level', 'shuffle']) {
          s.musicOrder = order;
          for (let level = 0; level < A.LEVELS; level++) assert.equal(A.gameTrack(s, level), level === arena ? id : null);
        }
        s.gameMusic[id] = false;
        assert.equal(A.gameTrack(s, arena), null);
      }
      for (const id of ['arabesquerush', 'bedrock']) {
        delete s.gameMusic[id];
        const { A: old } = await environment({ ab_settings: JSON.stringify(s) });
        assert.equal(old.gameTrack(old.settings, BR), null);
        assert.equal(old.gameTrack(old.settings, A.QIBLA_LEVEL), null);
      }
      let disk;
      vm.runInNewContext(source('audio/music/bedrock.js'), { AB_MUSIC: (id, data) => {
        assert.equal(id, 'bedrock'); disk = Buffer.from(data, 'base64');
      } });
      assert.deepEqual(disk, fs.readFileSync(path.join(web, 'audio/music/bedrock.mp3')));
      console.log('PASS: arena music selection, shuffle, silence and offline track.');
    }

    // Textures load only for Bedrock, once.
    const requests = env.requests();
    for (let level = 0; level < BR; level++) assert.equal(await T.load(level), true);
    assert.equal(env.requests(), requests, 'The original arenas must not download the Bedrock textures');
    const promise = T.load(BR);
    assert.strictEqual(promise, T.load(BR), 'Concurrent requests must share one download');
    assert.equal(await promise, true);
    assert.equal(env.requests(), requests + 1);
    assert.equal(T.status(BR), 'ready');
    assert.equal(T.field(BR).width, 640);
    assert.equal(T.field(BR).height, 480);
    assert.equal(T.breakFrames(BR), 9);
    const grass = T.field(BR).getContext('2d').getImageData(28, 72, 1, 1).data;
    assert.ok(grass[1] > grass[0] && grass[1] > grass[2] && grass[3] === 255, 'Floor must contain the opaque green texture');
    for (const kind of ['solid', 'brick', 'tnt']) {
      const sample = createCanvas(40, 36);
      T.draw(sample.getContext('2d'), BR, kind, 0, 20, 35);
      assert.equal(sample.getContext('2d').getImageData(20, 18, 1, 1).data[3], 255, 'Block texture must fill the cell');
    }

    // Compare the terrain independently. The historical renderer also offsets players
    // incorrectly. test_sprite_registration.cjs checks their positions against BM95.
    const currentDraw = A.render.draw;
    const baseline = execFileSync('git', ['show', originalRendererCommit + ':web/js/render.js'], { cwd: root, encoding: 'utf8' });
    vm.runInContext(baseline, c, { filename: 'baseline-render.js' });
    const originalDraw = A.render.draw;
    A.render.draw = currentDraw;
    for (let level = 0; level < BR; level++) {
      await T.prepare(level);
      const g = game(A, level);
      g.players = [];
      for (const remaining of [0, 30, 18, 3]) {
        for (let i = 0; i < g.tiles.length; i++) if (g.tiles[i] === 2) { g.brickT[i] = remaining; break; }
        assert.equal(arenaHash(picture(currentDraw, g)), arenaHash(picture(originalDraw, g)), `Original arena ${level} changed at brick timer ${remaining}`);
      }
    }
    console.log(`PASS: all ${BR} terrain sets match the previous renderer.`);

    // All ten shirts retain the player's colour. Only the shorts change between teams,
    // both during the countdown and after the normal arena's delayed team tint.
    {
      const g = game(A, BR);
      const rgb = i => Array.from(A.PLAYER_RGB[i], x => Math.round(x * 2.55));
      for (const teamPlay of [false, true]) for (const tick of [0, 240]) {
        g.S.teamPlay = teamPlay; g.tick = tick;
        const canvas = picture(currentDraw, g, tick), ctx = canvas.getContext('2d');
        const pixel = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
        for (const p of g.players) {
          assert.deepEqual(pixel(p.x - 3, p.y - 5), rgb(p.color), 'shirt ' + p.color);
          assert.deepEqual(pixel(p.x + 4, p.y + 5), teamPlay ? rgb(p.team ? 2 : 0) : [64, 83, 141], 'shorts ' + p.color);
        }
        if (teamPlay && !tick) save('bedrock-teams.png', canvas);
      }
      const player = g.players[0], still = hash(picture(currentDraw, g));
      for (const dir of [0, 1, 2, 3]) {
        player.dir = dir; player.moving = false;
        const standing = hash(picture(currentDraw, g));
        player.moving = true; player.walkPix = 8;
        assert.notEqual(hash(picture(currentDraw, g)), standing);
      }
      player.moving = false; player.dir = 2;
      for (const special of [1, 2, 3, 5, 6, 7, 20]) {
        player.special = special; player.specialT = 12;
        player.tramp = special === 5 ? { h: 10 } : null;
        assert.notEqual(hash(picture(currentDraw, g, 2)), still, 'special ' + special);
      }
      console.log('PASS: all ten miner outfits, team shorts, walking and action poses.');
    }

    // Rewind each full death and the shorter one before a Bad Bomber cart takes over.
    for (const mode of [0, 2]) {
      const g = game(A, BR), p = g.players[4];
      g.S.badBomber = mode;
      g.killPlayer(p, -1); p.dieAnim = 0;
      assert.equal(!!p.cart, mode === 2);
      const empty = arenaHash(picture(currentDraw, g)), variants = new Set();
      for (const [i, frames] of A.DIE_LEN.entries()) {
        p.dieAnim = i + 1;
        const end = Math.min(frames * A.TPR, mode ? A.TPS : Infinity), middle = Math.floor(end / 2);
        p.dieT = middle;
        const before = JSON.stringify(g.saveState()), mid = arenaHash(picture(currentDraw, g));
        assert.notEqual(mid, empty);
        if (i < 5) variants.add(mid);
        p.dieT = end;
        assert.equal(arenaHash(picture(currentDraw, g)), empty, 'death ' + p.dieAnim + ' overstayed');
        p.dieT = middle;
        assert.equal(arenaHash(picture(currentDraw, g)), mid);
        assert.equal(JSON.stringify(g.saveState()), before);
      }
      assert.equal(variants.size, 5);
      console.log('PASS: five distinct Bedrock deaths across all 24 timers, including rewind, Bad Bomber mode', mode);
    }

    // A TNT burst uses the same clock as the flames and is safe to redraw after a rollback.
    {
      const g = game(A, BR), i = g.tiles.indexOf(A.Game.T_TNT);
      assert.ok(i > 0);
      g.tiles[i - 1] = 0; g.hidden[i - 1] = -1;
      g.explode(g.dropBomb(g.players[0], i % A.COLS - 1, Math.floor(i / A.COLS)));
      const frames = new Set();
      for (let tick = 0; tick < A.K.FLAME; tick++) {
        if (tick % A.TPR === 0) {
          const before = g.saveState(), frame = picture(currentDraw, g, tick);
          assert.deepEqual(g.saveState(), before);
          frames.add(arenaHash(frame));
          if (tick === 6) save('bedrock-tnt.png', frame);
        }
        g.updateFlames();
      }
      assert.equal(frames.size, Math.ceil(A.K.FLAME / A.TPR));
    }

    // Drawing Bedrock never touches the simulation.
    {
      const a = game(A, BR), b = game(A, BR);
      for (let tick = 0; tick < 1200; tick++) {
        const inputs = Int32Array.from({ length: 10 }, (_, i) => (1 << ((Math.floor(tick / 30) + i) % 4)) | (tick % 53 === i ? A.IN.BOMB : 0));
        a.step(inputs); b.step(inputs);
        if (tick % 30 === 0) picture(currentDraw, b, tick);
        if (tick % 60 === 0) assert.equal(JSON.stringify(a.saveState()), JSON.stringify(b.saveState()), 'Drawing Bedrock changed the simulation');
      }
      assert.equal(a.checksum(), b.checksum());
    }
    console.log('PASS: Bedrock rounds run 1,200 ticks with identical state whether drawn or not.');

    // Last destruction frame must reveal the floor, without leaving opaque bits behind.
    const transparent = createCanvas(40, 36);
    T.draw(transparent.getContext('2d'), BR, 'breaking', 8, 20, 35);
    assert.ok(transparent.getContext('2d').getImageData(0, 0, 40, 36).data.every(v => v === 0));

    // The Arenas list offers Bedrock; ticking only it makes every round Bedrock.
    const S = A.screens;
    S.go('arenas', { back: 'options' });
    const rows = S.current().rows(), row = rows.findIndex(r => r.lvl === BR);
    assert.ok(row >= 0 && rows[row].label === 'Bedrock', 'Bedrock is a row of the Arenas list');
    A.settings.arenas = {}; for (let i = 0; i < A.LEVELS; i++) A.settings.arenas[i] = false;
    S.current().sel = row; S.current().key({ code: 'Enter' });
    assert.ok(A.arenaOn(A.settings, BR));
    for (let i = 0; i < 20; i++) assert.equal(A.pickArena(A.settings), BR);
    await A.gfx.preloadImages(['glue6', 'bombdude_a']);
    const menu = createCanvas(640, 480); S.render(menu.getContext('2d')); save('bedrock-arenas.png', menu);
    S.current().key({ code: 'Escape' }); assert.equal(S.name(), 'options');
    const options = createCanvas(640, 480); S.render(options.getContext('2d')); save('bedrock-match-options.png', options);
    console.log('PASS: Bedrock in the Arenas list, ticked on its own it is picked every round.');

    // A failed download leaves Bedrock playable on Green Acres' terrain, and the next round retries.
    const failed = await environment(), F = failed.A;
    const load = F.gfx.loadImage;
    F.gfx.loadImage = (name, options) => name.startsWith('tilesets/') ? Promise.resolve(false) : load(name, options);
    assert.equal(await F.tilesets.prepare(F.BEDROCK_LEVEL), true, 'The fallback terrain should finish loading');
    assert.equal(F.tilesets.status(F.BEDROCK_LEVEL), 'failed');
    assert.strictEqual(F.tilesets.field(F.BEDROCK_LEVEL), F.gfx.image('field0'));
    F.gfx.loadImage = load;
    assert.equal(await F.tilesets.prepare(F.BEDROCK_LEVEL), true);
    assert.equal(F.tilesets.status(F.BEDROCK_LEVEL), 'ready', 'The next round should retry the download');
    console.log('PASS: lazy loading, shared download, failure fallback and retry.');

    // These are actual game-renderer previews, generated entirely offline.
    save('bedrock-game.png', picture(currentDraw, game(A, BR)));
    save('original-game.png', picture(currentDraw, game(A, 0)));
    const strip = createCanvas(9 * 48, 48), sx = strip.getContext('2d');
    for (let i = 0; i < 9; i++) {
      sx.drawImage(T.field(BR), A.OX, A.OY, 40, 36, i * 48 + 4, 6, 40, 36);
      T.draw(sx, BR, 'breaking', i, i * 48 + 24, 41);
    }
    save('bedrock-destruction.png', strip);
    A.gfx.setEnhanced(true); save('bedrock-game-enhanced.png', picture(currentDraw, game(A, BR)));
    console.log('PASS: generated game, menu and destruction previews in output/tilesets/.');
  } finally { clearInterval(keepAlive); }
})().catch(e => { console.error(e); process.exitCode = 1; });
