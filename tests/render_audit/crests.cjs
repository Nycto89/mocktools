'use strict'
// Read both shipped samplers and intercept their numeric WebGL input before
// rasterization. Run with Node only. Browser pixel tests remain separate.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const repo = path.resolve(__dirname, '../..')
const read = file => fs.readFileSync(path.join(repo,file),'utf8').replaceAll('\r\n','\n')

function fixture(source, {large = false, steady = false, style = 'binary'} = {}) {
  const start = source.indexOf('    const layers=[', source.indexOf('function characterWaves('))
  const end = source.indexOf('    function crests(bounds)', start)
  assert.ok(start >= 0 && end > start)
  const init = new Function('host', 'window', 'gpu', 'large', 'steady', 'style', `
    "use strict";
    let seaRows;
    const root={}, canvas={style:{}}, sequenceSeed=1842, trial=null, fixedDigits=null;
    const alphabet={length:style==='binary'?2:73}, makeGlyphs=()=>({});
    const getComputedStyle=()=>({getPropertyValue:()=>''});
    ${source.slice(start,end)}
    return {layers,resize,draw(t){elapsed=t;paint()}};
  `)
  const host = {clientWidth:960,clientHeight:304}
  const window = {devicePixelRatio:1}
  const buffer = new Float32Array(65536)
  let at
  const gpu = {
    begin(){at=0}, end(){},
    add(x,y,ch,ink,alpha) {
      buffer[at++]=x;buffer[at++]=y;buffer[at++]=ch;buffer[at++]=ink;buffer[at++]=alpha
    }
  }
  const scene = init(host,window,gpu,large,steady,style)
  const depths = scene.layers.map(l=>l.depth)
  return {
    size(w,h,ratio,depth) {
      host.clientWidth=w; host.clientHeight=h; window.devicePixelRatio=ratio
      scene.layers.forEach((layer,i)=>{layer.depth=depths[i]*depth})
      scene.resize()
    },
    draw(t) {
      scene.draw(t)
      assert.ok(at>0 && at<=buffer.length)
      return [buffer.subarray(0,at), ...scene.layers.map(layer=>layer.crest)]
    }
  }
}

// Use the shipped scalar math as an independent reference for both the
// trial dashboard and the standalone comparison. Exercise the actual files.
const source = read('static/dashboard/tweaks.js')
for (const file of ['tests/render_audit/candidate/static/dashboard/tweaks.js','tests/render_check/detail.html']) {
  const variant = read(file)
  assert.ok(variant.includes('layer.crestBasis'),file+' missing optimized crest calculation')
  let frames=0, samples=0, glyphs=0
  for(const config of [{},{steady:true},{style:'matrix'},{large:true,style:'travelers'}]){
    const original=fixture(source,config), optimized=fixture(variant,config)
    for(const size of [[2560,394,1,1],[960,304,1,1],[3440,394,1,1],[1440,279,1.25,.75],[1920,336,2,.5]]){
      original.size(...size); optimized.size(...size)
      const n=Object.keys(config).length?10:240
      for(let k=0;k<n;k++){
        const t=k/30
        const expected=original.draw(t), actual=optimized.draw(t)
        for(let i=0;i<expected.length;i++){
          const a=expected[i], b=actual[i]
          const bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength)
          assert.ok(bytes(a).equals(bytes(b)),file+' '+size+' time='+t+' '+(i?'crest '+i:'glyph input'))
          if(i) samples+=a.length
          else glyphs+=a.length/5
        }
        frames++
      }
    }
  }
  assert.equal(frames,1350)
  assert.equal(samples,2824200)
  assert.equal(glyphs,1812786)
  console.log('PASS',file,{frames,samples,glyphs})
}
