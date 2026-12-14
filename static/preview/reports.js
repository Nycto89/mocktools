const tools=['JSON Formatter','CSV Viewer','Time Converter','Field Mapper','AD Group Members','Hash Generator','Color Picker','Text Compare','URL Parser','Base64','List Builder','Directory Lookup']
const toolIcons=['icon-data','icon-reports','icon-utility','icon-operations','icon-directory','icon-utility','icon-ioc','icon-data','icon-utility','icon-utility','icon-operations','icon-directory']
const clients=['Personal CLI','Desktop client','Workflow agent','Sync service','Case service','Reporting agent']
const measures=[
  {label:'Tool runs',daily:'Daily tool runs',col:'Runs',source:'tools'},
  {label:'Active users',daily:'Daily active users',col:'People',source:'tools'},
  {label:'API requests',daily:'Daily API requests',col:'Requests',source:'api'},
  {label:'API errors',daily:'Daily API errors',col:'Errors',source:'api'},
  {label:'API latency · p95',daily:'Daily API latency · p95',col:'p95',source:'api'}
]
const groups={tool:['Tools','Tool','Top tools'],team:['Teams','Team','Top teams'],user:['Users','User','Top users'],op:['Operations','Operation','Top operations'],client:['Clients','Client','Top clients'],auth:['Authentication','Method','Authentication']}
const ops=sample.operations, teams=sample.teams, days=[]
let totals=[]
function value(rows,id){
  if(id===1)return new Set(rows.map(r=>r.user)).size
  if(id===3)return rows.reduce((a,r)=>a+Number(r.failed),0)
  if(id===4)return rows.length?rows.map(r=>r.ms).sort((a,b)=>a-b)[Math.ceil(.95*rows.length)-1]:null
  return rows.length
}
let span=30,metric=0,group='tool',rankIndex=0,logIndex=0,view='overview',limitDay=null,limitGroup=null,results=[],ranked=[],stats=[],whichDay=0,coords
const size=5
const groupList=()=>metric===0?['tool','team','user']:metric===1?['tool','team']:['op','client','auth']
const records=(source,offset=0)=>days.slice(180-offset-span,180-offset).reverse().flatMap(d=>d[source])
const big=(v,id=metric)=>v==null?'—':number(v)+(id===4?' ms':'')
const pretty=(v,id)=>id===4&&v!=null?number(v)+'<small>ms</small>':big(v,id)
function prepare(){
  const events={tools:records('tools'),api:records('api')},prior={tools:records('tools',span),api:records('api',span)}
  stats=measures.map((m,id)=>({current:value(events[m.source],id),previous:value(prior[m.source],id),
    line:totals.slice(-span).map(a=>a[id]),prior:totals.slice(-2*span,-span).map(a=>a[id])}))
}
function curve(points){
  // Each segment is monotonic between its true daily values.
  let d='M'+points[0].join(',')
  for(let i=1;i<points.length;i++){
    const [px,py]=points[i-1],[x,y]=points[i]
    const before=points[i-2]?.[1]??py,after=points[i+1]?.[1]??y
    const slope=(a,b,c)=>(b-a)*(c-b)<=0?0:Math.sign(c-a)*Math.min(Math.abs(b-a),Math.abs(c-b),Math.abs(c-a)/2)
    d+=' C'+[px+(x-px)/3,py+slope(before,py,y)/3,x-(x-px)/3,y-slope(py,y,after)/3,x,y].join(' ')
  }
  return d
}
function spark(series,id){
  const bits=series,max=Math.max(...bits),min=Math.min(...bits)
  const points=bits.map((v,i)=>[i*70/(bits.length-1),24-(v-min)*20/(max-min||1)])
  const d=curve(points)
  return '<svg class="spark" viewBox="-1 0 72 28" aria-hidden="true" style="color:var('+(id<3?'--graph':'--warm')+')"><path d="'+d+' V27 H0 Z" opacity=".09" fill="currentColor"/><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
}
function renderMetrics(){
  $('metrics').innerHTML=measures.map((m,id)=>{
    const {current,previous,line}=stats[id],pct=previous?(current-previous)*100/previous:null
    const inc=pct>0,bad=id>2?inc:pct<0
    const delta=pct==null?'No comparison':(inc?'↑ ':pct<0?'↓ ':'')+Math.abs(pct).toFixed(1)+'%'
    return '<button class="metric" data-metric="'+id+'" aria-pressed="'+(id===metric)+'" title="Chart '+m.label.toLowerCase()+'"><span class="mlabel">'+m.label+'</span><strong>'+pretty(current,id)+'</strong>'+spark(line,id)+'<span class="delta"><b class="'+(bad?'caution':'')+'">'+delta+'</b>'+(pct==null?'':' vs prior '+span+'d')+'</span></button>'
  }).join('')
}
function changeMetric(id,reset=true){
  metric=id
  if(reset){rankIndex=0;if(!groupList().includes(group))group=groupList()[0]}
  setPressed('[data-metric]',b=>+b.dataset.metric===metric)
  $('chart-title').textContent=measures[id].daily
  $('legend-1').textContent=period(180-span,179)
  $('legend-2').textContent=period(180-2*span,179-span)
  $('openlog').innerHTML=(id<2?'Tool Usage Log':'API Usage Log')+icon('arrow')
  $('group').innerHTML=options(groupList().map(k=>[k,groups[k][0]]))
  $('group').value=group
  const line=stats[metric].line,peak=Math.max(...line)
  whichDay=line.indexOf(peak)
  $('peak').innerHTML='Peak <strong>'+big(peak)+'</strong> on '+dayLabel(180-span+whichDay)
  $('peaklink').innerHTML='View peak day '+icon('arrow')
  $('peaklink').onclick=()=>inspect(180-span+line.indexOf(peak))
  $('announce').textContent=measures[id].label+' for '+span+' days, '+big(stats[id].current)
  drawChart()
  breakdown()
}
function drawChart(){
  if(view!=='overview'||!stats.length)return
  const w=$('plot').clientWidth,h=$('plot').clientHeight
  if(!w||!h)return
  const {line,prior}=stats[metric],peak=Math.max(...line,...prior,1),left=w>690?49:37,right=w-13,top=12,bottom=h-33
  const den=Math.pow(10,Math.floor(Math.log10(peak/4)))
  const step=Math.max(1,Math.ceil(peak/(4*den*0.5))*den*0.5)
  const x=i=>left+(right-left)*i/(span-1),y=v=>bottom-(bottom-top)*v/(4*step)
  coords={x,y,left,right,top,bottom,w,h}
  const points=line.map((v,i)=>[x(i),y(v)]),main=curve(points),alt=curve(prior.map((v,i)=>[x(i),y(v)]))
  let lines='<defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--graph)" stop-opacity=".32"/><stop offset="1" stop-color="var(--graph)" stop-opacity="0"/></linearGradient></defs>'
  const txt=(x,y,t,anchor='end')=>'<text x="'+x+'" y="'+y+'" font-size="var(--small)" fill="var(--muted)" text-anchor="'+anchor+'">'+t+'</text>'
  for(let j=0;j<=4;j++){
    const pos=y(j*step)
    lines+='<path d="M'+left+' '+pos+'H'+right+'" stroke="var(--line)" stroke-dasharray="'+(j?'4 5':'none')+'"/>'+txt(left-10,pos+4,number(j*step))
  }
  const count=w<560?5:7
  for(let j=0;j<count;j++){
    const i=Math.round((span-1)*j/(count-1))
    lines+=txt(x(i),h-6,dayLabel(180-span+i),j===0?'start':j===count-1?'end':'middle')
  }
  lines+='<path d="'+main+' L'+right+' '+bottom+' H'+left+'Z" fill="url(#area)"/><path d="'+alt+'" fill="none" stroke="var(--prior)" stroke-width="1.85" stroke-dasharray="5 6" stroke-linecap="round"/><path d="'+main+'" fill="none" stroke="var(--graph)" stroke-linecap="round" stroke-width="2.8"/>'
  const i=line.indexOf(Math.max(...line))
  lines+='<circle cx="'+x(i)+'" cy="'+y(line[i])+'" r="8" fill="var(--graph)" fill-opacity=".19"/><circle cx="'+x(i)+'" cy="'+y(line[i])+'" r="4.5" fill="var(--graph)" stroke="var(--ink)" stroke-width="1.5"/>'
  lines+='<g id="cursor" visibility="hidden"><path d="M0 '+top+' V'+bottom+'" stroke="var(--prior)" stroke-dasharray="3 3"/><circle r="5.5" fill="var(--graph)" stroke="var(--ink)" stroke-width="2"/></g>'
  $('graph').innerHTML=lines
  $('graph').setAttribute('viewBox','0 0 '+w+' '+h)
  $('graph').setAttribute('aria-label',measures[metric].daily+' compared with the previous '+span+' days. '+$('peak').textContent)
  Object.assign($('picker').style,{left:(left-6)*100/w+'%',top:0,width:(right-left+12)*100/w+'%',height:(bottom+6)*100/h+'%'})
  $('picker').setAttribute('aria-valuemin','1')
  $('picker').setAttribute('aria-valuemax',span)
  showDay(whichDay,document.activeElement===$('picker'))
}
function showDay(i,visible=true){
  if(!coords)return
  whichDay=Math.max(0,Math.min(span-1,i))
  const {x,y,w,h}=coords,point=x(whichDay),v=stats[metric].line[whichDay],p=stats[metric].prior[whichDay]
  $('picker').setAttribute('aria-valuenow',whichDay+1)
  $('picker').setAttribute('aria-valuetext',dayLabel(180-span+whichDay)+', '+big(v)+', previous '+big(p))
  $('tip').hidden=!visible
  $('cursor').setAttribute('visibility',visible?'visible':'hidden')
  if(!visible)return
  $('cursor').setAttribute('transform','translate('+point+' 0)')
  $('cursor').children[1].setAttribute('cy',y(v))
  $('tip').innerHTML='<strong>'+measures[metric].label+'</strong>'+dayLabel(180-span+whichDay)+'<b>'+big(v)+'</b><br>'+dayLabel(180-2*span+whichDay)+'<b>'+big(p)+'</b><br><span>Open day in log →</span>'
  $('tip').style.left=Math.min(w-$('tip').offsetWidth,point<w*.54?point+12:Math.max(0,point-$('tip').offsetWidth-12))+'px'
  $('tip').style.top=Math.max(0,(h-$('tip').offsetHeight)/2-9)+'px'
}
function pointAt(e){const rect=$('plot').getBoundingClientRect();return Math.round((span-1)*(e.clientX-rect.left-coords.left)/(coords.right-coords.left))}
$('picker').onpointermove=e=>showDay(pointAt(e))
$('picker').onpointerleave=()=>showDay(whichDay,document.activeElement===$('picker'))
$('picker').onfocus=()=>showDay(whichDay)
$('picker').onblur=()=>showDay(whichDay,false)
$('picker').onclick=e=>{showDay(pointAt(e));inspect(180-span+whichDay)}
$('picker').onkeydown=e=>{
  const map={ArrowLeft:whichDay-1,ArrowRight:whichDay+1,ArrowUp:whichDay+1,ArrowDown:whichDay-1,Home:0,End:span-1}
  if(Object.hasOwn(map,e.key)){e.preventDefault();showDay(map[e.key])}
  if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect(180-span+whichDay)}
  if(e.key==='Escape')showDay(whichDay,false)
}
new ResizeObserver(drawChart).observe($('plot'))
function breakdown(){
  const map=new Map()
  if(metric>=2)days.slice(-span).forEach(annotateRequests)
  for(const row of records(measures[metric].source)){
    if(metric===3&&!row.failed)continue
    for(const key of [row[group]].flat()){
      if(!map.has(key))map.set(key,[])
      map.get(key).push(row)
    }
  }
  ranked=Array.from(map,([name,rows])=>({name,count:value(rows,metric)})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name))
  $('rank-title').textContent=group==='auth'?(metric===4?'Latency by method':metric===3?'Errors by method':'Calls by method'):metric===4?'Slowest '+groups[group][0].toLowerCase():groups[group][2]
  $('col-name').textContent=groups[group][1]
  $('col-value').textContent=measures[metric].col
  rankPage(rankIndex)
}
function rankPage(page){
  rankIndex=page
  const start=page*size
  $('ranks').innerHTML=ranked.slice(start,start+size).map(({name,count},i)=>{
    const key=group==='tool'?toolIcons[tools.indexOf(name)]:group==='op'?'icon-operations':group==='client'?'icon-reports':group==='auth'?'icon-access':'icon-directory'
    return '<button class="rank" data-rank="'+(start+i)+'" title="View matching records"><span>'+icon(key,'stamp')+name+'</span><strong>'+big(count)+'</strong>'+icon('diagonal','chev')+'<i style="--bar:'+count*100/ranked[0].count+'%"></i></button>'
  }).join('')||'No matching activity'
  $('range').textContent=(ranked.length?start+1:0)+'–'+Math.min(start+size,ranked.length)+' of '+ranked.length
  pager($('rankpages'),page,Math.ceil(ranked.length/size),rankPage,'ranking page')
}
function header(){
  document.querySelectorAll('[data-view]').forEach(b=>{
    if(b.dataset.view===view){b.setAttribute('aria-current','page');$('title').textContent=b.textContent}
    else b.removeAttribute('aria-current')
  })
  $('period').innerHTML=icon('calendar')+period(180-span,179)+', 2026 · UTC'
  setPressed('[data-days]',b=>+b.dataset.days===span)
  $('tlsSummary').hidden=view!=='overview'
  $('deskInfo').title=view==='registry'?'About the Tool and App Registry':view==='audit'?'About the Audit Log':'About these metrics'
  $('deskInfo').setAttribute('aria-label',$('deskInfo').title)
  $('overview').hidden=view!=='overview'
  $('logs').hidden=view==='overview'||view==='registry'
  $('registry').hidden=$('regScope').hidden=view!=='registry'
  document.querySelector('.dates').hidden=view==='registry'
    $('deskInfo').hidden=false
  $('adminNavigation').hidden=false
  document.title=$('title').textContent+' · SOCTools Web'
}
function openView(v,day=null,filter=null,errors=false,kind='all'){
  const next=document.querySelector('[data-view="'+v+'"]')
  if(next && next.pathname!==location.pathname)history.pushState(null,'',next.getAttribute('href'))
  view=v
  header()
  $('logs').toggleAttribute('data-usage',v!=='overview')
  $('logs').toggleAttribute('data-api',v==='api')
  $('logs').toggleAttribute('data-audit',v==='audit')
  $('auditFilter').hidden=$('refreshAudit').hidden=v!=='audit'
  $('auditChips').hidden=true
  $('authFilter').hidden=v!=='api'
  $('apiAuth').value='all'
  $('activityType').hidden=v!=='tools'
  $('export').hidden=v==='overview'
  $('kind').value=kind
  if(v==='overview'){renderMetrics();changeMetric(metric,false);return}
  if(v==='registry')return registryView.open()
  limitDay=day;limitGroup=filter
  $('deskSearch').value=''
  if(v==='audit')return openAudit()
  $('deskSearch').placeholder=v==='tools'?'Tool, app or caller':'Endpoint, client or ID'
  $('deskSearch').setAttribute('aria-label',$('deskSearch').placeholder)
  $('outcome').innerHTML=options(v==='api'?apiResults:[['any','All results'],['ok','Completed'],['fail','Failed']])
  $('outcome').value=errors?'fail':'any'
  const columns=v==='tools'?['Time (UTC)','Tool or app','Action','Caller','Result','Duration']:['Time (UTC)','Operation','Client','Authentication','HTTP','Duration']
  $('thead').innerHTML='<tr>'+columns.map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr>'
  if(v==='api')setupApiFilter(filter)
  filterLog()
}
function inspect(day=null,filter=null){
  openView(measures[metric].source,day,filter,metric===3,metric<2?'Tool':'all')
  $('back').focus({preventScroll:true})
}
function filterLog(){
  if(view==='audit')return filterAudit()
  const query=$('deskSearch').value.toLowerCase().trim(),status=$('outcome').value
  const source=view==='tools'?'activity':'api',kind=$('kind').value
  const auth=$('apiAuth').value
  if(view==='api')days.slice(-span).forEach(annotateRequests)
  const feed=limitDay==null?records(source):days[limitDay][source]
  results=feed.filter(r=>{
    if(view==='api')return matchesApi(r,query,status,auth)
    if(kind!=='all'&&kind!==r.kind)return false
    if(limitGroup&&![r[limitGroup.key]].flat().includes(limitGroup.name))return false
    if(status!=='any'&&r.failed!==(status==='fail'))return false
    return !query||[r.tool,r.user,r.caller,r.id].some(v=>String(v).toLowerCase().includes(query))
  })
  const chips=[['day',limitDay!=null?dayLabel(limitDay):null],['group',limitGroup?.name]]
  if(view==='api')chips.push(['other',extraFilter?.name])
  $('chips').innerHTML=chips.map(([k,v])=>v?'<button class="chip" data-remove="'+k+'" aria-label="Remove filter '+v+'">'+v+icon('close')+'</button>':'').join('')
  if(view==='tools')renderUsageSummary()
  else renderApiSummary()
  $('reset').disabled=!(kind!=='all'||query||limitGroup||limitDay!=null||status!=='any'||(view==='api'&&(extraFilter||auth!=='all'||apiSort.field!=='time'||apiSort.asc)))
  logPage(0)
}
function openLogDetail(dialog,index){
  dialog.dataset.index=index
  dialog.showModal()
}
const logDialogs=[$('eventDetail'),$('apiDetail'),$('auditDetail')]
for(const dialog of logDialogs)dialog.addEventListener('close',()=>{
  // A resize may have rebuilt the page while the modal was open.
  const attr=dialog.dataset.trigger||'detail'
  const trigger=$('rows').querySelector('[data-'+attr+'="'+dialog.dataset.index+'"]')
  if(trigger&&document.activeElement!==$('deskSearch'))trigger.focus({preventScroll:true})
  delete dialog.dataset.index
})
function logPage(page){
  const head=$('thead').getBoundingClientRect()
  const footer=$('logs').querySelector('.rankfoot')
  const room=innerHeight-head.bottom-footer.offsetHeight-Math.max(56,innerHeight*.085)
  const n=Math.max(4,Math.floor(room/(head.height+3)))
  const current=logDialogs.find(dialog=>dialog.open)
  if(current)page=Math.floor(Number(current.dataset.index)/n)
  const max=Math.ceil(results.length/n)
  logIndex=Math.min(Math.max(0,max-1),page)
  const start=logIndex*n
  $('rows').innerHTML=results.slice(start,start+n).map((r,i)=>{
    const stamp=dayLabel(r.day)+' · '+new Date(r.second*1000).toISOString().slice(11,19)
    if(view==='audit')return auditRow(r,stamp,start+i)
    if(view==='tools')return usageRow(r,stamp,start+i)
    return apiRow(r,stamp,start+i)
  }).join('')||'<tr><td colspan="'+(view==='audit'?5:6)+'" class="empty">No records match these filters.</td></tr>'
  $('pagination').textContent=(results.length?number(start+1):0)+'–'+number(Math.min(start+n,results.length))+' of '+number(results.length)
  pager($('logpages'),logIndex,max,logPage,'log page')
}
$('openlog').onclick=()=>inspect()
$('group').onchange=e=>{group=e.target.value;rankIndex=0;breakdown()}
$('metrics').onclick=e=>{const b=e.target.closest('[data-metric]');if(b)changeMetric(+b.dataset.metric)}
$('ranks').onclick=e=>{const b=e.target.closest('[data-rank]');if(b)inspect(null,{key:group,name:ranked[+b.dataset.rank].name})}
$('chips').onclick=e=>{
  const b=e.target.closest('[data-remove]')
  if(!b)return
  if(b.dataset.remove==='day')limitDay=null
  else if(b.dataset.remove==='other')extraFilter=null
  else limitGroup=null
  filterLog()
  $('deskSearch').focus()
}
$('apiAuth').onchange=$('kind').onchange=$('outcome').onchange=filterLog
$('deskSearch').oninput=filterLog
$('reset').onclick=()=>{if(view==='audit')resetAudit();else openView(view);$('deskSearch').focus()}
$('back').onclick=()=>{openView('overview');document.querySelector('[data-metric="'+metric+'"]').focus({preventScroll:true})}
// Fixed fictional monitor output. Independent of reporting filters, local time and network.
const sampleNow=Date.UTC(2026,10,30,12)
const siteTls=Object.freeze({
  status:'valid',checkedAt:sampleNow-2*60000,freshUntil:sampleNow+13*60000,
  expiresAt:Date.UTC(2027,1,10,12)
})
function tlsHealth(snapshot,now){
  const {status,checkedAt,freshUntil,expiresAt}=snapshot||{}
  const stamp=t=>Number.isFinite(t)&&Number.isFinite(new Date(t).getTime())
  const unknown={label:'Unavailable',tone:'unknown',left:'',checked:null,expires:null}
  if(!stamp(now)||!stamp(checkedAt)||checkedAt>now||!stamp(freshUntil)||freshUntil<=checkedAt)return unknown
  if(freshUntil<=now)return {...unknown,label:'Check overdue',tone:'warning',checked:checkedAt}
  if(!['valid','expiring','expired','invalid'].includes(status))return {...unknown,checked:checkedAt}
  if(status==='invalid')return {...unknown,label:'Invalid',tone:'danger',checked:checkedAt,expires:stamp(expiresAt)?expiresAt:null}
  if(!stamp(expiresAt))return {...unknown,checked:checkedAt}
  const dates={checked:checkedAt,expires:expiresAt}
  if(expiresAt<=now)return {...dates,label:'Expired',tone:'danger',left:''}
  if(status==='expired')return {...unknown,checked:checkedAt}
  const daysLeft=Math.floor((expiresAt-now)/dayMs)
  const left=daysLeft?number(daysLeft)+(daysLeft===1?' day left':' days left'):'Under 1 day'
  return {...dates,left,label:status==='expiring'?'Expiring soon':'Valid',tone:status==='expiring'?'warning':'ok'}
}
function tlsStamp(t){
  if(t===null)return 'Unavailable'
  const d=new Date(t)
  return month[d.getUTCMonth()]+' '+d.getUTCDate()+', '+d.getUTCFullYear()+' · '+d.toISOString().slice(11,16)+' UTC'
}
function renderTls(snapshot,now){
  const v=tlsHealth(snapshot,now)
  $('tlsSummary').dataset.tone=$('tlsDetail').dataset.tone=v.tone
  $('tlsState').textContent=$('tlsHealth').textContent=v.label
  $('tlsDays').textContent=v.left
  $('tlsDays').hidden=!v.left
  $('tlsRemaining').textContent=v.left||({unknown:'No current health report',danger:'Contact the infrastructure team',warning:'Waiting for a fresh report'}[v.tone])
  $('tlsExpires').textContent=tlsStamp(v.expires)
  $('tlsChecked').textContent=tlsStamp(v.checked)
}
renderTls(siteTls,sampleNow)
$('tlsSummary').onclick=()=>$('tlsDetail').showModal()
$('closeTls').onclick=()=>$('tlsDetail').close()

$('deskInfo').onclick=()=>$(view==='registry'?'regHelp':view==='audit'?'auditHelp':'about').showModal()
$('dismiss').onclick=()=>$('about').close()
document.querySelectorAll('[data-days]').forEach(b=>b.onclick=()=>{
  if(+b.dataset.days===span)return
  span=+b.dataset.days;rankIndex=0
  prepare()
  header()
  if(view==='overview'){renderMetrics();changeMetric(metric)}else{limitDay=null;filterLog();auditFilterLog()}
})
function sizeReport(){
  if(!days.length)return
  if(view==='registry')registryView.resize()
  else if(view!=='overview')logPage(logIndex)
}
window.addEventListener('resize',sizeReport)
document.fonts.ready.then(sizeReport)
