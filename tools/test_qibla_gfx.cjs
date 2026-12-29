// Render the actual picker and match at both game resolutions using the HD test harness.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { environment } = require('./test_hd.cjs');
const sharp = require('sharp');
const out = path.resolve(__dirname, '../output/qibla-court');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const { A, c, canvas, requests, metrics } = await environment('file:');
    const level = A.QIBLA_LEVEL, scheme = c.window.AB_DATA.schemes.basic;
    const settings = { ...A.defaultSettings(), countdown: false, randomStart: false };
    const players = Array.from({ length: 4 }, (_, slot) => ({ slot, color: slot, team: slot }));
    const g = new A.Game({ settings, players, scheme, level, match: {}, seed: 1997 });
    for (const mode of ['retro', 'hd']) {
      if (mode === 'hd') await A.hd.set(true);
      const save = async name => {
        const png = canvas.toBuffer('image/png');
        if (mode === 'hd') await sharp(png).webp({ quality: 95 }).toFile(path.join(out, 'hd-' + name + '.webp'));
        else fs.writeFileSync(path.join(out, 'retro-' + name + '.png'), png);
      };
      const ctx = canvas.getContext('2d');
      await A.tilesets.prepare(level);
      assert.ok(A.tilesets.previewReady(level));
      assert.equal(A.tilesets.field(level).width, canvas.width);
      assert.equal(A.tilesets.breakFrames(level), 9);
      A.screens.go('arenas', {});
      const menu = A.screens.current();
      menu.sel = level;
      if (!A.arenaOn(A.settings, level)) menu.key({ code: 'Enter' });
      assert.ok(A.arenaOn(A.settings, level));
      A.screens.render(ctx);
      await save('picker');
      const before = g.checksum();
      A.render.draw(ctx, g, 0);
      const count = metrics.canvases;
      A.render.draw(ctx, g, 0);
      assert.equal(metrics.canvases, count, 'Terrain canvases should be reused');
      assert.equal(g.checksum(), before);
      await save('game');
      console.log('PASS', mode, 'arena preview, full match and artwork reuse');
    }
    assert.ok(!requests.some(r => r.includes('field' + level + '.')));
  } finally { clearInterval(keepAlive); }
})().catch(e => { console.error(e); process.exitCode = 1; });
