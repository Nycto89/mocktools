// Run against the isolated Django preview. Observe the browser's real draws.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const baseURL=process.argv[2]||'http://127.0.0.1:8000'
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+\/?$/.test(baseURL))throw Error('Use a loopback preview')

;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
    args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
  try{
    for(const mode of ['native','blocked','shader','upload']){
      const page=await browser.newPage({baseURL,viewport:{width:1440,height:900}})
      page.setDefaultTimeout(5000)
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
      await page.addInitScript(mode=>{
        const context=HTMLCanvasElement.prototype.getContext
        window.attempts=0
        window.draws=0
        window.supported=!!context.call(document.createElement('canvas'),'webgl2')
        HTMLCanvasElement.prototype.getContext=function(kind,...args){
          if(kind!=='webgl2')return context.call(this,kind,...args)
          window.attempts++
          if(mode==='blocked')return null
          const gl=context.call(this,kind,...args)
          if(!gl)return gl
          if(mode==='shader')gl.getProgramParameter=()=>false
          if(mode==='upload')gl.texImage2D=()=>{throw Error('Texture unavailable')}
          const draw=gl.drawArraysInstanced
          gl.drawArraysInstanced=function(...args){window.draws++;return draw.apply(this,args)}
          return gl
        }
      },mode)
      await page.goto('/dashboard/?ocean=binary&motion=live')
      const native=mode==='native'&&await page.evaluate(()=>window.supported)
      const canvas=page.locator('.ocean canvas')
      const engine=()=>canvas.getAttribute('data-renderer')
      const set=(name,value)=>page.locator('[data-option="'+name+'"] [data-value="'+value+'"]').evaluate(b=>b.click())
      assert.equal(await engine(),native?'webgl2':'large',mode)
      if(native)await page.waitForFunction(()=>window.draws>2)
      const pixels=()=>canvas.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>90))
      for(const ocean of ['matrix','travelers','sci-fi','binary']){
        await set('ocean',ocean)
        assert.equal(await engine(),native?'webgl2':'large')
        if(native){
          const count=await page.evaluate(()=>window.draws)
          await page.waitForFunction(n=>window.draws>n,count)
        }else assert.ok(await pixels())
      }
      await set('theme','light')
      await page.setViewportSize({width:960,height:980})
      await set('motion','still')
      await page.waitForTimeout(100)
      if(native){
        const before=await page.evaluate(()=>window.draws)
        await page.waitForTimeout(150)
        assert.equal(await page.evaluate(()=>window.draws),before)
        await canvas.evaluate(c=>{
          if(!c.isConnected)throw Error('Lost canvas')
          const ext=c.getContext('webgl2').getExtension('WEBGL_lose_context')
          if(ext)ext.loseContext()
          else c.dispatchEvent(new Event('webglcontextlost'))
        })
        await page.locator('.ocean canvas[data-renderer="large"]').waitFor({state:'attached'})
      }
      assert.ok(await pixels(),'Fallback must paint even when motion is stopped')
      const attempts=await page.evaluate(()=>window.attempts)
      await set('motion','live')
      const frame=await canvas.evaluate(c=>c.toDataURL())
      await page.waitForTimeout(220)
      assert.ok(await canvas.evaluate((c,v)=>c.toDataURL()!==v,frame),'Animated fallback must move')
      await set('ocean','particles')
      assert.equal(await page.locator('.ocean svg').count(),1)
      await set('motion','off')
      assert.equal(await page.locator('.ocean > *').count(),0)
      await set('ocean','binary')
      await set('motion','live')
      assert.equal(await engine(),'large')
      assert.equal(await page.evaluate(()=>window.attempts),attempts,'Do not retry a failed device')
      assert.deepEqual(errors,[])
      console.log('PASS',mode,'WebGL2 active before loss:',native,'Canvas fallback, styles, theme, motion and resize')
      await page.close()
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
