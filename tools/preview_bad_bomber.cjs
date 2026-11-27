// Render the actual game and cart assets, with optional review guides; no generated/replacement art.
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { createCanvas } = require('@napi-rs/canvas');
const { environment } = require('./test_hd.cjs');
const out = path.resolve(__dirname, '../output/bad-bomber/qa');
fs.mkdirSync(out, { recursive: true });
const write = (name, canvas) => fs.writeFileSync(path.join(out, name + '.png'), canvas.toBuffer('image/png'));

(async () => {
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const { A, c, canvas } = await environment();
    const sheets = [];
    for (const mode of ['original', 'hd', '8bit']) {
      await A.hd.set(mode === 'hd');
      const level = mode === '8bit' ? A.CLASSIC_LEVEL : 0;
      await A.tilesets.prepare(level);
      const g = new A.Game({ settings: { ...A.defaultSettings(), badBomber: 1, teamPlay: false,
        playTime: 0, enclosement: 0, randomStart: false }, level, seed: 1997,
        scheme: c.window.AB_DATA.schemes.basic, match: {},
        players: Array.from({ length: 6 }, (_, slot) => ({ slot, name: 'Player ' + (slot + 1), color: [4,2,3,5,0,6][slot], ai: false })) });
      for (let slot = 0; slot < 4; slot++) g.killPlayer(g.players[slot], -1, true);
      for (let tick = 0; tick < 61; tick++) g.step(new Int32Array(6));
      const offsets = [240, 170, 360, 220], colours = ['#77ff81', '#ff7373', '#79b7ff', '#ffe76c'];
      g.tick = 180;
      for (let edge = 0; edge < 4; edge++) Object.assign(g.players[edge].cart,
        { edge, offset: offsets[edge], active: true, throwAt: -100, winding: false });
      const ctx = canvas.getContext('2d');
      // The lowered top rail may graze the first row's upper edge, but must leave its
      // lower two thirds (and all subsequent rows) unchanged.
      const carts = g.players.slice(0,4).map(p => p.cart);
      g.players.slice(0,4).forEach(p => p.cart = null);
      A.render.draw(ctx, g, 0);
      const scale = canvas.width / A.W;
      const clearY = A.OY + A.CH / 3;
      const baseline = ctx.getImageData(0, clearY * scale, canvas.width, (A.H - clearY) * scale).data;
      g.players[0].cart = carts[0]; A.render.draw(ctx, g, 0);
      assert.ok(Buffer.from(baseline).equals(Buffer.from(ctx.getImageData(0, clearY * scale, canvas.width, (A.H - clearY) * scale).data)), mode + ': top cart extends too far into gameplay');
      g.players.slice(0,4).forEach((p,i) => p.cart = carts[i]);
      A.render.draw(ctx, g, 0); write('rails-' + mode + '-clean', canvas);

      const preview = createCanvas(960, 720), x = preview.getContext('2d');
      x.imageSmoothingEnabled = mode === 'hd';
      x.drawImage(canvas, 0, 0, 960, 720); x.scale(1.5, 1.5);
      // Guides follow the fixed sprite centre, rather than its feet/hotspot.
      x.strokeStyle = '#53f3ff'; x.lineWidth = 1; x.setLineDash([5, 4]);
      x.beginPath();
      for (const [i, [edge, offset]] of [[0,0],[1,0],[2,560],[3,360]].entries()) {
        const [px,py] = A.cartCenter(edge,offset); if (!i) x.moveTo(px,py); else x.lineTo(px,py);
      }
      x.closePath(); x.stroke();
      for (let edge = 0; edge < 4; edge++) {
        const [px,py] = A.cartCenter(edge,offsets[edge]), [cx,cy] = g.cartOrigin(g.players[edge]);
        const tx = A.cellCenterX(Math.max(0,Math.min(A.COLS-1,cx)));
        const ty = A.cellCenterY(Math.max(0,Math.min(A.ROWS-1,cy)));
        x.strokeStyle = colours[edge]; x.setLineDash([3,5]); x.beginPath(); x.moveTo(px,py);
        if (edge % 2) { x.lineTo(tx,ty); x.lineTo(edge === 1 ? A.OX : A.OX + A.COLS*A.CW,ty); }
        else { x.lineTo(tx,ty); x.lineTo(tx,edge === 0 ? A.OY + A.ROWS*A.CH : A.OY); }
        x.stroke(); x.setLineDash([]); x.fillStyle=colours[edge]; x.beginPath();x.arc(px,py,2,0,Math.PI*2);x.fill();
        // Draw the real cart on top of its guides with the same registered centre and scale.
        const [ax,ay] = A.cartPoint(edge,offsets[edge]);
        x.save(); x.translate(Math.round(ax),Math.round(ay+Math.sin(g.players[edge].slot*9/12)));
        x.scale(A.BAD_BOMBER.scale,A.BAD_BOMBER.scale);x.imageSmoothingEnabled=mode==='hd';
        A.gfx.frame(x,mode==='8bit'?'badbomber8':'badbomber',((edge+2)%4)*4,0,0,g.players[edge].color);x.restore();
      }
      write('rails-' + mode, preview); sheets.push({ mode, preview });
    }
    const sheet = createCanvas(1920, 552), x = sheet.getContext('2d');
    x.fillStyle='#10151e';x.fillRect(0,0,sheet.width,sheet.height);x.font='bold 22px sans-serif';x.fillStyle='#ffffff';
    for (let i=0;i<sheets.length;i++) {
      x.fillText(({original:'Original',hd:'HD','8bit':'8-bit'})[sheets[i].mode],i*640+16,29);
      x.drawImage(sheets[i].preview,i*640,40,640,480);
    }
    x.font='16px sans-serif';x.fillStyle='#53f3ff';x.fillText('Cyan dashes: character-centre rail',16,543);
    x.fillStyle='#ffffff';x.fillText('Coloured dashes: nearest throwing lane  |  Carts +25% size, 2x movement  |  Guides are preview-only',405,543);
    write('rails-preview',sheet);
    console.log('PASS: top carts stay above the lower two thirds of the first row in all 3 modes; saved rail previews and clean arena captures to '+out);
  } finally { clearInterval(keepAlive); }
})().catch(e=>{console.error(e);process.exitCode=1;});
