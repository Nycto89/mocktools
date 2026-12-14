
// Standalone design fixtures. No runtime registration, user grants or execution.
const registryView=(()=>{
  const levels=['High','Medium','Low','Unrated']
  const classes=['Confidential PII','Confidential','Internal','Unclassified']
  const assessments=['In scope','Out of scope','Pending']
  const types=['Tool','App']
  const filters=[
    ['regType','type','All types',types],
    ['regLevel','level','All sensitivities',levels],
    ['regData','classification','All classifications',classes],
    ['regPCI','pci','All PCI statuses',assessments]
  ]
  const registry=sample.catalog.map(({id,name,mark,owner,level,classification,pci,revision,types,flow,surface,slug,description},i)=>{
    const type=id.startsWith('APP-')?'App':'Tool'
    const gaps=[]
    if(level==='Unrated')gaps.push('tool sensitivity')
    if(classification==='Unclassified')gaps.push('data classification')
    if(pci==='Pending')gaps.push('PCI assessment')
    const reviewed=dayLabel(172-(i*11)%57)+', 2026'
    const evidence='REC-'+padded(2500+i)
    const operations=type==='Tool'?['Run']:(appCatalog.find(a=>a[0]===name)?.slice(1)||['View','Update'])
    return Object.freeze({id,name,mark,owner,level,classification,pci,revision,types,flow,surface,slug,description,type,gaps,reviewed,evidence,operations})
  }).sort((a,b)=>levels.indexOf(a.level)-levels.indexOf(b.level)||
    classes.indexOf(a.classification)-classes.indexOf(b.classification)||a.name.localeCompare(b.name))
  const recordsById=new Map(registry.map(r=>[r.id,r]))
  // Proposals are local examples. They cannot alter the published records.
  const proposals=new Map()
  const owners=[...new Set(registry.map(r=>r.owner))].sort()
  const editable=[
    ['level','Tool sensitivity',levels.slice(0,-1)],
    ['classification','Data classification',classes.slice(0,-1)],
    ['pci','PCI assessment',assessments.slice(0,-1)],
    ['owner','Accountable owner',owners]
  ]
  const dialog=$('registryDetail')
  const query=$('regSearch')
  const tbody=$('regRows')
  let scope='all',matches=[],start=0,selected=null
  const levelMark=r=>'<span class="regLevel" data-level="'+r.level+'">'+icon(['icon-fraud','icon-access','icon-utility','info'][levels.indexOf(r.level)])+r.level+'</span>'
  const status=r=>proposals.has(r.id)?'<span class="regState pending">Review pending</span>':r.gaps.length?'<span class="regState pending">Needs review</span>':'<span class="regState">Reviewed</span>'
  const row=r=>'<tr data-entry="'+r.id+'" data-level="'+r.level+'">'+
    '<td><button class="'+r.type.toLowerCase()+'" aria-haspopup="dialog" aria-label="Open '+r.name+'"><span>'+icon(r.mark)+'</span><span>'+r.name+'<small>'+r.type+' · '+r.id+'</small></span></button></td>'+
    '<td>'+levelMark(r)+'<small>'+r.classification+'</small></td>'+
    '<td>'+r.owner+'</td><td class="'+(r.pci==='Pending'?'regPending':'')+'">'+r.pci+'</td>'+
    '<td>'+status(r)+'</td><td>'+icon('arrow')+'</td></tr>'
  function renderPage(page){
    const table=$('registry').querySelector('table')
    if(!tbody.querySelector('tr[data-entry]'))tbody.innerHTML=row(registry[0])
    const footer=$('registry').querySelector('.rankfoot')
    const room=innerHeight-table.tHead.getBoundingClientRect().bottom-footer.offsetHeight-Math.max(70,innerHeight*.107)
    const n=Math.max(3,Math.floor(room/tbody.rows[0].getBoundingClientRect().height))
    const max=Math.ceil(matches.length/n)
    const anchor=dialog.open?matches.indexOf(selected):start
    const index=Math.min(Math.max(0,max-1),page??Math.floor(Math.max(0,anchor)/n))
    start=n*index
    tbody.innerHTML=matches.slice(start,start+n).map(row).join('')||'<tr><td class="empty" colspan="6">No tools or apps match these filters.</td></tr>'
    $('regRange').textContent=matches.length?(start+1)+'–'+Math.min(start+n,matches.length)+' of '+matches.length:'0 results'
    pager($('registryPages'),index,max,renderPage,'registry page')
  }
  function applyFilters(){
    const term=query.value.trim().toLowerCase()
    const active=filters.map(([id,attr])=>[attr,$(id).value]).filter(([,v])=>v!=='all')
    matches=registry.filter(r=>(scope==='all'||r.gaps.length||proposals.has(r.id))&&active.every(([k,v])=>r[k]===v)&&
      (!term||[r.name,r.id,r.owner,r.slug,r.description].some(s=>s.toLowerCase().includes(term))))
    $('regFlags').textContent=registry.filter(r=>r.gaps.length||proposals.has(r.id)).length
    setPressed('[data-scope]',b=>b.dataset.scope===scope)
    $('regClear').disabled=!(active.length||term||scope!=='all')
    renderPage(0)
  }
  function clear(){
    scope='all'
    query.value=''
    for(const [id] of filters)$(id).value='all'
    applyFilters()
  }
  $('regCount').textContent=registry.length
  for(const [id,,label,values] of filters){
    $(id).innerHTML=options([['all',label],...values.map(v=>[v,v])])
    $(id).onchange=applyFilters
  }
  query.oninput=applyFilters
  $('regClear').onclick=()=>{clear();query.focus()}
  document.querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>{scope=b.dataset.scope;applyFilters()})
  const fields=entries=>'<dl class="auditFields">'+entries.map(([key,val])=>'<div><dt>'+key+'</dt><dd>'+val+'</dd></div>').join('')+'</dl>'
  const note=(text,pending=false)=>'<p class="regNote'+(pending?' pending':'')+'">'+text+'</p>'
  const gapText=r=>'Review '+new Intl.ListFormat('en').format(r.gaps)+'. Keep only approved metadata while review is pending.'
  function overview(r){
    return fields([['Tool sensitivity',levelMark(r)],['Data classification',r.classification],['Accountable owner',r.owner],
      ['PCI scope',r.pci],['Data types',r.types],['Data handling',r.flow],['Launch',r.surface],['Registry revision',r.revision]])+
      (r.gaps.length?note(gapText(r),true):'')
  }
  function logging(r){
    return fields([['Operation ID'+(r.operations.length>1?'s':''),r.operations.map(op=>r.slug+'.'+op.toLowerCase().replaceAll(' ','-')).join('<br>')],
      ['Logging policy',r.gaps.length?'Metadata only · Review pending':'Metadata only · '+r.revision]])+
      '<h3>Record for each operation</h3><p>UTC time, event and correlation IDs, actor and source references, component ID, operation, revision, authorization decision, outcome and duration.</p>'+
      '<h3>Keep out of logs</h3><p>Submitted values, request and response bodies, returned records, keys, tokens, payment values and raw IP addresses.</p>'+
      note(r.gaps.length?gapText(r):'Check the approved policy for each downstream operation. Export requires separate authorization.',!!r.gaps.length)
  }
  function review(r){
    const request=proposals.get(r.id)
    if(request){
      return '<h3 tabindex="-1" id="proposalTitle">Pending review · '+request.id+'</h3>'+
        fields(request.changes.map(([field,old,value])=>[field,old+' → '+value]))+
        note('This sample proposal stays in this tab until reload. '+r.revision+' and all existing permissions are unchanged.',true)
    }
    return fields([['Owner',r.owner],['Registry revision',r.revision],['Reviewer',r.gaps.length?'Awaiting review':secondAdmin.name],
      ['Review date',r.gaps.length?'Pending':r.reviewed],['Evidence reference',r.gaps.length?'Pending':r.evidence],['PCI assessment',r.pci]])+
      note(r.gaps.length?gapText(r):'Review changes to inputs, outputs, storage or destinations before release. Existing events keep the revision used at execution.',!!r.gaps.length)+
      '<button class="primary" id="proposeReg">Propose changes</button>'
  }
  function propose(){
    const r=selected
    $('regBody').innerHTML='<div class="regForm">'+editable.map(([key,label,values])=>{
      const choices=[...values]
      if(!choices.includes(r[key]))choices.unshift(r[key])
      return '<label>'+label+'<span class="dropdown"><select data-proposal="'+key+'">'+options(choices.map(v=>[v,v]))+'</select>'+icon('down')+'</span></label>'
    }).join('')+'</div>'+note('This demo saves a request in this tab only. The current record stays in effect until a separate review.')+
      '<div class="regActions"><button class="primary" id="submitReg" disabled>Save proposal</button><button class="link" id="cancelReg">Cancel</button></div>'
    const editors=[...$('regBody').querySelectorAll('[data-proposal]')]
    const changed=()=>editable.flatMap(([key,label,allowed],i)=>{
      const value=editors[i].value
      return value!==r[key]&&allowed.includes(value)?[[label,r[key],value]]:[]
    })
    for(const el of editors){
      el.value=r[el.dataset.proposal]
      el.onchange=()=>{$('submitReg').disabled=!changed().length}
    }
    editors[0].focus()
    $('cancelReg').onclick=()=>{showTab('review');$('proposeReg').focus()}
    $('submitReg').onclick=()=>{
      const changes=changed()
      if(!changes.length||proposals.has(r.id))return
      const id='PROP-'+padded(proposals.size+1)
      queueAudit('registry','Registry change proposed',{id:r.id,name:r.name},'Pending',
        'A site administrator proposed metadata changes. The active record and permissions are unchanged.',{
          revision:r.revision,sensitivity:r.level,classification:r.classification,
          details:[['Proposal ID',id],['Current revision',r.revision],['Fields for review',changes.map(c=>c[0]).join(', ')]]
        })
      proposals.set(r.id,{id,changes})
      $('regStatus').innerHTML=status(r)
      applyFilters()
      showTab('review')
      $('proposalTitle').focus()
    }
  }
  function showTab(name){
    setPressed('[data-reg-tab]',b=>b.dataset.regTab===name)
    $('regBody').innerHTML=({record:overview,logging,review})[name](selected)
    if($('proposeReg'))$('proposeReg').onclick=propose
    dialog.scrollTop=0
  }
  function inspect(r){
    selected=r
    $('regIdentity').innerHTML=icon(r.mark)+r.type+' · '+r.id
    $('regName').textContent=r.name
    $('regDescription').textContent=r.description
    $('regStatus').innerHTML=status(r)
    showTab('record')
    dialog.showModal()
    queueAudit('registry','Registry record viewed',{id:r.id,name:r.name},'Succeeded',
      'A site administrator inspected the current registry record.',{revision:r.revision,sensitivity:r.level,classification:r.classification,
      details:[['Registry revision',r.revision],['Tool sensitivity',r.level],['Data classification',r.classification],['PCI scope',r.pci]]})
  }
  const entryButton=r=>tbody.querySelector('[data-entry="'+r.id+'"] button')
  tbody.onclick=e=>{
    const tr=e.target.closest('[data-entry]')
    if(tr)inspect(recordsById.get(tr.dataset.entry))
  }
  document.querySelectorAll('[data-reg-tab]').forEach(b=>b.onclick=()=>showTab(b.dataset.regTab))
  $('regClose').onclick=()=>dialog.close()
  $('regHelpClose').onclick=()=>$('regHelp').close()
  dialog.addEventListener('close',()=>{
    if(view==='registry'&&!dialog.open)entryButton(selected)?.focus({preventScroll:true})
  })
  $('regAudit').onclick=()=>{
    dialog.close()
    openView('audit')
    auditTarget={id:selected.id,name:selected.name}
    filterAudit()
    auditFilterLog()
    $('auditChips').querySelector('button').focus()
  }
  $('findRegistry').onclick=()=>{
    const record=recordsById.get($('findRegistry').dataset.ref)
    if(!record)return
    $('auditDetail').close()
    openView('registry')
    clear()
    query.value=record.id
    applyFilters()
    entryButton(record).focus()
    inspect(record)
  }
  return {catalog:()=>registry.slice(),open:()=>{applyFilters()},resize:()=>renderPage(),has:id=>recordsById.has(id)}
})()
