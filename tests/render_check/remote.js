// A hands-on comparison of the same two offline fixtures used by the timed checks.
// Keep only one live canvas. There is no session detection, input recording or upload.
(() => {
  const viewport=document.querySelector('.viewport')
  const notice=document.getElementById('notice')
  const hint=document.getElementById('hint')
  const screens=document.querySelectorAll('[data-screen]')
  const views=document.querySelectorAll('[data-view]')
  let screen='login', view=matchMedia('(prefers-reduced-motion: reduce)').matches?'still':'original'
  let current, timer

  function show(){
    clearTimeout(timer)
    current?.remove()
    const globe=screen==='login'
    for(const button of screens)button.setAttribute('aria-pressed',button.dataset.screen===screen)
    for(const button of views)button.setAttribute('aria-pressed',button.dataset.view===view)
    const hints=globe ? {
      original:'Drag the globe or use the arrow keys. Watch the moving land and packets.',
      flow:'The coastlines rotate over a fixed pattern of dots. Drag to turn the globe.',
      steady:'Only the packets and routes move on their own. Drag to turn the globe.',
      still:'The globe is paused. Drag to compare fine detail after the map settles.'
    } : {
      original:'Search for “prettify” and press Enter to try the tool animation.',
      flow:'Waves of light travel through larger, stationary digits.',
      steady:'The wave shapes hold still while the highlights move.',
      still:'Check individual digits and try opening a tool without animation.'
    }
    hint.textContent=hints[view]
    notice.textContent='Loading sample…'
    const frame=current=document.createElement('iframe')
    frame.setAttribute('aria-busy','true')
    frame.title=globe?'Sample login globe':'Sample tool dashboard'
    const failed=()=>{
      if(current!==frame)return
      frame.remove()
      notice.textContent='Could not load the sample. Select a screen to retry.'
    }
    timer=setTimeout(failed,15000)
    frame.onload=()=>{
      if(current!==frame || !frame.isConnected)return
      clearTimeout(timer)
      const win=frame.contentWindow, doc=frame.contentDocument
      if(!doc || win.atlasRenderTrial?.mode!==view || win.atlasRenderTrial.failed ||
         !doc.querySelector(globe?'#network-globe.drawn':'.ocean canvas'))return failed()

      if(!globe){
        const host=doc.querySelector('.ocean')
        function label(){
          const engine=host.querySelector('canvas')?.dataset.renderer
          hint.textContent=(engine==='webgl2'?'WebGL2':'Larger Canvas')+' · '+hints[view]
        }
        label()
        const observer=new win.MutationObserver(label)
        observer.observe(host,{childList:true})
        win.addEventListener('pagehide',()=>observer.disconnect(),{once:true})
      }

      // The fixture server supplies no account, app navigation or write endpoints.
      // Leave the globe, search, paging, filters and modal tools interactive.
      for(const item of doc.querySelectorAll('.mast,.foot,.pin,a:not(.soc-signin)'))item.inert=true
      doc.addEventListener('click',event=>{
        const link=event.target.closest('a')
        if(!link)return
        event.preventDefault()
        if(link.matches('.soc-signin'))showScreen('tools')
      },true)
      if(globe && view==='still'){
        const motion=doc.querySelector('[data-motion]')
        if(motion.getAttribute('aria-label')==='Pause animation')motion.click()
        motion.disabled=true
        motion.title='Choose a moving view to play'
      }
      notice.textContent=''
      frame.removeAttribute('aria-busy')
    }
    const motion=view==='still'?'still':'live'
    frame.src='/compare-'+screen+'/?theme=dark&ocean=binary&motion='+motion+'&renderer='+view
    viewport.append(frame)
  }
  function showScreen(next){
    screen=next
    show()
  }
  for(const button of screens)button.onclick=()=>showScreen(button.dataset.screen)
  for(const button of views)button.onclick=()=>{view=button.dataset.view;show()}
  show()
})()
