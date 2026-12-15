// A hands-on comparison of the same two offline fixtures used by the timed checks.
// Keep only one live canvas. There is no session detection, input recording or upload.
(() => {
  const viewport=document.querySelector('.viewport')
  const notice=document.getElementById('notice')
  const hint=document.getElementById('hint')
  const screens=document.querySelectorAll('[data-screen]')
  const views=document.querySelectorAll('[data-view]')
  let screen='login', view=matchMedia('(prefers-reduced-motion: reduce)').matches?'still':'canvas'
  let current, timer

  function show(){
    clearTimeout(timer)
    current?.remove()
    const globe=screen==='login'
    for(const button of screens)button.setAttribute('aria-pressed',button.dataset.screen===screen)
    for(const button of views)button.setAttribute('aria-pressed',button.dataset.view===view)
    hint.textContent=globe
      ? 'Drag and release the globe. In Steady, only the packets and routes move on their own.'
      : 'Search for “prettify” and press Enter. In Steady, light moves along fixed waves.'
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
        motion.title='Select Original or Steady to play'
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
