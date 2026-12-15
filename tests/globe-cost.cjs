// Optional local microbenchmark. Use the same script and browser for both
// revisions. Frame pacing and remote appearance are separate acceptance tests.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const baseURL=process.argv[2] || 'http://127.0.0.1:8765/'
if(!/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(baseURL))throw Error('Use the local rendering check')

;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
    args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
  try{
    const page=await browser.newPage({baseURL,viewport:{width:2560,height:1271},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    // Use the real login painter and actual layout. Only this page supplies
    // a deterministic camera, simulation sequence and frame clock.
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>1
      window.cancelAnimationFrame=()=>{}
      window.atlasRenderTrial={globe(canvas,seed,factory){
        let s=318
        const random=()=> (s=Math.imul(1664525,s)+1013904223>>>0)/4294967296
        const draw=factory(canvas,()=>document.createElement('canvas'),seed,random)
        window.probe={draw,canvas,frame:0}
        return view=>{window.probe.view=view;draw(view)}
      }}
    })
    await page.goto('/login/')
    await page.evaluate(()=>document.fonts.ready)
    assert.deepEqual(errors,[])
    console.log('Canvas pixels',await page.evaluate(()=>[window.probe.canvas.width,window.probe.canvas.height]))
    for(const mode of ['spin','drag','wire','hold']){
      const result=await page.evaluate(async mode=>{
        const {view,draw}=window.probe
        const drag=mode==='drag'||mode==='wire'
        const step=drag ? 3.6 : mode==='spin' ? .05 : 0
        const costs=[]
        let due=performance.now()
        for(let i=0;i<120;i++){
          const frame={...view,lon:-61+i*step,lat:28,drag,wire:mode==='wire',
            spinning:mode==='spin',time:++window.probe.frame/30}
          const start=performance.now()
          draw(frame)
          const end=performance.now()
          if(i>=20)costs.push(end-start)
          due=Math.max(end,due+1000/30)
          await new Promise(resolve=>setTimeout(resolve,due-end))
        }
        costs.sort((a,b)=>a-b)
        return {mean:+(costs.reduce((a,b)=>a+b,0)/costs.length).toFixed(2),p95:+costs[94].toFixed(2)}
      },mode)
      console.log(mode,'ms',result)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
