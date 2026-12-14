// This entire page models a site admin. Only fixed, fictional events are used.
// Generate app events separately so they never change the tool/API chart histories.
const appCatalog=[
  ['Case Queue','View case','Update case','Assign case'],
  ['Task Tracker','Create task','Update task','Close task'],
  ['Review Desk','View decision','Save review','Approve review']
]
const outcomeLabel=r=>r.failed?'Failed':'Completed'
function activityCounts(rows){
  const runs=rows.reduce((n,r)=>n+Number(r.kind==='Tool'),0)
  return [rows.length,runs,rows.length-runs,new Set(rows.map(r=>r.caller)).size,rows.reduce((n,r)=>n+Number(r.failed),0)]
}
function renderUsageSummary(){
  const labels=['actions','tool runs','app actions','callers','failed']
  $('summary').innerHTML=activityCounts(results).map((n,i)=>'<span><strong>'+number(n)+'</strong> '+labels[i]+'</span>').join('')
  $('export').disabled=!results.length
}
function usageRow(r,time,i){
  const app=r.kind==='App',symbol=app?'icon-cases':toolIcons[tools.indexOf(r.tool)]
  return '<tr><td><button data-detail="'+i+'" aria-haspopup="dialog" title="View action details">'+time+'</button></td>'+
    '<td><button class="'+(app?'app':'tool')+'" data-item="'+i+'" title="Filter by '+r.tool+'">'+icon(symbol,'stamp')+r.tool+'</button></td>'+
    '<td>'+r.action+'</td><td>'+r.user+'</td><td class="'+(r.failed?'fail':'ok')+'">'+outcomeLabel(r)+'</td><td>'+r.ms+' ms</td></tr>'
}
$('rows').onclick=e=>{
  const b=e.target.closest('button')
  if(!b||view!=='tools')return
  if(b.hasAttribute('data-item')){
    limitGroup={key:'tool',name:results[+b.dataset.item].tool}
    filterLog()
    $('chips').querySelector('[data-remove="group"]').focus()
    return
  }
  const r=results[+b.dataset.detail]
  $('eventFields').replaceChildren(...[
    [r.kind,r.tool],['Action',r.action],['Time (UTC)',stampUTC(r).replace('T',' ').slice(0,-1)],['Event ID',r.id],
    ['Caller',r.user+' · '+r.caller],['Source reference','SRC-'+padded(r.actor+51)],['Result',outcomeLabel(r)],['Duration',r.ms+' ms']
  ].map(([key,val])=>{
    const pair=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=key;dd.textContent=val;pair.append(dt,dd);return pair
  }))
  prepareAudit()
  const evidence=auditByUsage.get(r.id)
  $('findAudit').hidden=!evidence
  $('findAudit').dataset.ref=evidence?.id||''
  openLogDetail($('eventDetail'),+b.dataset.detail)
}
$('closeEvent').onclick=()=>$('eventDetail').close()

// These eight fields are the complete export projection. Never export the table
// markup, user-entered search text, raw events, caller names or source references.
const exportHeaders=['Event ID','Time (UTC)','Type','Tool or app','Action','Caller ID','Result','Duration (ms)']
function exportRow(r){return [r.id,stampUTC(r),r.kind,r.tool,r.action,r.caller,outcomeLabel(r),r.ms]}
function csvCell(value){
  const s=String(value)
  // All sample labels are from a fixed catalog. Fail closed for unsupported cells.
  if(/[\u0000-\u001f\u007f]/u.test(s)||/^[=+@-]/u.test(s.normalize('NFKC').trimStart()))throw Error('Invalid field')
  return '"'+s.replaceAll('"','""')+'"'
}
function csvFile(rows,report){
  const lines=[report.headers,...rows.map(report.project)].map(row=>row.map(csvCell).join(','))
  return new Blob(['\ufeff',lines.join('\r\n'),'\r\n'],{type:'text/csv;charset=utf-8'})
}
const downloadReports={
  tools:{name:'Tool Usage',noun:'action',title:'Export tool and app activity',filter:'kind',sheet:'Actions',headers:exportHeaders,
    project:exportRow,get summary(){return toolSummary},widths:[21,27,13,26,23,17,17,21],
    note:'Sample files use caller IDs. They exclude names, IP addresses, inputs and outputs.'},
  api:{name:'API Usage',noun:'request',title:'Export API requests',filter:'apiAuth',sheet:'Requests',get headers(){return apiHeaders},
    project:r=>apiRowValues(r),get summary(){return apiSummary},widths:[21,27,14,26,36,24,22,17,18,30,21,22],
    note:'Sample files use route templates and caller IDs. They exclude request bodies, responses, IP addresses and credentials.'},
  audit:{name:'Audit Log',noun:'event',title:'Export audit events',filter:'auditType',sheet:'Events',get headers(){return auditHeaders},
    project:r=>auditRowValues(r),get summary(){return auditSummary},widths:[19,27,25,28,17,18,18,22,17,24,14,18],
    note:'Sample files use actor and target IDs. They exclude personal names, source addresses, raw data and change values.'}
}
const scopeLabel=()=> (limitDay==null?period(180-span,179):dayLabel(limitDay))+', 2026 · UTC'
$('export').onclick=()=>{
  if(!downloadReports[view]||!results.length)return
  const {title,noun,note,filter}=downloadReports[view]
  $('exportStatus').hidden=true
  $('exportTitle').textContent=title
  $('exportCount').textContent=number(results.length)+' matching '+noun+(results.length===1?'':'s')+' across all pages'
  $('exportDialog').querySelector('[data-format="csv"] small').textContent='Matching '+noun+'s'
  $('exportDialog').querySelector('[data-format="xlsx"] small').textContent='Summary and matching '+noun+'s'
  $('exportNote').textContent=note
  const filters=[scopeLabel(),$(filter).selectedOptions[0].text,$('outcome').selectedOptions[0].text]
  if(limitGroup)filters.push(limitGroup.name)
  if(view==='api'&&extraFilter)filters.push(extraFilter.name)
  if(view==='audit'){
    if(auditActor)filters.push('Actor · '+auditActor.id)
    if(auditTarget)filters.push('Target · '+auditTarget.id)
  }
  if($('deskSearch').value.trim())filters.push('Search applied')
  $('exportScope').textContent=filters.join(' · ')
  $('exportDialog').showModal()
}
$('closeExport').onclick=()=>$('exportDialog').close()
$('exportDialog').addEventListener('click',e=>{
  const b=e.target.closest('[data-format]')
  if(!b||!downloadReports[view]||!results.length||!$('exportDialog').open)return
  const report=downloadReports[view],ext=b.dataset.format
  const evidence={report:view,count:results.length,format:ext==='csv'?'CSV':'Excel',period:scopeLabel()}
  exportAudit(evidence,'Export requested')
  try{
    const blob=ext==='csv'?csvFile(results,report):excelFile(results,scopeLabel(),report)
    exportAudit(evidence,'Export prepared')
    const a=document.createElement('a')
    const stamp=i=>date(i).toISOString().slice(0,10)
    const range=limitDay===null?stamp(180-span)+'_to_'+stamp(179):stamp(limitDay)
    a.download='SOCTools-'+report.name.replace(' ','-')+'-Sample-'+range+'.'+ext
    a.href=URL.createObjectURL(blob)
    document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    exportAudit(evidence,'Download started')
    $('exportDialog').close()
    $('announce').textContent='Prepared '+number(results.length)+' matching '+report.noun+'s for '+(ext==='csv'?'CSV':'Excel')+' download.'
  }catch{
    exportAudit(evidence,'Export failed')
    $('exportStatus').hidden=false
    $('exportStatus').textContent='Could not prepare this sample. Check the selected range and try again.'
  }
})
