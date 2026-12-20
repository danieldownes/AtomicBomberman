// Bedrock's block miners. All coordinates are in original screen pixels, relative to the feet.
// Draw the moving pieces separately so the shirt and shorts never share a recolour mask.
'use strict';
(function (AB) {
  const miners = AB.miners = {};
  const ink = '#171322', skin = '#f7ac68', shade = '#b65c3c', light = '#ffcf86';
  const denim = ['#40538d', '#7089ce', '#242c55'];
  const cloth = AB.PLAYER_RGB.map((rgb, i) => {
    const mix = (k, base) => 'rgb(' + rgb.map(v => Math.round(v * 2.55 * k + base)).join(',') + ')';
    return [AB.PLAYER_CSS[i], mix(.65, 89), mix(.58, 8)];
  });
  function rect(c, x, y, w, h, color) {
    c.fillStyle = color; c.fillRect(x, y, w, h);
  }
  function block(c, x, y, w, h, palette) {
    const [base, hi, lo] = palette;
    rect(c, x - 1, y - 1, w + 2, h + 2, ink);
    rect(c, x, y, w, h, lo);
    rect(c, x, y, w - 2, h - 1, base);
    rect(c, x, y, w - 2, 1, hi);
    rect(c, x, y, 1, h - 1, hi);
  }

  // Two pixels per texel. Copper hair, a coloured headband and a brass pit lamp.
  const front = [
    'hrhhrrhrhrrc', 'crrccccrcccb', 'HHHHggggHHHD', 'PPPPgwwgPPPD',
    'DDDDgyygDDDD', 'bclaaggalacb', 'bkkkllllkkkb', 'lswkwllwkwsa',
    'lswqwsswqwsa', 'asllsaasllsa', 'asassssssasa', 'taassssssaat',
  ];
  const side = [
    'hrrhhrhrrhrc', 'crcrcccccrcb', 'HHHHHHHHHHbg', 'PPPPPPPPPPgw',
    'DDDDDDDDDDgy', 'cccbcccbsssb', 'bcccccbskkks', 'bcccaasbswkk',
    'cbcbalsbswqk', 'bcbbaassslss', 'bbcbtsssskks', 'bbbtaaaaassa',
  ];
  const back = [
    'hrhrhrrhrhrc', 'crccrccrcccb', 'HHHHHHHHHHHD', 'PPPPPPPPPPPD',
    'DDDDDDDDDDDD', 'cccbccccbccc', 'ccrccbcccrcb', 'lcccccccbcca',
    'acbcccbcccca', 'tbbccbbccbbt', 'bbbcbbbbcbbb', 'bbbbbttbbbbb',
  ];
  const faces = new Map();
  function head(dir, color) {
    const key = dir * 10 + color;
    if (faces.has(key)) return faces.get(key);
    const [P, H, D] = cloth[color];
    const colors = { P, H, D, b: '#3c2030', c: '#813523', r: '#bf5625', h: '#e58338', s: skin, a: shade,
      l: light, t: '#80332c', k: ink, w: '#fffce1', q: '#008788', g: '#c06a12', y: '#ffdc41' };
    const image = document.createElement('canvas');
    image.width = image.height = 26;
    const c = image.getContext('2d');
    rect(c, 0, 0, 26, 26, ink);
    const rows = dir === 0 ? back : dir === 2 ? front : side;
    rows.forEach((row, y) => {
      for (let x = 0; x < 12; x++) rect(c, 1 + (dir === 3 ? 11 - x : x) * 2, 1 + y * 2, 2, 2, colors[row[x]]);
    });
    if (dir === 2) {
      rect(c, 10, 6, 6, 4, colors.y);
      rect(c, 11, 6, 4, 3, '#fff');
      rect(c, 9, 11, 8, 1, colors.b);
      rect(c, 9, 22, 8, 1, ink);
      rect(c, 17, 21, 1, 1, ink);
      for (const x of [7, 17]) rect(c, x, 15, 1, 1, '#fff');
    }
    rect(c, 23, 1, 2, 24, 'rgba(35,11,29,.25)');
    faces.set(key, image);
    return image;
  }
  miners.portrait = function (ctx, p, cx, cy, size) {
    ctx.drawImage(head(2, p.color), cx - size / 2, cy - size / 2, size, size);
  };

  const boots = ['#61342a', '#b27042', '#331e26'], arms = [skin, light, shade];
  function leg(ctx, x, lift, shorts, step) {
    const dx = Math.round(step / 2);
    block(ctx, x + dx, -16 - Math.round(lift / 2), 8, 9, shorts);
    block(ctx, x + dx, -7 - lift, 8, 3, arms);
    block(ctx, x + step, -5 - lift, 8, 5, boots);
    rect(ctx, x + step + 1, -4 - lift, 3, 1, '#dc955b');
  }
  function arm(ctx, x, y, shirt, raised, reach = 0) {
    if (reach) {
      block(ctx, x + Math.min(0, reach), y + 1, 7 + Math.abs(reach), 7, arms);
      x += Math.round(reach / 4);
    } else {
      block(ctx, x, y + (raised ? -8 : 6), 7, 10, arms);
      rect(ctx, x, y + (raised ? -4 : 11), 7, 2, '#8f4624');
    }
    block(ctx, x, y, 7, 8, shirt);
    rect(ctx, x + 1, y + 5, 5, 1, shirt[1]);
  }

  function body(ctx, dir, color, shorts, stride, action, amount, carrying, blink) {
    const shirt = cloth[color], sideOn = dir % 2, dx = AB.DX[dir];
    const kick = action === 1 ? amount : 0, punch = action === 2 ? amount : 0;
    const swing = Math.round(7 * stride), bob = Math.round(2 * Math.abs(stride));
    const reach = Math.round(14 * punch), lift = Math.round(8 * kick);
    const raised = carrying || action === 5;
    const spread = sideOn ? 2 : 5;
    leg(ctx, -4 - spread, Math.max(0, -Math.round(4 * stride)), shorts, sideOn ? -swing : 0);
    leg(ctx, -4 + spread, Math.max(0, Math.round(4 * stride)) + lift, shorts, sideOn ? swing + dx * lift : 0);
    ctx.save();
    ctx.translate(0, -bob);
    const w = sideOn ? 14 : 18;
    block(ctx, -w / 2, -30, w, 14, shirt);
    rect(ctx, -w / 2, -28, w, 2, shirt[2]);
    rect(ctx, w / 2 - 4, -25, 2, 7, 'rgba(25,20,65,.19)');
    rect(ctx, -w / 2 + 2, -26, 2, 5, shirt[1]);
    rect(ctx, -w / 2, -17, w, 2, ink);
    if (dir === 2) {
      rect(ctx, -3, -28, 6, 2, shade);
      rect(ctx, -2, -26, 4, 1, shirt[2]);
      rect(ctx, 1, -23, 4, 3, shirt[2]);
      rect(ctx, 1, -23, 4, 1, shirt[1]);
      rect(ctx, -2, -17, 4, 2, '#ffca53');
    }
    block(ctx, -w / 2 + 1, -18, 3, 3, boots);
    if (sideOn) {
      const move = raised ? 0 : Math.round(swing * .8);
      arm(ctx, -4 + move, -28 - (raised ? 5 : 0), shirt, raised, dx * reach);
    } else {
      const up = raised ? 6 : 0;
      arm(ctx, -17, -28 - up - Math.round(swing / 2), shirt, raised);
      arm(ctx, 10, -28 - up + Math.round(swing / 2) - Math.round(reach / 3), shirt, raised || (reach && dir === 0));
      if (reach && dir === 2) block(ctx, 8, -26, 7 + Math.round(reach / 3), 7 + Math.round(reach / 3), arms);
    }
    ctx.drawImage(head(dir, color), -13 + dx, -54);
    if (blink && dir === 2) {
      rect(ctx, -10, -39, 20, 4, skin);
      for (const x of [-8, 3]) rect(ctx, x, -37, 5, 2, ink);
    }
    ctx.restore();
  }

  // One lazily painted sheet per outfit. Four rows of nine walk poses (centre =
  // standing) and one knockout pose. Ordinary movement costs one blit per player.
  const sheets = new Map(), W = 36, H = 60;
  function pose(dir, color, shorts, column) {
    const key = color * 3 + (shorts === denim ? 0 : shorts === cloth[0] ? 1 : 2);
    let sheet = sheets.get(key);
    if (!sheet) {
      const image = document.createElement('canvas');
      image.width = 10 * W; image.height = 4 * H;
      sheet = { image, frames: [] };
      sheets.set(key, sheet);
    }
    const i = dir * 10 + column;
    if (!sheet.frames[i]) {
      const x = column * W, y = dir * H, c = sheet.image.getContext('2d');
      c.save(); c.translate(x + 18, y + 58);
      const knocked = column === 9;
      body(c, dir, color, shorts, knocked ? 0 : (column - 4) / 4, 0, 0, false, false);
      if (knocked && dir === 2) {
        rect(c, -10, -39, 20, 5, skin);
        for (const eye of [-5, 5]) for (let d = -2; d <= 2; d++) {
          rect(c, eye + d, -37 + d, 2, 1, ink);
          rect(c, eye + d, -37 - d, 2, 1, ink);
        }
      }
      c.restore();
      sheet.frames[i] = { image: sheet.image, x, y };
    }
    return sheet.frames[i];
  }
  function blit(ctx, frame, x = -18, y = -58, w = W, h = H) {
    ctx.drawImage(frame.image, frame.x, frame.y, W, H, x, y, w, h);
  }

  // The simulation already picks one of 24 deaths and determines the spill time.
  // Use that roll and age for every effect, including particles, without new RNG.
  function star(ctx, x, y, r) {
    x = Math.round(x); y = Math.round(y);
    rect(ctx, x - r, y - 1, 2 * r, 2, '#ffc126');
    rect(ctx, x - 1, y - r, 2, 2 * r, '#fff9ad');
    rect(ctx, x - 1, y - 1, 2, 2, '#fff');
  }

  function burst(ctx, frame, f) {
    // Throw actual pieces of the miner outwards. Each piece lands and bounces once.
    const t = Math.min(1, f * 1.65);
    if (t < .65) for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, r = 10 + t * 48;
      star(ctx, r * Math.cos(a), -32 + r * Math.sin(a), Math.ceil(5 - 7 * t));
    }
    for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) {
      const seed = (x * 7 + y * 5) % 17, speed = 1 + seed / 14;
      const dx = (x - 15) * speed * t;
      const ground = -6 - seed % 5, fall = y - 58 - 47 * speed * t + 170 * t * t;
      const dy = fall < ground ? fall : ground - Math.max(0, Math.sin(Math.min(Math.PI, (fall - ground) / 12)) * 6);
      ctx.drawImage(frame.image, frame.x + x, frame.y + y, 6, 6, Math.round(x - 18 + dx), Math.round(dy), 6, 6);
    }
  }

  function lava(ctx, frame, f) {
    const w = Math.round(21 * Math.min(1, f * 16, (1 - f) * 4));
    rect(ctx, -w, -5, 2 * w, 6, '#942311');
    if (w > 2) rect(ctx, -w + 2, -6, 2 * w - 4, 5, '#ff5b08');
    const sink = Math.min(58, Math.round(58 * f * f * 2.3));
    if (sink < 58) ctx.drawImage(frame.image, frame.x, frame.y, W, 58 - sink, -18, -58 + sink, W, 58 - sink);
    rect(ctx, -w, -3, 2 * w, 3, '#ff8a12');
    for (let i = 0; i < 11; i++) {
      const t = (f * 3 + i / 11) % 1, x = Math.round(w * Math.sin(i * 7.3) * .85);
      const h = Math.round(4 * Math.sin(Math.PI * t));
      rect(ctx, x - 2, -h - 2, 4, h + 2, '#ffdf35');
      const y = -Math.round((13 + i * 2) * t);
      rect(ctx, x, y, 3, 4, t > .72 ? '#5d413c' : '#f44805');
      if (t < .65) rect(ctx, x, y, 2, 2, '#fff99d');
    }
  }

  function anvil(ctx, frame, f) {
    // A heavy first strike, then a small recoil and a ring of stars.
    const t = Math.min(1, f * 3.5), hit = Math.max(0, f * 3.5 - 1);
    const bottom = Math.round(-80 + 75 * t * t - 9 * Math.sin(Math.min(1, hit * 2) * Math.PI));
    const h = Math.min(H, 4 - bottom), w = W + Math.round((H - h) / 5);
    blit(ctx, frame, -Math.floor(w / 2), 1 - h, w, h);
    const iron = ['#555263', '#b6bbc7', '#343243'];
    block(ctx, -16, bottom - 6, 32, 6, iron);
    block(ctx, -9, bottom - 15, 18, 9, iron);
    block(ctx, -13, bottom - 21, 29, 7, iron);
    block(ctx, -19, bottom - 24, 36, 5, iron);
    rect(ctx, -5, bottom - 19, 2, 6, '#827f91');
    if (hit > 0) for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + hit * 3;
      star(ctx, 20 * Math.cos(a), bottom - 27 + 6 * Math.sin(a), 3 + i % 2);
    }
  }

  function ghost(ctx, frame, f, p) {
    // Keep the game's upward displacement for its special angel death (#9).
    const rise = p.dieAnim === 9 ? p.dieY : -48 * f;
    ctx.translate(Math.round(6 * Math.sin(11 * f)), Math.round(rise));
    ctx.globalAlpha *= 1 - f * .4;
    const wing = Math.round(6 * Math.sin(35 * f));
    for (const sign of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = sign * (13 + i * 4), y = -22 - 2 * i + Math.round(wing * i / 2);
      rect(ctx, x - 3, y, 6, 11 - 2 * i, '#95dcf2');
      rect(ctx, x - 3, y, 6, 8 - 2 * i, '#ffffff');
    }
    for (let i = 0; i < 5; i++) {
      const h = 15 + Math.round(3 * Math.cos(i * 2 + f * 23));
      rect(ctx, -10 + 4 * i, -25, 4, h, '#d7f9ff');
    }
    ctx.drawImage(frame.image, frame.x + 5, frame.y + 4, 26, 26, -13, -49, 26, 26);
    rect(ctx, -9, -55, 18, 4, '#ffdf41');
    rect(ctx, -7, -54, 14, 2, '#fffce2');
  }

  function chicken(ctx, _frame, f) {
    // A startled cave hen escapes in a puff of square feathers, leaving an egg.
    const hop = Math.abs(Math.sin(f * Math.PI * 2));
    if (f > .48) {
      block(ctx, -4, -9, 8, 9, ['#fff6db', '#fff', '#c4a784']);
      rect(ctx, -2, -11, 4, 3, '#fff6db');
    }
    for (let i = 0; i < 10 && f < .55; i++) {
      const x = Math.sin(i * 5) * 48 * f, y = -25 + 80 * f * f - i * 6 * f;
      rect(ctx, Math.round(x), Math.round(y), 4, 4, i % 2 ? '#f8ecdd' : '#d2dded');
    }
    ctx.translate(Math.round(21 * Math.max(0, f - .45)), -Math.round(19 * hop + 40 * Math.max(0, f - .5)));
    const white = ['#fff8e8', '#fff', '#bdb7b8'];
    for (const x of [-5, 3]) rect(ctx, x, -6, 3, 6, '#ffb120');
    block(ctx, -9, -20, 18, 15, white);
    const flap = Math.round(6 * Math.sin(42 * f));
    for (const x of [-15, 9]) block(ctx, x, -17 + flap, 6, 9, white);
    block(ctx, -3, -35, 6, 6, ['#ed3724', '#ff8051', '#a91a15']);
    block(ctx, -8, -30, 16, 14, white);
    for (const x of [-6, 4]) rect(ctx, x, -26, 2, 4, ink);
    rect(ctx, -2, -18, 4, 5, '#ed3724');
    block(ctx, -4, -21, 8, 4, ['#ffae0b', '#ffdf40', '#b45b16']);
  }

  const deaths = [burst, lava, anvil, ghost, chicken];
  function death(ctx, g, p, shorts) {
    const duration = miners.deathLength(g, p);
    const frame = pose(2, p.color, shorts, 9);
    const f = p.dieT / duration;
    if (f < .1) { blit(ctx, frame, -18, -58 - Math.round(4 * Math.sin(f * 10 * Math.PI))); return; }
    ctx.globalAlpha *= Math.min(1, (1 - f) * 4);
    deaths[(p.dieAnim - 1) % deaths.length](ctx, frame, (f - .1) / .9, p);
  }
  miners.deathLength = (g, p) => p.cart ? Math.min(g.dieLen(p), AB.TPS) : g.dieLen(p);

  const shortsFor = (settings, team) => settings.teamPlay ? cloth[team ? 2 : 0] : denim;
  miners.preview = function (ctx, x, y, color, team) {
    ctx.save(); ctx.translate(x, y); ctx.imageSmoothingEnabled = false;
    body(ctx, 2, color, shortsFor(AB.settings, team), team ? -.6 : 0, 0, 0, false, false);
    ctx.restore();
  };
  miners.draw = function (ctx, g, p, t, color) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(p.x), Math.round(p.y + 17));
    const shorts = shortsFor(g.S, p.team);
    if (!p.alive) {
      death(ctx, g, p, shorts);
      ctx.restore();
      return;
    }
    rect(ctx, -14, -4, 28, 5, 'rgba(20,12,22,.42)');
    if (p.tramp) ctx.translate(0, -Math.round(p.tramp.h));
    const sp = p.special, age = p.specialT;
    let dir = p.dir;
    if (sp === 6 || sp === 7) {
      dir = (age >> 1) & 3;
      const f = AB.clamp(age / AB.K.WARP, 0, 1), k = sp === 6 ? 1 - f : f;
      ctx.scale(k, k);
    }
    if (sp === 3 || sp >= 20) ctx.translate((t >> 1) % 2 ? 1 : -1, 0);
    const stride = p.moving && !sp ? Math.sin(p.walkPix * Math.PI / 16) : 0;
    const idle = !sp && !p.moving && g.S.idleAnims !== false && p.idleT >= AB.IDLE_AFTER * AB.TPS;
    const blink = sp === 3 || (idle && p.idleT % 60 < 6);
    if (!sp && p.held < 0 && !blink) {
      blit(ctx, pose(dir, color, shorts, 4 + Math.round(4 * stride)));
    } else {
      const amount = Math.sin(Math.PI * Math.min(1, age / (8 * AB.TPR)));
      body(ctx, dir, color, shorts, stride, sp, amount, p.held >= 0, blink);
    }
    ctx.restore();
  };

  // A knocked-out miner rides the same rail and throws at the same instant as the original cart.
  miners.cart = function (ctx, g, p, dir, frame) {
    ctx.imageSmoothingEnabled = false;
    ctx.save(); ctx.translate(0, frame === 1 ? -12 : -8);
    const shorts = shortsFor(g.S, p.team);
    body(ctx, dir, p.color, shorts, 0, frame === 2 ? 2 : 0, 1, frame === 1, false);
    ctx.restore();
    for (const x of [-17, 8]) block(ctx, x, -10, 9, 8, ['#4e5162', '#9796a2', '#262633']);
    block(ctx, -21, -23, 42, 16, ['#677184', '#c9d2d8', '#35384a']);
    block(ctx, -24, -25, 48, 5, ['#9daab6', '#edf5ff', '#424657']);
    block(ctx, -7, -18, 14, 9, shorts);
    for (const x of [-18, 15]) rect(ctx, x, -16, 3, 3, '#d3e5e9');
  };
})(window.AB);
