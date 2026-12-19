// Real simulation + renderer checks for both Poops diseases and logical/display sprite sizing.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const {environment}=require('./test_hd.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/poop-bombs/qa');fs.mkdirSync(out,{recursive:true});
const save=(name,c)=>fs.writeFileSync(path.join(out,name+'.png'),c.toBuffer('image/png'));
function bounds(c){
  const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let l=c.width,t=c.height,r=-1,b=-1;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(p[(y*c.width+x)*4+3]>16){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
  return {x:l,y:t,w:r-l+1,h:b-t+1};
}
function game(A,level=0,ai=false){
  const g=new A.Game({settings:{...A.defaultSettings(),randomStart:false,playTime:0,enclosement:0,idleAnims:false},
    level,seed:1997,scheme:{...A._testScheme},match:{},players:[0,1,2].map(slot=>({slot,color:slot,ai:ai&&slot===0}))});
  g.tiles.fill(0);g.items.fill(-1);g.hidden.fill(-1);g.extras.fill(null);
  g.players.forEach((p,i)=>{p.x=A.cellCenterX(3+i*4);p.y=A.cellCenterY(7);});return g;
}
(async()=>{
  const timer=setInterval(()=>{},1000);
  try{
    const {A,c,canvas,requests}=await environment();A._testScheme=c.window.AB_DATA.schemes.basic;
    for(const ai of [false,true])for(const [seed,disease] of [[5,A.DIS.POOPS],[16,A.DIS.CRACKPOOPS]]){
      const g=game(A,0,ai),p=g.players[0];
      g.rng=new A.Rng(seed);g.collect(p,A.PW.DISEASE);assert.ok(p.dis[disease]);
      g.step([0,0,0]);
      assert.equal(g.bombs.length,1);assert.equal(g.bombs[0].poop,true);
      assert.ok(g.events.some(e=>e.t==='snd'&&e.lo===550));
    }
    for(const disease of [null,A.DIS.CRACK]){
      const g=game(A),p=g.players[0];if(disease!==null){p.dis[disease]=true;p.disT=100;}
      g.step([A.IN.BOMB,0,0]);assert.ok(!g.bombs[0].poop);
    }
    for(const disease of [A.DIS.POOPS,A.DIS.CRACKPOOPS]){
      const g=game(A),p=g.players[0];p.pw[A.PW.BOMB]=2;p.dis[disease]=true;p.disT=2;
      g.step([0,0,0]);assert.equal(g.bombs[0].poop,true);
      p.x=A.cellCenterX(5);g.step([A.IN.BOMB,0,0]);
      assert.equal(p.dis[disease],false);assert.ok(!g.bombs[1].poop);assert.equal(g.bombs[0].poop,true);
    }
    {
      const g=game(A),p=g.players[0],before=g.dropBomb(p,4,3,false);
      p.dis[A.DIS.CRACKPOOPS]=true;p.disT=100;const during=g.dropBomb(p,5,3,false);
      p.dis.fill(false);p.disT=0;const after=g.dropBomb(p,6,3,false);
      assert.ok(!before.poop&&!after.poop&&during.poop);
      const checksum=g.checksum();delete during.poop;assert.notEqual(g.checksum(),checksum);during.poop=true;
      const state=g.saveState();delete during.poop;g.loadState(state);assert.equal(g.bombs[1].poop,true);assert.equal(g.checksum(),checksum);
      g.bombs[1].dead=true;assert.ok(!g.dropBomb(p,7,3,false).poop,'Reused slots cannot keep stale poop art');
    }
    for(const [kind,dud] of [[0,false],[1,false],[2,false],[0,true],[1,true],[2,true]]){
      const normal=game(A),poop=game(A);
      for(const g of [normal,poop]){const p=g.players[0];p.pw[A.PW.TRIGGER]=kind===1?1:0;p.pw[A.PW.JELLY]=kind===2?1:0;p.pw[A.PW.GOLDFLAME]=1;p.dis[A.DIS.DUDS]=dud;}
      poop.players[0].dis[A.DIS.CRACKPOOPS]=true;
      const a=normal.dropBomb(normal.players[0],5,5,false),b=poop.dropBomb(poop.players[0],5,5,false);
      assert.equal(b.poop,true);delete b.poop;assert.equal(JSON.stringify(a),JSON.stringify(b),'Skin changes must not alter bomb rules');b.poop=true;
      const placed=poop.saveState();poop.kickBomb(b,1,poop.players[1]);assert.ok(b.poop);
      poop.punchBomb(b,2);assert.ok(b.poop);
      b.motion=3;b.holder=1;poop.throwBomb(poop.players[1],b);assert.ok(b.poop);
      const state=poop.saveState(),run=()=>{for(let t=0;t<120;t++)poop.updateBombs();return JSON.stringify(poop.saveState());};
      const expected=run();poop.loadState(state);assert.equal(run(),expected);
      normal.explode(a);poop.loadState(placed);poop.explode(poop.bombs[0]);
      assert.deepEqual(Array.from(poop.flameT),Array.from(normal.flameT),'Flame range/damage must stay unchanged');
    }
    console.log('PASS: human and AI POOPS and CRACKPOOPS drops, expiry, pickup/kick/throw, dead-slot reuse, bomb rules, checksum and rollback.');

    const sizeResults=[];
    for(const mode of ['default','hd','8bit']){
      await A.hd.set(mode==='hd');const level=mode==='8bit'?A.CLASSIC_LEVEL:0;
      await A.tilesets.prepare(level);const g=game(A,level),p=g.players[0];
      const normal=g.dropBomb(p,6,5,false);p.dis[A.DIS.POOPS]=true;const b=g.dropBomb(p,7,5,false);p.dis.fill(false);
      const s=canvas.width/A.W,probe=createCanvas(canvas.width,canvas.height),px=probe.getContext('2d'),original=A.gfx.frame;
      let calls=0;
      A.gfx.frame=function(ctx,ani,...args){
        if(ani==='poopbomb'||ani==='poopbomb8'){
          const m=ctx.getTransform();px.setTransform(m.a,m.b,m.c,m.d,m.e,m.f);px.imageSmoothingEnabled=ctx.imageSmoothingEnabled;
          original(px,ani,...args);calls++;
        }
        return original(ctx,ani,...args);
      };
      try{
        for(const kind of [0,1,2])for(let anim=0;anim<54;anim+=3){
          b.kind=kind;b.anim=anim;px.resetTransform();px.clearRect(0,0,probe.width,probe.height);
          const before=JSON.stringify(g.saveState());A.render.draw(canvas.getContext('2d'),g,0);
          assert.equal(JSON.stringify(g.saveState()),before,'Drawing mutated simulation');
          const r=bounds(probe);assert.ok(r.w>10*s&&r.h>10*s,'Skin must be visible');
          assert.ok(r.w<=A.CW*s&&r.h<=A.CH*s,`${mode} kind ${kind} anim ${anim}: sprite exceeds one cell`);
        }
        assert.ok(calls);b.kind=0;b.anim=0;normal.anim=0;
        px.resetTransform();px.clearRect(0,0,probe.width,probe.height);A.render.draw(canvas.getContext('2d'),g,0);
        const r=bounds(probe);sizeResults.push({mode,logicalWidth:r.w/s,logicalHeight:r.h/s,cell:[A.CW,A.CH]});
        save('arena-'+mode,canvas);
        // Held and airborne paths must use the same skin, including another holder.
        const old=calls;b.motion=3;b.holder=1;g.players[1].held=b.i;A.render.draw(canvas.getContext('2d'),g,0);assert.ok(calls>old);
        g.players[1].held=-1;g.throwBomb(g.players[1],b);b.fly.h=25;const flying=calls;A.render.draw(canvas.getContext('2d'),g,0);assert.ok(calls>flying);
      }finally{A.gfx.frame=original;}
    }
    await A.hd.set(true);await A.tilesets.prepare(0);
    assert.equal(A.gfx.frameSize('poopbomb',0).w,40);assert.equal(A.hd.atlas('poopbomb').naturalWidth,120);
    const g=game(A),p=g.players[0];g.dropBomb(p,6,5,false);p.dis[A.DIS.CRACKPOOPS]=true;g.dropBomb(p,7,5,false);p.dis.fill(false);
    // Exercise the real main.js viewport fit with boot deliberately waiting for graphics.
    const oldLoad=A.gfx.load;A.gfx.load=()=>new Promise(()=>{});
    c.window.innerWidth=3840;c.window.innerHeight=2160;c.window.addEventListener=()=>{};
    c.document.getElementById=id=>id==='screen'?canvas:{style:{}};
    c.document.querySelector=()=>({style:{}});c.URLSearchParams=URLSearchParams;c.location.search='';
    try{vm.runInContext(fs.readFileSync(path.join(root,'web/js/main.js'),'utf8'),c);}finally{A.gfx.load=oldLoad;}
    assert.equal(canvas.style.width,'2880px');assert.equal(canvas.style.height,'2160px');
    const viewport=createCanvas(3840,2160),vx=viewport.getContext('2d'),probe=createCanvas(3840,2160),px=probe.getContext('2d');
    vx.fillStyle='#000';vx.fillRect(0,0,3840,2160);vx.translate(480,0);vx.scale(4.5,4.5);
    const original=A.gfx.frame;
    A.gfx.frame=function(ctx,ani,...args){if(ani==='poopbomb'){const m=ctx.getTransform();px.setTransform(m.a,m.b,m.c,m.d,m.e,m.f);original(px,ani,...args);}return original(ctx,ani,...args);};
    try{A.render.draw(vx,g,0);}finally{A.gfx.frame=original;}
    const r=bounds(probe);assert.ok(r.w<=40*4.5&&r.h<=36*4.5,'4K HD bomb exceeds its display cell');
    save('arena-hd-4k',viewport);sizeResults.push({mode:'hd-4k',viewport:[3840,2160],game:[2880,2160],sprite:[r.w,r.h],cell:[180,162]});
    const disk=await environment('file:');await disk.A.hd.set(true);
    assert.equal(disk.A.hd.atlas('poopbomb').naturalWidth,120);
    disk.A.gfx.frame(disk.canvas.getContext('2d'),'poopbomb',0,100,120,-1);
    assert.ok(requests.includes('hd/atlases/poopbomb.png'));
    fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(sizeResults,null,2)+'\n');
    console.log('PASS: Default/HD/8-bit every pulse and bomb kind fit one cell, held/flying skins, file:// loading, and real 4K viewport fit.');
    console.log(JSON.stringify(sizeResults));
  }finally{clearInterval(timer);}
})().catch(e=>{console.error(e);process.exitCode=1;});
