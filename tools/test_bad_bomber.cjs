// Deterministic mechanic tests using the real simulation, no browser/packages required.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function load(feature = true) {
  const c = { window: {}, structuredClone, console }; vm.createContext(c);
  for (const f of ['data/gamedata.js','js/core.js','js/game.js', ...(feature ? ['js/badbomber.js'] : [])])
    vm.runInContext(fs.readFileSync(path.join(root,'web',f),'utf8'),c,{filename:f});
  return c.window;
}
const W = load(), A = W.AB, I = A.IN;
function game({ mode = 2, ai = false, team = false, feature = A } = {}) {
  const g = new feature.Game({ settings: { ...feature.defaultSettings(), randomStart:false, badBomber:mode, playTime:0, enclosement:0, teamPlay:team, idleAnims:false },
    scheme: W.AB_DATA.schemes.basic, level:0, seed:1997, match:{},
    players: [0,1,2].map(slot => ({slot,color:slot,team:slot ? 1 : 0,ai:ai && slot===0})) });
  g.tiles.fill(0); g.hidden.fill(-1); g.items.fill(-1); g.extras.fill(null);
  g.players.forEach((p,i)=>{ p.x=A.cellCenterX([2,10,12][i]); p.y=A.cellCenterY([1,7,9][i]); });
  return g;
}
function ticks(g,n,bits=0) { for(let i=0;i<n;i++)g.step([bits,0,0]); }
function activate(g) { g.killPlayer(g.players[0],-1,true); ticks(g,60); assert.ok(g.players[0].cart?.active); return g.players[0]; }
function at(g,p,x,y) { p.x=A.cellCenterX(x);p.y=A.cellCenterY(y);g.tiles[y*A.COLS+x]=0; }
function ground(g,b,x,y) { Object.assign(b,{cx:x,cy:y,x:A.cellCenterX(x),y:A.cellCenterY(y),motion:0,fly:null});g.bombAt[y*A.COLS+x]=b.i;return b; }
function cartBomb(g,p,x=6,y=5) { g.throwCartBomb(p);return ground(g,g.bombs.find(b=>b.id===p.cart.shot),x,y); }
function burn(g,p,owner,epoch=0) { const x=A.cellX(p.x),y=A.cellY(p.y);g.setFlame(x,y,'center',owner,owner,false);if(epoch)g.cartFlames[y*A.COLS+x]=epoch; }
let passed=0;
function test(name,fn) { fn();passed++;console.log('PASS:',name); }

test('Off preserves existing state/checksum exactly for identical inputs',()=>{
  const original=load(false).AB, a=game({mode:0,feature:original}), b=game({mode:0});
  for(let t=0;t<500;t++){const bits=[(t%70<40?I.RIGHT:0)|(t%57===0?I.BOMB:0),0,0];a.step(bits);b.step(bits);assert.equal(JSON.stringify(a.saveState()),JSON.stringify(b.saveState()));assert.equal(a.checksum(),b.checksum());}
});
test('Only humans get carts; campaigns and menu demos are excluded',()=>{
  const ai=game({ai:true});ai.killPlayer(ai.players[0],-1,true);assert.ok(!ai.players[0].cart);
  for(const what of ['camp','demo']){const g=game();if(what==='camp')g.camp={};else g.cfg.match.demo=true;g.killPlayer(g.players[0],-1,true);assert.ok(!g.players[0].cart);}
});
test('Fixed activation delay and held bomb cannot auto-throw',()=>{
  const g=game();g.killPlayer(g.players[0],-1,true);ticks(g,59,I.BOMB);assert.equal(g.players[0].cart.active,false);
  ticks(g,1,I.BOMB);assert.equal(g.players[0].cart.active,true);ticks(g,8,I.BOMB);assert.equal(g.bombs.filter(b=>b&&!b.dead).length,0);
  ticks(g,1);ticks(g,1,I.BOMB);ticks(g,5,I.BOMB);assert.equal(g.bombs.length,0);ticks(g,1,I.BOMB);assert.equal(g.bombs.length,1);
});
test('Every edge faces/throws inward and corners connect with tangent controls',()=>{
  const g=game(),p=activate(g),c=p.cart;
  for(const [edge,offset,expected] of [[0,80,[1,-1,2]],[1,72,[15,1,3]],[2,80,[1,11,0]],[3,72,[-1,1,1]]]){c.edge=edge;c.offset=offset;assert.deepEqual(Array.from(g.cartOrigin(p)),expected);}
  const corners=[[0,0,I.DOWN,3,4],[0,560,I.DOWN,1,4],[2,0,I.UP,3,356],[2,560,I.UP,1,356],[1,0,I.LEFT,0,556],[3,0,I.RIGHT,0,4],[1,360,I.LEFT,2,556],[3,360,I.RIGHT,2,4]];
  for(const [edge,off,bits,next,position] of corners){c.edge=edge;c.offset=off;ticks(g,1,bits);assert.equal(c.edge,next);assert.equal(c.offset,position);}
});

test('Carts move twice as fast along all four sides',()=>{
  const g=game(),p=activate(g);
  for(const [edge,bits] of [[0,I.RIGHT],[1,I.DOWN],[2,I.LEFT],[3,I.UP]]){
    Object.assign(p.cart,{edge,offset:200});ticks(g,10,bits);
    assert.equal(p.cart.edge,edge);assert.equal(p.cart.offset,edge<2?240:160);
  }
});

test('New carts line up with their death cell on each side',()=>{
  const g=game(),p=g.players[0];
  for(const [x,y,edge] of [[5,0,0],[14,4,1],[8,10,2],[0,6,3]]){
    at(g,p,x,y);g.makeCart(p);assert.equal(p.cart.edge,edge);
    const [cx,cy]=g.cartOrigin(p);assert.equal(edge%2?cy:cx,edge%2?y:x);
  }
});

test('Every throw follows the closest row/column to the visible sprite centre',()=>{
  const g=game(),p=activate(g);
  for(let edge=0;edge<4;edge++)for(let offset=0;offset<=(edge%2?360:560);offset++){
    Object.assign(p.cart,{edge,offset});
    const horizontal=edge%2===0, [px,py]=A.cartCenter(edge,offset), coordinate=horizontal?px:py;
    const centres=Array.from({length:horizontal?A.COLS:A.ROWS},(_,i)=>horizontal?A.cellCenterX(i):A.cellCenterY(i));
    const [cx,cy]=g.cartOrigin(p), lane=horizontal?cx:cy;
    assert.ok(Math.abs(centres[lane]-coordinate)<=Math.min(...centres.map(v=>Math.abs(v-coordinate)))+1e-9,`edge ${edge} offset ${offset}: wrong lane`);
    g.throwCartBomb(p);const b=g.bombs.find(b=>b.id===p.cart.shot);
    // punchBomb advances the bomb into its flight immediately; its transverse lane stays fixed.
    assert.equal(horizontal?b.cx:b.cy,lane);b.dead=true;p.cart.shot=0;
  }
});
test('One ordinary radius-two cart bomb; it lands, explodes and releases the allowance',()=>{
  const g=game(),p=activate(g);p.pw.fill(9);p.dis.fill(true);
  ticks(g,1,I.BOMB);ticks(g,6,I.BOMB);const b=g.bombs[0];assert.equal(b.range,2);assert.equal(b.kind,0);assert.equal(b.dud,false);assert.equal(b.gold,false);
  ticks(g,50,I.BOMB);assert.equal(g.bombs.filter(x=>x&&!x.dead).length,1);assert.equal(b.motion,0);assert.equal(b.cy,2);
  ticks(g,1);ticks(g,1,I.BOMB);ticks(g,6);assert.equal(g.bombs.filter(x=>x&&!x.dead).length,1);
  g.explode(b);ticks(g,20);ticks(g,1,I.BOMB);ticks(g,6);assert.equal(g.bombs.filter(x=>x&&!x.dead).length,1);assert.notEqual(g.bombs.find(x=>!x.dead).id,b.id);
});
test('Blocked landing paths terminate; reusable bomb array slots cannot lock a cart',()=>{
  const g=game(),p=activate(g);g.tiles.fill(1);g.throwCartBomb(p);const b=g.bombs[0];for(let n=0;n<190;n++)g.updateBombs();assert.equal(b.dead,true);
  g.tiles.fill(0);g.dropBomb(g.players[1],4,4,false);ticks(g,1);assert.equal(p.cart.shot,0);
});
test('Super returns a human at the victim, resets powers and gives flame immunity',()=>{
  const g=game(),p=activate(g),victim=g.players[1];at(g,victim,6,5);p.pw.fill(7);p.dis.fill(true);
  const b=cartBomb(g,p);g.explode(b);g.checkDeaths();g.checkRoundEnd();
  assert.equal(p.alive,true);assert.equal(p.cart,null);assert.equal(p.returnShield,120);assert.equal(p.pw[A.PW.BOMB],1);assert.equal(p.pw[A.PW.FLAME],1);assert.equal(p.pw[A.PW.GRAB],0);assert.ok(p.dis.every(v=>!v));assert.equal(p.kills,1);assert.equal(A.cellX(p.x),6);assert.equal(A.cellY(p.y),5);
  assert.equal(g.flameAtPlayer(p),false);g.flameT[A.cellY(p.y)*A.COLS+A.cellX(p.x)]=1000;ticks(g,119);assert.equal(p.alive,true);ticks(g,1);assert.equal(p.alive,false);
});
test('Cart immunity never protects against closing-wall crushing',()=>{
  const g=game(),p=activate(g);at(g,g.players[1],6,5);g.explode(cartBomb(g,p));g.checkDeaths();g.checkRoundEnd();assert.ok(p.returnShield);
  g.enc={done:true};g.slam(A.cellX(p.x),A.cellY(p.y));assert.equal(p.alive,false);assert.ok(!p.cart);
});
test('On mode and friendly kills cannot earn Super re-entry',()=>{
  for(const opts of [{mode:1},{mode:2,team:true}]){const g=game(opts);if(opts.team)g.players[2].team=0;const p=activate(g),v=g.players[1];if(opts.team)v.team=p.team;at(g,v,6,5);g.explode(cartBomb(g,p));g.checkDeaths();g.checkRoundEnd();assert.equal(p.alive,false);}
});
test('Old arena bombs and chain-triggered ordinary bombs never earn a return',()=>{
  {const g=game(),p=g.players[0];at(g,g.players[1],6,5);const old=g.dropBomb(p,6,5,false);activate(g);g.explode(old);g.checkDeaths();g.checkRoundEnd();assert.equal(p.alive,false);}
  {const g=game(),p=activate(g);at(g,g.players[1],6,5);g.dropBomb(p,5,5,false);g.explode(cartBomb(g,p,4,5));g.checkDeaths();g.checkRoundEnd();assert.equal(p.alive,false);}
});
test('Residual cart flame provenance survives bomb slot reuse and cannot revive a later cart',()=>{
  const g=game(),p=activate(g);const b=cartBomb(g,p);g.explode(b);g.dropBomb(g.players[2],13,9,false);at(g,g.players[1],6,5);g.checkDeaths();g.checkRoundEnd();assert.equal(p.alive,true);
  Object.assign(g.players[1],{alive:true,dead:false,cart:null,dieAnim:0});at(g,g.players[1],12,2);
  at(g,p,2,1);g.killPlayer(p,-1,true);ticks(g,60);assert.equal(p.cart.epoch,2);at(g,g.players[2],6,5);burn(g,g.players[2],p.slot,1);g.checkDeaths();g.checkRoundEnd();assert.equal(p.alive,false);
});
test('Simultaneous victims award one revival before last-survivor resolution',()=>{
  const g=game(),p=activate(g);at(g,g.players[1],6,5);at(g,g.players[2],7,5);g.explode(cartBomb(g,p));g.checkDeaths();g.checkRoundEnd();assert.equal(p.alive,true);assert.equal(p.kills,2);assert.equal(g.state,'ending');assert.ok(g.players.every(x=>!x.cart));
});
test('Forfeit, disconnect-to-AI, sudden death and forced draws withdraw carts',()=>{
  {const g=game(),p=activate(g);ticks(g,1,I.FORFEIT);assert.equal(p.cart,null);assert.equal(p.cartDisabled,true);}
  {const g=game(),p=activate(g);p.isAI=true;ticks(g,1);assert.equal(p.cart,null);assert.equal(p.cartDisabled,true);}
  {const g=game(),p=activate(g);g.enc={done:true};ticks(g,1);assert.equal(p.cart,null);}
  {const g=game(),p=activate(g);g.forceDraw();assert.equal(p.cart,null);}
});
test('Human carts prevent premature AI finale; carts never count as surviving teams',()=>{
  const g=game(),p=activate(g);g.S.aiFinale=true;g.players.slice(1).forEach(v=>v.isAI=true);g.updateAIFinale();assert.equal(g.finaleT,undefined);g.withdrawCart(p);g.updateAIFinale();assert.ok(g.finaleT>0);
  const t=game({team:true});t.players[1].team=t.players[2].team=1;t.killPlayer(t.players[0],-1,true);t.checkRoundEnd();assert.equal(t.state,'ending');assert.ok(t.players.every(v=>!v.cart));
});
test('Cart state and airborne throws replay exactly after save/restore; checksum sees cart-only changes',()=>{
  const g=game(),p=activate(g);ticks(g,1,I.BOMB);ticks(g,6);const saved=g.saveState();const checksum=g.checksum();p.cart.offset+=2;assert.notEqual(g.checksum(),checksum);g.loadState(saved);
  const run=()=>{for(let n=0;n<160;n++)g.step([n%30<15?I.RIGHT:I.LEFT,0,0]);return JSON.stringify(g.saveState());};const result=run();g.loadState(saved);assert.equal(run(),result);
});
console.log(`All ${passed} Bad Bomber mechanic checks passed.`);
