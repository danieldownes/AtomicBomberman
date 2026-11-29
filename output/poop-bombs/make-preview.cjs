// Presentation only: place unmodified generated PNGs beside their current in-game references.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const sharp=require('sharp');
(async()=>{
  const modes=[['default','Default','v1'],['hd','HD','v1'],['8bit','8-bit','v2']];
  const canvas=createCanvas(1152,650),x=canvas.getContext('2d');
  x.fillStyle='#151c27';x.fillRect(0,0,1152,650);
  const checks=[];
  for(let i=0;i<modes.length;i++){
    const [mode,label,v]=modes[i],left=i*384;
    for(let y=40;y<610;y+=16)for(let z=left;z<left+384;z+=16){x.fillStyle=((z-left)/16+(y-40)/16)%2?'#303844':'#353f4b';x.fillRect(z,y,16,16);}
    x.fillStyle='#ffffff';x.font='bold 24px sans-serif';x.fillText(label,left+16,29);
    x.fillStyle='#cbd5e1';x.font='16px sans-serif';x.fillText('Current bomb',left+16,65);
    const ref=await loadImage(path.join(__dirname,mode+'-bomb-reference.png'));
    x.imageSmoothingEnabled=mode==='hd';x.drawImage(ref,left+112,70,160,160);
    x.fillStyle='#cbd5e1';x.fillText('Generated poop bomb',left+16,254);
    const file=path.join(__dirname,'poop-bomb-'+mode+'-'+v+'.png');
    const img=await loadImage(file);x.drawImage(img,left,230,384,384);
    const meta=await sharp(file).metadata(),stats=await sharp(file).stats();
    if(!meta.hasAlpha||stats.channels[3].min!==0||stats.channels[3].max!==255)throw Error(mode+': missing transparent alpha');
    checks.push({mode,file:path.basename(file),width:meta.width,height:meta.height,transparentBackground:true});
  }
  x.fillStyle='#e2e8f0';x.font='17px sans-serif';x.fillText('Generated sprite concepts — transparent originals retained; not installed in the game.',16,637);
  fs.writeFileSync(path.join(__dirname,'comparison-preview.png'),canvas.toBuffer('image/png'));
  fs.writeFileSync(path.join(__dirname,'asset-checks.json'),JSON.stringify(checks,null,2)+'\n');
  console.log(JSON.stringify(checks));
})().catch(e=>{console.error(e);process.exitCode=1;});
