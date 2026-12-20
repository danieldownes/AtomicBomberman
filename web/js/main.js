// Boot + fixed-timestep main loop.
'use strict';
(function (AB) {
  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  AB.canvas = canvas; AB.ctx = ctx;

  function fit() {
    const s = Math.min(window.innerWidth / AB.W, window.innerHeight / AB.H);
    const k = s >= 1 ? (s >= 2 ? Math.floor(s * 4) / 4 : s) : s;
    canvas.style.width = Math.floor(AB.W * k) + 'px';
    canvas.style.height = Math.floor(AB.H * k) + 'px';
  }
  window.addEventListener('resize', fit); fit();
  // display options: enhanced sprite edges and sharp/smooth screen scaling
  AB.applyDisplay = function () {
    AB.gfx.applyDisplay(canvas);
  };

  const params = new URLSearchParams(location.search);
  AB.params = params;

  async function boot() {
    const bar = document.querySelector('#bar > div'), msg = document.getElementById('lmsg');
    msg.textContent = 'Preparing graphics...';
    await Promise.all([
      AB.gfx.load((f) => { bar.style.width = Math.round(70 + f * 22) + '%'; }),
      AB.gfx.loadTitleFont(), AB.gfx.loadMenuFont(),
      AB.gfx.preloadImages(['title', 'mainmenu-clean', 'glue0', 'iplogo', 'hslogo']),
    ]);
    // while the menus are up, fetch the loading pictures and the end-of-round screens in the background
    AB.gfx.prefetch(['glue1', 'glue2', 'glue3', 'glue4', 'glue5', 'glue6', 'results', 'draw', 'winz']);
    bar.style.width = '96%';
    // A saved HD preference still loads its assets on demand, with visible progress.
    if (AB.settings.hdMode && AB.hd) {
      msg.textContent = 'Loading HD graphics...';
      try {
        await AB.hd.set(true, p => {
          bar.style.width = Math.round(p.fraction * 100) + '%';
          msg.textContent = 'Loading HD graphics... ' + Math.round(p.fraction * 100) + '%';
        }, /^https?:$/.test(location.protocol));
      }
      catch (e) { AB.settings.hdMode = false; AB.saveSettings(); console.warn(e.message); }
    }
    // Direct arena previews skip the round loading screen that normally prepares the terrain.
    if (params.get('test') && params.has('level')) {
      const level = Number(params.get('level'));
      if (Number.isInteger(level) && level >= 0 && level < AB.LEVELS) await AB.tilesets.prepare(level);
    }
    // sounds load on demand (audio/clips); the menus need only a few right away
    AB.audio.configure(AB.settings);
    AB.menuSounds = AB.audio.loadMenuSounds();
    bar.style.width = '100%';
    document.getElementById('loading').style.display = 'none';
    setTimeout(() => { const h = document.getElementById('hint'); if (h) h.classList.add('gone'); }, 12000);
    AB.applyDisplay();
    if (params.get('gfx') === 'orig') AB.gfx.setEnhanced(false);
    const intro = AB.settings.playIntro !== false && !params.has('nointro') && !params.get('test');
    AB.screens.start(params.get('test') ? 'test' : intro ? 'intro' : 'title');
    let last = performance.now(), lastDraw = last, acc = 0;
    const step = 1000 / AB.TPS;
    function advance(now, draw) {
      const gap = Math.max(0, now - last); last = now;
      if (AB.netmatch.roundLive()) {
        AB.netmatch.tickPeak = Math.max(AB.netmatch.tickPeak, gap);
        if (draw) {
          AB.netmatch.frameGap = now - lastDraw;
          AB.netmatch.framePeak = Math.max(AB.netmatch.framePeak, now - lastDraw);
        }
      }
      if (draw) lastDraw = now;
      acc += Math.min(250, gap);
      AB.input.pollPadsForMenu();
      // keep the loop alive even if a screen throws, so one bug can't freeze the game
      try {
        while (acc >= step) { AB.screens.tick(); acc -= step; }
        // Get the inputs on the wire before doing any expensive drawing.
        AB.netmatch.session?.flushPacket();
        if (draw) AB.screens.render(ctx);
      } catch (e) { console.error(e); acc = 0; }
    }
    // Chrome can leave a second between draws even on a healthy connection.
    // A worker wakes the same fixed-step loop while frames are missing. It
    // never reads inputs, advances a second simulation or draws the canvas.
    let clock = null;
    AB.startNetClock = function () {
      if (clock) return;
      function wake() {
        if (!AB.netmatch.roundLive() && !(AB.netmatch.cfg && AB.screens.name() === 'glue')) {
          clock.stop(); clock = null; return;
        }
        const now = performance.now();
        if (now - lastDraw > step * 1.5 && now - last + acc >= step) advance(now, false);
      }
      function timer() {
        const id = setInterval(wake, step);
        clock = { stop: () => clearInterval(id) };
      }
      try {
        if (location.protocol === 'file:') return timer();
        const worker = new Worker('js/netclock.js');
        const handle = clock = { stop: () => worker.terminate() };
        worker.onmessage = () => {
          if (clock !== handle) return;
          worker.postMessage(0);
          wake();
        };
        worker.onerror = () => {
          if (clock === handle) { handle.stop(); timer(); }
        };
        worker.postMessage(step);
      } catch (e) { timer(); }
    };
    function frame() {
      advance(performance.now(), true);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F11') { e.preventDefault(); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
  });
  boot().catch(e => { document.getElementById('lmsg').textContent = 'Failed to start: ' + e; console.error(e); });
})(window.AB);
