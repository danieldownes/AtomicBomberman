// Real renderer, all cels/colours/teams, lazy HD and file://; emits reviewable cart QA sheets.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const {environment}=require('./test_hd.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/bad-bomber/qa');fs.mkdirSync(out,{recursive:true});
function frame(A,ani,f,color,s=1){const c=createCanvas(64*s,80*s),x=c.getContext('2d');x.scale(s,s);x.imageSmoothingEnabled=s>1;A.gfx.frame(x,ani,f,32,76,color);return c;}
const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
const save=(name,c)=>fs.writeFileSync(path.join(out,name+'.png'),c.toBuffer('image/png'));
(async()=>{
  const timer=setInterval(()=>{},1000);
  try{
    const {A,c,canvas,storage}=await environment();
    assert.deepEqual(A.render.cartPoint(0,560),A.render.cartPoint(1,0));
    assert.deepEqual(A.render.cartPoint(1,360),A.render.cartPoint(2,560));
    assert.deepEqual(A.render.cartPoint(2,0),A.render.cartPoint(3,360));
    assert.deepEqual(A.render.cartPoint(3,0),A.render.cartPoint(0,0));
    assert.ok(A.render.cartPoint(0,22)[0]-A.render.cartPoint(0,20)[0]>0,'Movement between cell centres must be visibly smooth');
    assert.equal(A.render.cartPoint(3,180)[0],8,'Left carts belong at the canvas edge');
    assert.equal(A.render.cartPoint(1,180)[0],632,'Right carts belong at the canvas edge');
    assert.equal(A.render.cartPoint(2,280)[1],486,'Bottom carts may be partially clipped');
    assert.equal(A.render.cartPoint(0,280)[1],69,'Top rail is lowered by one third of the visible cart height');
    assert.equal(A.BAD_BOMBER.scale,0.62*1.25,'Carts must be 25% larger');
    for(const mode of [0,1,2]){
      const g={badBomberEnabled:()=>mode>0};
      assert.deepEqual(Array.from(A.render.worldPoint(g,A.OX,A.OY)),[20,68],'Bad Bomber must not move or scale the arena origin');
      assert.deepEqual(Array.from(A.render.worldPoint(g,A.OX+A.COLS*A.CW,A.OY+A.ROWS*A.CH)),[620,464],'Bad Bomber must not move or scale the arena boundary');
    }
    // Exercise the actual local setup control, including default selection and persisted changes.
    let music;
    A.audio.music=name=>{music=name;};A.audio.stopMusic=()=>{music=null;};
    A.screens.go('players');const setupMusic=music;assert.equal(setupMusic,'win');
    assert.equal(A.settings.badBomber,2);
    assert.equal(A.settings.netBadBomber,2);
    assert.equal(A.arenaOn(A.settings,A.QIBLA_LEVEL),false);
    A.screens.go('options');const menu=A.screens.current();assert.equal(menu.items()[menu.sel].label,'START THE MATCH!');
    menu.sel=menu.items().findIndex(i=>i.label==='Bad Bomber');
    assert.equal(menu.items()[menu.sel].value,'Super');
    for(const [code,mode] of [['Enter',0],['ArrowRight',1],['ArrowRight',2],['ArrowLeft',1]]){
      menu.key({code});
      const saved=JSON.parse(storage.get('ab_settings'));
      assert.equal(A.settings.badBomber,mode);assert.equal(saved.badBomber,mode);
      assert.equal(saved.netBadBomber,2,'Network setting remains independent');
    }
    A.screens.render(canvas.getContext('2d'));save('local-settings',canvas);
    const results=[];
    for(const mode of ['original','hd','8bit']){
      if(mode==='hd')await A.hd.set(true);if(mode==='original')await A.hd.set(false);
      const ani=mode==='8bit'?'badbomber8':'badbomber',s=mode==='hd'?3:1;
      const teams=createCanvas(512*s,320*s),tx=teams.getContext('2d');
      const colours=createCanvas(640*s,1280*s),cx=colours.getContext('2d');
      for(let f=0;f<16;f++){
        const raw=frame(A,ani,f,-1,s),r=pixels(raw);let visible=0;
        for(let y=0;y<80*s;y++)for(let x=0;x<64*s;x++){
          const i=(y*64*s+x)*4;if(!r[i+3])continue;visible++;
          assert.ok(x>0&&x<64*s-1&&y>0&&y<80*s-1,`${mode} cel ${f} clipped at its boundary`);
          if(y>=65*s)assert.ok(r[i+1]<=Math.max(r[i],r[i+2]),`${mode} cart material has tintable green spill`);
        }
        assert.ok(visible>100*s*s);
        for(let colour=0;colour<10;colour++){
          const rendered=frame(A,ani,f,colour,s),p=pixels(rendered);let changed=0;
          for(let i=0;i<r.length;i+=4){
            if(!r[i+3])continue;
            if(!(r[i+1]>r[i]&&r[i+1]>r[i+2]))assert.deepEqual(Array.from(p.slice(i,i+4)),Array.from(r.slice(i,i+4)),`${mode} cel ${f}: fixed material changed`);
            else if(p[i]!==r[i]||p[i+1]!==r[i+1]||p[i+2]!==r[i+2])changed++;
          }
          if(colour!==4)assert.ok(changed>20*s*s,`${mode} cel ${f}: missing player recolour ${colour}`);
          cx.drawImage(rendered,colour*64*s,f*80*s);
        }
        for(let team=0;team<2;team++){
          const colour=mode==='8bit'?(team?2:0):[3,team?2:0];
          const rendered=frame(A,ani,f,colour,s),p=pixels(rendered);
          if(mode!=='8bit'){
            let blueHead=0,redBody=0;
            const red=team===1?p:pixels(frame(A,ani,f,[3,2],s));
            for(let i=0;i<r.length;i+=4)if(r[i+3]>128&&r[i+1]-Math.max(r[i],r[i+2])>40){
              if(red[i+2]>red[i]+20&&red[i+2]>red[i+1]+20)blueHead++;
              if(red[i]>red[i+2]+20&&red[i]>red[i+1]+20)redBody++;
            }
            assert.ok(blueHead>100*s*s,`${mode} cel ${f}: lost blue player helmet`);
            assert.ok(redBody>10*s*s,`${mode} cel ${f}: body/gloves failed team tint`);
            if(f%4===1){
              const landmarks=mode==='hd'?[[19,27],[21,37],[20,24],[42,36]]:[[18,26],[24,34],[20,24],[40,34]];
              const [gx,gy]=landmarks[Math.floor(f/4)];let glove=0;
              for(let y=(gy-1)*s;y<=(gy+1)*s;y++)for(let x=(gx-1)*s;x<=(gx+1)*s;x++){
                const i=(y*64*s+x)*4;if(r[i+3]>128&&r[i+1]-Math.max(r[i],r[i+2])>40){assert.ok(red[i]>red[i+2],`${mode} cel ${f}: raised glove was mistaken for helmet`);glove++;}
              }
              assert.ok(glove>0,'Glove landmark must cover the actual source material');
            }
          }
          tx.drawImage(rendered,((f%4)+team*4)*64*s,Math.floor(f/4)*80*s);
        }
      }
      save('teams-'+mode,teams);save('all-colours-'+mode,colours);
      results.push({mode,cels:16,playerColours:10,teamCombinations:2});
      // Actual full arenas with carts on all four edges and a mix of live human players.
      const levels=mode==='8bit'?[A.CLASSIC_LEVEL]:Array.from({length:A.LEVELS},(_,i)=>i).filter(i=>i!==A.CLASSIC_LEVEL);
      for(const level of levels){
        await A.tilesets.prepare(level);
        const g=new A.Game({settings:{...A.defaultSettings(),badBomber:2,teamPlay:true,playTime:0,enclosement:0,randomStart:false},
          level,seed:1997,scheme:c.window.AB_DATA.schemes.basic,match:{},players:Array.from({length:10},(_,slot)=>({slot,color:slot,team:slot%2,ai:false}))});
        // Without active carts the complete rendered board must be identical in Off/On/Super.
        g.S.badBomber=0;A.render.draw(canvas.getContext('2d'),g,0);const fullSize=pixels(canvas);
        for(const setting of [1,2]){g.S.badBomber=setting;A.render.draw(canvas.getContext('2d'),g,0);assert.deepEqual(pixels(canvas),fullSize,`${mode} arena ${level}: Bad Bomber changed board size or added a border`);}
        for(let i=0;i<6;i++)g.killPlayer(g.players[i],-1,true);
        for(let t=0;t<61;t++)g.step(new Int32Array(10));g.tick=180;
        for(let i=0;i<6;i++){const cart=g.players[i].cart;assert.ok(cart?.active);cart.edge=i%4;cart.offset=cart.edge%2?(i===1?360:0):(i===2?560:i===4?280:0);cart.throwAt=g.tick-(i%4)*6;}
        const before=JSON.stringify(g.saveState());A.render.draw(canvas.getContext('2d'),g,g.tick);assert.equal(JSON.stringify(g.saveState()),before,'Rendering changed simulation state');
        save('arena-'+mode+'-'+level,canvas);
      }
    }
    const disk=await environment('file:');await disk.A.hd.set(true);
    assert.ok(disk.requests.includes('hd/atlases/badbomber.js'));
    for(let f=0;f<16;f++)assert.notDeepEqual(pixels(frame(disk.A,'badbomber',f,[3,2],3)),pixels(frame(disk.A,'badbomber',f,[5,0],3)),'file:// team recolouring failed');
    // Run the real host controls and round-setting serialization with an inert local transport.
    const netEnv={console,setTimeout,clearTimeout,setInterval:()=>0,clearInterval,performance:{now:()=>0},location:{search:'',protocol:'file:',hostname:''},URLSearchParams,window:c.window};
    Object.assign(c,netEnv);c.window.addEventListener=()=>{};A.input.read=()=>0;
    A.voice={active:()=>false,remoteIds:()=>[]};
    Object.assign(A.audio,{PRESETS:['extended'],VARIETY:['normal'],VARIETY_LABEL:{normal:'Normal'}});
    for(const name of ['net','netplay','netscreens'])vm.runInContext(fs.readFileSync(path.join(root,'web/js',name+'.js'),'utf8'),c,{filename:name+'.js'});
    A.netplay.room={host:true,me:'host',n:1,members:[{id:'host',name:'Host',players:[{name:'Human',color:0,control:'key0'}]}],ais:2,teams:'off',aiLevel:'hard',aiLevels:['hard','hard']};
    let published;
    A.netplay.room.probes=[{open:true,send:m=>{published=m.info.settings;}}];
    A.netplay.room.say=()=>{};
    music=null;A.screens.go('room');assert.equal(music,setupMusic);
    A.screens.current().musicKey();assert.equal(music,null);
    A.screens.go('room');assert.equal(music,null);
    A.screens.current().musicKey();assert.equal(music,setupMusic);
    A.screens.go('netsetup');const host=A.screens.current();host.sel=host.items().findIndex(i=>i.label==='Bad Bomber (humans)');assert.ok(host.sel>=0);
    assert.equal(music,setupMusic);assert.equal(host.items()[host.sel].value,'Super');
    assert.equal(published.badBomber,2);assert.equal(A.netplay.makeRound(1).sim.badBomber,2);
    for(const mode of [0,1,2]){
      host.key({code:mode===0?'Enter':'ArrowRight'});
      assert.equal(published.badBomber,mode);assert.equal(A.netplay.makeRound(1).sim.badBomber,mode);
      const saved=JSON.parse(storage.get('ab_settings'));
      assert.equal(saved.netBadBomber,mode);assert.equal(saved.badBomber,1,'Local setting remains independent');
    }
    A.screens.render(canvas.getContext('2d'));save('network-settings',canvas);
    const arenas=2*(A.LEVELS-1)+1;
    fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({modes:results,arenas,fullSizeArena:true,cornerContinuity:true,smoothMovement:true,fileRecolour:true,localToggle:true,networkHostToggle:true},null,2));
    console.log('PASS: all 3 modes, 16 cels x 10 colours x 2 teams, fixed chassis, frame padding, '+arenas+' full-size arena renders, enlarged carts, file:// remaps and local/network controls.');
  }finally{clearInterval(timer);}
})().catch(e=>{console.error(e);process.exitCode=1;});
