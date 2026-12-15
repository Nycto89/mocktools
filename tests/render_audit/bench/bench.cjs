// Measure browser-submitted frames. No GPU synchronization or desktop capture.
const {chromium}=require('playwright'), assert=require('node:assert/strict')
const fixtures=require('./fixtures.cjs')
const variant=require('./variants.cjs')
const isolate=require('./isolate.cjs')
const [url,action,widthText,...modes]=process.argv.slice(2)
assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(url),'Use the loopback URL printed by tests/profile_render.py without a trailing slash')
assert(['live','layers','pixels'].includes(action),'Expected live, layers or pixels')
const width=+widthText,height=width===960?980:width===1440?900:1271
assert([960,1440,1920,2560,3440].includes(width),'Expected width 960, 1440, 1920, 2560 or 3440')
const real=action==='live'
const supported=[
 'app','loginTrial','full','native','batch','direct','crop','optimized','halfSpeed','cachedgpu','cachedall','wire','wirefix',
 'wave','waveTrial','wavefast','waveHalfSpeed','detail','detail50','candidate','candidate50','detailwave','detailwave50',
 'candidatewave','candidatewave50','three','threeFast'
]
if(action==='layers')supported.push(
 'noField','noLights','noMarkers','noTraffic','noGrid','noBorders','slow','stillMap','noOverlay',
 'waveNoTrails','waveNoTextChange','waveNoCrests','waveSlow','waveStillPositions'
)
const list=modes.length?modes:['app','loginTrial','wave','waveTrial']
for(const mode of list)assert(supported.includes(mode),'Unsupported '+action+' mode '+mode)
if(list.some(mode=>mode.startsWith('three')))variant.moduleFile('/lab-three/three.module.js')
const capture=action==='pixels'?require('./capture.cjs'):null
const average=a=>a.reduce((s,n)=>s+n,0)/a.length
const p=(a,q=.95)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*q)-1]
const r=n=>Number(n.toFixed(2))
async function pageFor(browser,mode){
 const detail=/^(detail|candidate)/.test(mode)
 const waves=mode.includes('wave'),errs=[]
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:"block"})
 page.on('pageerror',err=>{errs.push(err.message);console.error(err.message)})
 page.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,240))})
 const scripts=new Map()
 if(!detail)for(const [path,file] of fixtures.app){
   const base=action==='layers'?isolate.baseline(mode):mode
   const body=variant.rewrite(file,path,base)
   scripts.set(path,action==='layers'?isolate.variant(body,path,mode):body)
 }
 await page.route('**/*',async route=>{
   const uri=new URL(route.request().url()),path=uri.pathname
   if(uri.origin!==url)return route.abort()
   if(path==='/lab.html'){
     const html=mode.startsWith('candidate')?fixtures.detail.candidate:fixtures.detail.baseline
     const body=html.replace('routeRandom=Math.random','routeRandom=window.auditRandom')
     return route.fulfill({body,contentType:'text/html; charset=utf-8'})
   }
   if(scripts.has(path))return route.fulfill({body:scripts.get(path),contentType:'text/javascript; charset=utf-8'})
   if(mode.startsWith('three')&&path.startsWith('/lab-three/')){
     return route.fulfill({path:variant.moduleFile(path),contentType:'text/javascript'})
   }
   return route.continue()
 })
 await page.addInitScript(({real,detail})=>{
   let seed=318
   window.auditRandom=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
   const native=window.requestAnimationFrame.bind(window)
   window.vsync=native
   window.work=[]
   if(!real){
     const pending=new Map()
     let id=0
     window.requestAnimationFrame=f=>{pending.set(++id,f);return id}
     window.cancelAnimationFrame=n=>pending.delete(n)
     window.advance=i=>{for(const [n,f] of [...pending])if(pending.delete(n))f(i*1000/30)}
   }else if(detail){
     // Observe submits for the standalone page. Stop timing at the next microtask.
     for(const [proto,key,kind] of [[CanvasRenderingContext2D.prototype,'clearRect','login'],[WebGL2RenderingContext.prototype,'clear','waves']]){
       const call=proto[key]
       proto[key]=function(...args){
         if(this.canvas.isConnected&&(this.canvas.id==='network-globe'||this.canvas.dataset.renderer)){
           const now=performance.now();queueMicrotask(()=>window.work.push([now,performance.now()-now,kind]))
         }
         return call.apply(this,args)
       }
     }
   }
 },{real,detail})
 await page.goto(url+(detail?'/lab.html':'/compare-'+(waves?'tools':'login')+'/?theme=dark&ocean=binary&motion=live&renderer=original'))
 await page.evaluate(()=>document.fonts.ready)
 if(detail&&waves)await page.evaluate(()=>document.getElementById('sea').click())
 if(detail&&mode.endsWith('50'))await page.evaluate(()=>document.querySelector('[data-level="2"]').click())
 await page.waitForTimeout(170)
 const meta=await page.evaluate(waves=>{
   const c=document.querySelector(waves?'.ocean canvas':'#network-globe')
   const b=c.getBoundingClientRect()
   if(window.atlasRenderTrial)window.atlasRenderTrial.sample=(_,cost)=>window.work.push([performance.now()-cost,cost])
   return {area:[c.width,c.height],left:b.x,top:b.y,engine:c.dataset.renderer||'field',fallback:document.getElementById('fallback')?.hidden===false}
 },waves)
 if(mode.startsWith('three')){
   if(!real)await page.evaluate(()=>window.advance(0))
   meta.lib=await page.evaluate(()=>[window.libVersion,window.libCalls,window.labCount])
   const {land,lights}=require('../field.json')
   assert.deepEqual(meta.lib,['187',1,mode==='threeFast'?land+lights:land])
 }
 assert.deepEqual(errs,[])
 return {page,meta,errs}
}
async function live(page){
 await page.waitForTimeout(900)
 const rows=await page.evaluate(async()=>{
   window.work=[]
   const start=performance.now()
   const beats=[]
   await new Promise(done=>{function tick(t){beats.push(t);if(performance.now()-start>=4000)done();else window.vsync(tick)}window.vsync(tick)})
   return {dt:(performance.now()-start)/1000,work:window.work,beats}
 })
 const costs=rows.work.map(w=>w[1])
 assert.ok(costs.length>5)
 const gaps=a=>a.slice(1).map((x,i)=>x-a[i])
 const intervals=gaps(rows.work.map(w=>w[0]))
 return {draws:r(costs.length/rows.dt),mean:r(average(costs)),p95:r(p(costs)),p95gap:r(p(intervals)),maxgap:r(Math.max(...intervals)),long:intervals.filter(t=>t>50).length,raf:r(rows.beats.length/rows.dt)}
}
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
 try{
 const probe=await browser.newPage()
 console.error('GL',await probe.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl2');if(!g)return 'unavailable';const ext=g.getExtension('WEBGL_debug_renderer_info');return ext?(/swiftshader|software|llvmpipe/i.test(g.getParameter(ext.UNMASKED_RENDERER_WEBGL))?'software':'no software flag'):'undisclosed'}))
 await probe.close()
 for(const mode of list){
   const {page,meta,errs}=await pageFor(browser,mode)
   const stats=real?await live(page):action==='layers'?await isolate.diff(page,mode):await capture(page,meta,mode,width,height)
   assert.deepEqual(errs,[])
   const line=JSON.stringify({mode,...meta,...stats})
   console.log(line)
   await page.close()
 }
 }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
