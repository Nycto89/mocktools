// The offline review uses a fixed, fictional UTC history. Only approved display
// fields are projected into the log. No submitted values or arbitrary payloads.
const families={
  access:['Access changes','icon-access'],accounts:['Accounts','icon-directory'],
  sensitive:['Sensitive access','icon-cases'],exports:['Exports','icon-reports'],
  review:['Audit access','search'],security:['Security','icon-detection'],
  registry:['Registry','icon-operations']
}
const auditOutcomes=['Succeeded','Denied','Failed','Pending']
const auditReports={tools:{name:'Tool Usage Log',id:'RPT-01'},api:{name:'API Usage Log',id:'RPT-02'},audit:{name:'Audit Log',id:'RPT-03'}}
const admin=actor(246,'Site admin'),secondAdmin=actor(43,'Site admin')
const manager=actor(86,'Team manager')
const noIdentity={name:'Unverified',id:'Unknown',role:'Unauthenticated'}
const systemActor={name:'Account service',id:'SVC-0012',role:'Workload'}
const sampleRegistry={
  'Case Queue':{id:'APP-014',classification:'Confidential PII',revision:'REV-14'},
  'Directory Lookup':{id:'TOOL-012',classification:'Confidential PII',revision:'REV-09'},
  'AD Group Members':{id:'TOOL-005',classification:'Internal',revision:'REV-05'}
}
const auditHistory=[],queuedEvents=[]
let nextAudit=0,sessionTick=0
const auditByUsage=new Map()
function makeAudit(day,second,family,action,by,target,result,reason,attrs={}){
  const key=padded(++nextAudit,5)
  const self=target.id===by.id&&by.id!=='Unknown'
  const record={day,second,id:'AUD-'+key,corr:'COR-A'+key,family,action,by,target,result,reason,self,
    origin:by===noIdentity?'Unverified':by===systemActor?'Workload':'SRC-'+padded(Number(by.id.slice(4))+50),...attrs}
  if(result!=='Succeeded'&&record.change)throw Error('Only completed changes may include state')
  return Object.freeze(record)
}
const addAudit=(...args)=>auditHistory.push(makeAudit(...args))
function recordProtectedUse(row){
  const active=sampleRegistry[row.tool]
  if(!active)return
  // The older directory events keep the revision in force before Nov 16.
  const policy=active.id==='TOOL-012'&&row.day<165?{...active,revision:'REV-08'}:active
  const isTool=row.kind==='Tool'
  const action=isTool?'Tool execution':row.action==='View case'?'Protected read':'Case change'
  const reason=row.failed?'The operation returned a failure. The event contains no submitted or returned values.':
    isTool?'The caller ran a high-sensitivity tool.':'The caller completed an operation in a high-sensitivity app.'
  const record=makeAudit(row.day,row.second,'sensitive',action,actor(row.actor),{id:policy.id,name:row.tool},
    row.failed?'Failed':'Succeeded',reason,{usageId:row.id,scope:row.action,classification:policy.classification,
      sensitivity:'High',revision:policy.revision,details:[['Operation',row.action],['Usage event',row.id],
        ['Tool sensitivity','High'],['Data classification',policy.classification],['Registry revision',policy.revision]]})
  auditHistory.push(record)
  auditByUsage.set(row.id,record)
}
const team={name:'Fraud Review',id:'TEAM-04'}
function prepareAudit(){
  if(auditHistory.length)return
  for(let d=90;d<=179;d++){
    days[d].activity.forEach(recordProtectedUse)
    const subject=actor(258+d-90)
    if(d%3===0)addAudit(d,35200,'access','Role assigned',manager,subject,'Succeeded',
      'The manager assigned a team role. Other team grants are unchanged.',{scope:team.name,change:['No team roles','Case reviewer'],details:[['Team',team.name],['Change ID','CHG-'+d+'-1']]})
    if(d%4===0)addAudit(d,47311,'accounts','Key replaced',actor(75+d),actor(75+d),'Succeeded',
      'The original personal key was revoked when the replacement was issued.',{details:[['Active keys','1'],['Revocation','Completed']]})
    if(d%4===1)addAudit(d,63135,'security','Sign-in rejected',noIdentity,{name:'SOCTools',id:'SITE-01'},'Denied',
      'Authentication did not establish an identity. No session was created.')
    if(d%5===1)addAudit(d,36560,'access','Region updated',manager,subject,'Succeeded',
      'The manager changed a member’s profile region. This change applies across teams.',{scope:team.name,change:['NAM','EUR'],details:[['Team',team.name],['Region source','Manager override']]})
    if(d%6===0)addAudit(d,34233,'exports','Export prepared',secondAdmin,auditReports.api,'Succeeded',
      'The matching API request rows were prepared for export.',{details:[['Format','CSV'],['Rows',String(40+d)]],format:'CSV',count:40+d})
    if(d%5===3)addAudit(d,29983,'review','Audit log viewed',secondAdmin,auditReports.audit,'Succeeded',
      'A site administrator opened the restricted event list.')
    if(d%7===3)addAudit(d,62118,'access','Manager removal',manager,manager,'Denied',
      'The team must retain a manager. Only a site admin can remove the last one.',{scope:team.name,details:[['Team',team.name],['Self-change','Yes']]})
    if(d%9===4)addAudit(d,51311,'exports','Export failed',admin,auditReports.tools,'Failed',
      'File preparation failed. No file was made available.',{format:'Excel',details:[['Format','Excel'],['Reason','Job interrupted']]})
  }
  const add=(time,...args)=>addAudit(179,time,...args)
  add(85922,'access','Site admin granted',admin,actor(371),'Succeeded',
    'The administrator granted site-wide access from Users.',{change:['Standard user','Site admin'],details:[['Change ID','CHG-8031'],['Self-change','No']]})
  add(84804,'access','Region change',manager,manager,'Denied',
    'A team manager cannot edit their own region. The profile was unchanged.',{scope:team.name,details:[['Team',team.name],['Self-change','Yes']]})
  add(84234,'exports','Export prepared',secondAdmin,auditReports.api,'Succeeded',
    'The filtered request report was prepared for the requesting site admin.',
    {corr:'COR-F214',format:'Excel',count:25,details:[['Format','Excel'],['Rows','25'],['Report job','JOB-214']]})
  add(84242,'exports','Download started',secondAdmin,auditReports.api,'Succeeded',
    'The report was released to the requesting administrator. Local file saving is not observable.',
    {corr:'COR-F214',format:'Excel',count:25,details:[['Format','Excel'],['Rows','25'],['Report job','JOB-214']]})
  add(83563,'access','Team role granted',manager,actor(368),'Succeeded',
    'The manager added a second role. Existing grants remain active.',
    {scope:team.name,change:['Triage','Triage and reviewer'],details:[['Team',team.name],['Change ID','CHG-8029']]})
  add(82940,'review','Audit search',admin,auditReports.audit,'Succeeded',
    'The administrator filtered the audit history. Search text is excluded.',{details:[['Category','Access changes'],['Window','7 days']]})
  const subject=actor(384),corr='COR-O731'
  add(82560,'accounts','Sign-in blocked',secondAdmin,subject,'Succeeded',
    'Manual offboarding blocked new sign-ins, including OIDC callbacks.',{corr,change:['Active','Blocked'],details:[['Change ID','CHG-8028']]})
  add(82563,'accounts','Sessions ended',systemActor,subject,'Succeeded',
    'The account service closed two sessions and revoked the active key.',{corr,details:[['Initiated by',secondAdmin.id],['Key revocation','Completed']]})
  add(82569,'accounts','Account offboarded',secondAdmin,subject,'Succeeded',
    'The account is blocked. Sessions ended, the key was revoked, grants were cleared and history was retained.',
    {corr,change:['3 grants','No grants'],details:[['Sessions ended','2'],['Key revoked','Yes'],['Change ID','CHG-8028'],['Last manager impact','None']]})
  add(80402,'access','Tool assigned',admin,team,'Succeeded',
    'An administrator added Directory Lookup to the team catalog. Member assignments still depend on roles.',
    {scope:team.name,change:['Unavailable','Available to team'],details:[['Tool','Directory Lookup'],['Change ID','CHG-8027']]})
  add(77401,'security','Tool access denied',actor(312),{name:'Directory Lookup',id:'TOOL-012'},'Denied',
    'Effective access did not include this tool. No execution was recorded.',{sensitivity:'High',classification:'Confidential PII',details:[['Tool sensitivity','High'],['Data classification','Confidential PII']]})
  add(75537,'accounts','Offboarding started',admin,actor(389),'Pending',
    'The local sign-in block is active. The service has not confirmed session cleanup.',{details:[['Sign-in','Blocked'],['Session cleanup','Pending']]})
  addAudit(178,66525,'accounts','Account restored',secondAdmin,actor(381),'Succeeded',
    'The original identity can sign in again. Prior grants, credentials and sessions remain inactive.',
    {change:['Blocked','Active'],details:[['Initial grants','0'],['Active keys','0']]})
  for (const c of sample.changes) {
    const by=actor(c.actor)
    const target=c.target.startsWith('USR-')?actor(+c.target.slice(4)-1):{id:c.target,name:c.target}
    addAudit(179,Math.min(86399,86000+c.serial),c.target.startsWith('TEAM-')?'access':'accounts',c.action,
      by,target,'Succeeded','Demo workspace change. No live account or credential was modified.')
  }
  auditHistory.sort((a,b)=>b.day-a.day||b.second-a.second||b.id.localeCompare(a.id))
}
// Show an immutable snapshot until the reviewer refreshes or reopens the log.
// Keep search strings, caller names in download files, and origin data out of
// new audit payloads. This is a tab-local simulation, never an evidence store.
function queueAudit(family,action,target,result,reason,attrs={},by=reviewer){
  prepareAudit()
  const tick=++sessionTick
  const r=makeAudit(179,Math.min(86399,86210+tick),family,action,by,target,result,reason,attrs)
  queuedEvents.push(r)
  return r
}
function auditReview(action,reason,attrs={}){
  queueAudit('review',action,auditReports.audit,'Succeeded',reason,attrs)
}
function mergeAudit(){
  if(queuedEvents.length)auditHistory.unshift(...queuedEvents.splice(0).reverse())
}
function exportAudit(start,phase){
  const {report,format,count,period,corr}=start
  const state=phase==='Export failed'?'Failed':'Succeeded'
  const reason=({'Export requested':'The reviewing administrator requested all matching rows.',
    'Export prepared':'The sample file was prepared from the filtered event list.',
    'Download started':'The file was offered to the browser. Local file saving is not observable.',
    'Export failed':'The sample could not complete the export.'})[phase]
  const event=queueAudit('exports',phase,auditReports[report],state,reason,
    {format,count,...(corr?{corr}:{}),details:[['Format',format],['Rows',number(count)],['Report period',period],['Report ID',auditReports[report].id]]})
  start.corr=event.corr
}
let auditActor=null,auditTarget=null
function openAudit(){
  prepareAudit()
  mergeAudit()
  $('chips').replaceChildren()
  $('deskSearch').placeholder='Actor, target or event ID'
  $('deskSearch').setAttribute('aria-label','Search events by actor, target, action or ID')
  $('auditType').innerHTML=options([['all','All events'],...Object.entries(families).map(([k,v])=>[k,v[0]]),['self','Self-changes']])
  $('outcome').innerHTML=options([['any','All outcomes'],...auditOutcomes.map(v=>[v,v])])
  $('thead').innerHTML='<tr>'+['Time (UTC)','Event','Actor','Target','Outcome'].map(name=>'<th scope="col">'+name+'</th>').join('')+'</tr>'
  resetAudit()
  auditReview('Audit log viewed','The administrator opened the audit event list.',{details:[['Report window',span+' days'],['Matching events',number(results.length)]]})
}
function resetAudit(){
  auditActor=auditTarget=null
  $('auditType').value='all'
  $('outcome').value='any'
  $('deskSearch').value=''
  filterAudit()
}
function auditFilterLog(){
  if(view!=='audit')return
  const f=$('auditType').value
  const family=f==='all'?'All events':f==='self'?'Self-changes':families[f][0]
  auditReview('Audit search','The administrator filtered the event list. Search terms are excluded.',{
    details:[['Report window',span+' days'],['Category',family],['Matching events',number(results.length)],['Search applied',$('deskSearch').value.trim()?'Yes':'No']]})
}
function filterAudit(){
  const query=$('deskSearch').value.toLowerCase().trim(),kind=$('auditType').value,state=$('outcome').value
  results=auditHistory.filter(r=>{
    if(r.day<180-span)return false
    if(kind==='self'?!r.self:kind!=='all'&&r.family!==kind)return false
    if(state!=='any'&&r.result!==state)return false
    if(auditActor&&r.by.id!==auditActor.id||auditTarget&&r.target.id!==auditTarget.id)return false
    if(!query)return true
    // An exact event ID must not also match a review of that event.
    if(/^aud-\d{5,}$/.test(query))return r.id.toLowerCase()===query
    return [r.id,r.corr,r.action,r.by.name,r.by.id,r.by.role,r.target.name,r.target.id,r.scope,r.usageId,
      r.classification,r.sensitivity,r.format,r.result,families[r.family][0],...(r.details||[]).map(p=>p[1])]
      .some(t=>t&&String(t).toLowerCase().includes(query))
  })
  const filters=[['Actor',auditActor],['Target',auditTarget]].filter(([,v])=>v)
  $('auditChips').innerHTML=filters.map(([key,t])=>'<button class="chip" data-clear-audit="'+key+'" aria-label="Remove '+key.toLowerCase()+' filter '+t.name+'">'+key+' · '+t.name+icon('close')+'</button>').join('')
  $('auditChips').hidden=!filters.length
  const counts=[[results.length,'event'],[results.filter(r=>r.change).length,'change'],
    [results.filter(r=>r.family==='sensitive').length,'sensitive operation'],[results.filter(r=>r.result==='Denied').length,'denied',true],
    [results.filter(r=>r.result==='Failed').length,'failed',true],[results.filter(r=>r.result==='Pending').length,'pending',true]]
  $('summary').innerHTML=counts.map(([n,word,fixed])=>'<span><strong>'+number(n)+'</strong> '+word+(fixed||n===1?'':'s')+'</span>').join('')
  $('reset').disabled=!(kind!=='all'||query||state!=='any'||filters.length)
  $('export').disabled=!results.length
  logPage(0)
}
function auditRow(r,time,i){
  const filter=(field,t)=>t.id==='Unknown'?'<span>Unverified</span>':'<button data-filter="'+field+'" data-index="'+i+'" title="Filter by '+field+' · '+t.id+'">'+t.name+'</button>'
  return '<tr data-family="'+r.family+'" data-result="'+r.result+'"><td><button data-detail="'+i+'" aria-haspopup="dialog" title="Inspect audit event">'+time+'</button></td>'+
    '<td><button class="audit-event" data-audit="'+i+'" aria-haspopup="dialog" title="'+families[r.family][0]+'">'+icon(families[r.family][1])+r.action+'</button></td>'+
    '<td>'+filter('actor',r.by)+'</td><td>'+filter('target',r.target)+'</td><td>'+r.result+'</td></tr>'
}
function showAuditEvidence(r){
  $('auditDetail').dataset.family=r.family
  $('auditGlyph').innerHTML=icon(families[r.family][1])
  $('auditCategory').textContent=families[r.family][0]
  $('auditTime').dateTime=stampUTC(r)
  $('auditTime').textContent=stampUTC(r).replace('T',' ').slice(0,-1)+' UTC'
  $('auditName').textContent=r.action
  $('auditResult').textContent=$('auditResult').dataset.result=r.result
  $('auditExplanation').textContent=r.reason
  $('findRegistry').hidden=!registryView.has(r.target.id)
  $('findRegistry').dataset.ref=r.target.id
  $('findUsage').hidden=!r.usageId
  $('findUsage').dataset.ref=r.usageId||''
  $('auditChange').hidden=!r.change
  $('priorValue').textContent=r.change?.[0]||''
  $('newValue').textContent=r.change?.[1]||''
  const evidence=[
    ['Actor',r.by.name,r.by.id],['Target',r.target.name,r.target.id],['Acting role',r.by.role],['Source reference',r.origin],
    ...(r.details||[]),['Event ID',r.id],['Correlation ID',r.corr]
  ]
  $('auditFields').replaceChildren(...evidence.map(([key,val,extra])=>{
    const pair=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=key;dd.textContent=val
    if(extra){const small=document.createElement('small');small.textContent=' · '+extra;dd.append(small)}
    pair.append(dt,dd);return pair
  }))
  const related=auditHistory.filter(o=>o.corr===r.corr).reverse()
  $('auditTrail').hidden=related.length<2
  $('relatedEvents').innerHTML=related.length<2?'':related.map(item=>'<button data-related="'+item.id+'" data-result="'+item.result+'" aria-current="'+(item.id===r.id)+'"><time>'+stampUTC(item).slice(11,19)+'</time><span>'+item.action+'</span><em>'+item.result+'</em></button>').join('')
  auditReview('Audit event viewed','The administrator inspected a single audit event.',{details:[['Reviewed event',r.id],['Category',families[r.family][0]]]})
}
$('relatedEvents').onclick=e=>{
  const b=e.target.closest('[data-related]')
  if(!b||b.getAttribute('aria-current')==='true')return
  const r=auditHistory.find(o=>o.id===b.dataset.related)
  if(!r)return
  showAuditEvidence(r)
  $('relatedEvents').querySelector('[aria-current="true"]').focus({preventScroll:true})
  $('auditDetail').scrollTop=0
}
$('rows').addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(view!=='audit'||!b)return
  if(b.dataset.filter){
    const r=results[+b.dataset.index]
    if(b.dataset.filter==='actor')auditActor=r.by
    else auditTarget=r.target
    filterAudit();auditFilterLog()
    $('auditChips').querySelector('button:last-child').focus()
    return
  }
  const index=+(b.dataset.detail??b.dataset.audit)
  showAuditEvidence(results[index])
  openLogDetail($('auditDetail'),index)
  $('auditDetail').dataset.trigger=b.dataset.audit!=null?'audit':'detail'
  $('auditDetail').scrollTop=0
})
$('auditChips').onclick=e=>{
  const b=e.target.closest('[data-clear-audit]')
  if(!b)return
  if(b.dataset.clearAudit==='Actor')auditActor=null
  else auditTarget=null
  filterAudit();auditFilterLog()
  $('deskSearch').focus()
}
$('closeAudit').onclick=()=>$('auditDetail').close()
$('closeAuditHelp').onclick=()=>$('auditHelp').close()
$('auditType').onchange=()=>{filterAudit();auditFilterLog()}
$('outcome').addEventListener('change',auditFilterLog)
$('deskSearch').addEventListener('change',auditFilterLog)
$('refreshAudit').onclick=()=>{
  mergeAudit();filterAudit()
  auditReview('Audit log refreshed','The administrator loaded the latest available events.',{details:[['Window',span+' days'],['Matching events',number(results.length)]]})
  $('announce').textContent='Audit Log refreshed. '+number(results.length)+' matching events.'
}
// Metadata only. No display names, IPs, source references, user-entered strings,
// rejected values, before/after text, credentials or payloads leave the detail view.
const auditHeaders=['Event ID','Time (UTC)','Category','Event','Actor ID','Target ID','Outcome','Correlation ID','Sensitivity','Classification','Format','Report rows']
const auditRowValues=r=>[r.id,stampUTC(r),families[r.family][0],r.action,r.by.id,r.target.id,r.result,r.corr,r.sensitivity||'—',r.classification||'—',r.format||'—',r.count??'—']
function auditSummary(rows,periodText){
  const line=(label,group)=>[label,group.length,...auditOutcomes.map(v=>group.filter(r=>r.result===v).length)]
  const summary=[
    ['SOCTools   /   Audit Log   /   Sample data'],
    [periodText+'   ·   All matching events across every page'],
    ['Event counts include separate steps of the same operation. Group by correlation ID to review them together.'],
    [],['Category','Events',...auditOutcomes],line('All matches',rows)
  ]
  for(const [family,[label]] of Object.entries(families)){
    const matches=rows.filter(r=>r.family===family)
    if(matches.length)summary.push(line(label,matches))
  }
  return summary
}
function jumpToLog(dialog,destination,id){
  dialog.close()
  openView(destination)
  $('deskSearch').value=id
  filterLog()
  $('deskSearch').focus()
}
$('findUsage').onclick=()=>jumpToLog($('auditDetail'),'tools',$('findUsage').dataset.ref)
$('findAudit').onclick=()=>jumpToLog($('eventDetail'),'audit',$('findAudit').dataset.ref)
