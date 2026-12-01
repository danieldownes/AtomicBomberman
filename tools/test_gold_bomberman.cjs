// Real local/network match flow and original goldman sparkle rendering.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {environment}=require('./test_hd.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/gold-bomberman/qa');fs.mkdirSync(out,{recursive:true});
(async()=>{
  const timer=setInterval(()=>{},1000);
  try{
    const {A,c,canvas}=await environment(),SC=A.screens;
    Object.assign(A.audio,{stopMusic(){},predecode(){},forceProfile(){},PRESETS:['extended'],VARIETY:['normal'],VARIETY_LABEL:{normal:'Normal'}});
    Object.assign(A.settings,{goldBomberman:true,teamPlay:true,countdown:false,playTime:0,enclosement:0,randomStart:false});
    const party=Array.from({length:4},(_,slot)=>({slot,key:'local:'+slot,color:slot,team:slot%2,ai:slot===2,aiLevel:'hard',control:'key0'}));
    const quiet=(fn)=>{const go=SC.go;SC.go=()=>{};try{return fn();}finally{SC.go=go;}};
    const local=(round,bonus,players=party)=>{A.match={wins:{},kills:{},players,round,bonus};SC.go('game',{level:0});return SC.current().g;};
    // The actual roulette screen records the winning team for the next local match.
    A.match={players:party};SC.go('roulette',{w:{p:party[0],team:0}});
    const wheel=SC.current();wheel.done=true;wheel.result=3;wheel.key({code:'Enter'});
    assert.equal(A.nextBonus.team,0);assert.equal(A.nextBonus.pw,A.PW.KICK);
    const prize=A.nextBonus;
    A.setup=party.map(p=>({...p}));quiet(()=>A.startMatch());assert.equal(A.match.round,1);assert.equal(A.match.bonus.team,0);assert.equal(A.nextBonus,null);
    for(const round of [1,2,5]){
      const g=local(round,prize);
      assert.deepEqual(Array.from(g.players,p=>p.bonus),[A.PW.KICK,-1,A.PW.KICK,-1]);
      for(const p of g.players)assert.equal(p.pw[A.PW.KICK]>0,p.team===0,'All winning teammates, including AI, get the prize every round');
    }
    assert.ok(local(1,null).players.every(p=>p.bonus<0),'A fresh match without a roulette result cannot keep an older prize');
    const base=Array.from(local(1,null).players[0].pw);
    const localAward=(result,team=0)=>{
      SC.go('roulette',{w:{p:party.find(p=>p.team===team),team}});
      const r=SC.current();r.done=true;r.result=result;r.key({code:'Enter'});
      quiet(()=>A.startMatch());SC.go('game',{level:0});return SC.current().g;
    };
    const kickMatch=localAward(3);
    kickMatch.givePower(kickMatch.players[0],A.PW.FLAME,3,true);
    const skateMatch=localAward(4);
    for(const p of skateMatch.players){
      assert.equal(p.pw[A.PW.KICK],base[A.PW.KICK],'A previous match prize must be replaced');
      assert.equal(p.pw[A.PW.FLAME],base[A.PW.FLAME],'Collected items cannot carry into a new match');
      assert.equal(p.pw[A.PW.SKATE],base[A.PW.SKATE]+(p.team===0?1:0));
    }
    for(let match=0;match<3;match++)for(const p of localAward(0).players){
      assert.equal(p.pw[A.PW.BOMB],base[A.PW.BOMB]+(p.team===0?1:0),'Repeated bomb prizes must not accumulate across matches');
      assert.equal(p.pw[A.PW.SKATE],base[A.PW.SKATE]);
    }
    for(const p of localAward(4,1).players)assert.equal(p.pw[A.PW.SKATE],base[A.PW.SKATE]+(p.team===1?1:0),'A new winning team replaces the previous recipients');
    const solo={slot:3,pw:A.PW.SKATE};A.settings.teamPlay=false;
    for(const round of [1,3])assert.deepEqual(Array.from(local(round,solo).players,p=>p.bonus),[-1,-1,-1,A.PW.SKATE]);
    A.settings.goldBomberman=false;assert.ok(local(1,prize).players.every(p=>p.bonus<0));
    Object.assign(A.settings,{goldBomberman:true,teamPlay:true});
    console.log('PASS: roulette -> local match, whole winning team, all rounds, solo prizes, option off and clean next match.');

    // Actual network modules, with only transport/session creation inert.
    c.setInterval=()=>0;c.clearInterval=()=>{};c.performance={now:()=>0};c.URLSearchParams=URLSearchParams;
    c.location={protocol:'file:',search:'',hostname:''};c.window.addEventListener=()=>{};A.input.read=()=>0;A.voice={};
    for(const f of ['net','netplay','netscreens'])vm.runInContext(fs.readFileSync(path.join(root,'web/js',f+'.js'),'utf8'),c,{filename:f+'.js'});
    const NP=A.netplay,NM=A.netmatch;NP.send=()=>{};NP.setState=()=>{};NM.makeSession=()=>null;
    const room=NP.room={host:true,me:'host',n:1,members:[{id:'host',name:'Host',players:[{name:'First',color:0,control:'key0'},{name:'Second',color:1,control:'key1'}]},
      {id:'guest',name:'Guest',players:[{name:'Third',color:2,control:'key0'}]}],ais:1,aiLevel:'hard',aiLevels:['hard'],teams:'pick',teamPick:{'host:0':0,'host:1':1,'guest:0':0,'ai:0':1},say(){}};
    let cfg=NP.makeRound(1);A.match={net:true,players:cfg.players};
    SC.go('roulette',{spin:{slot:0,team:0,r:3,speed:0.6}});
    const networkWheel=SC.current();networkWheel.done=true;networkWheel.result=3;
    quiet(()=>networkWheel.key({code:'Space'}));assert.equal(room.gold.team,0);assert.equal(room.gold.pw,A.PW.KICK);
    // Reorder computers: the team's prize must not depend on the old winner's slot.
    room.members.reverse();let previous;
    for(const round of [1,2,4]){
      cfg=NP.makeRound(round,previous);assert.equal(cfg.bonus.team,0);previous=cfg.players;
      quiet(()=>NM.start(cfg));SC.go('game',{net:cfg});
      const g=SC.current().g;for(const p of g.players)assert.equal(p.bonus,p.team===0?A.PW.KICK:-1);
    }
    // A new client starting on a later round receives the same team bonus in that round config.
    A.match=null;quiet(()=>NM.start(cfg));SC.go('game',{net:cfg});assert.equal(SC.current().g.players.filter(p=>p.bonus>=0).length,2);
    quiet(()=>NM.hostEnd());assert.equal(NP.makeRound(1).bonus,null);
    // Winning team members still get their prize if the representative has left the room.
    room.gold={key:'departed:0',team:1,pw:A.PW.FLAME};cfg=NP.makeRound(1);assert.equal(cfg.bonus.team,1);
    assert.equal(A.goldBonus({slot:2,team:1},cfg.bonus,cfg.sim),A.PW.FLAME);
    quiet(()=>NM.start(cfg));SC.go('game',{net:cfg});
    for(const p of SC.current().g.players)assert.equal(p.pw[A.PW.KICK],base[A.PW.KICK],'Network prizes from the previous match must be removed');
    for(let match=0;match<3;match++){
      const winner=A.match.players.find(p=>p.team===0);
      quiet(()=>NM.hostEnd({slot:winner.slot,team:0,pw:A.PW.BOMB}));
      cfg=NP.makeRound(1);quiet(()=>NM.start(cfg));SC.go('game',{net:cfg});
      for(const p of SC.current().g.players){
        assert.equal(p.pw[A.PW.BOMB],base[A.PW.BOMB]+(p.team===0?1:0),'Network bomb prizes must not stack over consecutive matches');
        assert.equal(p.pw[A.PW.FLAME],base[A.PW.FLAME]);
      }
    }
    // Single-player rewards follow identity through the same slot reorder and all rounds.
    room.teams='off';room.gold={key:'host:0',pw:A.PW.BOMB};cfg=NP.makeRound(1);assert.equal(cfg.players[cfg.bonus.slot].key,'host:0');
    assert.equal(NP.makeRound(2,cfg.players).bonus.pw,A.PW.BOMB);assert.equal(NP.makeRound(1).bonus,null);
    assert.ok(NM.validSpin({slot:0,team:0,r:1,speed:0.6}));assert.ok(!NM.validSpin({slot:0,team:7,r:1,speed:0.6}));
    console.log('PASS: network host award, slot reorder, team/solo persistence, later-round join, departed representative and next-match reset.');

    const checks=[];
    for(const mode of ['default','hd','8bit']){
      await A.hd.set(mode==='hd');const level=mode==='8bit'?A.CLASSIC_LEVEL:0;await A.tilesets.prepare(level);
      A.match={round:2,players:party,bonus:prize,wins:{},kills:{}};SC.go('game',{level});const g=SC.current().g;
      g.tiles.fill(0);g.items.fill(-1);g.extras.fill(null);g.tick=100;
      g.players.forEach((p,i)=>{p.x=A.cellCenterX(2+i*3);p.y=A.cellCenterY(6);});
      let stars=[];const draw=A.gfx.draw;A.gfx.draw=function(ctx,name,...args){if(name==='goldman')stars.push(args);return draw(ctx,name,...args);};
      try{
        const before=JSON.stringify(g.saveState());A.render.draw(canvas.getContext('2d'),g,g.tick);assert.equal(JSON.stringify(g.saveState()),before);
        assert.ok(stars.length>5);for(const args of stars){const x=args[1];assert.ok(g.players.filter(p=>p.bonus>=0).some(p=>Math.abs(p.x-x)<=20),'Glitter appeared on a non-winner');}
        fs.writeFileSync(path.join(out,mode+'.png'),canvas.toBuffer('image/png'));
        const first=canvas.toBuffer('image/png');A.render.draw(canvas.getContext('2d'),g,g.tick);assert.ok(first.equals(canvas.toBuffer('image/png')),'Drawing the same tick must be stable');
        g.tick+=4;A.render.draw(canvas.getContext('2d'),g,g.tick);assert.ok(!first.equals(canvas.toBuffer('image/png')),'Glitter must animate as ticks advance');g.tick-=4;
        stars=[];g.startDelay=1;A.render.draw(canvas.getContext('2d'),g,g.tick);assert.equal(stars.length,0);g.startDelay=0;
        stars=[];g.tick=400;A.render.draw(canvas.getContext('2d'),g,g.tick);assert.equal(stars.length,0,'Default five-second effect must stop, including its particle tail');
        const duration=c.window.AB_DATA.values[1010];c.window.AB_DATA.values[1010]=0;
        try{A.render.draw(canvas.getContext('2d'),g,g.tick);assert.ok(stars.length>0,'Original zero-duration setting means continuous glitter');}finally{c.window.AB_DATA.values[1010]=duration;}
        stars=[];g.players.forEach(p=>{p.bonus=-1;});A.render.draw(canvas.getContext('2d'),g,g.tick);assert.equal(stars.length,0);
        checks.push({mode,originalGoldmanSequence:true,teamRecipients:2,drawStatePure:true,durationSeconds:5});
      }finally{A.gfx.draw=draw;}
    }
    fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(checks,null,2)+'\n');
    console.log('PASS: original goldman glitter in all 3 modes, correct recipients, stable rendering, countdown, five-second timing and zero-duration convention.');
  }finally{clearInterval(timer);}
})().catch(e=>{console.error(e);process.exitCode=1;});
