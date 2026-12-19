// One pair of players can have two independent, unordered PeerJS connections.
// The spare carries small probes only. Each end chooses its own sending path.
'use strict';
(function (AB) {
  const now = () => performance.now();
  const STALE = 2600, TIMEOUT = 15000, HOLD = 5000;
  const queued = c => c?.dataChannel?.bufferedAmount || 0;
  const healthy = (leg, t) => leg?.c.open && leg.ping != null && t - leg.last < STALE && queued(leg.c) <= 4096;
  function send(c, bytes) {
    if (!c?.open || queued(c) > 4096) return false;
    try { c.send(bytes); return true; } catch (e) { return false; }
  }
  function close(c) { try { c.close(); } catch (e) {} }

  // A typical RTT plus half the spread to the slow end. Lost echoes count
  // against a path even if its few successful replies are very fast.
  function score(leg) {
    const samples = leg.history.filter(v => v != null).sort((a, b) => a - b);
    if (!samples.length) return Infinity;
    const median = samples[Math.floor(samples.length / 2)];
    // Ignore an isolated spike once the sample window has filled enough.
    const high = samples[samples.length - (samples.length >= 5 ? 2 : 1)];
    return (median + high) / 2 + 400 * (1 - samples.length / leg.history.length);
  }
  function sample(leg, ms) {
    leg.history.push(ms);
    if (leg.history.length > 10) leg.history.shift();
    if (ms == null) return;
    leg.last = now();
    leg.ping = leg.ping == null ? ms : 0.75 * leg.ping + 0.25 * ms;
  }
  function probe(leg) {
    const t = now();
    if (!leg.c.open || t - leg.sent < 120) return;
    leg.sent = t;
    for (const [id, start] of leg.pending) {
      if (t - start < 1500) break;
      leg.pending.delete(id);
      sample(leg, null);
    }
    const ping = new Uint8Array(5), id = ++leg.seq >>> 0;
    ping[0] = 4;
    new DataView(ping.buffer).setUint32(1, id);
    if (send(leg.c, ping)) leg.pending.set(id, t);
    else sample(leg, null);
  }
  AB.net.GameRoutes = class GameRoutes {
    constructor({ dual, dial, config, receive, listen }) {
      this.paths = dual ? ['direct', 'relay'] : ['normal'];
      this.dial = dial; this.config = config; this.receive = receive; this.listen = listen;
      this.legs = new Map(); this.retry = {};
      this.active = null; this.switched = -Infinity;
    }
    attach(c, path) {
      if (this.closed || !this.paths.includes(path)) { close(c); return; }
      // PeerJS 1.5.5 has already constructed the RTCPeerConnection, but
      // neither side has set its local description yet. Configure this PC
      // alone, leaving the shared peer, lobby and voice settings untouched.
      if (path !== 'normal') {
        try { c.peerConnection.setConfiguration(this.config(path)); }
        catch (e) { close(c); return; }
      }
      const old = this.legs.get(path);
      const leg = { path, c, started: now(), sent: -Infinity, seq: 0, pending: new Map(), history: [], wins: 0 };
      this.legs.set(path, leg);
      if (old) { if (this.active === old) this.active = null; close(old.c); }
      const current = () => this.legs.get(path) === leg;
      c.on('open', () => {
        if (!current()) return;
        leg.opened = now();
        if (!this.active?.c.open) this.active = leg;
        probe(leg);
        // Get a useful comparison while the room is filling, without delaying play.
        if (path !== 'normal') for (const delay of [180, 360, 540, 720, 900]) {
          setTimeout(() => { if (current()) probe(leg); }, delay);
        }
      });
      this.listen(c, b => {
        if (!current() || !b) return;
        if (b.length !== 5) { this.receive(b, leg); return; }
        if (b[0] === 4) {
          const echo = b.slice(); echo[0] = 5; send(c, echo);
        } else if (b[0] === 5) {
          const id = new DataView(b.buffer, b.byteOffset, 5).getUint32(1);
          const start = leg.pending.get(id);
          if (start == null) return;
          leg.pending.delete(id);
          const rtt = now() - start;
          sample(leg, rtt < 1500 ? rtt : null);
          this.select(leg);
        }
      });
      c.on('close', () => this.remove(leg, true));
      c.on('error', () => this.remove(leg));
    }
    remove(leg, alreadyClosed = false) {
      if (this.legs.get(leg.path) !== leg) return;
      this.legs.delete(leg.path);
      if (this.active === leg) this.active = this.other(leg) || null;
      this.retry[leg.path] = now() + (this.active ? 60000 : 3000);
      if (!this.active) for (const path of this.paths) this.retry[path] = Math.min(this.retry[path] || 0, now() + 3000);
      if (!alreadyClosed) close(leg.c);
    }
    other(leg) {
      for (const item of this.legs.values()) if (item !== leg && item.c.open) return item;
    }
    select(reply) {
      const t = now(), a = this.active, b = this.other(a);
      if (!b) return;
      if (!a?.c.open) { this.active = b; return; }
      if (!healthy(b, t)) { b.wins = 0; return; }
      const stale = t - (a.last ?? a.opened) >= STALE || queued(a.c) > 4096;
      if (!stale) {
        if (reply !== b || t - this.switched < HOLD || a.history.length < 3 || b.history.length < 3) return;
        const advantage = score(a) - score(b);
        // Prefer direct on a near tie, and require consecutive wins before switching.
        const better = b.path === 'direct' ? advantage >= -3 : advantage >= 6;
        b.wins = better ? b.wins + 1 : 0;
        if (b.wins < 2) return;
      }
      a.wins = b.wins = 0;
      this.active = b; this.switched = t;
    }
    tick() {
      if (this.closed) return;
      const t = now();
      for (const leg of this.legs.values()) {
        // A VPN can change exit while the old connection still says open.
        // Rebuild a dead spare, but leave the only usable path intact.
        if ((!leg.c.open && t - leg.started >= TIMEOUT) ||
            (leg.c.open && leg !== this.active && healthy(this.active, t) &&
             t - (leg.last ?? leg.opened) >= TIMEOUT)) this.remove(leg);
        else probe(leg);
      }
      this.select();
      if (this.dial) for (const path of this.paths) {
        if (this.legs.has(path) || t < this.retry[path]) continue;
        this.retry[path] = t + (this.active ? 60000 : 3000);
        let c;
        try { c = this.dial(path); } catch (e) { continue; }
        if (c) this.attach(c, path);
      }
    }
    send(bytes) {
      const active = this.active;
      if (send(active?.c, bytes)) return true;
      const other = this.other(active);
      if (!healthy(other, now()) || !send(other.c, bytes)) return false;
      this.active = other;
      this.switched = now();
      return true;
    }
    ping(leg = this.active) { return healthy(leg, now()) ? leg.ping : null; }
    close() {
      this.closed = true;
      const legs = [...this.legs.values()];
      this.legs.clear(); this.active = null;
      for (const leg of legs) close(leg.c);
    }
  };
})(window.AB);
