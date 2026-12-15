// Run against python tests/profile_render.py. The comparison uses fictional local fixtures.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const baseURL=process.argv[2] || 'http://127.0.0.1:8765/'
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(baseURL)) throw Error('Use the loopback rendering check')

;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,
    args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
  try {
    const page=await browser.newPage({baseURL,viewport:{width:960,height:900},deviceScaleFactor:1.5})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('request',r=>{
      if(new URL(r.url()).origin!==new URL(baseURL).origin || r.method()!=='GET') errors.push('Unexpected request')
    })
    page.on('response',r=>{if(r.status()>=400) errors.push(r.url())})
    page.setDefaultTimeout(4500)
    // Query strings on the ordinary fixtures cannot turn on the trials.
    await page.goto('/tools/?renderer=webgl&motion=live&ocean=binary')
    assert.ok(await page.locator('.ocean canvas').evaluate(c=>!window.atlasRenderTrial &&
      (c.dataset.renderer==='webgl2' ? !!c.getContext('webgl2') : c.dataset.renderer==='large' && !!c.getContext('2d'))))
    await page.addInitScript(()=>{
      if (location.pathname==='/login/') HTMLCanvasElement.prototype.getContext=()=>null
    })
    await page.goto('/login/?renderer=worker')
    assert.ok(await page.locator('.soc-signin').isVisible())
    assert.equal(await page.evaluate(()=>!!window.atlasRenderTrial),false)
    assert.deepEqual(errors,[])
    await page.goto('/')
    const capabilities=await page.evaluate(()=>({
      worker:!!(window.Worker && HTMLCanvasElement.prototype.transferControlToOffscreen && window.OffscreenCanvas),
      webgl:!!document.createElement('canvas').getContext('webgl2')
    }))
    console.log('Browser features',capabilities)
    const at=s=>page.locator(s)
    assert.equal(await at('#experiments').count(),1,'The rendering comparison is opt-in')
    const run=async()=>{
      await at('#experiments').click()
      await at('#stage').waitFor()
      await at('#stage').waitFor({state:'hidden',timeout:60000})
      assert.equal(await at('#message').textContent(),'')
      assert.equal(await at('iframe').count(),0)
      const rows=await at('tbody tr').allTextContents()
      console.log(await at('#summary').inputValue())
      assert.equal(rows.length,5)
      assert.ok(await at('.table-wrap').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      for (const i of [0,2,4]) assert.doesNotMatch(rows[i],/unavailable/i)
      return rows
    }
    const rows=await run()
    if(capabilities.worker) assert.doesNotMatch(rows[1],/unavailable/i)
    if(capabilities.webgl) assert.doesNotMatch(rows[3],/unavailable/i)
    for (const row of rows) if(!/unavailable/i.test(row)) assert.match(row,/1\.5×/)
    assert.match(await at('#summary').inputValue(),/worker/i)
    await at('#start').click()
    await at('iframe').waitFor()
    await page.keyboard.press('Escape')
    await at('#stage').waitFor({state:'hidden'})
    assert.equal(await at('tbody tr').count(),5)
    assert.equal(await at('iframe').count(),0)
    await page.addInitScript(()=>{
      window.Worker=class { constructor(){throw new Error('Disabled in the test')} }
      const context=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...rest) {
        return type==='webgl2'?null:context.call(this,type,...rest)
      }
    })
    const blocked=await run()
    for(const i of [1,3]) assert.match(blocked[i],/unavailable/i)
    await at('#previous').click()
    assert.deepEqual(await at('tbody tr').allTextContents(),rows)
    assert.deepEqual(errors,[])
    assert.equal(await page.evaluate(()=>localStorage.getItem('secops-tweaks')),null)
    console.log('PASS comparison, unavailable renderers, cancellation, previous results and local-only loads')
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
