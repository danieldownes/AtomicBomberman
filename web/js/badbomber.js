// Human-only Bad Bomber. All state lives in the Game/players for rollback; no wall clock or art timing.
'use strict';
(function (AB) {
  const P = AB.Game.prototype, { COLS, ROWS, CW, CH, IN } = AB;
  // Shared by simulation and renderer: the rail is in unscaled screen coordinates.
  // Atlas hotspot is (32,76); (32,40) is the fixed sprite centre, independent of pose/bobbing.
  // Lowered 17px from the first preview: one third of the visible 64px-tall cart at 0.775 scale.
  const rail = AB.BAD_BOMBER = Object.freeze({ left: 8, right: 632, top: 69, bottom: 486, scale: 0.62 * 1.25, speed: 4 });
  AB.cartPoint = (edge, offset) => edge % 2
    ? [edge === 1 ? rail.right : rail.left, rail.top + offset * (rail.bottom - rail.top) / ((ROWS - 1) * CH)]
    : [rail.left + offset * (rail.right - rail.left) / ((COLS - 1) * CW), edge === 0 ? rail.top : rail.bottom];
  AB.cartCenter = (edge, offset) => { const [x, y] = AB.cartPoint(edge, offset); return [x, y - 36 * rail.scale]; };
  const base = {};
  for (const name of ['step', 'updatePlayer', 'killPlayer', 'flameAtPlayer', 'explode', 'setFlame', 'flyBomb', 'checkRoundEnd', 'endRound', 'updateAIFinale', 'checksum']) base[name] = P[name];
  const cell = (p) => AB.cellY(p.y) * COLS + AB.cellX(p.x);
  P.badBomberEnabled = function () { return this.S.badBomber > 0 && !this.camp && !(this.cfg.match && this.cfg.match.demo); };
  P.cartOpen = function () { return this.badBomberEnabled() && this.state === 'play' && !this.enc; };
  P.withdrawCart = function (p) { if (this.badBomberEnabled()) { p.cart = null; p.cartDisabled = true; } };
  P.step = function (inputs) {
    if (this.badBomberEnabled()) for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.isAI || inputs && (inputs[i] & IN.FORFEIT)) this.withdrawCart(p);
    }
    base.step.call(this, inputs);
  };
  P.makeCart = function (p) {
    const x = AB.clamp(AB.cellX(p.x), 0, COLS - 1), y = AB.clamp(AB.cellY(p.y), 0, ROWS - 1);
    const distances = [y, COLS - 1 - x, ROWS - 1 - y, x];
    const edge = distances.indexOf(Math.min(...distances));
    // Start opposite the death cell, using the same visible centre as bomb targeting.
    const offset = edge % 2
      ? (AB.cellCenterY(y) + 36 * rail.scale - rail.top) * (ROWS - 1) * CH / (rail.bottom - rail.top)
      : (AB.cellCenterX(x) - rail.left) * (COLS - 1) * CW / (rail.right - rail.left);
    p.cartSerial = (p.cartSerial || 0) + 1;
    p.cart = { edge, offset: AB.clamp(Math.round(offset), 0, edge % 2 ? (ROWS - 1) * CH : (COLS - 1) * CW), ready: this.tick + AB.TPS,
      epoch: p.cartSerial, active: false, shot: 0, throwAt: -100, winding: false };
  };
  P.updatePlayer = function (p) {
    if (p.returnShield > 0) p.returnShield--;
    base.updatePlayer.call(this, p);
    if (!p.cart) return;
    if (!this.cartOpen() || p.isAI || p.cartDisabled) { p.cart = null; return; }
    const c = p.cart;
    if (this.tick < c.ready) return;
    if (!c.active) {
      c.active = true;
      if (p.spillAt < 0) this.spillPowerups(p);
      p.dieAnim = 0;
      // Activation never turns a held bomb key into a fresh throw.
      p.prevIn = p.inBits;
    }
    const age = this.tick - c.throwAt;
    if (c.winding && age === 6) { this.throwCartBomb(p); c.winding = false; }
    if (age < 18) return;
    const bits = p.inBits, maxX = (COLS - 1) * CW, maxY = (ROWS - 1) * CH;
    // At a corner, the adjacent edge's direction turns the cart; facing remains inward.
    if (c.edge % 2 === 0) {
      if (c.offset === 0 && bits & (c.edge === 0 ? IN.DOWN : IN.UP)) { const south = c.edge === 2; c.edge = 3; c.offset = south ? maxY : 0; }
      else if (c.offset === maxX && bits & (c.edge === 0 ? IN.DOWN : IN.UP)) { const south = c.edge === 2; c.edge = 1; c.offset = south ? maxY : 0; }
    } else {
      if (c.offset === 0 && bits & (c.edge === 1 ? IN.LEFT : IN.RIGHT)) { const east = c.edge === 1; c.edge = 0; c.offset = east ? maxX : 0; }
      else if (c.offset === maxY && bits & (c.edge === 1 ? IN.LEFT : IN.RIGHT)) { const east = c.edge === 1; c.edge = 2; c.offset = east ? maxX : 0; }
    }
    const delta = c.edge % 2 ? ((bits & IN.DOWN ? 1 : 0) - (bits & IN.UP ? 1 : 0)) : ((bits & IN.RIGHT ? 1 : 0) - (bits & IN.LEFT ? 1 : 0));
    const limit = c.edge % 2 ? maxY : maxX;
    const next = c.offset + delta * rail.speed;
    if (next < 0 || next > limit) {
      const old = c.edge;
      if (old === 0 || old === 2) { c.edge = next < 0 ? 3 : 1; c.offset = old === 0 ? 0 : maxY; }
      else { c.edge = next < 0 ? 0 : 2; c.offset = old === 3 ? 0 : maxX; }
    } else c.offset = next;
    if (c.shot && !this.bombs.some(b => b && !b.dead && b.id === c.shot)) c.shot = 0;
    if ((bits & IN.BOMB) && !(p.prevIn & IN.BOMB) && !c.shot) { c.throwAt = this.tick; c.winding = true; }
  };
  P.cartOrigin = function (p) {
    const c = p.cart, [px, py] = AB.cartCenter(c.edge, c.offset);
    // Cell boundaries are the midpoints between adjacent cell centres. Clamp the corners
    // to the first/last lane when the cart centre lies outside the playable rectangle.
    const x = AB.clamp(AB.cellX(px), 0, COLS - 1), y = AB.clamp(AB.cellY(py), 0, ROWS - 1);
    return c.edge === 0 ? [x, -1, 2] : c.edge === 1 ? [COLS, y, 3] : c.edge === 2 ? [x, ROWS, 0] : [-1, y, 1];
  };
  P.throwCartBomb = function (p) {
    const c = p.cart;
    if (!c || !this.cartOpen() || p.isAI) return;
    const [cx, cy, dir] = this.cartOrigin(p);
    let i = this.bombs.findIndex(b => !b || b.dead); if (i < 0) i = this.bombs.length;
    const b = { i, id: this.nextBombId++, owner: p.slot, color: p.color, cx, cy,
      x: AB.cellCenterX(cx), y: AB.cellCenterY(cy), t: 0, fuse: AB.K.FUSE, range: 2,
      gold: false, kind: 0, motion: 2, dir, acc: 0, stop: false, fly: null, holder: -1,
      dud: false, dead: false, dropTick: this.tick, anim: 0, cartEpoch: c.epoch, cartFlight: 0, cartEntered: false,
      cartLaunch: { edge: c.edge, offset: c.offset } };
    this.bombs[i] = b; c.shot = b.id;
    this.punchBomb(b, dir);
  };
  P.flyBomb = function (b) {
    if (b.cartEpoch && ++b.cartFlight > 180) { b.dead = true; return; }
    base.flyBomb.call(this, b);
    if (b.cartEpoch && !b.dead && b.motion === 2) {
      const inside = AB.inArena(AB.cellX(b.x), AB.cellY(b.y));
      if (inside) b.cartEntered = true;
      else if (b.cartEntered) b.dead = true;
    }
  };
  P.explode = function (b) {
    const previous = this._cartSource;
    this._cartSource = b.cartEpoch || 0;
    try { base.explode.call(this, b); } finally { this._cartSource = previous; }
  };
  P.setFlame = function (x, y, kind, owner, color, gold) {
    base.setFlame.call(this, x, y, kind, owner, color, gold);
    if (this.badBomberEnabled()) {
      if (!this.cartFlames) this.cartFlames = new Int32Array(COLS * ROWS);
      this.cartFlames[y * COLS + x] = this._cartSource || 0;
    }
  };
  P.flameAtPlayer = function (p) { return p.returnShield > 0 ? false : base.flameAtPlayer.call(this, p); };
  P.killPlayer = function (p, killerSlot, crushed) {
    if (!p.alive) return;
    const killer = this.pById(killerSlot), epoch = this.cartFlames && this.cartFlames[cell(p)];
    const qualifies = this.S.badBomber === 2 && this.cartOpen() && !crushed && killer && killer !== p && !killer.isAI &&
      killer.cart && killer.cart.active && killer.cart.epoch === epoch && (!this.S.teamPlay || killer.team !== p.team);
    base.killPlayer.call(this, p, killerSlot, crushed);
    if (qualifies) {
      if (!this.cartReturns) this.cartReturns = [];
      this.cartReturns.push({ slot: killer.slot, epoch, victim: p.slot, x: AB.cellX(p.x), y: AB.cellY(p.y) });
    }
    if (this.cartOpen() && !p.isAI && !p.cartDisabled) this.makeCart(p);
  };
  P.resolveCartReturns = function () {
    const returns = this.cartReturns || [];
    if (!returns.length) return;
    this.cartReturns = [];
    if (!this.cartOpen()) return;
    returns.sort((a, b) => a.victim - b.victim || a.slot - b.slot);
    for (const r of returns) {
      const p = this.pById(r.slot);
      if (!p || p.alive || p.isAI || !p.cart || p.cart.epoch !== r.epoch) continue;
      const candidates = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (this.tiles[y * COLS + x] === 0 && this.brickT[y * COLS + x] === 0 && this.bombAt[y * COLS + x] < 0 && !this.playerAtCell(x, y))
          candidates.push({ x, y, d: Math.abs(x - r.x) + Math.abs(y - r.y) });
      }
      candidates.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
      const at = candidates[0]; if (!at) continue;
      if (p.spillAt < 0) this.spillPowerups(p);
      // when and from where (network play shows the return only once it's certain: js/screens.js drawNet)
      p.returnTick = this.tick; p.returnFrom = { edge: p.cart.edge, offset: p.cart.offset };
      Object.assign(p, { cart: null, alive: true, dead: false, dieAnim: 0, dieT: 0, dieY: 0,
        x: AB.cellCenterX(at.x), y: AB.cellCenterY(at.y), acc: 0, dir: 2, moving: false, walkPix: 0,
        special: 0, specialT: 0, held: -1, tramp: null, warp: null, warpLock: -1, stunT: 0,
        disT: 0, disFresh: 0, trigUsed: 0, idleT: 0, poopsGrabAt: 0, spillAt: -1, spill: [],
        collected: [], returnShield: AB.TPS * 2, prevIn: p.inBits, dirAt: [0, 0, 0, 0] });
      p.pw.fill(0); p.pw[AB.PW.BOMB] = 1; p.pw[AB.PW.FLAME] = 1; p.dis.fill(false);
      this.ev({ t: 'cartreturn', slot: p.slot });
    }
  };
  P.checkRoundEnd = function () {
    this.resolveCartReturns();
    base.checkRoundEnd.call(this);
    if (!this.cartOpen()) for (const p of this.players) if (p.cart) p.cart = null;
  };
  P.endRound = function (winner, draw) {
    base.endRound.call(this, winner, draw);
    if (this.badBomberEnabled()) for (const p of this.players) if (p.cart) p.cart = null;
  };
  P.updateAIFinale = function () {
    if (this.cartOpen() && this.players.some(p => !p.isAI && p.cart && !p.cartDisabled)) return;
    base.updateAIFinale.call(this);
  };
  P.checksum = function () {
    let h = base.checksum.call(this);
    if (!this.badBomberEnabled()) return h;
    const mix = n => { h = Math.imul((h ^ (n | 0)), 16777619) >>> 0; };
    mix(this.S.badBomber); mix(this.nextBombId);
    for (const p of this.players) {
      mix(p.cartSerial); mix(p.cartDisabled); mix(p.returnShield);
      if (p.cart) for (const k of ['edge','offset','ready','epoch','active','shot','throwAt','winding']) mix(p.cart[k]);
      else mix(-1);
    }
    for (const b of this.bombs) if (b && !b.dead) {
      mix(b.id); mix(b.owner); mix(b.cartEpoch); mix(b.cartFlight); mix(b.cartEntered);
      if (b.cartLaunch) { mix(b.cartLaunch.edge); mix(b.cartLaunch.offset); }
    }
    if (this.cartFlames) for (let i = 0; i < COLS * ROWS; i++) { mix(this.flameOwner[i]); mix(this.cartFlames[i]); }
    return h;
  };
  // Match class-method descriptors: Game.saveState enumerates mutable instance state with for..in.
  for (const name of Object.keys(P)) Object.defineProperty(P, name, { enumerable: false });
  const help = window.AB_DATA.help;
  const instructions = '\n\nBAD BOMBER (HUMAN PLAYERS)\n' +
    'Local Arena & Match / network host Match settings: Off, On, Super.\n' +
    'After defeat, move your hover cart along the edge with the direction keys.\n' +
    'Press Bomb to throw inward. Only one cart bomb can be out at a time.\n' +
    'Super: a cart-bomb enemy kill returns you with basic powers and a short shield.\n' +
    'Carts leave when the closing walls start or the round is decided.\n' +
    'Computer players, forfeits and disconnected players cannot use carts.\n';
  if (help) for (const key of ['manual', 'options']) help[key] = (help[key] || '') + instructions;
})(window.AB);
