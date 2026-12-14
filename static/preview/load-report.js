// One protected request for the site-wide series. Other pages receive only their own slices.
async function startReport(){
  const response=await fetch('/demo/history/',{credentials:'same-origin'})
  if(!response.ok)throw Error('Could not load sample history')
  const rows=await response.json()
  const catalog=new Map(sample.catalog.map(r=>[Number(r.id.split('-')[1]),r.name]))
  rows.forEach(([entries,requests],day)=>{
    const activity=entries.map(([second,user,item,grant,failed,ms,operation],i)=>{
      const tool=catalog.get(item)
      return {day,second,actor:user,user:users[user],team:grant.map(t=>teams[t]),tool,
        kind:operation?'App':'Tool',action:operation?appCatalog.find(r=>r[0]===tool)[operation]:'Run',
        failed:!!failed,ms,caller:'USR-'+padded(user+1),id:'EVT-'+padded(day+1,3)+'-'+padded(i+1)}
    })
    const api=requests.map(([second,operation,client,code,ms])=>({
      day,second,op:ops[operation],client:clients[client],code,ms,failed:code>=400
    }))
    days.push({activity,tools:activity.filter(r=>r.kind==='Tool'),api})
  })
  totals=days.map(d=>measures.map((m,id)=>value(d[m.source],id)))
  $('loading').hidden=true
  $('desk').removeAttribute('aria-busy')
  prepare()
  function route(){
    const target=Array.from(document.querySelectorAll('[data-view]')).find(a=>a.pathname===location.pathname)
    const slug=new URLSearchParams(location.search).get('item')
    const match=slug&&sample.catalog.find(r=>r.slug===slug)
    openView(target?.dataset.view||'overview',null,match?{key:'tool',name:match.name}:null)
  }
  document.querySelectorAll('[data-view]').forEach(a=>a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    if(location.search)history.replaceState(null,'',location.pathname)
    openView(a.dataset.view)
  })
  window.addEventListener('popstate',route)
  route()
}
startReport().catch(error=>{
  console.error(error)
  $('loading').textContent='The report could not load. Refresh or return to Tools.'
  $('loading').hidden=false
})
