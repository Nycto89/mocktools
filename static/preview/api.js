// Fictional catalog. Each endpoint is a registered route template, never a submitted URL.
const endpoints=[
  ['GET','/v1/directory/{person}'],['PATCH','/v1/cases/{case}'],
  ['GET','/v1/groups/{group}/members'],['POST','/v1/reports/export'],
  ['GET','/v1/teams/{team}'],['POST','/v1/catalog/sync'],['GET','/v1/activity/summary']
]
const responseText={200:'OK',400:'Bad request',401:'Unauthorized',403:'Forbidden',429:'Too many requests',500:'Server error',503:'Unavailable'}
const apiResults=[['any','All results'],['ok','Successful'],['fail','Errors only'],['4xx','4xx errors'],['5xx','5xx errors'],['429','Rate limited']]
const apiSort={field:'time',asc:false}
let extraFilter=null
// The seed and error-day counts are shared with Analytics. Only generate metadata
// for days the admin actually opens, and reuse it between reports and filters.
function annotateRequests(day){
  const records=day.api
  if(!records.length||records[0].id)return
  records.forEach((r,i)=>{
    const client=clients.indexOf(r.client)
    const [method,route]=endpoints[ops.indexOf(r.op)]
    const serial=padded(r.day+1,3)+'-'+padded(i+1)
    r.id='REQ-'+serial
    r.method=method;r.route=route
    r.correlation='COR-'+serial
    // Include authentication failures within the existing synthetic 4xx series.
    if(r.code===400&&i%2===0)r.code=401
    if(r.code===401){
      r.auth='Unverified';r.caller='';r.client='Unverified'
    }else if(client<2){
      r.auth='Personal key';r.caller='USR-'+padded(1+(r.second+17*i)%260)
    }else{
      r.auth='OIDC M2M';r.caller='SVC-'+padded(client-1)
    }
    r.source='SRC-'+padded(1+(r.second+i)%315)
  })
}
function setupApiFilter(filter){
  extraFilter=null
  if(filter?.key==='auth'){$('apiAuth').value=filter.name;limitGroup=null}
  apiSort.field='time';apiSort.asc=false
  for(const [index,field] of [[0,'time'],[5,'ms']]){
    const th=$('thead').querySelectorAll('th')[index]
    const label=th.textContent
    th.innerHTML='<button data-sort="'+field+'" aria-label="Sort by '+label+'">'+label+icon('down')+'</button>'
  }
}
$('thead').addEventListener('click',e=>{
  const b=e.target.closest('[data-sort]')
  if(!b||view!=='api')return
  apiSort.asc=apiSort.field===b.dataset.sort?!apiSort.asc:false
  apiSort.field=b.dataset.sort
  filterLog()
})
function matchesApi(r,query,status,auth){
  if(limitGroup&&r[limitGroup.key]!==limitGroup.name)return false
  if(extraFilter&&r[extraFilter.key]!==extraFilter.name)return false
  if(auth!=='all'&&r.auth!==auth)return false
  if(status==='fail'&&!r.failed||status==='ok'&&r.failed)return false
  if(status==='4xx'&&(r.code<400||r.code>=500)||status==='5xx'&&r.code<500||status==='429'&&r.code!==429)return false
  if(!query)return true
  if(/^[1-5]\d\d$/.test(query))return query===String(r.code)
  if(['get','post','patch'].includes(query))return r.method.toLowerCase()===query
  return [r.op,r.method,r.route,r.client,r.auth,r.caller,r.id,r.correlation,r.code,responseText[r.code]].some(x=>String(x).toLowerCase().includes(query))
}
function apiCounts(rows){
  const failures=value(rows,3)
  return {count:rows.length,failed:failures,callers:new Set(rows.map(r=>r.caller).filter(Boolean)).size,clients:new Set(rows.filter(r=>r.caller).map(r=>r.client)).size,
    latency:value(rows,4),rate:rows.length?(100*failures/rows.length).toFixed(2)+'%':'—'}
}
function renderApiSummary(){
  const a=apiCounts(results)
  const metric=(n,word)=>[number(n),word+(n===1?'':'s')]
  const data=[metric(a.count,'request'),metric(a.clients,'client'),metric(a.callers,'caller'),metric(a.failed,'error')]
  if($('outcome').value==='any'&&a.count)data.push([a.rate,'error rate'])
  data.push([big(a.latency,4),'p95'])
  $('summary').innerHTML=data.map(([n,label])=>'<span><strong>'+n+'</strong> '+label+'</span>').join('')
  $('export').disabled=!a.count
  if(apiSort.field==='ms')results.sort((a,b)=>apiSort.asc?a.ms-b.ms:b.ms-a.ms)
  else if(apiSort.asc)results.reverse()
  for(const b of $('thead').querySelectorAll('[data-sort]')){
    if(b.dataset.sort===apiSort.field)b.parentElement.setAttribute('aria-sort',apiSort.asc?'ascending':'descending')
    else b.parentElement.removeAttribute('aria-sort')
  }
}
const statusTone=code=>code>=500?'fail':code>=400?'warn':'ok'
function apiRow(r,time,i){
  const client=r.caller?'<button data-client="'+i+'" title="Filter by '+r.client+'">'+r.client+'</button>':'<span class="muted">Unverified</span>'
  return '<tr><td><button data-detail="'+i+'" aria-haspopup="dialog" title="View request details">'+time+'</button></td>'+
    '<td><button data-op="'+i+'" title="Filter by '+r.route+'"><span class="verb" data-method="'+r.method+'">'+r.method+'</span>'+r.op+'</button></td>'+
    '<td>'+client+'</td><td>'+r.auth+'</td><td class="'+statusTone(r.code)+'" title="'+responseText[r.code]+'">'+r.code+'</td><td>'+r.ms+' ms</td></tr>'
}
function inspectRequest(index){
  const r=results[index]
  $('apiVerb').textContent=$('apiVerb').dataset.method=r.method
  $('apiPath').textContent=r.route
  $('apiStatus').textContent=r.code+' '+responseText[r.code]
  $('apiStatus').className=statusTone(r.code)
  const fields=[
    ['Operation',r.op],['Duration',r.ms+' ms'],
    ['Client',r.client],['Authentication',r.auth],
    ['Caller ID',r.caller||'Unknown'],['Source reference',r.source],
    ['Request ID',r.id],['Correlation ID',r.correlation],
    ['Time (UTC)',stampUTC(r).replace('T',' ').slice(0,-1)],['Outcome',apiOutcome(r)]
  ]
  $('apiFields').replaceChildren(...fields.map(([key,val])=>{
    const pair=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=key;dd.textContent=val;pair.append(dt,dd);return pair
  }))
  openLogDetail($('apiDetail'),index)
}
$('closeApi').onclick=()=>$('apiDetail').close()
$('rows').addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||view!=='api')return
  if(b.hasAttribute('data-detail'))return inspectRequest(+b.dataset.detail)
  const key=b.hasAttribute('data-client')?'client':'op'
  const name=results[+b.dataset[key]][key]
  let target='group'
  if(extraFilter?.key===key||(limitGroup&&limitGroup.key!==key)){
    extraFilter={key,name};target='other'
  }else limitGroup={key,name}
  filterLog()
  $('chips').querySelector('[data-remove="'+target+'"]').focus()
})
// Fixed projection for the admin report. Lookup values, source evidence, full
// URLs and raw authentication or request data have no place in these files.
function apiOutcome(r){
  return ({401:'Authentication rejected',403:'Access denied',429:'Rate limited',400:'Invalid request'})[r.code]||(r.failed?'Service failure':'Completed')
}
const apiHeaders=['Request ID','Time (UTC)','Method','Operation','Route template','Client','Authentication','Caller ID','HTTP status','Outcome','Duration (ms)','Correlation ID']
const apiRowValues=r=>[r.id,stampUTC(r),r.method,r.op,r.route,r.client,r.auth,r.caller||'Unknown',r.code,apiOutcome(r),r.ms,r.correlation]
function apiSummary(rows,periodText){
  const a=apiCounts(rows)
  const summary=[
    ['SOCTools   /   API Usage Log   /   Sample data'],
    [periodText+'   ·   All matching requests across every page'],
    ['Verified clients  '+number(a.clients)+'    ·    Verified callers  '+number(a.callers)+'    ·    Error share  '+a.rate],
    [],['Operation','Requests','4xx','5xx','Errors','p95 (ms)']
  ]
  function line(name,group){
    const clientErrors=group.filter(r=>r.code>=400&&r.code<500).length
    const serverErrors=group.filter(r=>r.code>=500).length
    return [name,group.length,clientErrors,serverErrors,clientErrors+serverErrors,value(group,4)]
  }
  summary.push(line('All matches',rows))
  const groups=new Map()
  for(const r of rows){
    if(!groups.has(r.op))groups.set(r.op,[])
    groups.get(r.op).push(r)
  }
  for(const [name,group] of [...groups].sort((a,b)=>b[1].length-a[1].length))summary.push(line(name,group))
  return summary
}
