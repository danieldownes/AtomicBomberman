// Qibla Court's original vector tile art. Rasterize once per mode, never during simulation.
'use strict';
(function (AB) {
  const { W, H, CW, CH, OX, OY, COLS, ROWS } = AB;
  AB.court.buildArt = function (canvas, scale) {
    const hd = scale === 3;
    let c;
    function paint(w, h, draw) {
      const surface = canvas(w, h, scale);
      c = surface.getContext('2d');
      draw();
      if (!hd) {
        // Four bits per channel, including the antialiased edges.
        const im = c.getImageData(0, 0, w, h);
        for (let i = 0; i < im.data.length; i += 4) {
          for (let j = i; j < i + 3; j++) im.data[j] = Math.round(im.data[j] / 17) * 17;
        }
        c.putImageData(im, 0, 0);
      }
      return surface;
    }
    const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    function path(coords, col, stroke = 0, close = true) {
      c.beginPath();
      c.moveTo(coords[0], coords[1]);
      for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
      if (close) c.closePath();
      if (stroke) { c.strokeStyle = col; c.lineWidth = stroke; c.stroke(); }
      else { c.fillStyle = col; c.fill(); }
    }
    const line = (v, col, w = 1) => path(v, col, w, false);
    function cut(x, y, w, h, b, col, stroke) {
      path([x + b, y, x + w - b, y, x + w, y + b, x + w, y + h - b, x + w - b, y + h, x + b, y + h, x, y + h - b, x, y + b], col, stroke);
    }

    function grad(y, h, colors, horiz = false) {
      if (!hd) return colors[Math.floor(colors.length / 2)];
      const g = horiz ? c.createLinearGradient(y, 0, y + h, 0) : c.createLinearGradient(0, y, 0, y + h);
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
      return g;
    }

    function dot(x, y, r, col) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    }

    function star(x, y, r, inner, col, w = 0) {
      const p = [];
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8, b = i % 2 ? r * inner : r;
        p.push(x + Math.cos(a) * b, y + Math.sin(a) * b);
      }
      path(p, col, w);
    }

    function lozenge(x, y, w, h, col, stroke) {
      path([x - w, y, x, y - h, x + w, y, x, y + h], col, stroke);
    }
    let seed = 979;
    function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    function grain(x, y, w, h, n, strength) {
      if (!hd) return;
      c.save();
      for (let j = 0; j < n; j++) {
        c.globalAlpha = strength * (.2 + rnd() * .8);
        box(x + rnd() * w, y + rnd() * h, .35 + rnd() * .85, .33 + rnd() * .52, rnd() < .48 ? '#fffce0' : '#120f24');
      }
      c.restore();
    }

    function floor(x, y) {
      const alt = (x + y) % 2;
      const court = x >= 5 && x <= 9 && y >= 3 && y <= 7;
      box(0, 0, 40, 36, '#0f285a');
      box(.4, .4, 39.2, 35.2, court ? grad(0, 36, ['#2f62ac', '#255599', '#1b478d']) : alt ?
        grad(0, 36, ['#204992', '#1e458d', '#173b81']) : grad(0, 36, ['#1e448d', '#173e87', '#13377b']));
      line([.7, 35, .7, .7, 39, .7], '#7fbdf342', hd ? .72 : 1);
      const marked = AB.court.arrows.some(a => a.x === x && a.y === y);
      const corner = court && x !== 7 && y !== 5 && x % 2 === 1 && y % 2 === 1;
      c.save(); c.beginPath(); c.rect(0, 0, 40, 36); c.clip();
      c.translate(20, 18); c.scale(1, .9);
      c.globalAlpha = marked ? .41 : corner ? .68 : hd ? .75 : .70;
      const thread = hd ? '#8fc8f43e' : '#88bdee43', w = hd ? .72 : 1.1;
      for (let r = 0; r < 4; r++) {
        c.rotate(Math.PI / 2);
        path([-8.284, -20, 0, -11.716, 8.284, -20, 0, -28.284], '#0c22652d');
        line([-8.284, -20, 0, -11.716, 8.284, -20], thread, w);
        line([3.43, -8.284, 8.284, -20, 20, -8.284, 8.284, -3.43], thread, w);
        if (hd) {
          line([4.8, -8, 8.7, -18, 18, -8.7, 8, -4.8], '#9cd1f42e', .56);
          path([8.284, -8.284, 14.14, -14.14, 20, -11.716, 20, -20, 11.716, -20, 14.14, -14.14], '#4fbcef14');
          line([11.716, -20, 20, -11.716], '#a5dbe534', .65);
        }
      }
      star(0, 0, 11.716, .765, '#15307149');
      star(0, 0, 11.716, .765, corner ? '#8ecad7ad' : thread, w);
      if (hd || corner) {
        for (let j = 0; j < 8; j++) {
          c.rotate(Math.PI / 4);
          const leaf = [0, -10.3, 2.9, -5.1, 0, -2, -2.9, -5.1];
          path(leaf, j % 2 ? '#2f9cb831' : '#71bbdf21');
          path(leaf, corner ? '#98cbdf94' : '#88c7ea3a', hd ? .57 : 1);
        }
      } else{
        lozenge(0, 0, 7, 7, '#94caef3d', 1.1);
        path([-5, -5, 5, -5, 5, 5, -5, 5], '#96cded37', 1);
      }
      star(0, 0, corner ? 5.2 : 4, .61, corner ? '#78afce' : '#81bed94a');
      dot(0, 0, corner ? 2.4 : 1.6, corner ? '#2d5692' : '#0a3176');
      c.restore();
      if (hd) grain(1, 1, 37, 33, 95, .057);
    }

    function medallion(accent, corner = false) {
      const metal = grad(-10, 20, ['#99562c', '#ffdd87', '#da9b4b', '#ffd478', '#9b5d30']);
      const edge = hd ? .92 : 1.3;
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI / 2);
        path([-9.95, -10, -4.14, -10, 0, -5.86, 4.14, -10, 10, -10, 10, -4.14, 5.86, 0, 0, 0, -10, -4.14], accent ? '#177775' : '#203d86');
        path([-4.14, -10, 0, -5.86, 4.14, -10, 0, -14.14], '#152850');
        line([-4.14, -10, 0, -5.86, 4.14, -10, 10, -4.14, 5.86, 0], metal, edge);
        if (hd) line([5.8, -10, 10, -5.8], '#ffe091', .64);
      }
      star(0, 0, 9.75, .71, '#10234b');
      star(0, 0, 9.75, .71, metal, edge);
      if (accent || corner) {
        star(0, 0, 7.85, .69, corner ? '#177783' : '#274c9c');
        star(0, 0, 6.7, .65, '#f4b85d', hd ? .69 : 1.05);
        if (hd) for (let j = 0; j < 8; j++) {
          c.rotate(Math.PI / 4);
          path([0, -6.35, 1.62, -3.78, 0, -1.2, -1.62, -3.78], j % 2 ? '#c78839' : '#ffdf94');
        }
        star(0, 0, 4.7, .64, '#ffe3a3'); dot(0, 0, 2.05, '#164476'); dot(0, 0, .97, '#6cddce');
      } else{
        star(0, 0, 7.8, .69, '#137a85');
        star(0, 0, 6.3, .66, '#129289');
        star(0, 0, 5.9, .69, '#ffd47b', edge);
        star(0, 0, 4.6, .7, '#0e325b');
        lozenge(0, 0, 2.6, 2.6, '#80d9c1');
      }
    }

    function rail(len) {
      const w = len - 40, n = Math.round(w / 20), step = w / n;
      c.save(); c.beginPath(); c.rect(20, 0, w, 20); c.clip();
      box(20, 0, w, 20, '#12264d');
      for (let k = 0; k < n; k++) {
        c.save(); c.translate(20 + (k + .5) * step, 10); c.scale(step / 20, 1);
        medallion(k % 2 === 0); c.restore();
      }
      for (let k = 1; k < n; k++) {
        const x = 20 + k * step;
        lozenge(x, 10, 3.8, 3.8, '#bb773d');
        lozenge(x, 10, 3.45, 3.45, '#ffda7b');
        lozenge(x, 10, 2.25, 2.25, '#112954');
        if (hd) dot(x, 10, .76, '#ffc879');
      }
      box(20, 0, w, 1, '#ffd483'); box(20, 19, w, 1, '#c68941');
      c.restore();
    }

    function frame() {
      // The scoreboard ends at 48. Fit the motifs to the actual width of each strip.
      const top = OY - 48, bottom = H - OY - ROWS * CH;
      const side = ROWS * CH + 2 * OX;
      for (const [x, y, rotation, length, depth] of [
        [0, 48, 0, W, top], [W, OY - OX, 1, side, OX],
        [W, H, 2, W, bottom], [0, H - bottom + OX, 3, side, OX]
      ]) {
        c.save(); c.translate(x, y); c.rotate(rotation * Math.PI / 2);
        c.scale(1, depth / 20); rail(length); c.restore();
      }
      for (const x of [OX / 2, W - OX / 2]) for (const [y, depth] of [[48, top], [H - bottom, bottom]]) {
        c.save(); c.translate(x, y + depth / 2); c.scale(OX / 20, depth / 20);
        c.beginPath(); c.rect(-10, -10, 20, 20); c.clip();
        box(-10, -10, 20, 20, '#18336c'); medallion(true, true);
        path([-9.5, -9.5, 9.5, -9.5, 9.5, 9.5, -9.5, 9.5], '#ffd180', 1);
        c.restore();
      }
    }

    function wall() {
      cut(0, 0, 40, 36, 5, '#161629');
      cut(1, 1, 38, 34, 5, grad(24, 11, ['#cf9954', '#6c4931', '#805333', '#492c24', '#4c332a']));
      cut(1, 1, 38, 30, 5, '#ffe3a3');
      cut(1.7, 1.8, 36.6, 28, 4.5, grad(1, 28, ['#fcf1cb', '#e5d9b8', '#c9b896']));
      path([2, 25, 6, 28, 33, 28, 38, 24, 38, 27, 34, 31, 6, 31, 2, 28], '#ad926d');
      box(7, 28, 26, 1, '#ffefbc');
      if (hd) {
        grain(4, 4, 31, 22, 180, .13);
        line([5, 21, 12, 19, 15, 13, 23, 11, 27, 6, 34, 5], '#b9ac9355', .5);
        cut(4, 4, 32, 22, 4, '#a7956d', .65);
        cut(4.4, 4.5, 31.2, 21, 4, '#fff6d8', .62);
      }
      for (const sx of [1, -1]) {
        c.save(); if (sx < 0) { c.translate(40, 0); c.scale(-1, 1); }
        path([1, 6, 6, 1, 12, 1, 12, 3, 7, 3, 3, 7, 3, 12, 1, 12], '#ab6b35');
        path([1, 20, 4, 20, 4, 24, 8, 27, 12, 27, 12, 34, 6, 34, 1, 29], grad(20, 14, ['#f3c377', '#98602e', '#d69345', '#814925']));
        line([2, 20, 2, 25, 6.7, 29.5, 12, 29.5], '#ffdb83', 1);
        dot(8.5, 31.7, 1.2, '#4d3626'); dot(8.25, 31.25, .7, '#f9cf71');
        c.restore();
      }
      star(20, 15.8, 11.4, .7, '#ffefc1');
      star(20, 14.7, 11.3, .71, '#806044');
      star(20, 15.2, 9.8, .71, grad(6, 18, ['#ffdf82', '#c5985e', '#a77139']));
      star(20, 15, 7.6, .7, '#79553d');
      star(20, 15, 6.6, .68, '#ae844c');
      if (hd) for (let j = 0; j < 8; j++) {
        c.save(); c.translate(20, 15); c.rotate(j * Math.PI / 4);
        path([0, 0, -1.7, -4, 0, -6.6], '#ffdb8b'); c.restore();
      }
      dot(20, 15, 3.1, '#755337'); dot(20, 15, 2.1, '#f9cd7b');
    }

    function clay(x, y) {
      const variant = (x * 3 + y * 5) % 7;
      cut(.2, .4, 39.6, 35.4, 2.8, '#391f2b');
      for (let row = 0; row < 3; row++) {
        const bits = row === 1 ? [0, 10, 30, 40] : [0, 20, 40];
        for (let j = 1; j < bits.length; j++) {
          const l = bits[j - 1] + .9, r = bits[j] - .9, t = row * 11.2 + 1, w = r - l;
          const bright = (variant + j + row) % 3;
          const skin = ['#cc7047', '#c66340', '#d57b53'][bright];
          cut(l, t, w, 10.6, 1.5, '#743323');
          cut(l, t, w, 9.1, 1.3, grad(t, 9, ['#eb9963', skin, '#aa4f34']));
          line([l + .5, t + 6, l + .5, t + 1.9, l + 1.8, t + .6, r - 1.4, t + .6], '#ffbd80', hd ? .87 : 1);
          line([l + 1, t + 8.9, r - 1.4, t + 8.9, r - .6, t + 7, r - .6, t + 2], '#8f392b', 1);
          if (hd) {
            grain(l + 1, t + 1, w - 2, 7, 46, .21);
            box(l + 1.7, t + 9.6, w - 3, .4, '#c16d46');
          }
        }
      }
      const a = variant % 2 ? 11 : 29;
      path([a - 2, 1, a + 3, 1, a - 1, 4, a + 1, 6, a - 4, 10, a - 2, 6, a - 4, 4], '#763227');
      line([a + 3, 1, a - 1, 4, a + 1, 6, a - 3, 9], '#ffb675', hd ? .7 : .9);
      path([37, 33, 38, 29, 35, 30, 33, 34], '#512b28');
      if (!hd) box(4, 15, 3, 1, '#d98a57');
    }

    function arrow(rot) {
      c.save(); c.translate(20, 18); c.rotate(rot * Math.PI / 2);
      const v = [-13, -5, -2, -5, -2, -12, 13, 0, -2, 12, -2, 5, -13, 5];
      c.lineJoin = 'round';
      path(v, '#0a1b39', 5); path(v, '#c49455', 2.2); path(v, grad(-10, 21, ['#caffee', '#86fff0', '#29c9bb']));
      line([-12, -3.6, -1, -3.6, -1, -9.5, 10, -.5], '#f5fff7', hd ? 1 : 1.2);
      line([-12, 4, -1, 4, -1, 10, 11, 0], '#11a7aa', hd ? 1 : 1.2);
      c.restore();
    }

    function kaaba() {
      const gold = grad(0, 110, ['#fff2a1', '#ca772c', '#ffe283', '#b66a28', '#ffdf86']);
      cut(.5, .5, 119, 107, 6, '#0b1630');
      cut(1.5, 1.5, 117, 105, 5, '#997a58');
      cut(1.5, 1.5, 117, 102, 5, '#f4e8cb');
      cut(3, 3, 114, 99, 5, '#c8bca6');
      for (let k = 10; k < 118; k += 12) box(k, 98, .8, 5, '#a49174');
      cut(4, 4, 112, 96, 2, '#50473f');
      box(5, 23, 110, 75, grad(5, 110, ['#080b16', '#20202a', '#10121c', '#1c1c27', '#0b0c16', '#191924', '#090911'], true));
      if (hd) {
        for (let k = 6; k < 114; k += 3.5 + rnd() * 3) {
          const drift = (rnd() - .5) * 5, d = 1 + rnd() * 3;
          path([k, 33, k + drift, 97, k + drift + d, 97, k + 1, 49], '#86829720');
          line([k, 39, k + drift, 97], '#03050c8f', .7);
        }
        for (let v = 47; v < 91; v += 6) for (let u = 10; u < 112; u += 8) lozenge(u, v, 4, 3, '#a09cbe10', .38);
        grain(6, 40, 107, 53, 620, .04);
      } else for (let k = 10; k < 114; k += 11) box(k, 40, 2, 55, '#1c1d2a');
      path([5, 24, 10, 5, 110, 5, 115, 24], '#080b14');
      path([8, 22, 12, 7, 108, 7, 112, 22], grad(7, 16, ['#363745', '#262837', '#161926']));
      line([9, 21, 13, 8, 107, 8, 111, 21], '#575363', hd ? .8 : 1);
      line([6, 24, 114, 24], '#464757', 1.2);
      box(5, 28, 110, 14, '#06070e'); box(5, 29, 110, 11, gold);
      box(5, 31, 110, 7, '#7b491d');
      box(5, 32, 110, 5, '#35241e');
      for (let i = 10; i < 115; i += 10) {
        lozenge(i, 34.5, 4.8, 2.9, '#f7cf76', hd ? .85 : 1);
        if (hd) lozenge(i, 34.5, 2.6, 1.4, '#f6c363', .58);
        dot(i, 34.5, 1, '#ffd978');
      }
      box(5, 29, 110, 1, '#fff1a8'); box(5, 39, 110, 1, '#ffc762');
      for (let i = 15; i < 110; i += 15) {
        if (i > 70 && i < 100) continue;
        lozenge(i, 45, 4.2, 2.2, '#ca9343');
        lozenge(i, 45, 2.6, 1.1, '#493421');
        dot(i, 49, 1.1, '#f2c468');
      }
      box(5, 94, 110, 3, '#08080f'); box(5, 94, 110, 1, '#524548');
      for (const x of [6, 112]) box(x, 41, 1, 50, '#4c4854');
      box(71, 40, 29, 45, '#090913');
      box(72, 41, 27, 43, '#d29842');
      box(73.5, 42.5, 24, 40, '#1a171d');
      box(76, 49, 19, 32, grad(76, 19, ['#a26926', '#ffe096', '#bd7e2e', '#ffd270', '#97541c'], true));
      box(85.1, 49, .85, 32, '#57371b');
      for (const x of [80.7, 90.3]) {
        cut(x - 3.4, 51, 6.8, 27, 1.1, '#845521', hd ? .62 : 1);
        for (const y of [57, 70]) {
          star(x, y, 3.25, .71, '#8f521a');
          star(x, y, 2.3, .66, '#ffe498');
          dot(x, y, 1, '#b57925');
        }
      }
      for (let i = 77; i < 97; i += 4) lozenge(i, 46, 1.8, 1.5, '#ffcf6d');
      box(74, 82, 23, 1, '#ffde87');
      box(74, 84, 23, 1, '#433627');
    }

    const field = paint(W, H, () => {
      box(0, 0, W, H, '#101835');
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        c.save(); c.translate(OX + x * CW, OY + y * CH); floor(x, y); c.restore();
      }
      cut(OX + 5 * CW + 1.5, OY + 3 * CH + 1.5, 197, 177, 6, '#e2ac60', hd ? 1.55 : 2);
      cut(OX + 5 * CW + 4, OY + 3 * CH + 4, 192, 172, 5, '#84b6d0', hd ? .75 : 1);
      c.save(); c.translate(OX + 6 * CW, OY + 4 * CH); kaaba(); c.restore();
      frame();
    });
    const solid = paint(CW, CH, wall);
    const bricks = Array.from({ length: 7 }, (_, n) => paint(CW, CH, () => clay(n, 0)));
    const arrows = Array.from({ length: 8 }, (_, n) => paint(CW, CH, () => {
      if (n >= 4) { c.translate(5.6, 5.04); c.scale(.72, .72); }
      arrow((n & 3) - 1);
    }));
    return { field, solid, brick: bricks[0], bricks, arrows };
  };
})(window.AB);
