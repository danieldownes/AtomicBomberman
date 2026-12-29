// Qibla Court. All positions and decisions here are simulation cells, independent of artwork.
'use strict';
(function (AB) {
  const { COLS, ROWS, DX, DY, CW, CH } = AB;
  const Q = AB.court = {};
  const cell = (x, y) => y * COLS + x;
  const xOf = i => i % COLS, yOf = i => Math.floor(i / COLS);
  const step = (i, d) => i + DY[d] * COLS + DX[d];
  const inside = (i, d) => AB.inArena(xOf(i) + DX[d], yOf(i) + DY[d]);
  const distance = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));
  Q.landmark = (x, y) => x >= 6 && x <= 8 && y >= 4 && y <= 6;
  const faces = i => Math.max(0, Math.abs(xOf(i) - 7) - 1) + Math.max(0, Math.abs(yOf(i) - 5) - 1) === 1;
  const walk = [];
  for (let y = 3; y <= 7; y++) for (let x = 5; x <= 9; x++) {
    if (!Q.landmark(x, y)) walk.push(cell(x, y));
  }
  Q.arrows = [];
  for (const x of [6, 8]) for (const y of [0, 2, 8, 10]) {
    Q.arrows.push({ x, y, dir: y < 5 ? 2 : 0, small: y === 0 || y === 10 });
  }
  for (const y of [4, 6]) for (const x of [0, 2, 4, 10, 12, 14]) {
    Q.arrows.push({ x, y, dir: x < 7 ? 1 : 3, small: x !== 4 && x !== 10 });
  }

  // Resolve only active starts, before randomStart shuffles them. Never edit the shared scheme.
  Q.setup = function (g, starts) {
    const { T_SOLID, T_BLANK, T_BRICK } = AB.Game;
    const fixed = starts.filter(s => !Q.landmark(s.x, s.y)).map(s => cell(s.x, s.y));
    const occupied = starts.map(s => cell(s.x, s.y));
    g.courtDrops = [];
    let capacity = 0;
    for (let i = 0; i < g.tiles.length; i++) {
      if (g.tiles[i] === T_BRICK && occupied.every(p => distance(i, p) > 1)) capacity++;
      if (Q.landmark(xOf(i), yOf(i))) g.tiles[i] = T_SOLID;
    }
    for (const i of walk) g.tiles[i] = T_BLANK;
    for (const { x, y, dir, small } of Q.arrows) {
      const i = cell(x, y);
      if (!small) g.tiles[i] = T_BLANK;
      let j = i;
      while (g.tiles[j] !== T_SOLID && !faces(j)) j = step(j, dir);
      if (faces(j)) g.extras[i] = { t: 'arrow', dir, small };
    }
    const separation = i => Math.min(2, ...fixed.map(p => distance(i, p)));
    for (const [k, s] of starts.entries()) {
      if (!Q.landmark(s.x, s.y)) continue;
      const spots = walk.filter(i => !fixed.includes(i));
      spots.sort((a, b) => separation(b) - separation(a) ||
        distance(a, occupied[k]) - distance(b, occupied[k]) || a - b);
      fixed.push(spots[0]);
      starts[k] = { ...s, x: xOf(spots[0]), y: yOf(spots[0]) };
    }
    return capacity;
  };

  // Replace only the brick slots needed for this scheme's rolled pickup supply.
  // Keep the whole court and the immediate exit cells of every start open.
  Q.restoreBricks = function (g, bricks, count) {
    if (count <= bricks.length) return;
    const spare = [];
    for (let i = 0; i < g.tiles.length; i++) {
      const x = xOf(i), y = yOf(i);
      if (!g.free(x, y) || g.extras[i] || walk.includes(i)) continue;
      if (g.players.some(p => distance(i, cell(AB.cellX(p.x), AB.cellY(p.y))) <= 1)) continue;
      spare.push(i);
    }
    g.dice(0, 731).shuffle(spare);
    for (const i of spare) {
      g.tiles[i] = AB.Game.T_BRICK;
      bricks.push(i);
      if (bricks.length >= count) break;
    }
  };

  // A route is a list of cell indices, starting with the kicked bomb's cell. Search
  // permanent terrain only. Bricks, players and bombs stop a real slide at contact.
  Q.route = function (g, x, y, dir) {
    const start = cell(x, y), key = start * 4 + dir;
    const cache = g._courtRoutes || (g._courtRoutes = new Map());
    if (cache.has(key)) return cache.get(key);
    function search(follow) {
      const prev = new Int16Array(COLS * ROWS).fill(-1);
      prev[start] = start;
      const behind = (dir + 2) & 3;
      if (inside(start, behind)) prev[step(start, behind)] = start;
      const q = [start];
      for (let h = 0; h < q.length; h++) {
        const i = q[h];
        if (i !== start && faces(i)) {
          const route = [];
          for (let j = i; j !== start; j = prev[j]) route.push(j);
          route.push(start);
          return route.reverse();
        }
        const heading = i === start ? dir : direction(prev[i], i);
        const arrow = g.extras[i];
        const turns = i === start ? [dir] :
          follow && arrow && arrow.dir !== ((heading + 2) & 3) ? [arrow.dir] : [heading, 0, 1, 2, 3];
        for (const d of turns) {
          if (!inside(i, d)) continue;
          const j = step(i, d);
          if (prev[j] !== -1 || g.tiles[j] === AB.Game.T_SOLID) continue;
          prev[j] = i;
          q.push(j);
        }
      }
      return null;
    }
    const route = search(true) || search(false);
    cache.set(key, route);
    return route;
  };
  const direction = (a, b) => b === a + 1 ? 1 : b === a - 1 ? 3 : b > a ? 2 : 0;
  Q.turn = (route, i) => {
    const n = route.indexOf(i);
    return n < 0 || n + 1 === route.length ? -1 : direction(i, route[n + 1]);
  };
  // Most lanes, including all of Basic, run at the same speed. Long detours
  // around permanent walls need enough speed to arrive before a fresh fuse's
  // warning. Never adjust for the bomb's age, shorten a route or extend a fuse.
  Q.speed = route => {
    const base = Math.round(AB.K.KICK_SPEED * 1.25), ticks = AB.K.FUSE - AB.TPS / 4;
    if (((route.length - 1) * CW + 1) * AB.SUB <= ticks * base) return base;
    let pixels = 1; // the slide checks for a stop on the step after reaching centre
    for (let k = 1; k < route.length; k++) pixels += Math.abs(route[k] - route[k - 1]) === 1 ? CW : CH;
    return Math.max(base, Math.ceil(pixels * AB.SUB / ticks));
  };

  // Predict the cell at fuse expiry during the short voice lead. A later kick,
  // chain, stop or new obstacle may change it. Only explode() can award a drop.
  function predictedCell(g, b, left) {
    let i = cell(b.cx, b.cy);
    if (!b.route || b.stop) return i;
    let budget = Math.floor((left * Q.speed(b.route) + b.acc) / AB.SUB) +
      AB.offX(b.x) * DX[b.dir] + AB.offY(b.y) * DY[b.dir];
    for (let k = b.route.indexOf(i) + 1; k > 0 && k < b.route.length; k++) {
      const j = b.route[k], size = yOf(i) === yOf(j) ? CW : CH;
      // On a grid boundary the coordinate belongs to the cell on its right or below.
      const entering = size / 2 + (j < i ? 1 : 0);
      if (budget < entering || !g.free(xOf(j), yOf(j)) || g.playerAtCell(xOf(j), yOf(j))) break;
      i = j; budget -= size;
    }
    return i;
  }
  Q.warn = function (g, b) {
    const left = b.fuse - b.t;
    if (b.cued || left > AB.TPS / 4 || left <= 0) return;
    const i = predictedCell(g, b, left);
    for (let d = 0; d < 4; d++) {
      let x = xOf(i), y = yOf(i);
      for (let l = 0; l < b.range; l++) {
        x += DX[d]; y += DY[d];
        if (!AB.inArena(x, y)) break;
        const j = cell(x, y), other = g.bombAtCell(x, y);
        if ((other && other !== b) || (g.items[j] >= 0 && g.itemSafe[j] <= 0)) break;
        if (Q.landmark(x, y)) { Q.cue(g, b); return; }
        if (g.tiles[j] !== AB.Game.T_BLANK || g.brickT[j]) break;
      }
    }
  };
  Q.cue = function (g, b) {
    if (b.cued) return;
    b.cued = true;
    if (!g.events.some(e => e.t === 'courtVoice')) g.ev({ t: 'courtVoice', id: b.id });
  };

  // Resolve drops after all blasts and wall impacts, so a new item cannot
  // intercept another arm of a chain reaction. Never consume gameplay RNG here.
  Q.placeDrops = function (g) {
    if (g.state === 'over') { g.courtDrops.length = 0; return; }
    const types = [];
    for (let id = 0; id < AB.PW_COUNT; id++) {
      const p = g.scheme.powers.find(sp => sp.id === id);
      if (!p || (!p.forbidden && !(p.hasOverride && p.override === 0))) types.push(id);
    }
    if (!types.length) { g.courtDrops.length = 0; return; }
    const reach = new Set(g.alivePlayers().map(p => cell(AB.cellX(p.x), AB.cellY(p.y))));
    const closing = new Set(g.encUpcoming(20).filter(u => u.in <= AB.TPS / 2).map(u => cell(u.x, u.y)));
    const floor = [], arrows = [];
    for (const i of reach) {
      const x = xOf(i), y = yOf(i);
      for (let d = 0; d < 4; d++) {
        if (g.free(x + DX[d], y + DY[d])) reach.add(step(i, d));
      }
      if (!g.free(x, y) || g.items[i] >= 0 || g.flameT[i] || g.playerAtCell(x, y) || closing.has(i)) continue;
      (g.extras[i] ? arrows : floor).push(i);
    }
    while (g.courtDrops.length && (floor.length || arrows.length)) {
      const rng = g.dice(g.courtDrops.shift(), 733), pool = floor.length ? floor : arrows;
      const i = pool.splice(rng.int(pool.length), 1)[0];
      g.items[i] = rng.pick(types);
      g.itemSafe[i] = 4 * AB.TPR;
    }
  };
})(window.AB);
