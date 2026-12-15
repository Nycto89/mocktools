// Compare angles and uploaded glyphs at controlled instants while both scenes keep 30 Hz.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 await page.context().setOffline(true)
 await page.addInitScript(()=>{
   const list=new Map();let id=0
   window.requestAnimationFrame=f=>{list.set(++id,f);return id}
   window.cancelAnimationFrame=n=>list.delete(n)
   window.step=n=>{for(const [k,f] of [...list])if(list.delete(k))f(n*1000/30)}
   const gl=WebGL2RenderingContext.prototype,original=gl.uniform4f,old=gl.bufferData
   window.turns=[];window.waves=[]
   gl.uniform4f=function(...args){window.turns.push(Math.atan2(args[1],args[2])*180/Math.PI);return original.apply(this,args)}
   gl.bufferData=function(...args){if(this.canvas.closest('.ocean')&&args[1] instanceof Float32Array)window.waves.push(args[1].slice(0,args[4]));return old.apply(this,args)}
 })
 await page.goto(pathToFileURL(require('node:path').join(__dirname,'../render_check/detail.html')).href)
 await page.waitForTimeout(150)
 const data=await page.evaluate(()=>{
   const test=document.querySelector('#pace')
   if(!test)return null
   const end=()=>window.turns.at(-1),spin=(from,to)=>{for(let i=from;i<=to;i++)window.step(i)}
   window.step(0)
   const a=end()
   window.turns.length=0;spin(1,30);const b=end()
   test.click();spin(31,60);const c=end(),draws=turns.length
   return {full:b-a,half:c-b,draws}
 })
 assert.ok(data,'No controlled way to compare speed with full detail')
 assert.ok(Math.abs(data.full-1.5)<.001&&Math.abs(data.half-.75)<.001&&data.draws===60,JSON.stringify(data))
 console.log('Degrees per second and draws:',data)
 const trial=async slow=>{
   await page.reload();await page.waitForTimeout(110)
   return page.evaluate(slow=>{
    document.querySelector('#sea').click()
    if(slow)document.querySelector('#pace').click()
    window.step(0);waves.length=0
    for(let i=1;i<=30;i++)window.step(i)
    return {n:waves.length,arr:[...waves[slow?29:14]]}
   },slow)
 }
 const f=await trial(false),s=await trial(true)
 assert.equal(f.n,30);assert.equal(s.n,30)
 assert.ok(f.arr.length>100)
 assert.equal(f.arr.length,s.arr.length)
 assert.ok(f.arr.every((n,i)=>Math.abs(n-s.arr[i])<1e-5))
 console.log('Matched wave positions, color, brightness and glyphs:',f.arr.length/5)
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message);process.exitCode=1})
