// Run against the local preview using the same Playwright installation as preview.cjs.
// Control only browser frame delivery. Exercise the actual painters and DOM controls.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const origin = process.argv[2] || 'http://127.0.0.1:8000'
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) throw Error('Use a loopback demo server')

async function measure(page, url, hz, steps = hz) {
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(100)
  return page.evaluate(({hz, steps}) => {
    const canvas = document.querySelector('#network-globe, .ocean canvas')
    const gpu = canvas.dataset.renderer==='webgl2'
    const ctx = canvas.getContext(gpu?'webgl2':'2d')
    const key = gpu?'clear':'clearRect'
    const paint = ctx[key]
    const draws = []
    ctx[key] = function(...args) {
      draws.push(window.testTime)
      return paint.apply(this, args)
    }
    window.stepFrame(0)
    draws.length = 0
    for (let i = 1; i <= steps; i++) window.stepFrame(i * 1000 / hz)
    const intervals = draws.slice(1).map((t,i) => t - draws[i])
    return {count:draws.length, longest:Math.max(0,...intervals)}
  }, {hz,steps})
}

;(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,
    headless:true, args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
  const errors = []
  try {
    const page = await browser.newPage({baseURL:origin, viewport:{width:1440,height:900}, reducedMotion:'no-preference'})
    page.on('pageerror', err => errors.push(err.message))
    page.on('response', res => { if (!res.ok() && res.status() !== 304) errors.push(res.url()) })
    await page.addInitScript(() => {
      let id = 0
      const queue = new Map()
      window.requestAnimationFrame = fn => { queue.set(++id,fn); return id }
      window.cancelAnimationFrame = i => queue.delete(i)
      window.stepFrame = t => {
        window.testTime = t
        for (const [key,fn] of [...queue]) if (queue.delete(key)) fn(t)
      }
    })
    const check = (ok, message) => { if (!ok) errors.push(message) }
    for (const scene of ['globe','binary','matrix','travelers','sci-fi']) {
      const url = scene === 'globe' ? '/' : '/dashboard/?motion=live&ocean='+scene
      for (const hz of ['globe','binary'].includes(scene) ? [20,30,32,60,165] : [30]) {
        const {count,longest} = await measure(page,url,hz)
        const expected = Math.min(hz,30)
        // At 32 Hz exactly two browser callbacks per second must be skipped.
        const maxGap = hz===32 ? 63 : hz===20 ? 51 : 40
        check(count === expected && longest <= maxGap,
          scene+' at '+hz+' Hz gave '+count+' redraws and a longest gap of '+longest.toFixed(2)+' ms')
      }
      const lifecycle = await page.evaluate(() => {
        const canvas = document.querySelector('#network-globe, .ocean canvas')
        const gpu = canvas.dataset.renderer==='webgl2'
        const ctx = canvas.getContext(gpu?'webgl2':'2d')
        const key = gpu?'clear':'clearRect'
        const draw = ctx[key]
        let n = 0
        ctx[key] = function(...args) { n++; return draw.apply(this,args) }
        function hidden(value) {
          Object.defineProperty(document,'hidden',{configurable:true,value})
          document.dispatchEvent(new Event('visibilitychange'))
        }
        hidden(true)
        window.stepFrame(5000)
        const sleeping = n
        hidden(false)
        window.stepFrame(6000)
        window.stepFrame(6033.4)
        const resumed = n
        window.stepFrame(9000)
        window.stepFrame(9002)
        return {sleeping,resumed,afterDelay:n-resumed}
      })
      check(lifecycle.sleeping === 0 && lifecycle.resumed >= 1 && lifecycle.afterDelay === 1,
        scene+' must sleep, resume and skip missed updates without a burst '+JSON.stringify(lifecycle))
    }

    // Count changes to the actual mesh. Foreground packets can mask a
    // stationary grid if we count only clears of the visible canvas.
    await page.goto('/')
    const wire=await page.evaluate(()=>{
      document.querySelector('[data-wire]').click()
      window.stepFrame(0)
      const globe=document.getElementById('network-globe')
      const proto=CanvasRenderingContext2D.prototype
      const clear=proto.clearRect
      let surface=0,frames=0
      proto.clearRect=function(...args){
        if(this.canvas===globe)frames++
        else surface++
        return clear.apply(this,args)
      }
      for(let n=1;n<=30;n++)window.stepFrame(n*1000/30)
      const spin={frames,surface}
      globe.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))
      window.stepFrame(31*1000/30)
      surface=frames=0
      for(let n=32;n<=61;n++)window.stepFrame(n*1000/30)
      proto.clearRect=clear
      return {spin,hold:{frames,surface}}
    })
    check(wire.spin.frames===30 && wire.spin.surface===30 && wire.hold.frames===30 && wire.hold.surface===0,
      'Wireframe must move on every turn and cache a held grid '+JSON.stringify(wire))

    // Compare the prepared coast with D3 independently of browser timing,
    // dots and illumination. Allow small differences along antialiased edges.
    await page.goto('/')
    const coastError = await page.evaluate(async()=>{
      const {default:data}=await import('/static/soctools_login/geography.js')
      const {preparePaths}=await import('/static/soctools_login/sphere.js')
      const land=topojson.merge(data.world,data.world.objects.features.geometries)
      const draw=preparePaths(land)
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=512
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const projection=d3.geoOrthographic().precision(.38).translate([256,256]).scale(246)
      const reference=d3.geoPath(projection,ctx)
      function mask(render){
        ctx.clearRect(0,0,512,512)
        ctx.beginPath()
        render()
        ctx.fill()
        return ctx.getImageData(0,0,512,512).data
      }
      let worst=0
      for(const lat of [-76,0,28,76]){
        for(const lon of [-180,-90,-61,0,63,90,145,179]){
          projection.rotate([-lon,-lat])
          const a=mask(()=>reference(land))
          const b=mask(()=>draw(ctx,256,256,246,lon,lat))
          let mismatch=0
          for(let i=3;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>96)mismatch++
          worst=Math.max(worst,mismatch)
        }
      }
      return worst
    })
    check(coastError<450,'Visible land must match D3 across poles and seams, differing pixels '+coastError)

    // During automatic rotation, projection and painting of the long coastline
    // path should fall on separate frames. A manual turn invalidates the path.
    await measure(page,'/',30)
    const coast = await page.evaluate(() => {
      const created = new WeakMap()
      const move = Path2D.prototype.moveTo
      const fill = CanvasRenderingContext2D.prototype.fill
      let reused = 0, projected = 0
      Path2D.prototype.moveTo = function(...args) {
        created.set(this,window.testTime)
        projected++
        return move.apply(this,args)
      }
      CanvasRenderingContext2D.prototype.fill = function(...args) {
        if (created.get(args[0]) < window.testTime) reused++
        return fill.apply(this,args)
      }
      let i=0
      do {
        projected = 0
        window.stepFrame(1000 + ++i*1000/30)
      } while (i<20 && (!projected || reused<2))
      const before = reused
      document.getElementById('network-globe').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))
      window.stepFrame(1000 + (i+1)*1000/30)
      return {before,stale:reused-before}
    })
    check(coast.before>=2 && !coast.stale, 'Split coastline work and discard it on a turn '+JSON.stringify(coast))

    // Keyboard rotation holds the camera for 2.6 seconds. Packets should
    // keep moving without repainting thousands of unchanged land dots.
    await measure(page,'/',30)
    const held = await page.evaluate(() => {
      const canvas = document.getElementById('network-globe')
      const proto = CanvasRenderingContext2D.prototype
      const fill = proto.fillRect, rect = proto.rect
      let fills = 0, grouped = 0
      // Count the offscreen terrain layer separately from moving packets.
      proto.fillRect = function(...args) { if(this.canvas!==canvas) fills++; return fill.apply(this,args) }
      proto.rect = function(...args) { grouped++; return rect.apply(this,args) }
      canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))
      window.stepFrame(1034)
      const rotated = fills, batched = grouped
      const before = canvas.toDataURL()
      grouped = fills = 0
      for (let i=1; i<=10; i++) window.stepFrame(1034+i*1000/30)
      proto.fillRect = fill
      proto.rect = rect
      return {rotated,batched,held:fills,regrouped:grouped,changed:before!==canvas.toDataURL()}
    })
    check(held.changed && held.rotated > require('../docs/soctools_login/corporate-cities.json').length && held.held === 0,
      'Replay the cached terrain while packets keep moving '+JSON.stringify(held))
    check(held.batched>held.rotated*3 && !held.regrouped,
      'Group the field of dots and draw overlapping city lights individually '+JSON.stringify(held))

    await measure(page,'/dashboard/?ocean=binary&motion=still',60)
    const still = await page.evaluate(async () => {
      const canvas = document.querySelector('.ocean canvas')
      // Trigger one palette refresh and sample before the compositor clears
      // the WebGL back buffer. The production renderer never reads pixels.
      const root=document.documentElement
      root.setAttribute('data-theme',root.dataset.theme)
      await Promise.resolve()
      const buffer=document.createElement('canvas')
      buffer.width=canvas.width
      buffer.height=canvas.height
      const ctx=buffer.getContext('2d')
      ctx.drawImage(canvas,0,0)
      const rgba = ctx.getImageData(0,0,canvas.width,canvas.height).data
      let heights=[]
      // Isolate bright crest characters from faint trails using their alpha.
      for (let x=0;x<canvas.width;x++) {
        let first=-1,last=-1
        for(let y=0; y<canvas.height; y++) {
          if (rgba[(y*canvas.width+x)*4+3] >= 90) {
            if (first === -1) first=y
            last=y
          }
        }
        const height=last-first+1
        if (first>=0 && height<=14) heights.push(height)
      }
      heights.sort((a,b)=>a-b)
      return {peak:heights[Math.floor(heights.length*.9)],scale:canvas.width / canvas.clientWidth}
    })
    check(still.scale===1 && still.peak>=9, 'Binary crests must be readable at 1×. Measured '+still.peak+' pixels.')

    const stopped = await measure(page,'/dashboard/?motion=still&ocean=binary',60)
    check(stopped.count===0,'Still must not keep drawing')
    await page.goto('/dashboard/?motion=live&ocean=particles')
    const steps = await page.evaluate(() => [...document.querySelectorAll('.ocean svg > g')].map(group=>{
      const anim=group.getAnimations()[0]
      anim.pause()
      function position(t) {
        anim.currentTime=t
        return getComputedStyle(group).transform
      }
      return [position(10005),position(10012),position(10044)]
    }))
    check(steps.length===2 && steps.every(([a,b,c])=>a===b && a!==c),
      'Particles should change position on 30 Hz steps')
    assert.deepEqual(errors,[])
    console.log('Backgrounds paced across 20/30/32/60/165 Hz, suspended and resumed. Binary crest height at 1×:',still.peak)
  } finally { await browser.close() }
})().catch(err=>{console.error(err);process.exitCode=1})
