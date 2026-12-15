// Run with the synthetic profiler, never a deployed site.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const baseURL=process.argv[2] || 'http://127.0.0.1:8765/'
if (!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(baseURL)) throw Error('Use the loopback rendering check')

// Compare canvas content at matched timestamps. Never sample a desktop, time
// readbacks as drawing work or treat the tile counts as network throughput.
async function compareMotion(page){
  await page.setViewportSize({width:2560,height:1271})
  await page.addInitScript(()=>{
    const pending=new Map()
    let id=0
    window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id}
    window.cancelAnimationFrame=key=>pending.delete(key)
    window.advanceFrame=t=>{
      for(const [key,fn] of [...pending])if(pending.delete(key))fn(t)
    }
  })
  for(const scene of ['login','tools']){
    const samples=[]
    for(const mode of ['original','flow','steady']){
      await page.goto('/compare-'+scene+'/?theme=dark&ocean=binary&motion=live&renderer='+mode)
      await page.evaluate(()=>document.fonts.ready)
      const sample=await page.evaluate(()=>{
        const c=document.querySelector('#network-globe,.ocean canvas')
        // Compare identical screen regions including the larger glyph margin.
        const width=c.width,height=c.closest('.ocean')?.clientHeight||c.height
        const buffer=document.createElement('canvas')
        buffer.width=width;buffer.height=height
        const ctx=buffer.getContext('2d',{willReadFrequently:true,alpha:false})
        const columns=Math.ceil(width/16)
        const tiles=new Uint8Array(columns*Math.ceil(height/16))
        let last,changed=0,active=0,changedPixels=0
        for(let n=0;n<=60;n++){
          window.advanceFrame(n*1000/30)
          ctx.fillStyle='#060d1b'
          ctx.fillRect(0,0,width,height)
          ctx.drawImage(c,0,height-c.height)
          const pixels=ctx.getImageData(0,0,width,height).data
          tiles.fill(0)
          if(last){
            for(let i=0;i<pixels.length;i+=4){
              if(Math.abs(last[i]-pixels[i])<8 && Math.abs(last[i+1]-pixels[i+1])<8 &&
                 Math.abs(last[i+2]-pixels[i+2])<8)continue
              const pixel=i/4
              changedPixels++
              tiles[Math.floor(pixel/width/16)*columns+Math.floor(pixel%width/16)]=1
            }
            const count=tiles.reduce((sum,v)=>sum+v,0)
            if(count)active++
            changed+=count
          }
          last=pixels
        }
        return {width,height,active,tiles:Math.round(changed/60),pixels:Math.round(changedPixels/60)}
      })
      samples.push(sample)
      console.log(scene,mode,sample)
    }
    const [original,flow,steady]=samples
    assert.deepEqual([flow.width,flow.height],[original.width,original.height])
    assert.ok(flow.active>=48,'Flow must still animate')
    assert.ok(flow.pixels<original.pixels*.8,'Flow should reduce the area changing visibly')
    assert.deepEqual([steady.width,steady.height],[original.width,original.height])
    assert.ok(steady.active>=48,'Steady must still animate')
    assert.ok(steady.tiles<original.tiles*.65,'Expected substantially fewer changed tiles')
  }
}

;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,
    headless:true,args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
  try{
    const page=await browser.newPage({baseURL,viewport:{width:960,height:900},reducedMotion:'reduce'})
    const errors=[]
    page.setDefaultTimeout(5000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{
      if(new URL(r.url()).origin!==new URL(baseURL).origin||r.method()!=='GET')errors.push('Unexpected request')
    })
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    await page.goto('/')
    const link=page.locator('a[href="/remote/"]')
    assert.equal(await link.count(),1,'The local profiler needs an interactive remote comparison')
    const saved=await page.evaluate(()=>{
      localStorage.setItem('secops-tweaks','{"motion":"still","lift":"off","ocean":"matrix"}')
      localStorage.setItem('soctools-theme','light')
      return {...localStorage}
    })
    await link.click()
    const sample=page.frameLocator('iframe')
    const button=name=>page.getByRole('button',{name,exact:true})
    async function choose(name){
      await button(name).click()
      await page.locator('iframe:not([aria-busy="true"])').waitFor()
      assert.equal(await button(name).getAttribute('aria-pressed'),'true')
    }
    await sample.locator('#network-globe.drawn').waitFor()
    assert.equal(await button('Still').getAttribute('aria-pressed'),'true')
    assert.ok(await sample.locator('[data-motion]').isDisabled(),'Still stays a fixed comparison until another mode is selected')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.emulateMedia({reducedMotion:'no-preference'})
    await choose('Steady')
    const globe=sample.locator('#network-globe')
    const changed=async canvas=>canvas.evaluate(async c=>{
      if(c.dataset.renderer==='webgl2'){
        const frames=new Set()
        const trial=window.atlasRenderTrial
        trial.sample=()=>{if(frames.size<2)frames.add(c.toDataURL())}
        await new Promise(r=>setTimeout(r,500))
        trial.sample=null
        return frames.size>1
      }
      const first=c.toDataURL()
      await new Promise(r=>setTimeout(r,380))
      return c.toDataURL()!==first
    })
    assert.ok(await changed(globe),'Steady keeps live packets')
    const pause=sample.locator('[data-motion]')
    await pause.click()
    assert.ok(!await changed(globe),'Pause stops the packets')
    const before=await globe.evaluate(c=>c.toDataURL())
    await globe.press('ArrowRight')
    await page.waitForTimeout(200)
    assert.ok(await globe.evaluate((c,old)=>c.toDataURL()!==old,before),'Manual rotation remains active')
    const angled=await globe.evaluate(c=>c.toDataURL())
    const box=await globe.boundingBox()
    await page.mouse.move(box.x+box.width*.45,box.y+box.height*.5)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width*.73,box.y+box.height*.47,{steps:8})
    await page.mouse.up()
    assert.ok(await globe.evaluate((c,old)=>c.toDataURL()!==old,angled),'Dragging still turns the map')
    await choose('Flow')
    assert.ok(await changed(globe),'Flow keeps live animation')
    await pause.click()
    const initial=await globe.evaluate(c=>c.toDataURL())
    await globe.press('ArrowRight')
    await page.waitForTimeout(180)
    assert.ok(await globe.evaluate((c,old)=>c.toDataURL()!==old,initial),'Flow supports manual turns')
    await choose('Still')
    assert.ok(!await changed(globe),'Still holds the globe')
    await choose('Tools')
    const wave=sample.locator('.ocean canvas')
    assert.ok(!await changed(wave),'Still holds the ocean')
    for(const mode of ['Original','Flow','Steady']){
      await choose(mode)
      const gpu=await wave.evaluate(c=>c.dataset.renderer==='webgl2')
      assert.match(await page.locator('#hint').textContent(),gpu?/WebGL2/:/Larger Canvas/)
      assert.ok(await changed(wave),'Animated Binary should move')
      const field=sample.locator('#filter')
      await field.fill('zzzznomatch')
      await sample.locator('[data-clear]').click()
      assert.ok(await sample.locator('.tool-grid .tool-card:visible').count()>1)
      await field.fill('prettify')
      await field.press('Enter')
      const modal=sample.locator('#modal-json-formatter.show')
      await modal.waitFor()
      await modal.locator('.btn-close').click()
      await modal.waitFor({state:'hidden'})
    }
    await choose('Globe')
    await sample.locator('.soc-signin').click()
    await sample.locator('#filter').waitFor()
    assert.equal(await button('Tools').getAttribute('aria-pressed'),'true')
    assert.equal(await button('Steady').getAttribute('aria-pressed'),'true')
    assert.deepEqual(await page.evaluate(()=>({...localStorage})),saved,'No persistent changes')
    await page.getByRole('link',{name:/Rendering check/}).click()
    await page.locator('#start').waitFor()
    await page.goto('/tools/?renderer=steady&motion=live&ocean=binary')
    assert.equal(await page.evaluate(()=>!!window.atlasRenderTrial),false,'A query string alone cannot activate the trial')
    await compareMotion(page)
    await page.addInitScript(()=>{
      const context=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name==='webgl2'?null:context.call(this,name,...args)
      }
    })
    await page.goto('/compare-tools/?ocean=binary&motion=live&renderer=flow')
    assert.equal(await page.locator('.ocean canvas').getAttribute('data-renderer'),'large')
    assert.ok(await page.evaluate(()=>{
      window.advanceFrame(0)
      const c=document.querySelector('.ocean canvas'),first=c.toDataURL()
      for(let i=1;i<=15;i++)window.advanceFrame(i*1000/30)
      return first!==c.toDataURL()
    }),'Flow keeps moving if WebGL2 is unavailable')
    assert.deepEqual(errors,[])
    console.log('PASS isolated comparison, manual rotation, motion, pause, search, modal, navigation and saved preferences')
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
