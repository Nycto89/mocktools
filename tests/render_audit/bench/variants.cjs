// Temporary transforms for synthetic fixtures only. Keep app settings unchanged.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {join,dirname}=require('node:path')
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r','')
const detail=require('./fixtures.cjs').detail.baseline
const native=detail.slice(detail.indexOf('function makeLabDots('),detail.indexOf('const data=',detail.indexOf('function makeLabDots(')))
const sub=(s,a,b)=>{assert(s.includes(a),'Missing '+a);return s.replace(a,()=>b)}
function batch(js){
 js=sub(js,'makeLabDots(dots,lightsStart,tones)','makeLabDots(dots,dots.length,tones)')
 return sub(js,'if(landGL&&drawFast)drawFast(map,width,height,cx,cy,radius,s1,c1,s2,c2);else projectDots(0,lightsStart);',`if(landGL&&drawFast){
      drawFast(map,width,height,cx,cy,radius,s1,c1,s2,c2);
      return;
    }
    projectDots(0,lightsStart);`)
}
function direct(js){
 js=sub(js,"const map=atlas.getContext('2d');","let map=atlas.getContext('2d');")
 js=sub(js,'    map.clearRect(0,0,width,height);','    if(map!==ctx)map.clearRect(0,0,width,height);')
 return sub(js,'function surface(spinning){',`function surface(spinning){
    // While turning the surface is unique. Rebuild the still cache on the first hold.
    if(landGL&&!wire&&(spinning||drag||cameraShift(mapLon,mapLat)>0)){
      const cache=map;
      map=ctx;
      try{paintMap();}finally{map=cache;mapWire=undefined;nextLand=null;}
      return;
    }`)
}
function crop(js,three){
 js=sub(js,'const w=map.canvas.width,h=map.canvas.height;',`const sx=map.canvas.width/width,sy=map.canvas.height/height;
    const ox=Math.floor((cx-radius)*sx)-2,oy=Math.floor((cy-radius)*sy)-2;
    const w=Math.ceil(2*radius*sx)+5,h=Math.ceil(2*radius*sy)+5;`)
 if(three){
   js=sub(js,'uniforms.scale.value.set(w/width,h/height);','uniforms.scale.value.set(sx,sy);')
   js=sub(js,'uniforms.view.value.set(cx,cy,radius);','uniforms.view.value.set(cx-ox/sx,cy-oy/sy,radius);')
 }else{
   js=sub(js,'gl.uniform2f(scale,w/width,h/height);','gl.uniform2f(scale,sx,sy);')
   js=sub(js,'gl.uniform3f(view,cx,cy,radius);','gl.uniform3f(view,cx-ox/sx,cy-oy/sy,radius);')
 }
 return sub(js,'map.drawImage(canvas,0,0,width,height);','map.drawImage(canvas,ox/sx,oy/sy,w/sx,h/sy);')
}

function rewrite({baseline,candidate},file,mode){
 if(['loginTrial','waveTrial'].includes(mode))return candidate
 if(file.endsWith('tweaks.js')){
   if(mode==='wavefast')return candidate
   if(mode==='waveHalfSpeed')return sub(candidate,'elapsed+=seconds;','elapsed+=seconds*.5;')
 }
 if(!file.endsWith('soctools.js'))return baseline
 let js=baseline
 if(mode==='full')return sub(js,'((wire||drag||paused)&&shift>0)','shift>0')
 if(mode==='halfSpeed')return sub(rewrite({baseline,candidate},file,'optimized'),'spin=1.5','spin=.75')
 if(mode==='wirefix'||mode==='wire'){
   return sub(mode==='wirefix'?candidate:baseline,'let wire=false,paused=false;','let wire=true,paused=false;')
 }
 if(!['native','batch','direct','crop','optimized','cachedgpu','cachedall','three','threeFast'].includes(mode))return js
 const factory=mode.startsWith('three')?read(__dirname+'/three.txt'):native
 js='let landGL=false,refill,applyLand=()=>{},landIndex=0,printStats=()=>{};\n'+factory+'\n'+js
 js=sub(js,'const batches=tones.map','let drawFast; if(!landPattern){drawFast=makeLabDots(dots,lightsStart,tones);landGL=true;}const batches=tones.map')
 js=sub(js,'if(!texture)projectDots(0,lightsStart);','if(!texture){if(landGL&&drawFast)drawFast(map,width,height,cx,cy,radius,s1,c1,s2,c2);else projectDots(0,lightsStart);}')
 if(!mode.startsWith('cached'))js=sub(js,'((wire||drag||paused)&&shift>0)','shift>0')
 if(['batch','direct','crop','optimized','cachedall','threeFast'].includes(mode))js=batch(js)
 if(['direct','optimized','threeFast'].includes(mode))js=direct(js)
 if(['crop','optimized','threeFast'].includes(mode))js=crop(js,mode==='threeFast')
 return js
}

function moduleFile(uri){
 assert(/^\/lab-three\/three\.(module|core)\.js$/.test(uri))
 const dir=process.env.THREE_BUILD||dirname(require.resolve('three'))
 return join(dir,uri.split('/').pop())
}
module.exports={rewrite,moduleFile}
