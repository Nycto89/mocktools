// The directory, roster and roles share one server-filtered projection.
const teamView=(()=>{
  const list=sample.catalog.sort((a,b)=>a.name.localeCompare(b.name))
  const key=r=>Number(r.id.split('-')[1])
  const catalog=new Map(list.map(r=>[key(r),r]))
  const nameOrder=(a,b)=>a.name.localeCompare(b.name)
  const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const slugFor=name=>name.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,48).replace(/^-|-$/g,'')
  const clean=v=>v.trim().replace(/\s+/g,' ')
  const phrase=(n,s)=>n+' '+s+(n===1?'':'s')
  const groupIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="3.6"/><path d="M2.6 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1M16 4a3.5 3.5 0 0 1 0 6.4M18 14.4a4.4 4.4 0 0 1 3.4 4.4V20"/></svg>'
  const trash='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.8 6.3h16.4M9 6V3.5h6V6M6 6.5l1 13a1.3 1.3 0 0 0 1.3 1.1h7.4a1.3 1.3 0 0 0 1.3-1.1l1-13M10 10.5l.2 6M14 10.5l-.2 6"/></svg>'
  const regions=['NAM','LATAM','EUR','APAC','ALL']
  let {nextTeam,nextRole}=sample
  const createRole=(name,ids)=>({id:'ROLE-'+padded(++nextRole),name,grants:new Set(ids)})
  function createTeam(name,slug,source=[]){
    const [ids=[],role,grants=[],members=[]]=source
    const roles=role?[createRole(role,grants),createRole('Reporting',ids.filter(i=>[2,3,8,11,40,44,51].includes(i)))]:[]
    const roster=members.map((id,i)=>({id,manager:i===0,roles:new Set(i===0||i===members.length-1?[]:i===2?roles.map(r=>r.id):[roles[0].id])}))
    return {id:'TEAM-'+padded(++nextTeam,2),name,slug,roles,roster,items:new Set(ids),sample:!!role}
  }
  const directory=sample.directory.map(t=>({...t,items:new Set(t.items),
    roles:t.roles.map(r=>({...r,grants:new Set(r.grants)})),
    roster:t.roster.map(m=>({...m,roles:new Set(m.roles)}))
  }))
  const byId=id=>directory.find(t=>t.id===id)
  const member=(t,id)=>t?.roster.find(m=>m.id===id)
  const roleNames=(t,m)=>t.roles.filter(r=>m.roles.has(r.id)).map(r=>r.name)
  const grants=(t,m,n)=>!!m&&t.items.has(n)&&(m.manager||t.roles.some(r=>m.roles.has(r.id)&&r.grants.has(n)))
  const alsoGranted=(t,id,n)=>directory.some(other=>other!==t&&grants(other,member(other,id),n))
  const people=sample.candidates.sort((a,b)=>users[a].localeCompare(users[b]))
  const dialog=$('tmDialog'),body=$('tmBody'),search=$('tmSearch')
  let current=directory[0],mine=false,sub='members',viewer=sample.role==="admin"?-1:sample.viewer,noticeTimer
  const adminMode=()=>viewer===-1
  const mayManage=t=>!!t&&!!byId(t.id)&&(adminMode()||!!member(t,viewer)?.manager)
  const shownTeams=()=>directory.filter(t=>adminMode()||member(t,viewer)).sort(nameOrder)
  const actorFor=t=>adminMode()?reviewer:actor(viewer,member(t,viewer)?.manager?'Team manager':'Member')
  function record(t,action,before,after,details=[],corr){
    const subject=details.find(([name])=>['Member ID','Tool','App','Role ID'].includes(name))?.[1]||t.id
    t.seedActivity??=[]
    t.seedActivity.unshift({action,day:179,time:'23:59',name:users[sample.viewer],target:subject,outcome:'Succeeded'})
    return {corr:corr||t.id}
  }
  function persist(operation,team){return previewSession.save({operation,team})}
  const iconName=r=>'<span class="tmItem '+r.type+'">'+icon(r.mark)+'<strong>'+r.name+'</strong></span>'
  const empty=(n,msg)=>'<tr><td class="empty" colspan="'+n+'">'+msg+'</td></tr>'
  const pageStart={directory:0,mine:0}
  function pageRows(kind,rows,render,cols,msg,focusId){
    const prefix=kind==='mine'?'tmMine':'tm'
    const tbody=$(prefix+'Rows'),table=tbody.closest('table')
    const footer=table.nextElementSibling
    if(rows.length)tbody.innerHTML=render(rows[0])
    const h=rows.length?tbody.rows[0].getBoundingClientRect().height:52
    const capacity=Math.max(2,Math.floor((innerHeight-table.tHead.getBoundingClientRect().bottom-footer.offsetHeight-Math.max(70,innerHeight*.105))/h))
    if(kind==='mine'){
      const sizes=[3,5,10,15,20].filter(n=>n<capacity)
      if(pageSize>=capacity)pageSize=0
      activeFilter($('mtSize'),[['0','Auto · '+capacity],...sizes.map(n=>[String(n),n+' rows'])],String(pageSize))
      $('mtSize').parentElement.hidden=!sizes.length
    }
    const count=kind==='mine'&&pageSize?pageSize:capacity
    const anchor=focusId?rows.findIndex(r=>r.id===focusId):pageStart[kind]
    const max=Math.ceil(rows.length/count)
    const index=Math.min(Math.max(0,max-1),Math.floor(Math.max(0,anchor)/count))
    const start=pageStart[kind]=index*count
    tbody.innerHTML=rows.slice(start,start+count).map(render).join('')||empty(cols,msg)
    $(prefix+'Range').textContent=rows.length?(start+1)+'–'+Math.min(rows.length,start+count)+' of '+rows.length:'0 results'
    pager($(prefix+'Pages'),index,max,p=>{pageStart[kind]=p*count;renderList()},'team page')
  }
  function teamRow(t){
    const name=safe(t.name)
    const apps=[...t.items].filter(n=>catalog.get(n).type==='App').length
    return '<tr data-team="'+t.id+'"><td><button class="tmName" data-roster="'+t.id+'" title="Open '+name+' in My Teams">'+groupIcon+'<span>'+name+'</span></button></td>'+
      '<td><code title="'+t.slug+'">'+t.slug+'</code></td><td>'+t.roster.length+'</td><td>'+(t.items.size-apps)+'</td><td>'+apps+'</td>'+
      '<td><button class="link" data-manage="'+t.id+'" aria-label="Manage team '+name+'" aria-haspopup="dialog">Manage team '+icon('arrow')+'</button></td>'+
      '<td><button class="icon tmTrash" data-remove-team="'+t.id+'" title="Remove '+name+'" aria-label="Remove team '+name+'" aria-haspopup="dialog">'+trash+'</button></td></tr>'
  }
  function renderList(id){
    if(mine){home?renderHome():renderMine();return}
    const term=search.value.toLowerCase().trim()
    $('tmTotal').textContent=directory.length
    const matches=shownTeams().filter(t=>[t.name,t.slug].some(v=>v.toLowerCase().includes(term)))
    pageRows('directory',matches,teamRow,7,directory.length?'No teams match this name or slug.':'No teams yet. Choose Add team to get started.',id)
  }
  function note(text){
    clearTimeout(noticeTimer)
    const label=mine?$('tmMineFeedback'):$('tmFeedback')
    label.textContent=text
    label.title=text
    noticeTimer=setTimeout(()=>{label.textContent='';label.title=''},6000)
  }


  // All team screens use the same catalog, roster and role grants.
  for(const t of directory){
    t.seedActivity=sample.changes.filter(c=>c.target===t.id||c.team===t.id).map(c=>({
      day:179,time:'23:59',name:users[c.actor]||'Administrator',action:c.action,target:c.target,outcome:'Succeeded'
    }))
    if(t.sample&&sample.runs[t.id])t.seedActivity.push(...['Role updated','Member added','Role created'].map((action,i)=>({
      day:178-i*2,time:['14:12','10:26','16:05'][i],name:'Team manager',action,
      target:t.id,outcome:'Succeeded'
    })))
  }
  function uid(n){return actor(n).id}
  const email=n=>users[n].toLowerCase().replaceAll(' ','.')+'@example.test'
  const initials=n=>users[n].split(' ').map(w=>w[0]).join('')
  const overrides=new Map(Object.entries(sample.overrides).map(([n,v])=>[+n,v]))
  const automatic=id=>sample.regions[id]||'ALL'
  const region=id=>overrides.get(id)?.value||automatic(id)
  const source=id=>overrides.get(id)?.source||(id%5===4?'Default':'OIDC')
  const canRegion=(t,m)=>mayManage(t)&&member(t,m.id)===m&&(adminMode()||m.id!==viewer)
  const badge=id=>'<span class="mtAvatar" aria-hidden="true">'+initials(id)+'</span>'
  const who=id=>badge(id)+'<span>'+users[id]+'<small>'+uid(id)+'</small></span>'
  const peopleMatch=(id,q)=>[users[id],uid(id),email(id),region(id)].some(x=>x.toLowerCase().includes(q))
  const roleCount=(t,r)=>t.roster.filter(m=>m.roles.has(r.id)).length
  const none=m=>!m.manager&&!m.roles.size
  let home=false,firstCard=0,windowDays=7,filter='all',area='all',sortBy='',reverse=false,pageSize=0
  const byLabel=(t,m)=>m.manager?'Manager':'Member'
  function resetTeamFilters(){
    $('mtFind').value=''
    filter=area='all'
    sortBy=''
    reverse=false
    pageStart.mine=0
  }
  function switchPanel(name,focus='all'){
    if(!current||(!mayManage(current)&&!['members','items'].includes(name)))return
    sub=name;resetTeamFilters();filter=focus;renderMine()
  }
  function show(isMine,t=current,landing=false){
    mine=isMine||!adminMode()
    home=mine&&(landing||!shownTeams().length)
    current=t
    if(mine&&!shownTeams().includes(current))current=shownTeams()[0]
    $('tmFeedback').textContent=$('tmMineFeedback').textContent=''
    root.dataset.teamScreen=!mine?'directory':home?'home':'detail'
    $('title').textContent=!mine?'Teams':home?'My teams':current.name
    if($('adminNavigation'))$('adminNavigation').hidden=mine
    if(mine&&current&&!home)historyLink(current)
    else if(mine)window.history.replaceState(null,'','/demo/teams/')
    else window.history.replaceState(null,'','/demo/catalog/')
    document.title=(mine&&!home?current.name:mine?'My teams':'Teams')+' · SOCTools Web'
    $('tmActions').hidden=mine&&!adminMode()&&!mayManage(current)&&!shownTeams().some(mayManage)
    $('tmAdd').hidden=!adminMode()||(mine&&!home)
    $('tmSwitch').hidden=!adminMode()
    $('tmSwitch').innerHTML=mine?icon('arrow','flip')+'Admin teams':groupIcon+'My teams'
    $('tmDirectory').hidden=mine
    $('mtHome').hidden=!home
    $('mtPath').hidden=$('mtChoose').hidden=$('mtDetail').hidden=!mine||home
    $('deskInfo').hidden=mine
    $('mtGuide').hidden=!mine||!(home?adminMode()||shownTeams().some(mayManage):mayManage(current))
    $('mtLog').hidden=!mine||home||!mayManage(current)
    $('tmMineRows').replaceChildren()
    $('mtInsights').replaceChildren()
    $('mtMetrics').replaceChildren()
    $('mtCards').replaceChildren()
    $('tmSelector').replaceChildren()
    $('mtDescription').textContent=''
    sub='members'
    windowDays=7
    resetTeamFilters()
    if(home){$('mtSearch').value='';firstCard=0}
    renderList()
  }
  function renderHome(){
    const q=$('mtSearch').value.trim().toLowerCase()
    const all=shownTeams()
    const rows=all.filter(t=>[t.name,t.description,t.slug].some(s=>s?.toLowerCase().includes(q)))
    $('mtTeamCount').textContent=(adminMode()?'All teams':'Your teams')+' · '+all.length
    const grid=$('mtCards'),foot=$('mtFoot')
    const room=innerHeight-grid.getBoundingClientRect().top-Math.max(65,innerHeight*.102)-64
    const cols=innerWidth<1150?3:innerWidth<1650?4:5
    const height=Math.max(140,Math.min(210,Math.round(innerHeight*.2)))
    const n=cols*Math.max(1,Math.floor((room+16)/(height+16)))
    grid.style.setProperty('--columns',cols)
    grid.style.setProperty('--cardHeight',height+'px')
    const index=Math.max(0,Math.min(Math.ceil(rows.length/n)-1,Math.floor(firstCard/n)))
    firstCard=index*n
    grid.innerHTML=rows.slice(firstCard,firstCard+n).map(t=>{
      const self=member(t,viewer)
      const relationship=self?byLabel(t,self):phrase(t.roster.filter(m=>m.manager).length,'manager')
      return '<button class="panel mtCard" data-open-team="'+t.id+'"><span>'+icon(t.mark||'icon-directory')+icon('arrow')+'</span><strong>'+safe(t.name)+'</strong><small>'+safe(t.description||t.slug)+'</small><span>'+groupIcon+phrase(t.roster.length,'member')+'<em>'+relationship+'</em></span></button>'
    }).join('')||'<p class="mtEmpty">'+(q?'No teams match this search.':'No teams yet.')+'</p>'
    foot.hidden=rows.length<=n
    $('mtRange').textContent=(firstCard+1)+'–'+Math.min(rows.length,firstCard+n)+' of '+rows.length
    pager($('mtPages'),index,Math.ceil(rows.length/n),i=>{firstCard=i*n;renderHome()},'teams page')
  }
  // Reuse the team attribution captured on each run, independent of edits today.
  function historyLink(t){
    window.history.replaceState(null,'','/demo/teams/?team='+encodeURIComponent(t.slug))
  }
  function history(t){return mayManage(t)?sample.runs[t.id]||[]:[]}
  function reportFor(t,length){
    const runs=history(t).filter(r=>r.day>=180-length)
    const byTool=new Map(),byMember=new Map(),daily=Array(length).fill(0)
    const count=(m,k)=>m.set(k,(m.get(k)||0)+1)
    const currentIDs=new Set(t.roster.map(m=>m.id))
    for(const r of runs){
      count(byTool,r.tool)
      daily[r.day+length-180]++
      if(currentIDs.has(r.actor))count(byMember,r.actor)
    }
    return {runs,byTool,byMember,daily}
  }
  function metrics(t,stats){
    const data=sub==='insights'?[
      ['Tool runs',number(stats.runs.length),'icon-operations'],
      ['Active members',stats.byMember.size+' / '+t.roster.length,'icon-directory'],
      ['Tools used',stats.byTool.size,'icon-utility'],
      ['Active days',stats.daily.filter(Boolean).length+' / '+windowDays,'calendar'],
      ['Failed runs',stats.runs.filter(r=>r.failed).length,'icon-fraud']
    ]:[
      ['Members',t.roster.length,'icon-directory','members'],
      ['Managers',t.roster.filter(m=>m.manager).length,'icon-access','managers'],
      ['Tools & apps',t.items.size,'icon-utility','items'],
      ['Roles',t.roles.length,'icon-operations','roles'],
      ['Active · 7 days',stats.byMember.size,'icon-detection','active']
    ]
    $('mtMetrics').innerHTML=data.map(([label,value,mark,go])=>{
      const tag=go?'button':'div'
      return '<'+tag+(go?' data-metric-team="'+go+'"':'')+'><span>'+icon(mark)+label+'</span><strong>'+value+'</strong></'+tag+'>'
    }).join('')
  }
  function actionsFor(t){return mayManage(t)?t.seedActivity||[]:[]}
  const ranked=m=>[...m].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0])))
  function drawInsights(t,stats){
    if(!mayManage(t))return
    const {daily,byTool,byMember}=stats
    const dayMax=Math.max(...daily,1)
    const graph=!stats.runs.length?'<small class="mtZero">No tool runs in this period.</small>':daily.map((n,i)=>'<span style="height:'+100*n/dayMax+'%" title="'+dayLabel(180-windowDays+i)+' · '+phrase(n,'run')+'">'+(windowDays===7?'<b>'+n+'</b>':'')+'</span>').join('')
    function ranks(title,values,isUser){
      const rows=ranked(values).slice(0,4)
      return '<section class="mtRank"><h3>'+title+'<small>Runs</small></h3>'+
        (rows.map(([k,v])=>'<div><span>'+safe(isUser?users[k]:k)+'</span><b>'+v+'</b><i style="--p:'+100*v/rows[0][1]+'%"></i></div>').join('')||'<p>No matching runs</p>')+'</section>'
    }
    const latest=actionsFor(t)[0]
    $('mtInsights').innerHTML='<div class="mtAnalyticGrid"><section class="mtTrend"><h3>Daily tool runs<button class="link" id="mtDays" aria-haspopup="dialog">Details '+icon('arrow')+'</button></h3>'+
      '<div class="mtPlot" role="img" aria-label="'+stats.runs.length+' tool runs over '+windowDays+' days. Peak '+Math.max(...daily)+' runs.">'+graph+'</div>'+
      '<div class="mtAxis"><small>'+dayLabel(180-windowDays)+'</small><small>Nov 30 · UTC</small></div></section>'+
      ranks('Top users',byMember,true)+ranks('Top tools',byTool,false)+'</div>'+
      '<div class="mtCoverage"><strong>Members by role</strong>'+
      t.roles.slice(0,2).map(r=>'<button class="link" data-coverage="'+r.id+'">'+safe(r.name)+' · '+roleCount(t,r)+'</button>').join('')+
      '<button class="link" data-coverage="none">No role · '+t.roster.filter(none).length+'</button>'+
      (t.roles.length>2?'<button class="link" data-coverage="roles">All roles</button>':'')+'</div>'+
      '<div class="mtLast"><span>Only current members appear in Top users. Runs reflect team access at execution.</span>'+
      (latest?'<button class="link" id="mtHistoryLink">'+safe(latest.action)+' · '+dayLabel(latest.day)+icon('arrow')+'</button>':'')+'</div>'
    $('mtDays').onclick=()=>{
      if(!mayManage(t)||t!==current)return
      const lines=daily.map((n,i)=>{
        const day=180-windowDays+i
        const failures=stats.runs.filter(r=>r.day===day&&r.failed).length
        return '<tr><td>'+dayLabel(day)+'</td><td>'+n+'</td><td>'+(n-failures)+'</td><td>'+failures+'</td></tr>'
      })
      popup(t.name+' · '+windowDays+' days','Daily tool runs','<p>Historical access by day · UTC</p><div class="tmScroll mtTotals"><table><thead><tr><th>Date</th><th>Runs</th><th>Completed</th><th>Failed</th></tr></thead><tbody>'+lines.reverse().join('')+'</tbody></table></div>')
    }
    if($('mtHistoryLink'))$('mtHistoryLink').onclick=activity
  }
  function activity(){
    const t=current
    if(!mayManage(t))return
    const events=actionsFor(t)
    popup(t.name,'Activity log','<p>Membership, roles and team access · UTC</p>'+
      '<div id="mtEvents" class="tmScroll">'+(events.map(e=>'<div><span>'+dayLabel(e.day)+' · '+e.time+'</span><strong>'+safe(e.action)+'</strong><span>'+safe(e.name)+'</span><span>'+safe(e.target)+'</span><span>'+safe(e.outcome)+'</span></div>').join('')||'<p>No team changes yet.</p>')+'</div>',true)
  }

  function popup(kicker,title,content,wide=false,focus){
    dialog.classList.toggle('tmWide',wide)
    $('tmKicker').textContent=kicker
    $('tmDialogTitle').textContent=title
    if(content instanceof DocumentFragment)body.replaceChildren(content)
    else body.innerHTML=content
    if(!dialog.open){
      const b=document.activeElement
      const key=b?.getAttributeNames().find(k=>/^data-(?:manage|remove-team|member|role|person|zone)$/.test(k))
      dialog.dataset.restore=key?'['+key+'="'+b.getAttribute(key)+'"]':''
      dialog.showModal()
    }
    dialog.scrollTop=0
    $(focus||'tmDialogTitle').focus({preventScroll:true})
  }
  function finish(text,id){
    dialog.close()
    renderList(id)
    note(text)
    const anchor=mine?$('tmSelector'):$('tmRows').querySelector('[data-manage="'+id+'"]')||search
    if(mine&&home)$('mtSearch').focus({preventScroll:true})
    else if(!anchor.disabled)anchor.focus({preventScroll:true})
    else $('mtBack').focus()
  }
  const actions=(title,danger=false,back='Cancel')=>'<div class="tmFooter"><button class="link" id="tmCancel">'+back+'</button><button class="primary'+(danger?' tmDanger':'')+'" id="tmConfirm">'+title+'</button></div>'
  function error(text,id){
    $('tmError').textContent=text
    $(id).focus()
  }
  const perr='<p id="tmError" role="alert"></p>'
  function addTeam(){
    if(!adminMode())return
    popup('Team directory','Add team',
      '<form id="tmForm"><label>Team name<input id="tmName" maxlength="64" autocomplete="off" placeholder="Example · Incident Response" required></label>'+
      '<label>Team slug<input id="tmSlug" maxlength="48" autocomplete="off" placeholder="incident-response" spellcheck="false" required></label>'+
      '<p>Use lowercase letters, numbers and hyphens. You can edit the suggested slug before creating the team.</p>'+perr+actions('Create team')+'</form>',false,'tmName')
    let edited=false
    $('tmName').oninput=()=>{if(!edited)$('tmSlug').value=slugFor($('tmName').value)}
    $('tmSlug').oninput=()=>{edited=!!$('tmSlug').value}
    $('tmCancel').type='button'
    $('tmForm').onsubmit=e=>{
      e.preventDefault()
      if(!adminMode())return
      const name=clean($('tmName').value),slug=$('tmSlug').value.trim()
      if(!name||name.length>64)return error('Enter a team name.','tmName')
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>48)return error('Use a short slug with single hyphens between words.','tmSlug')
      if(directory.some(t=>t.slug===slug))return error('This slug is in use. Choose a different one.','tmSlug')
      current=createTeam(name,slug)
      directory.push(current)
      search.value=''
      sub='members'
      if(mine)show(true,current)
      record(current,'Team created','No team','Empty team')
      persist('create',current)
      renderList(current.id)
      editCatalog(current,true)
    }
  }
  function removeTeam(t){
    if(!adminMode()||!t)return
    popup('Remove team · '+t.slug,'Remove '+t.name+'?',
      '<p>This removes '+phrase(t.roster.length,'membership')+', '+phrase(t.roles.length,'role')+' and '+phrase(t.items.size,'catalog assignment')+' from this team.</p>'+
      '<p>Member accounts, access through other teams and past audit events stay intact.</p>'+actions('Remove team',true),false,'tmCancel')
    $('tmConfirm').onclick=()=>{
      if(!adminMode()||!directory.includes(t))return
      directory.splice(directory.indexOf(t),1)
      record(t,'Team removed','Active team','Removed',[['Memberships',String(t.roster.length)],['Catalog items',String(t.items.size)],['Roles',String(t.roles.length)]])
      if(current===t)current=shownTeams()[0]
      persist('remove',t)
      finish('Team removed')
    }
  }


  function editCatalog(t,created=false){
    if(!t||!adminMode()||!directory.includes(t))return
    current=t
    const draft=new Set(t.items)
    const diff=()=>list.filter(r=>t.items.has(key(r))!==draft.has(key(r)))
    const assignedRoles=n=>t.roles.filter(role=>role.grants.has(n))
    let bucket=t.items.size?'assigned':'available',term='',type='all'
    function editor(){
      popup((created?'Team created · ':'Manage team · ')+t.slug,t.name,
        '<p>Managers have access to every assigned item. Members need a role that grants access.</p>'+
        '<div class="tmBar"><div class="tabs" role="group" aria-label="Catalog selection"><button data-bucket="assigned">Assigned <span id="tmAssigned"></span></button><button data-bucket="available">Available <span id="tmAvailable"></span></button></div>'+
        '<label class="query">'+icon('search')+'<input id="tmItemSearch" type="search" placeholder="Search tools and apps" aria-label="Search tools and apps" autocomplete="off"></label>'+
        '<label class="dropdown"><select id="tmKind" aria-label="Item type"><option value="all">All types</option><option value="Tool">Tools</option><option value="App">Apps</option></select>'+icon('down')+'</label></div>'+
        '<div class="tmScroll" id="tmItems" role="group" aria-label="Catalog items"></div>'+
        '<div class="tmFooter"><span class="tmHint" role="status" id="tmPending"></span><button class="link" id="tmCancel">'+(created?'Done':'Cancel')+'</button><button class="primary" id="tmReview">Review changes</button></div>',true)
      $('tmItemSearch').value=term
      $('tmKind').value=type
      $('tmItemSearch').oninput=e=>{term=e.target.value;renderItems()}
      $('tmKind').onchange=e=>{type=e.target.value;renderItems()}
      body.querySelectorAll('[data-bucket]').forEach(button=>button.onclick=()=>{bucket=button.dataset.bucket;renderItems()})
      $('tmItems').onclick=e=>{
        const button=e.target.closest('[data-toggle]')
        if(!button)return
        const id=+button.dataset.toggle
        const index=[...$('tmItems').querySelectorAll('button')].indexOf(button)
        const scroll=$('tmItems').scrollTop
        if(draft.has(id))draft.delete(id)
        else draft.add(id)
        renderItems()
        const buttons=$('tmItems').querySelectorAll('button')
        $('tmItems').scrollTop=scroll
        ;(buttons[index]||buttons[buttons.length-1]||body.querySelector('[data-bucket][aria-pressed="true"]')).focus({preventScroll:true})
      }
      $('tmReview').onclick=review
      renderItems()
    }
    function renderItems(){
      setPressed('[data-bucket]',b=>b.dataset.bucket===bucket)
      $('tmAssigned').textContent=draft.size
      $('tmAvailable').textContent=list.length-draft.size
      const assigned=bucket==='assigned',q=term.trim().toLowerCase()
      const rows=list.filter(r=>draft.has(key(r))===assigned&&(type==='all'||r.type===type)&&
        (!q||[r.name,r.id,r.description,r.slug].some(s=>s.toLowerCase().includes(q))))
      $('tmItems').innerHTML=rows.map(r=>{
        const n=key(r),undo=t.items.has(n)!==assigned
        const btn=undo?'Undo':assigned?'Remove':'Add'
        const detail=undo?(assigned?'Pending addition':'Pending removal'):assigned?phrase(assignedRoles(n).length,'role'):r.classification
        return '<div class="tmLine">'+iconName(r)+'<span>'+r.type+'</span><span class="'+(undo?'tmWarm':'')+'">'+detail+'</span><button class="tmToggle" data-toggle="'+n+'" aria-label="'+btn+' '+r.name+'">'+btn+'</button></div>'
      }).join('')||'<p class="tmNone">'+(q||type!=='all'?'No items match these filters.':assigned?'No items assigned. Choose Available to add tools and apps.':'All items are assigned.')+'</p>'
      $('tmItems').scrollTop=0
      const n=diff().length
      $('tmPending').textContent=n?phrase(n,'pending change'):phrase(rows.length,'item')
      if(!n&&$('tmItems').scrollHeight>$('tmItems').clientHeight+2)$('tmPending').insertAdjacentHTML('beforeend',' · Scroll for more '+icon('down'))
      $('tmReview').disabled=!n
      $('tmCancel').textContent=created&&!n?'Done':'Cancel'
    }
    function review(){
      const changes=diff()
      const removing=changes.some(r=>t.items.has(key(r)))
      const entries=changes.map(r=>{
        const n=key(r),remove=t.items.has(n)
        const affected=t.roster.filter(m=>grants(t,m,n))
        const other=affected.filter(m=>alsoGranted(t,m.id,n)).length
        const roles=assignedRoles(n).map(role=>safe(role.name))
        const counts=phrase(affected.length-other,'user')+(affected.length-other===1?' loses':' lose')+' access · '+other+(other===1?' retains':' retain')+' access through another team.'
        return '<div class="tmDelta"><div>'+iconName(r)+'<strong class="'+(remove?'tmWarm':'tmMint')+'">'+(remove?'Remove':'Add')+'</strong></div><p>'+
          (remove?(roles.length?'Remove from '+roles.join(', ')+'. ':'No roles use this item. ')+counts:'Managers gain access. No team role receives this item automatically.')+'</p></div>'
      })
      popup('Manage team · '+t.slug,'Review changes',
        '<p>'+safe(t.name)+' · '+phrase(changes.length,'change')+'</p>'+
        '<div id="tmDiff" class="tmScroll">'+entries.join('')+'</div>'+
        (removing?'<p class="tmWarning">Removing an item clears it from every role on this team. If you add it back, a manager must assign it to roles again.</p>':'')+
        actions('Save changes',false,'Back to selection'),true)
      $('tmCancel').onclick=editor
      $('tmConfirm').onclick=()=>{
        if(!adminMode()||!directory.includes(t))return
        let corr
        for(const r of changes){
          const n=key(r),add=draft.has(n),removed=assignedRoles(n)
          if(add)t.items.add(n)
          else{
            t.items.delete(n)
            for(const role of removed)role.grants.delete(n)
          }
          const result=record(t,r.type+(add?' assigned':' removed'),add?'Unavailable':'Available to team',add?'Available to team':'Unavailable',
            [[r.type,r.name],['Component ID',r.id],['Roles cleared',removed.map(role=>role.id).join(', ')||'None']],corr)
          corr=result.corr
        }
        persist('catalog',t)
        finish(phrase(changes.length,'change')+' saved',t.id)
      }
    }
    editor()
  }




  function activeFilter(select,values,value){
    select.replaceChildren(...values.map(([v,l])=>new Option(l,v)))
    select.value=value
    if(select.selectedIndex<0)select.selectedIndex=0
    return select.value
  }
  const sortText=(t,m,k)=>[users[m.id],email(m.id),region(m.id),byLabel(t,m),roleNames(t,m).join(' ')][k]
  function renderMine(){
    const allowed=shownTeams()
    if(!allowed.includes(current)){show(true,allowed[0],true);return}
    const t=current,manage=mayManage(t)
    historyLink(t)
    const selector=$('tmSelector')
    selector.replaceChildren(...allowed.map(a=>new Option(a.name,a.id)))
    selector.value=t.id
    $('tmRole').textContent=adminMode()?'Site admin':manage?'Manager':'Member'
    $('mtDescription').textContent=t.description||t.slug
    $('tmAccess').hidden=!adminMode()
    $('mtLog').hidden=!manage
    $('mtGuide').hidden=!manage
    for(const name of ['roles','insights'])$('tmTabs').querySelector('[data-tm-tab="'+name+'"]').hidden=!manage
    if(!manage&&['roles','insights'].includes(sub))return switchPanel('members')
    const members=sub==='members',roles=sub==='roles',insights=sub==='insights'
    $('tmMine').dataset.page=sub
    $('mtDetail').dataset.manager=String(manage)
    setPressed('[data-tm-tab]',b=>b.dataset.tmTab===sub)
    $('tmNew').hidden=!manage||!(members||roles)
    $('tmNew').textContent=members?'+ Add members':'+ Add role'
    $('mtBulk').hidden=!members||!manage||!t.roster.length
    $('mtFilters').hidden=$('mtSection').hidden=insights
    $('mtWindows').hidden=$('mtInsights').hidden=!insights
    $('mtMetrics').hidden=!manage
    $('mtMetrics').replaceChildren()
    $('mtInsights').replaceChildren()
    $('tmMineRows').replaceChildren()
    const stats=manage?reportFor(t,insights?windowDays:7):null
    if(manage)metrics(t,stats)
    if(insights){
      setPressed('[data-mt-days]',b=>+b.dataset.mtDays===windowDays)
      drawInsights(t,stats)
      return
    }
    const input=$('mtFind'),q=input.value.trim().toLowerCase()
    input.placeholder=members?'Search members':roles?'Search roles':'Search tools and apps'
    input.setAttribute('aria-label',input.placeholder)
    $('mtRegion').parentElement.hidden=!members
    $('mtFilter').parentElement.hidden=roles
    filter=activeFilter($('mtFilter'),members?
      [['all','All members'],['managers','Managers'],['none','No role'],...(manage?[['active','Active · 7 days'],...t.roles.map(r=>[r.id,r.name])]:[])]:
      [['all','All types'],['Tool','Tools'],['App','Apps']],filter)
    area=activeFilter($('mtRegion'),[['all','All regions'],...regions.map(r=>[r,r])],area)
    $('mtClear').disabled=!(q||filter!=='all'||area!=='all'||sortBy!=='')
    const headings=members?['Member','Email','Region','Access','Roles','']:roles?['Role','Members','Tools & apps','']:['Tool or app','Type',manage?'Assigned roles':'Access via']
    $('tmMineHead').innerHTML='<tr>'+headings.map((label,i)=>'<th scope="col"'+(members&&sortBy===i?' aria-sort="'+(reverse?'descending':'ascending')+'"':'')+'>'+
      (members&&label?'<button data-order="'+i+'">'+label+'<span aria-hidden="true">'+(sortBy===i?(reverse?'↓':'↑'):'↕')+'</span></button>':label)+'</th>').join('')+'</tr>'
    const names=(arr,alt)=>'<span class="tmEllipsis" title="'+safe(arr.join(', '))+'">'+(safe(arr.join(', '))||alt)+'</span>'
    const action=(id,label,who)=>'<button class="link" '+id+' aria-label="'+label+' '+safe(who)+'" aria-haspopup="dialog">'+label+icon('arrow')+'</button>'
    const row=m=>{
      if(members){
        const identity=manage?'<button data-person="'+m.id+'" class="mtWho" aria-haspopup="dialog">'+who(m.id)+'</button>':'<span class="mtWho">'+who(m.id)+'</span>'
        const zone=canRegion(t,m)?'<button class="mtZone" data-zone="'+m.id+'" aria-label="Change region for '+users[m.id]+'">'+region(m.id)+icon('down')+'</button>':region(m.id)
        return '<tr><td>'+identity+'</td><td>'+names([email(m.id)],'')+'</td><td>'+zone+'</td><td><span class="'+(m.manager?'mtManager':'')+'">'+byLabel(t,m)+'</span></td>'+
          '<td>'+names(roleNames(t,m),'No roles')+'</td><td>'+(manage?action('data-member="'+m.id+'"','Edit',users[m.id]):'')+'</td></tr>'
      }
      if(roles){
        const grants=list.filter(r=>m.grants.has(key(r)))
        const total=roleCount(t,m)
        return '<tr><td>'+names([m.name],'')+'</td><td><button class="link" data-members-for="'+m.id+'" title="View members" aria-label="View members of '+safe(m.name)+'">'+phrase(total,'member')+icon('arrow')+'</button></td>'+
          '<td><div class="mtGrants"><strong>'+grants.length+'</strong>'+names(grants.map(r=>r.name),'No items')+'</div></td><td>'+action('data-role="'+m.id+'"','Edit role',m.name)+'</td></tr>'
      }
      const via=t.roles.filter(r=>r.grants.has(key(m))&&(manage||member(t,viewer)?.roles.has(r.id))).map(r=>r.name)
      return '<tr><td><a href="'+(m.type==='App'?'/demo/app/?item='+m.slug:'/dashboard/#tool-'+m.slug)+'">'+iconName(m)+'</a></td><td>'+m.type+'</td><td>'+names(via,'No roles')+'</td></tr>'
    }
    let rows
    if(members){
      rows=t.roster.filter(m=>(!q||peopleMatch(m.id,q)||roleNames(t,m).some(s=>s.toLowerCase().includes(q)))&&
        (area==='all'||region(m.id)===area)&&(filter==='all'||(filter==='managers'?m.manager:filter==='none'?none(m):filter==='active'?stats.byMember.has(m.id):m.roles.has(filter))))
      rows.sort((a,b)=>sortBy===''?Number(b.manager)-Number(a.manager)||users[a.id].localeCompare(users[b.id]):
        (reverse?-1:1)*sortText(t,a,sortBy).localeCompare(sortText(t,b,sortBy))||users[a.id].localeCompare(users[b.id]))
    }else if(roles)rows=t.roles.filter(r=>r.name.toLowerCase().includes(q)||[...r.grants].some(n=>catalog.get(n).name.toLowerCase().includes(q))).sort(nameOrder)
    else rows=list.filter(r=>(manage?t.items.has(key(r)):grants(t,member(t,viewer),key(r)))&&(filter==='all'||r.type===filter)&&r.name.toLowerCase().includes(q))
    const message=q||filter!=='all'||area!=='all'?'No results. Try clearing the filters.':members?'No members yet.':roles?'No roles yet.':'No tools or apps assigned.'
    pageRows('mine',rows,row,headings.length,message)
  }
  function viewMember(t,m){
    if(!m||!mayManage(t))return
    const stats=reportFor(t,7)
    const allowed=list.filter(r=>grants(t,m,key(r)))
    const history=stats.runs.filter(e=>e.actor===m.id)
    const f=history.reduce((map,e)=>map.set(e.tool,(map.get(e.tool)||0)+1),new Map())
    const labels=r=>[...(m.manager?['Manager']:[]),...t.roles.filter(role=>m.roles.has(role.id)&&role.grants.has(key(r))).map(role=>role.name)]
    popup(t.name+' · '+uid(m.id),users[m.id],'<p>'+email(m.id)+' · '+region(m.id)+' · '+byLabel(t,m)+'</p>'+
      '<h3>Tool runs · 7 days</h3><p>'+phrase(history.length,'run')+(f.size?' · '+ranked(f).slice(0,3).map(([k,v])=>k+' ('+v+')').join(' · '):'')+'</p>'+
      '<h3>Effective access · This team only</h3><div class="tmScroll mtGrantsList">'+(allowed.map(r=>'<div>'+iconName(r)+'<span>'+safe(labels(r).join(', '))+'</span><span class="regLevel" data-level="'+r.level+'">'+r.level+'</span><span>'+r.classification+'</span></div>').join('')||'<p>No access through this team.</p>')+'</div>'+
      '<a class="mtProfileLink" href="'+(adminMode()?'/demo/users/?person=':'/demo/profile/?team='+t.id+'&amp;person=')+m.id+'">View '+(adminMode()?'user':'team activity')+' '+icon('arrow')+'</a>'+
      actions('Edit membership',false,'Close'),true)
    $('tmConfirm').onclick=()=>editMember(t,m)
  }
  function changeRegion(t,m){
    if(!m||!canRegion(t,m))return
    const old=region(m.id),origin=source(m.id)
    popup(t.name,'Change region','<p>'+users[m.id]+' · '+old+(adminMode()?' · '+origin:'')+'</p>'+
      '<label>Profile region<select id="mtZone">'+options([...regions.map(r=>[r,r]),...(adminMode()?[['auto','Automatic · '+automatic(m.id)]]:[])])+'</select></label>'+
      '<p>This changes the profile across all teams. It can change which records regional tools display.</p>'+
      '<p class="tmWarning" id="mtZoneNotice">ALL makes a member visible to managers in every region. Managers with ALL can see every region in the teams they manage.</p>'+actions('Save region'),false,'mtZone')
    const el=$('mtZone')
    el.value=old
    el.onchange=()=>{
      $('mtZoneNotice').hidden=(el.value==='auto'?automatic(m.id):el.value)!=='ALL'
      $('tmConfirm').disabled=el.value==='auto'?!overrides.has(m.id):el.value===old
    }
    el.onchange()
    $('tmConfirm').onclick=()=>{
      if(!canRegion(t,m)||$('tmConfirm').disabled)return
      if(el.value==='auto'&&adminMode())overrides.delete(m.id)
      else if(regions.includes(el.value))overrides.set(m.id,{value:el.value,source:adminMode()?'Admin override':'Manager override'})
      else return
      record(t,'Region updated',old,region(m.id),[['Member ID',uid(m.id)],['Prior source',origin],['Region source',source(m.id)]])
      previewSession.save({operation:'region',person:m.id,team:t.id,value:el.value})
      finish('Profile region updated')
    }
  }


  function pickPeople(t,remove=false){
    if(!mayManage(t))return
    const candidates=remove?t.roster.map(m=>m.id):people.filter(n=>!member(t,n))
    const ids=new Set()
    const last=()=>t.roster.some(m=>m.manager)&&!t.roster.some(m=>m.manager&&!ids.has(m.id))
    let q=''
    function select(){
      popup(t.name,remove?'Bulk remove':'Add members',
        '<p>'+(remove?'Choose the people whose membership in this team should end.':'New members start without roles. Add people by name, email or user ID.')+'</p>'+
        '<label class="query mtPersonQuery">'+icon('search')+'<input type="search" id="mtPeopleSearch" aria-label="Find people" placeholder="Search name, email or ID" autocomplete="off"></label>'+
        '<div class="tmScroll" id="mtPeople"></div><p id="mtSelection" role="status"></p>'+perr+actions(remove?'Review removal':'Add members'),false,'mtPeopleSearch')
      function refresh(){
        $('mtSelection').textContent=ids.size+' selected'
        $('tmError').textContent=remove&&!adminMode()&&last()?'Keep at least one manager on this team.':''
        $('tmConfirm').disabled=!ids.size||!!$('tmError').textContent
      }
      function results(){
        const visible=candidates.filter(id=>peopleMatch(id,q.trim().toLowerCase()))
        $('mtPeople').innerHTML=visible.map(id=>'<label><input type="checkbox" value="'+id+'" '+(ids.has(id)?'checked':'')+'><span class="mtWho">'+who(id)+'</span><small>'+email(id)+'</small>'+(member(t,id)?.manager?'<em>Manager</em>':'')+'</label>').join('')||'<p>No matching people.</p>'
        $('mtPeople').scrollTop=0
        refresh()
      }
      $('mtPeople').onchange=e=>{const id=+e.target.value;if(!candidates.includes(id))return;if(e.target.checked)ids.add(id);else ids.delete(id);refresh()}
      $('mtPeopleSearch').value=q
      $('mtPeopleSearch').oninput=e=>{q=e.target.value;results()}
      results()
      $('tmConfirm').onclick=()=>{
        if(!remove){apply();return}
        popup(t.name,'Remove '+phrase(ids.size,'member')+'?',
          '<div class="tmScroll mtList">'+[...ids].map(id=>'<div>'+users[id]+' · '+uid(id)+'</div>').join('')+'</div><p>This clears their membership and roles here. Access through other teams stays intact.</p>'+
          (last()?'<p class="tmWarning">The team will be left without a manager.</p>':'')+actions('Remove members',true,'Back'),false,'tmCancel')
        $('tmCancel').onclick=select
        $('tmConfirm').onclick=apply
      }
    }
    function apply(){
      if(!mayManage(t)||!ids.size||(remove&&last()&&!adminMode()))return
      if([...ids].some(id=>!candidates.includes(id)||!!member(t,id)!==remove))return
      const by=actorFor(t)
      let corr
      for(const id of ids){
        const m=member(t,id)
        if(remove)t.roster.splice(t.roster.indexOf(m),1)
        else t.roster.push({id,roles:new Set(),manager:false})
        const before=m?[byLabel(t,m),...m.roles].join(' · '):'Outside team'
        corr=record(t,remove?'Member removed':'Member added',before,remove?'Outside team':'Member · No roles',[['Member ID',uid(id)]],corr,by).corr
      }
      resetTeamFilters()
      persist('roster',t)
      finish(phrase(ids.size,'member')+(remove?' removed':' added'))
    }
    select()
  }
  function roleList(items,role){
    return '<div class="tmBar mtRoleFilter"><label class="query">'+icon('search')+'<input id="mtGrantSearch" type="search" placeholder="Find tools and apps" aria-label="Find role items" autocomplete="off"></label>'+
      '<label class="dropdown"><select id="mtGrantKind" aria-label="Filter role items">'+options([['all','All items'],['selected','Selected'],['available','Unselected'],['Tool','Tools'],['App','Apps']])+'</select>'+icon('down')+'</label>'+
      '<span id="mtGranted" role="status"></span></div>'+
      '<div id="mtChoices" class="tmChecks">'+items.map(r=>'<label><input type="checkbox" value="'+key(r)+'" '+(role?.grants.has(key(r))?'checked':'')+'>'+iconName(r)+'<small>'+r.type+'</small></label>').join('')+'</div><p id="mtNoItems" hidden>No matching items.</p>'
  }
  function updateChoices(){
    const q=$('mtGrantSearch').value.trim().toLowerCase(),type=$('mtGrantKind').value
    let visible=0
    const inputs=body.querySelectorAll('#mtChoices input')
    for(const el of inputs){
      const r=catalog.get(+el.value)
      const show=(r.name.toLowerCase().includes(q)||r.id.toLowerCase().includes(q))&&
        (type==='all'||type===r.type||(type==='selected'&&el.checked)||(type==='available'&&!el.checked))
      el.parentElement.hidden=!show
      if(show)visible++
    }
    $('mtGranted').textContent=picked().length+' of '+inputs.length+' selected'
    $('mtNoItems').hidden=visible>0
  }

  const selections=(values,chosen)=>'<div class="tmChecks">'+values.map(([value,label])=>'<label><input type="checkbox" value="'+value+'" '+(chosen.has(value)?'checked':'')+'>'+label+'</label>').join('')+'</div>'
  const picked=()=>[...body.querySelectorAll('.tmChecks input:checked')].map(c=>c.value)
  function editMember(t,m){
    if(!mayManage(t)||!m)return
    const last=m.manager&&t.roster.filter(x=>x.manager).length===1
    const locked=last&&!adminMode()
    popup(t.name,users[m.id],
      '<label class="tmCheckbox"><input type="checkbox" id="tmManager" '+(m.manager?'checked ':'')+(locked?'disabled':'')+'>Team manager</label>'+
      '<p>'+(locked?'Only a site admin can demote or remove the last manager.':'Managers can use every item in this team’s catalog, even without a role.')+'</p>'+
      (region(m.id)==='ALL'?'<p class="tmWarning">A manager with ALL can see every region in this team.</p>':'')+
      '<h3>Roles</h3>'+(t.roles.length?selections(t.roles.map(r=>[r.id,safe(r.name)]),m.roles):'<p>No roles yet.</p>')+
      (locked?'':'<button id="tmDelete" class="link">Remove member</button>')+actions('Save changes'))
    const summarize=x=>[x.manager?'Manager':'Member',...x.roles].join(' · ')
    function commit(remove){
      const manager=!remove&&$('tmManager').checked
      if(!mayManage(t)||!member(t,m.id)||(last&&!manager&&!adminMode()))return
      const before=summarize(m),by=actorFor(t)
      if(remove)t.roster.splice(t.roster.indexOf(m),1)
      else{
        m.manager=manager
        m.roles=new Set(picked().filter(id=>t.roles.some(r=>r.id===id)))
      }
      const after=remove?'Outside team':summarize(m)
      if(before!==after)record(t,remove?'Member removed':'Membership updated',before,after,[['Member ID',actor(m.id).id]],null,by)
      persist('roster',t)
      finish(remove?'Member removed':'Membership saved')
    }
    $('tmConfirm').onclick=()=>{
      if(last&&!$('tmManager').checked&&!locked){
        const roles=picked()
        popup(t.name,'Demote the last manager?','<p>This team will have no manager until a site admin designates one.</p>'+actions('Demote manager',true),false,'tmCancel')
        $('tmConfirm').onclick=()=>{
          if(!adminMode()||!member(t,m.id))return
          const before=summarize(m)
          m.manager=false
          m.roles=new Set(roles)
          record(t,'Membership updated',before,summarize(m),[['Member ID',actor(m.id).id]])
          persist('roster',t);finish('Membership saved')
        }
      }else commit(false)
    }
    if(!locked)$('tmDelete').onclick=()=>{
      popup(t.name,'Remove '+users[m.id]+'?','<p>This ends their membership in this team.'+(last?' This team will have no manager.':'')+'</p>'+actions('Remove member',true),false,'tmCancel')
      $('tmConfirm').onclick=()=>commit(true)
    }
  }
  function editRole(t,role){
    if(!mayManage(t))return
    const items=list.filter(r=>t.items.has(key(r)))
    popup(t.name,role?'Edit role':'Add role','<label>Role name<input id="tmRoleName" maxlength="42" autocomplete="off"></label>'+
      '<h3>Tools and apps</h3>'+(items.length?roleList(items,role):'<p>No tools or apps assigned to this team.</p>')+
      perr+(role?'<button id="tmDelete" class="link">Delete role</button>':'')+actions(role?'Save role':'Create role'),true,'tmRoleName')
    $('tmRoleName').value=role?.name||''
    if(items.length){
      $('mtGrantSearch').oninput=updateChoices
      $('mtGrantKind').onchange=updateChoices
      $('mtChoices').onchange=updateChoices
      updateChoices()
    }
    const summary=r=>r.id+' · '+phrase(r.grants.size,'item')
    if(role)$('tmDelete').onclick=()=>{
      popup(t.name,'Delete '+role.name+'?','<p>Members lose this role’s grants. Their other roles stay in place.</p>'+actions('Delete role',true),false,'tmCancel')
      $('tmConfirm').onclick=()=>{
        if(!mayManage(t)||!t.roles.includes(role))return
        t.roles.splice(t.roles.indexOf(role),1)
        for(const m of t.roster)m.roles.delete(role.id)
        record(t,'Role deleted',summary(role),'Removed')
        persist('roster',t);finish('Role deleted')
      }
    }
    $('tmConfirm').onclick=()=>{
      if(!mayManage(t))return
      const name=clean($('tmRoleName').value)
      if(!name||t.roles.some(r=>r!==role&&r.name.toLowerCase()===name.toLowerCase()))return error('Enter a unique role name for this team.','tmRoleName')
      const selection=picked().map(Number).filter(n=>t.items.has(n))
      const old=role?summary(role):'No role'
      const r=role||createRole(name,[])
      const changed=items.filter(i=>r.grants.has(key(i))!==selection.includes(key(i))).map(i=>i.id)
      if(!role)t.roles.push(r)
      if(!role||changed.length||r.name!==name){
        r.name=name
        r.grants=new Set(selection)
        record(t,role?'Role updated':'Role created',old,summary(r),[['Role ID',r.id],['Changed items',changed.join(', ')||'None']])
      }
      persist('roster',t);finish('Role saved')
    }
  }




  $('tmSwitch').onclick=()=>{if(adminMode())location.assign(mine?'/demo/catalog/':'/demo/teams/')}
  $('mtBack').onclick=()=>{show(true,current,true);$('mtSearch').focus()}
  $('mtSearch').oninput=()=>{firstCard=0;renderHome()}
  $('mtCards').onclick=e=>{
    const b=e.target.closest('[data-open-team]')
    if(!b)return
    const t=byId(b.dataset.openTeam)
    if(shownTeams().includes(t)){show(true,t);$('tmSelector').focus()}
  }
  $('tmSelector').onchange=e=>{const t=byId(e.target.value);if(shownTeams().includes(t))show(true,t)}
  $('tmAdd').onclick=addTeam
  $('tmAccess').onclick=()=>editCatalog(current)
  $('tmNew').onclick=()=>sub==='members'?pickPeople(current):editRole(current)
  $('mtBulk').onclick=()=>pickPeople(current,true)
  $('mtLog').onclick=activity
  $('mtGuide').onclick=()=>{
    const guide=$('managerGuide')
    if(!guide||$('mtGuide').hidden)return
    popup('My teams','Manager guide',guide.content.cloneNode(true))
  }
  $('mtFind').oninput=()=>{pageStart.mine=0;renderMine()}
  $('mtFilter').onchange=e=>{filter=e.target.value;pageStart.mine=0;renderMine()}
  $('mtRegion').onchange=e=>{area=e.target.value;pageStart.mine=0;renderMine()}
  $('mtClear').onclick=()=>{resetTeamFilters();renderMine();$('mtFind').focus()}
  $('mtSize').onchange=e=>{pageSize=+e.target.value;pageStart.mine=0;renderMine()}
  $('tmMineHead').onclick=e=>{
    const button=e.target.closest('[data-order]')
    if(!button)return
    const field=+button.dataset.order
    reverse=sortBy===field&&!reverse;sortBy=field;pageStart.mine=0
    renderMine()
    $('tmMineHead').querySelector('[data-order="'+field+'"]').focus({preventScroll:true})
  }
  $('mtWindows').onclick=e=>{
    const btn=e.target.closest('[data-mt-days]')
    if(btn&&mayManage(current)){windowDays=+btn.dataset.mtDays;renderMine()}
  }
  $('mtMetrics').onclick=e=>{
    const target=e.target.closest('[data-metric-team]')?.dataset.metricTeam
    if(!target||!mayManage(current))return
    switchPanel(['active','managers'].includes(target)?'members':target,['active','managers'].includes(target)?target:'all')
  }
  $('mtInsights').onclick=e=>{
    const selected=e.target.closest('[data-coverage]')?.dataset.coverage
    if(selected&&mayManage(current))selected==='roles'?switchPanel('roles'):switchPanel('members',selected)
  }

  $('tmX').onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{
    if(dialog.open||(!dialog.contains(document.activeElement)&&document.activeElement!==document.body))return
    const target=dialog.dataset.restore&&document.querySelector(dialog.dataset.restore)
    ;(target||$(mine?'tmSelector':'tmSearch')).focus({preventScroll:true})
  })
  body.addEventListener('click',e=>{if(e.target.id==='tmCancel'&&!e.target.onclick)dialog.close()})
  $('tmTabs').onclick=e=>{
    const tab=e.target.closest('[data-tm-tab]')
    if(!tab)return
    switchPanel(tab.dataset.tmTab)
  }
  $('tmMineRows').onclick=e=>{
    const b=e.target.closest('button')
    if(!b||!mayManage(current))return
    if(b.dataset.membersFor)switchPanel('members',b.dataset.membersFor)
    if(b.dataset.person!=null)viewMember(current,member(current,+b.dataset.person))
    if(b.dataset.zone!=null)changeRegion(current,member(current,+b.dataset.zone))
    if(b.dataset.role)editRole(current,current.roles.find(r=>r.id===b.dataset.role))
    if(b.dataset.member!=null)editMember(current,member(current,+b.dataset.member))
  }
  search.oninput=()=>{pageStart.directory=0;renderList()}
  $('tmRows').onclick=e=>{
    const b=e.target.closest('button')
    if(!b||!adminMode())return
    const t=byId(b.closest('tr').dataset.team)
    if(b.dataset.manage)editCatalog(t)
    if(b.dataset.removeTeam)removeTeam(t)
    if(b.dataset.roster){show(true,t);$('tmSelector').focus()}
  }
  function help(){
    popup('Sample data',mine?'My teams':'Teams',mine?
      '<p>Choose a team to see its members. Managers can edit roles and membership for their own teams. Only site admins can change the team catalog.</p><p>Use the view switcher to try the sample accounts. Use Reset sample data in the account menu to start over.</p>':
      '<p>Select a team name to open My teams. Choose Manage team to add and remove tools and apps. Review changes before you save.</p><p>Only site admins can add teams, remove teams and change a team’s catalog. Use Reset sample data in the account menu to start over.</p>')
  }
  return {myTeams:id=>show(true,byId(id)||current,!id),open:()=>show(false),resize:()=>renderList(),help,admin:adminMode}
})()
const chosen=sample.directory.find(t=>t.slug===sample.selected)
if(sample.page==='catalog')teamView.open()
else teamView.myTeams(chosen?.id)
$('deskInfo').onclick=teamView.help
window.addEventListener('resize',teamView.resize)
document.fonts.ready.then(teamView.resize)
