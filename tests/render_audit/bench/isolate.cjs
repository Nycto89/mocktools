// Isolation runs. Readbacks are for pixel changes only and are excluded from browser timing.
const assert=require('node:assert/strict')
function sub(s,before,after){assert(s.includes(before),before);return s.replace(before,()=>after)}
function variant(js,file,name) {
  if(file.endsWith('soctools.js')){
    if(name==='noField')return sub(js,'drawFast(map,width,height,cx,cy,radius,s1,c1,s2,c2);','void 0;')
    if(name==='noLights')return sub(js,'projectDots(lightsStart,dots.length);','')
    if(name==='noMarkers')return sub(js,'for(const {coord} of network.sites){\n      const p=position(coord);','for(const {coord} of []){\n      const p=position(coord);')
    if(name==='noTraffic')return sub(js,'for(const route of network.advance(time)){','for(const route of []){')
    if(name==='noGrid')return sub(js,'geo(mesh,','if(false)geo(mesh,')
    if(name==='noBorders')return sub(js,"geo(boundaries,'#d1d1ef26',.55);","")
    if(name==='slow')return sub(js,'spin=1.5','spin=.75')
    if(name==='stillMap')return sub(js,'spin=1.5','spin=0')
    if(name==='noOverlay')return sub(js,'surface(view.spinning);pathways();','surface(view.spinning);')
  }
  if(!file.endsWith('tweaks.js'))return js
  if(name==='waveNoTrails')return sub(js,'j<=layer.rows','j<=0')
  if(name==='waveNoTextChange')return sub(js,'Math.floor(age*3)+j*7','j*7')
  if(name==='waveNoCrests')return sub(js,'put(x,y,ink,ch,alpha);','if(!crest)put(x,y,ink,ch,alpha);')
  if(name==='waveSlow')return sub(js,'elapsed+=seconds;','elapsed+=.5*seconds;')
  if(name==='waveStillPositions')return sub(js,'const position=steady ? 0 : elapsed;','const position=0;')
  return js
}
const baseline=name=>['noField','noLights','noMarkers','noTraffic','noGrid','noBorders','slow','stillMap','noOverlay'].includes(name)?'native':name
async function diff(page,mode){
 return page.evaluate(async mode=>{
  const canvas=document.querySelector(mode.includes('wave')?'.ocean canvas':'#network-globe')
  const w=canvas.width,h=canvas.height
  const ctx=Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d',{alpha:false,willReadFrequently:true})
  const cols=Math.ceil(w/16),flags=new Uint8Array(cols*Math.ceil(h/16))
  let prev,sum=0,tiles=0,delta=0,peak=0,low=Infinity
  for(let i=0;i<=60;i++){
   window.advance(i)
   ctx.fillStyle='#060d1b';ctx.fillRect(0,0,w,h);ctx.drawImage(canvas,0,0)
   const data=ctx.getImageData(0,0,w,h).data
   if(prev){
    let n=0,b=0
    flags.fill(0)
    for(let j=0,k=0;j<h;j++)for(let x=0;x<w;x++,k+=4){
      const v=Math.max(Math.abs(data[k]-prev[k]),Math.abs(data[k+1]-prev[k+1]),Math.abs(data[k+2]-prev[k+2]))
      delta+=v
      if(v>=8){n++;const off=(j>>4)*cols+(x>>4);if(!flags[off]){flags[off]=1;b++}}
    }
    sum+=n;tiles+=b;peak=Math.max(peak,n);low=Math.min(low,n)
   }
   prev=data
  }
  return {changed:Math.round(sum/60),tiles:Math.round(tiles/60),intensity:Math.round(delta/60),peak,low}
 },mode)
}
module.exports={variant,baseline,diff}
