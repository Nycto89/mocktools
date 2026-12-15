// Run with Node, Playwright and Chrome. Only the static test file is opened.
const {chromium}=require('playwright'), assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const file=pathToFileURL(require('node:path').join(__dirname,'../render_check/detail.html')).href;
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
const problems=[]
try{
const p=await browser.newPage({viewport:{width:2560,height:1271}})
p.on('pageerror',e=>problems.push(e.message))
await p.context().setOffline(true)
await p.addInitScript(()=>{
 const calls=window.calls={}
 const wrap=(proto,method,watch)=>{
 const fn=proto[method]
 proto[method]=function(...a){
 const k=watch(this,...a)
 if(k)calls[k]=(calls[k]||0)+1
 return fn.apply(this,a)
 }}
 const gl=WebGL2RenderingContext.prototype,ctx=CanvasRenderingContext2D.prototype
 wrap(ctx,'getImageData',(t,x,y,w,h)=>w===1440&&h===720?'maskRead':null)
 wrap(ctx,'fillRect',(t,x,y,w,h)=>x>=0&&y>=0&&w<8&&h<8?'smallRects':null)
 wrap(ctx,'drawImage',(t,source)=>source.width>500?'bigCopies':null)
 wrap(ctx,'clearRect',t=>t.canvas.id==='network-globe'?'foreground':null)
 wrap(gl,'drawArraysInstanced',(t,m,f,v,n)=>{
  if(t.canvas.closest('.ocean')){window.wave=t;return 'ocean'}
  window.field=t;window.fieldSize=n;return 'surface'
 })
 for(const k of ['width','height']){
 const d=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,k)
 Object.defineProperty(HTMLCanvasElement.prototype,k,{...d,set(v){
   if(this.closest('.ocean')&&this[k]===v)calls.sameSize=(calls.sameSize||0)+1
   d.set.call(this,v)
 }})}
 window.take=()=>{const r={...calls,instances:window.fieldSize};for(const k of Object.keys(calls))delete calls[k];return r}
})
const wait=ms=>p.waitForTimeout(ms)
const take=async label=>{const data=await p.evaluate(()=>window.take()); console.log(label,JSON.stringify(data));return data}
const expect=(good,label)=>{if(!good)problems.push(label)}
await p.goto(file)
await wait(500)
const startup=await take('startup')
assert.ok(startup.surface,'These GPU counters require WebGL2. The separate detail test covers disabled WebGL2.')
expect(startup.maskRead===1,'redundant land-mask readbacks')
const {land,halfLand,lights}=require('./field.json')
const countText=lights.toLocaleString('en-US')+' lights'
expect(startup.instances===land+lights,'unexpected land or city light count')
expect((await p.locator('#note').textContent()).includes(countText),'light count absent from the globe comparison')
await wait(650)
const turn=await take('turn')
expect(turn.surface>0&&turn.foreground===turn.surface,'map updates do not match visible frames')
expect(!turn.smallRects,'per-light calls in GPU mode')
expect(turn.bigCopies/turn.surface<=1,'multiple large image copies on every turn')
await p.locator('[data-motion]').click()
await wait(120);await take('before pause')
await wait(180);expect(!(await take('paused')).surface,'paused globe kept drawing')
await p.keyboard.press('c')
await wait(80);const small=await take('half land')
expect(small.instances===halfLand+lights,'city lights missing from the half-density batch')
expect((await p.locator('#note').textContent()).includes(countText),'light count changed with density')
await p.locator('[data-motion]').click()
await p.locator('#sea').click()
await wait(220);await take('switch')
await wait(420);const waves=await take('waves')
expect(waves.ocean&&!waves.foreground,'hidden globe still drawing')
await p.locator('#hold').click();await wait(120);await take('hold')
await p.keyboard.press('b');await wait(60)
const reduced=await take('75%')
expect(!reduced.sameSize,'reallocates same-size buffer on depth change')
await wait(150);expect(!(await take('still')).ocean,'paused waves still drawing')
await p.evaluate(()=>window.wave.getExtension('WEBGL_lose_context').loseContext())
await wait(350)
expect(await p.locator('.ocean canvas').getAttribute('data-renderer')==='large','lost ocean context not replaced')
expect(await p.locator('#fallback').isVisible(),'lost ocean context not announced')
await p.locator('#earth').click();await wait(200)
await p.evaluate(()=>window.field.getExtension('WEBGL_lose_context').loseContext())
await wait(250)
expect(await p.locator('#fallback').isVisible(),'lost field context not announced')
await take('context loss')
await wait(230)
const fallback=await take('canvas fallback')
expect(fallback.foreground&&fallback.smallRects,'fallback lost lights')
console.log('Issues:',problems)
assert.equal(problems.length,0)
}finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
