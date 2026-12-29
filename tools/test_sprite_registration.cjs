// Run with the same native Canvas and sharp dependencies as test_hd.cjs.
'use strict';
const assert = require('node:assert/strict');
const { createCanvas } = require('@napi-rs/canvas');
const { environment } = require('./test_hd.cjs');

function checkFlameSetting(A, storage) {
  // Exercise the Retro menu path for restoring dark flame outlines.
  Object.assign(A.audio, { preset: () => 'extended', isCustom: () => false });
  A.screens.go('settings');
  const menu = A.screens.current();
  const row = menu.items().findIndex(item => item.label.startsWith('Graphics:'));
  assert.ok(row >= 0);
  for (let i = 0; i < row; i++) menu.key({ code: 'ArrowDown' });
  function solidPixels() {
    const ctx = createCanvas(80, 80).getContext('2d');
    A.gfx.draw(ctx, 'flame center green', 0, 40, 40, 4, true);
    return ctx.getImageData(0, 0, 80, 80).data.filter((v, i) => i % 4 === 3 && v === 255).length;
  }
  const enhanced = solidPixels();
  menu.key({ code: 'ArrowRight' });
  assert.ok(solidPixels() > enhanced, 'Original must restore opaque flame outlines');
  menu.key({ code: 'Escape' });
  assert.equal(JSON.parse(storage.get('ab_settings')).enhancedGfx, false);
}

async function check(hd) {
  const { A, c, canvas, storage } = await environment();
  const G = A.gfx, mode = hd ? 'HD' : 'Retro', scale = hd ? 3 : 1;
  await A.hd.set(hd);
  await A.tilesets.prepare(0);
  const ctx = canvas.getContext('2d');
  assert.equal(canvas.width, 640 * scale);
  const g = new A.Game({
    settings: { ...A.defaultSettings(), countdown: false }, seed: 1997, level: 0,
    players: [{ slot: 0, color: 0, ai: false }, { slot: 1, color: 1, ai: false }],
    scheme: c.window.AB_DATA.schemes.basic, match: {},
  });
  g.tiles.fill(0); g.items.fill(-1); g.extras.fill(null);
  const p = g.players[0];
  Object.assign(p, { x: A.cellCenterX(7), y: A.cellCenterY(5), dir: 3 });
  // Centre of column 7, bottom of row 5. Keep the expected values independent
  // of the JS renderer (BM95 0x42647a, 0x426524 and 0x42655f).
  const calls = [], frame = G.frame;
  G.frame = function (context, ani, f, x, y, color) {
    calls.push({ ani, f, x, y, color });
    return frame.apply(this, arguments);
  };
  function render() {
    calls.length = 0;
    A.render.draw(ctx, g, g.tick);
  }
  function pose(name, state) {
    const s = G.seq(name), f = s.states[state][0];
    if (hd) assert.ok(A.hd.atlas(s.ani), name + ' must load in HD');
    render();
    const body = calls.filter(v => v.ani === s.ani && v.color === 0 && v.y > 80);
    assert.deepEqual(body, [{ ani: s.ani, f, x: 320, y: 283, color: 0 }], mode + ' ' + name + ' ' + state);
  }
  pose('stand west', 0);
  p.pw[A.PW.PUNCH] = 1;
  const bomb = g.dropBomb(p, 6, 5);
  g.step([A.IN.ACTION, 0]);
  assert.equal(bomb.motion, 2);
  assert.equal(p.special, 2);
  pose('punch west', 1);
  bomb.dead = true;
  for (const [dir, d] of A.DIRNAME.entries()) {
    p.dir = dir;
    for (const [special, name] of [[1, 'kick'], [2, 'punch'], [4, 'pickup']]) {
      p.special = special; p.specialT = 0;
      pose(name + ' ' + d, special === 2 ? 1 : 0);
    }
  }
  for (let n = 0; n < 13; n++) {
    p.special = 20 + n;
    for (const state of [0, 24, 49]) {
      p.specialT = state * A.TPR;
      pose('cornerhead ' + n, state);
    }
  }
  // The bottom row ends at y=463. Compare the complete last brick, including
  // the last four rows where a band of the field used to show through.
  const tile = createCanvas(40 * scale, 36 * scale), t = tile.getContext('2d');
  t.scale(scale, scale);
  g.tiles[10 * A.COLS + 7] = 2;
  render();
  A.tilesets.draw(t, 0, 'brick', 0, 20, 35);
  assert.ok(Buffer.from(ctx.getImageData(300 * scale, 428 * scale, tile.width, tile.height).data)
    .equals(Buffer.from(t.getImageData(0, 0, tile.width, tile.height).data)), mode + ' Green Acres last row');

  // Flames still use their own per-state offsets for connected blasts.
  g.setFlame(3, 3, 'center', 0, 0, false);
  for (let i = 0; i < 5; i++) {
    g.flameT[3 * A.COLS + 3] = A.K.FLAME - i * A.TPR;
    render();
    const [f, dx, dy] = G.seq('flame center green').states[i];
    const flame = calls.find(v => v.ani === 'mflame');
    assert.deepEqual([flame.f, flame.x, flame.y], [f, 160 + dx, 193 + dy]);
  }
  if (hd) assert.ok(A.hd.atlas('powers'));
  else checkFlameSetting(A, storage);
  function opaque(label) {
    const data = t.getImageData(0, 0, tile.width, tile.height).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] !== 255) assert.fail(mode + ' ' + label + ' has a hole at pixel ' + (i >> 2));
    }
  }
  for (const enhanced of [true, false]) {
    G.setEnhanced(enhanced);
    for (let f = 0; f < c.window.AB_SPRITES.powers.frames.length; f++) {
      t.clearRect(0, 0, 40, 36);
      G.frame(t, 'powers', f, 20, 35, -1);
      opaque('powers frame ' + f);
    }
  }
  if (hd) for (const name of ['powflame', 'powskate', 'powspoog', 'powgrab']) {
    t.clearRect(0, 0, 40, 36);
    t.drawImage(A.hd.image(name), 0, 0, 40, 36);
    opaque(name);
  }
  console.log('PASS ' + mode + ' punches, kicks, pickups, 13 corner reactions, Green Acres, flames and power-up opacity');
}

const timer = setInterval(() => {}, 1000);
check(false).then(() => check(true)).catch(e => {
  console.error(e);
  process.exitCode = 1;
}).finally(() => clearInterval(timer));
