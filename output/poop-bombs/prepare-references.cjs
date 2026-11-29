// Export the bombs currently displayed by the real renderer as image-generation references.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createCanvas}=require('@napi-rs/canvas');
const {environment}=require('../../tools/test_hd.cjs');
(async()=>{
  const timer=setInterval(()=>{},1000);
  try{
    const {A}=await environment();
    for(const mode of ['default','hd','8bit']){
      await A.hd.set(mode==='hd');
      const ref=createCanvas(512,512),ctx=ref.getContext('2d');
      ctx.imageSmoothingEnabled=mode==='hd';ctx.scale(8,8);
      if(mode==='hd')A.gfx.frame(ctx,'bombs',0,32,56,-1);
      else A.gfx.draw(ctx,mode==='8bit'?'nes bomb':'bomb regular green',0,32,56,-1,false);
      fs.writeFileSync(path.join(__dirname,mode+'-bomb-reference.png'),ref.toBuffer('image/png'));
    }
    console.log('Saved current default, HD and 8-bit bomb references.');
  }finally{clearInterval(timer);}
})().catch(e=>{console.error(e);process.exitCode=1;});
