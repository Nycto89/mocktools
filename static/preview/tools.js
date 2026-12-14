(() => {
  const $ = s => document.querySelector(s)
  const grid=$('.tool-grid'), rail=$('.favorite-grid')
  const items=Array.from(grid.children)
  const pins=new Set(sample.favorites)
  let normalPage=0, favPage=0
  const search=$('#filter'), category=$('#category')
  const keys=new Map(items.map(el=>[el,(el.textContent+' '+el.dataset.terms+' '+el.dataset.group).toLowerCase()]))
  function slice(list,count,page,prefix){
    const offset=Math.min(Math.max(0,page),Math.max(0,Math.ceil(list.length/count)-1))
    const start=offset*count
    const back=$('#'+prefix+'previous'), next=$('#'+prefix+'next')
    back.disabled=offset===0
    next.disabled=start+count>=list.length
    back.hidden=next.hidden=list.length<=count
    const label=prefix?' favorites':' tools'
    $('#'+prefix+'range').textContent= list.length>count ?
      (start+1)+'–'+Math.min(start+count,list.length)+' of '+list.length+label : String(list.length)+(list.length===1?label.slice(0,-1):label)
    return [offset,list.slice(start,start+count)]
  }
  function render(reset=false){
    if(reset)normalPage=favPage=0
    const match=search.value.toLowerCase().trim()
    const results=items.filter(el=>(!category.value||el.dataset.group===category.value)&&keys.get(el).includes(match))
    const saved=results.filter(el=>pins.has(+el.dataset.item))
    const others=results.filter(el=>!pins.has(+el.dataset.item))
    $('#favorites').hidden=!saved.length
    $('#regular').hidden=!others.length
    if($('#no-tools'))$('#no-tools').hidden=!!results.length
    const style=getComputedStyle(grid)
    const columns=+style.getPropertyValue('--columns')||3
    const [page,shortlist]=slice(saved,columns+1,favPage,'fav-')
    favPage=page
    for(const el of items) {
      const pin=el.querySelector('.pin'), on=pins.has(+el.dataset.item)
      pin.setAttribute('aria-pressed',on)
      pin.title=on?'Remove from favorites':'Add to favorites'
    }
    rail.replaceChildren(...shortlist.map(item=>{
      const copy=item.cloneNode(true)
      copy.hidden=false
      copy.querySelector('.tool-card').className='favorite-card surface'
      copy.querySelector('.description').remove()
      copy.querySelector('.tool-meta').remove()
      return copy
    }))
    const gap=parseFloat(style.rowGap)
    const available=innerHeight-grid.getBoundingClientRect().top-Math.max(85,innerHeight*.12)
    const minimum=innerHeight<=970?138:152
    const rows=Math.max(1,Math.min(5,Math.floor((available+gap)/(minimum+gap))))
    const height=Math.min(innerHeight<850?174:Math.min(innerHeight*.204,248),Math.floor((available+gap)/rows)-gap)
    grid.style.setProperty('--tile',Math.max(135,height)+'px')
    const [which,shown]=slice(others,rows*columns,normalPage,'')
    normalPage=which
    for(const item of items)item.hidden=!shown.includes(item)
  }
  const next=()=>render(true)
  search.oninput=category.onchange=next
  $('#previous').onclick=()=>{normalPage--;render()}
  $('#next').onclick=()=>{normalPage++;render()}
  $('#fav-previous').onclick=()=>{favPage--;render()}
  $('#fav-next').onclick=()=>{favPage++;render()}
  $('[data-clear]')?.addEventListener('click',()=>{category.value=search.value='';next();search.focus()})
  $('#tools').addEventListener('click',e=>{
    const button=e.target.closest('.pin')
    if(!button)return
    const id=+button.parentElement.dataset.item
    if(pins.has(id))pins.delete(id)
    else if(pins.size===10)return previewSession.notify('You can save up to 10 favorites. Remove one to make room.')
    else pins.add(id)
    render()
    previewSession.save({operation:'favorites',items:[...pins]})
    const moved=[...document.querySelectorAll('article[data-item="'+id+'"] .pin')].find(el=>el.offsetWidth)
    ;(moved||search).focus({preventScroll:true})
  })
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open],.modal.show'))return
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.focus();search.select()}
    if(e.key==='Enter'&&e.target===search)document.querySelector('.favorite-card,.tool-grid article:not([hidden]) .tool-card')?.click()
  })
  document.addEventListener('show.bs.modal',event=>{
    const el=event.target
    if(!el.matches('[data-tool-modal]'))return
    const dialog=el.querySelector('.modal-dialog')
    dialog.replaceChildren(el.querySelector('template').content.cloneNode(true))
    el.addEventListener('hidden.bs.modal',()=>dialog.replaceChildren(),{once:true})
  })
  new ResizeObserver(()=>render()).observe(document.querySelector('#tools .shelf'))
  window.addEventListener('resize',()=>render())
  document.fonts.ready.then(()=>render())
  render()
  if(location.hash.startsWith('#tool-')){
    const target=items.map(el=>el.firstElementChild).find(el=>el.dataset.slug===location.hash.slice(6))
    history.replaceState(null,'','#tools')
    if(target)target.click()
    else previewSession.notify('This item is unavailable for your account.')
  }
})()
