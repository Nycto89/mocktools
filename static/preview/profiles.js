// Account pages share membership and item IDs with Tools and Teams.
const catalog=[],marks=[],metadata=[]
for(const r of sample.catalog){
  const i=Number(r.id.split('-')[1])
  catalog[i]=r.name;marks[i]=r.mark;metadata[i]=r
}
const isApp=i=>metadata[i]?.type==='App'
const escapeText=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const groups=Object.fromEntries(Object.entries(sample.groups).map(([k,v])=>[k,[escapeText(v)]]))
const viewer=sample.viewer,managedTeam=sample.scope
const mode=sample.scope?'manager':sample.page==='users'?'admin':'user'
const people=[]
for (const person of sample.profiles){
  people[person.i]=person
  person.teams=person.teams.map(([team,role])=>[team,escapeText(role)])
}
const ownerTabs={details:'Details',overview:'Analytics',access:'Effective access',log:'Activity log'}
const teamTabs={overview:'Analytics',details:'Details'}
const adminView=()=>mode==='admin'&&people[viewer].admin&&!people[viewer].offboarded
const membership=(p,t)=>p.teams.find(([id])=>id===t)?.[1]
const manages=p=>mode==='manager'&&!people[viewer].offboarded&&membership(people[viewer],managedTeam)==='Manager'&&!p.offboarded&&!!membership(p,managedTeam)
const scoped=()=>!!current&&!self(current)&&manages(current)
const tabsFor=p=>adminView()?dict:p&&self(p)?ownerTabs:teamTabs
const visibleEvents=()=>current.events
const preferred=p=>escapeText(p.display||p.name)
function lastLogin(p){
 const e=p.events.find(e=>e.kind==='Account'&&e.text==='Signed in')
 return e?dayLabel(e.day)+' · '+time(e).slice(0,5):'No sign-in recorded'
}
function clearDialog(){
 if($('dialog').open)$('dialog').close()
 $('dialogbody').replaceChildren()
 $('subject').textContent=''
}
const regionCodes=['NAM','LATAM','EUR','APAC','ALL']
const access=p=>Object.entries(p.grants).map(([n,via])=>[+n,via.map(escapeText)]).sort(([a],[b])=>catalog[a].localeCompare(catalog[b]))
const time=e=>new Date(e.second*1000).toISOString().slice(11,19)
const last=p=>p.events.length?dayLabel(p.events[0].day)+' · '+time(p.events[0]).slice(0,5):'No activity'
const self=p=>p.i===viewer
const badge=p=>p.offboarded?'Offboarded':p.admin?'Site admin':'Standard user'
const avatar=(p,big=false)=>'<span aria-hidden="true" class="avatar '+(big?'large ':'')+['','mint','warm',''][p.i%4]+'">'+p.name.split(' ').map(x=>x[0]).join('')+'</span>'
const glyph=k=>'<span class="symbol '+(isApp(k)?'mint':'')+'">'+icon(marks[k])+'</span>'
const memberName=p=>p.name+(self(p)?'<span class="role-note">You</span>':'')
const nlabel=(n,s)=>number(n)+' '+s+(n===1?'':'s')
const dict={overview:'Overview',access:'Effective access',log:'User log',details:'Details'}
const scopes={everyone:'All users',admins:'Site admins',none:'No access',offboarded:'Offboarded'}
const selected=(a,b)=>a===b?'true':'false'
let current=null,tab='overview',days=30,rankPage=0,source='everyone',changed=0
// A separate, illustrative sensitivity field for the fictional catalog.
const levels=[
 {name:'High',color:'--danger',mark:'icon-fraud'},
 {name:'Medium',color:'--warm',mark:'icon-access'},
 {name:'Low',color:'--accent',mark:'icon-utility'}
]
const unrated={name:'Unrated',color:'--muted',mark:'info'}
const sensitivity=metadata.map(r=>levels.findIndex(l=>l.name===r.level))
const classes=['Confidential PII','Confidential','Internal']
const classIds=metadata.map(r=>classes.indexOf(r.classification)<0?3:classes.indexOf(r.classification))
const classification=k=>classes[classIds[k]]||'Unclassified'
function combined(k){
 const detail=classification(k)
 return tag(level(k))+'<small class="dataLevel'+(detail===classes[0]?' pii':'')+'"><span class="sr">Data classification </span>'+detail+'</small>'
}
function classifications(){
 const rows=access(current)
 return [['All','All classifications'],...[...classes,'Unclassified'].map(c=>[c,c+' · '+rows.filter(([k])=>classification(k)===c).length])]
}
function level(k){return levels[sensitivity[k]]||unrated}
function weight(k){return level(k)===unrated?levels.length:sensitivity[k]}
function tag(l){
 return '<span class="rating" style="--tone:var('+l.color+')">'+icon(l.mark)+l.name+'</span>'
}
function choices(){
 const rows=access(current)
 return [['All','All sensitivity levels'],...[...levels,unrated].map(l=>[l.name,l.name+' · '+rows.filter(([k])=>level(k)===l).length])]
}
function aboutLevels(){
 $('subject').textContent='Sensitivity and data classification'
 $('dialogbody').innerHTML='<p><b>Tool sensitivity</b>The icon and first line show the sensitivity of the tool or app. The highest level appears first. Counts cover all current grants, regardless of filters.</p>'+
 '<div class="legend-rows">'+[...levels,unrated].map(l=>'<div class="kv">'+tag(l)+'<span>'+nlabel(access(current).filter(([k])=>level(k)===l).length,'item')+'</span></div>').join('')+'</div>'+
 '<p><b>Data classification</b>The second line shows the data the item can handle. A high-sensitivity tool may handle internal data, while another tool may handle confidential personal information.</p><p>Labels are illustrative. Unrated and Unclassified mean the relevant value is missing or unknown. Neither labels nor filters change access.</p>'
 $('dialog').showModal()
}
const freshAccess=()=>({query:'',page:0,kind:'All',sensitivity:'All',classification:'All'})
const state={directory:{query:'',page:0},access:freshAccess(),log:{query:'',page:0,kind:'All',outcome:'All',rule:null}}
const listKey=()=>current?tab:'directory'
let timer
function tell(s){
  clearTimeout(timer);$('status').textContent=s
  timer=setTimeout(()=>{$('status').textContent=''},4000)
}
function optionSet(id,label,choices,v){
 return '<select class="filter" id="'+id+'" aria-label="'+label+'">'+choices.map(([k,n])=>'<option value="'+k+'"'+(v===k?' selected':'')+'>'+n+'</option>').join('')+'</select>'
}
const search=(title,value,cls='')=>'<label class="search '+cls+'">'+icon('search')+'<input id="deskSearch" type="search" autocomplete="off" aria-label="'+title+'" value="'+escapeText(value)+'" placeholder="'+title+'"></label>'
function canRemove(p){return !p.admin||people.some(other=>other!==p&&other.admin)}
function adminToggle(p,detail=false){
 if(p.offboarded)return detail?'':'<span class="sub account-state">Offboarded</span>'
 const can=canRemove(p),action=p.admin?'Remove site admin':'Grant site admin'
 const desc=can?action+' · '+p.name:'One site admin must remain'
 return '<button data-admin="'+p.i+'" class="'+(detail?'btn':'tog')+'" aria-label="'+desc+'" title="'+desc+'" aria-disabled="'+!can+'" aria-pressed="'+p.admin+'">'+(detail?icon('icon-access')+(can?action:'Last site admin'):p.admin?'Yes':'No')+'</button>'
}
async function changeAdmin(p){
  if(!adminView()||p.offboarded||!canRemove(p))return
  const saved=await previewSession.save({operation:'admin',person:p.i})
  if(saved?.admin)location.reload()
}
function navButtons(labels,active,key){
 $('nav').innerHTML=Object.entries(labels).map(([id,name])=>'<button data-'+key+'="'+id+'" aria-current="'+(active===id?'page':'false')+'">'+name+'</button>').join('')
}
function view(p,v){
  if(!p)return location.assign(scoped()?'/demo/teams/?team='+encodeURIComponent(sample.teamSlug):'/demo/users/')
  if(p!==current)return location.assign('/demo/users/?person='+p.i)
  if(location.hash!=='#'+v)location.hash=v
  else route()
}
function route(){
 clearDialog()
 current=people[sample.person]||null
 tab=Object.hasOwn(tabsFor(current),location.hash.slice(1))?location.hash.slice(1):mode==='user'?'details':'overview'
 render()
 window.scrollTo(0,0)
 $('profileBody').focus({preventScroll:true})
}
function regionalMatch(managerRegion,memberRegion){
 return regionCodes.includes(managerRegion)&&regionCodes.includes(memberRegion)&&
  (managerRegion===memberRegion||managerRegion==='ALL'||memberRegion==='ALL')
}
function regionExample(){
 if(mode!=='manager'||membership(people[viewer],managedTeam)!=='Manager')return
 $('subject').textContent='Region visibility'
 $('dialogbody').innerHTML='<p>Try a manager region for '+groups[managedTeam][0]+'. This example shows whose items appear in a tool that filters by region. It leaves profiles and the roster unchanged.</p>'+
  '<div class="region-select"><label for="sampleRegion">Manager region</label>'+optionSet('sampleRegion','Manager region',regionCodes.map(code=>[code,code]),people[viewer].region)+'</div>'+
  '<table class="region-grid" aria-label="Example of regional item visibility"><thead><tr><th scope="col" style="width:31%">Member region</th><th scope="col" style="width:27%">Items visible</th><th scope="col">Reason</th></tr></thead><tbody id="regionalRows"></tbody></table>'+
  '<p class="small" id="regionalCount" role="status"></p><p class="small sub">ALL works both ways. Managers set to ALL see every region in their team. Every manager on the team sees items for members set to ALL. Site admins bypass the region filter.</p>'
 function update(){
  const code=$('sampleRegion').value
  let count=0
  $('regionalRows').innerHTML=regionCodes.map(region=>{
   const visible=regionalMatch(code,region)
   if(visible)count++
   const reason=code==='ALL'?'Manager set to ALL':region==='ALL'?'Member set to ALL':visible?'Same region':'Different regions'
   return '<tr><td>'+region+'</td><td class="'+(visible?'ok':'sub')+'">'+(visible?'Yes':'No')+'</td><td class="sub">'+reason+'</td></tr>'
  }).join('')
  $('regionalCount').textContent='Items visible for '+count+' of '+regionCodes.length+' member regions.'
 }
 $('sampleRegion').onchange=update
 update()
 $('dialog').showModal()
 $('sampleRegion').focus()
}
function render(){
 const editor=people[viewer],p=current
 $('nav').hidden=false
 document.title=(p?(p.display||p.name)+' · '+tabsFor(p)[tab]:'Users')+' · SOCTools'

 if(!p){
   navButtons(scopes,source,'scope')
   $('profileBody').innerHTML='<div class="title"><div><h1>Users</h1><p class="small">Signed in as '+editor.name+' · Site admin</p></div><div class="finder">'+search('Search name, ID or region',state.directory.query,'dsearch')+'<p class="small">Admin changes take effect immediately.</p></div></div><div class="panel tables" id="list"></div>'
   renderList();return
 }
 navButtons(tabsFor(p),tab,'tab')
 const where=mode==='user'?'<span class="small">My profile</span>':'<button class="back" id="back">'+icon('arrow')+(mode==='admin'?'Users':groups[managedTeam][0])+'</button>'
 const meta=scoped()?'<span>'+groups[managedTeam][0]+'</span><span>'+membership(p,managedTeam)+'</span>':''+(!p.offboarded?'<span>'+nlabel(p.teams.length,'team')+'</span>':'')+'<span class="'+(p.admin?'admin':p.offboarded?'warn':'')+'">'+badge(p)+(self(p)?' · You':'')+'</span>'
 const action=adminView()?'<div class="admin-actions">'+adminToggle(p,true)+'<button class="btn" id="manageAccount">'+(p.offboarded?'Review account':'Manage account')+'</button></div>':scoped()?'<button class="link" id="regionHelp">Region example</button><button class="link" id="scopeInfo">'+icon('info')+' Team activity only</button>':''
 $('profileBody').innerHTML='<div class="topline">'+where+'</div><div class="identity"><div class="person">'+avatar(p,true)+'<div><h1 title="'+preferred(p)+'">'+preferred(p)+'</h1><div class="meta"><span>'+p.id+'</span><span>'+p.region+(scoped()?'':' · '+p.regionSource)+'</span>'+meta+'</div></div></div>'+action+'</div>'

 if(tab==='overview')overview()
 else if(tab==='details')details()
 else report()
}
const pages=(key,page,total)=>'<div class="pager"><button aria-label="Previous page" class="prev" data-pages="'+key+'" data-index="'+(page-1)+'" '+(page===0?'disabled':'')+'>'+icon('arrow')+'</button><button aria-label="Next page" class="next" data-pages="'+key+'" data-index="'+(page+1)+'" '+(page+1>=total?'disabled':'')+'>'+icon('arrow')+'</button></div>'
const fit=()=>innerHeight<=820?48:Math.max(48,Math.min(84,innerHeight*.0665))
function table(columns,rows,cell,none){
 const key=listKey(),s=state[key],box=$('list')
 const y=box.getBoundingClientRect().top+scrollY
 const reserved=Math.max(43,.06*innerHeight)+Math.max(50,.07*innerHeight)+Math.max(47,.072*innerHeight)
 const size=Math.max(3,Math.min(14,Math.floor((innerHeight-y-reserved)/fit())))
 const count=rows.length,total=Math.max(1,Math.ceil(count/size))
 s.page=Math.max(0,Math.min(total-1,s.page))
 const start=s.page*size,stop=Math.min(start+size,count)
 const heading=columns.map(([k,w])=>'<th scope="col" style="width:'+w+'%">'+k+'</th>').join('')
 const content=rows.slice(start,stop).map(cell).join('')||'<tr><td colspan="'+columns.length+'" class="empty">'+none+'</td></tr>'
 box.innerHTML='<table aria-label="'+(current?tabsFor(current)[tab]:mode==='manager'?'Team members':'User list')+'"><thead><tr>'+heading+'</tr></thead><tbody>'+content+'</tbody></table><div class="foot"><span class="result" role="status" data-total="'+count+'">'+(count?(start+1)+'–'+stop+' of '+number(count):'0')+' '+(key==='directory'?(mode==='manager'?'members':'users'):key==='log'?'actions':'items')+'</span>'+pages(key,s.page,total)+'</div>'
}
function renderList(){
 const key=listKey(),s=state[key],q=s.query.toLowerCase().trim()

 if(key==='directory'){
  const rows=people.filter(p=>(source==='everyone'||(source==='admins'?p.admin:source==='offboarded'?p.offboarded:!access(p).length))&&(p.name+' '+p.id+' '+p.region).toLowerCase().includes(q))
  table([['User',28],['Region',13],['Teams',10],['Effective access',17],['Last activity · UTC',18],['Admin',11],['',3]],rows,p=>
   '<tr data-person="'+p.i+'"><td><a href="/demo/users/?person='+p.i+'" class="person">'+avatar(p)+'<span><strong>'+memberName(p)+'</strong><small>'+p.id+'</small></span></a></td><td>'+p.region+'</td><td>'+p.teams.length+'</td><td>'+nlabel(access(p).length,'item')+'</td><td>'+last(p)+'</td><td>'+adminToggle(p)+'</td><td class="chev">'+icon('diagonal')+'</td></tr>',
   '<strong>No matching users</strong>Try another name, ID or region.')
 }else if(key==='access'){
  const rows=access(current).filter(([k,grants])=>
    (s.kind==='All'||(s.kind==='App')===isApp(k))&&
    (s.sensitivity==='All'||level(k).name===s.sensitivity)&&
    (s.classification==='All'||classification(k)===s.classification)&&
    [catalog[k],level(k).name,classification(k),...grants].join(' ').toLowerCase().includes(q))
  rows.sort(([a],[b])=>weight(a)-weight(b)||(classIds[a]??3)-(classIds[b]??3)||catalog[a].localeCompare(catalog[b]))
  table([['Item',25],['Type',9],['Sensitivity &amp; data class',25],['Granted through',41]],rows,([k,grants])=>
   '<tr class="grant" data-weight="'+weight(k)+'" style="--tone:var('+level(k).color+')"><td><div class="item">'+glyph(k)+'<b>'+catalog[k]+'</b></div></td><td>'+(isApp(k)?'App':'Tool')+'</td><td>'+combined(k)+'</td><td>'+grants.join('<br>')+'</td></tr>',
   access(current).length?'No matching items.':'<strong>No access assigned</strong>Joining a team alone does not grant tools or apps.')
 }else if(key==='log'){
  const rows=filteredEvents()
  table([['Time · UTC',24],['Type',20],['Action',42],['Outcome',14]],rows,e=>'<tr><td>'+dayLabel(e.day)+' · '+time(e)+'</td><td>'+e.kind+'</td><td>'+e.text+'</td><td class="'+({Success:'ok',Failed:'err',Denied:'warn'})[e.outcome]+'">'+e.outcome+'</td></tr>','<strong>No matching actions</strong>Clear filters to view the full user log.')
 }
}
function row(k,v){return '<div class="kv"><span>'+k+'</span><strong>'+v+'</strong></div>'}
function memberDetails(){
 const p=current,t=managedTeam,role=membership(p,t)
 const items=access(p).map(([key])=>key)
 const recent=visibleEvents()[0]
 const list=items.map(k=>'<li class="person">'+glyph(k)+'<b>'+catalog[k]+'</b><small>'+(isApp(k)?'App':'Tool')+'</small></li>').join('')
 $('profileBody').insertAdjacentHTML('beforeend','<div class="grid about-grid profiles managed"><section class="box panel"><h2>Team membership</h2>'+
 row('Team',groups[t][0])+row('Account name',p.name)+row('User ID',p.id)+row('Region','<span class="account-link">'+p.region+'<button class="link" id="editRegion">Edit</button></span>')+row('Role',role)+row('Latest team activity · UTC',recent?dayLabel(recent.day)+' · '+time(recent).slice(0,5):'No activity')+
 '<div class="ending"><button class="link" data-tab="overview">View team activity '+icon('arrow')+'</button></div></section>'+
 '<section class="box panel"><h2>Assigned through this team <span class="sub">· '+items.length+'</span></h2><ul>'+(list||'<li class="sub">No items assigned through this team</li>')+'</ul></section></div>')
}
function details(){
 if(scoped()){memberDetails();return}
 const p=current,owner=self(p)&&!p.offboarded
 const keyAction=p.keyDate?'Regenerate key':'Generate key'
 const keyStatus=p.revoked?'<b class="warn">Revoked</b>':p.keyDate?'<b class="ok">Active</b>':'<b>None</b>'
 const key='<section class="panel box"><div class="inline"><h2>Personal API key</h2>'+(owner?'<button class="btn" id="keyAction">'+icon('icon-access')+keyAction+'</button>':'')+'</div><div class="key-meta"><div><span>Status</span>'+keyStatus+'</div><div><span>Issued</span><b>'+(p.keyDate||'—')+'</b></div><div><span>Expires</span><b>'+(p.keyDate?'Unconfirmed':'—')+'</b></div></div></section>'
 const edit=owner?'<button id="editName" class="link">Edit</button>':''
 const account='<section class="box panel"><h2>Account</h2>'+
 row('Account name',p.name)+row('Display name','<span class="account-link"><span class="preferred" title="'+preferred(p)+'">'+(p.display?preferred(p):'Same as account name')+'</span>'+edit+'</span>')+
 row('Work email',p.name.toLowerCase().replace(' ','.')+'@example.test')+
 row('Created',p.i===3||p.i===6?'Nov 29, 2026':'Jan 8, 2026')+row('Last sign-in · UTC',lastLogin(p))+row('Last activity · UTC',last(p))+
 '<h2 class="second">Team membership</h2><ul>'+(p.teams.map(([t,r])=>'<li class="line"><strong>'+groups[t][0]+'</strong><span class="sub">'+r+'</span></li>').join('')||'<li class="sub">No teams assigned</li>')+'</ul></section>'
 const saved=owner?p.favorites.filter(k=>access(p).some(([item])=>item===k)):p.favorites
 const favorites='<section class="box panel"><h2>Favorites <span class="sub">· '+saved.length+'</span></h2><ul>'+
 (saved.map(k=>'<li class="person">'+glyph(k)+'<b>'+catalog[k]+'</b><small>'+(isApp(k)?'App':'Tool')+'</small></li>').join('')||'<li class="sub">No favorites saved</li>')+
 '</ul>'+((adminView()||owner)?'<div class="ending"><button class="link" data-tab="access">View effective access '+icon('arrow')+'</button></div>':'')+'</section>'
 $('profileBody').insertAdjacentHTML('beforeend','<div class="grid about-grid profiles">'+account+'<div class="profile-side">'+key+favorites+'</div></div>')
}
function editProfile(key){
 if(!current||current.offboarded||!self(current)||tab!=='details')return
 const replace=!!current.keyDate
 const title=key?(replace?'Regenerate API key':'Generate API key'):'Edit display name'
 const copy=key?(replace?'This will immediately revoke your existing key. Update any clients that use it.':'You can have one active personal key. Its expiration is set by SOCTools.'):'Your account name and user ID stay the same. Leave this blank to use your account name.'
 const control=key?'<p>This demo changes sample status only. No credential is issued.</p>':'<label for="alias">Display name</label><input type="text" id="alias" autocomplete="off" maxlength="64" placeholder="'+current.name+'" value="'+escapeText(current.display)+'">'
 $('subject').textContent=title
 $('dialogbody').innerHTML='<p>'+copy+'</p>'+control+'<div class="confirm"><button class="link" id="cancelEdit">Cancel</button><button class="btn" id="saveEdit">'+(key?(replace?'Revoke and replace':'Generate key'):'Save name')+'</button></div>'
 $('cancelEdit').onclick=clearDialog
 const subject=current
 $('saveEdit').onclick=()=>{
    if(subject!==current||!self(subject)||tab!=='details')return
    let action
    if(key){
      subject.keyDate='Nov 30, 2026';subject.revoked=false
      action=replace?'Regenerated personal API key':'Generated personal API key'
    }else{
      const value=$('alias').value.trim()
      if(value===subject.display){clearDialog();return}
      subject.display=value;action=value?'Updated display name':'Cleared display name'
    }
    previewSession.save(key?{operation:'key'}:{operation:'display',name:subject.display}).then(result=>{
      if(result&&!key)location.reload()
    })
    subject.events.unshift({id:'owner-'+(++changed),day:179,second:Math.min(86399,84900+changed),kind:'Account',text:action,outcome:'Success',item:null})
    clearDialog();render()
    $(key?'keyAction':'editName').focus({preventScroll:true})
    tell(action+' · Sample only')
 }
 $('dialog').showModal()
 if(key)$('cancelEdit').focus()
 else{
   $('alias').select()
   $('alias').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('saveEdit').click()}}
 }
}
function canSetMemberRegion(p){
 return p===current&&p&&!self(p)&&manages(p)&&tab==='details'
}
function editMemberRegion(){
 const p=current
 if(!canSetMemberRegion(p))return
 const team=groups[managedTeam][0]
 $('subject').textContent='Edit member region'
 $('dialogbody').innerHTML='<div class="account-id">'+avatar(p)+'<div><strong>'+p.name+'</strong><small>'+p.id+' · '+team+'</small></div></div>'+
   '<div class="account-region"><label for="memberRegion">Profile region</label>'+optionSet('memberRegion','Profile region',regionCodes.map(code=>[code,code]),p.region)+'</div>'+
   '<p class="small" id="memberWarning"></p><div class="confirm"><button class="link" id="cancelRegion">Cancel</button><button class="btn" id="saveMemberRegion">Save region</button></div>'
 function describe(){
    const next=$('memberRegion').value
    $('saveMemberRegion').disabled=next===p.region
    $('memberWarning').textContent='This sets one region across all of this member’s teams and replaces the current assignment. The change is audited.'+
      (next==='ALL'?' Every manager on those teams can see this member’s items. If this person manages a team, they will see items from every region there.':'')
 }
 $('memberRegion').onchange=describe
 describe()
 $('cancelRegion').onclick=clearDialog
 $('saveMemberRegion').onclick=()=>{
    const next=$('memberRegion').value
    if(!canSetMemberRegion(p)||!regionCodes.includes(next)||next===p.region)return
    p.override=next
    p.overrideSource='Manager override'
    recordChange(p,'Updated member region · '+team,'Membership')
 }
 $('dialog').showModal()
 $('memberRegion').focus()
}
function recordChange(p,action){
  const op=p.offboarded?'offboard':action==='Restored account'?'restore':'region'
  previewSession.save({operation:op,person:p.i,value:p.override||'auto',team:managedTeam})
    .then(result=>{if(result)location.reload()})
}
function manageAccount(){
 const p=current
 if(!p||!adminView())return
 const disabled=p.offboarded
 const auto=p.oidc||'ALL'
 const label=auto+' · '+(p.oidc?'OIDC':'Default')
 const activeValue=p.override||'auto'
 const options=[['auto','Automatic · '+label],...regionCodes.map(code=>[code,code+' · Override'])]
 $('subject').textContent=disabled?'Offboarded account':'Manage account'
 $('dialogbody').innerHTML='<div class="account-id">'+avatar(p)+'<div><strong>'+p.name+'</strong><small>'+p.id+' · '+badge(p)+'</small></div></div>'+
   (disabled?'<p>Sign-in is blocked. Previous activity remains available to administrators.</p>':
   '<div class="account-region"><label for="regionChoice">Profile region</label>'+
   optionSet('regionChoice','Profile region',options,activeValue)+'</div>'+
   '<p class="small sub" id="sourceNote"></p><div class="save-line"><button class="btn" id="saveRegion">Save region</button></div>')+
   '<div class="account-footer"><div><strong>'+(disabled?'Restore sign-in':'Offboard account')+'</strong>'+
   '<small>'+(disabled?'Requires a valid OIDC sign-in.':self(p)?'A different site admin must offboard this account.':'Review the impact before confirming.')+'</small></div>'+
   (self(p)?'':'<button id="reviewStatus" class="btn '+(disabled?'':'danger')+'">'+(disabled?'Restore':'Offboard')+'</button>')+'</div>'
 if(!disabled){
   function describe(){
      const value=$('regionChoice').value
      const next=value==='auto'?auto:value
      $('saveRegion').disabled=value===activeValue
      $('sourceNote').textContent=(value==='auto'?(p.oidc?'OIDC supplies '+p.oidc+'.':'No OIDC business region is available. The default is ALL.'):'A manual assignment takes priority over OIDC until changed or cleared.')+
        ' Applies across all teams.'+(next==='ALL'?' Managers set to ALL see every region in their teams. Items for this member are visible to every manager of those teams.':'')
   }
   $('regionChoice').onchange=describe
   describe()
   $('saveRegion').onclick=()=>{
      if(!adminView()||p!==current||p.offboarded)return
      const value=$('regionChoice').value
      if(value===activeValue||!(value==='auto'||regionCodes.includes(value)))return
      p.override=value==='auto'?null:value
      p.overrideSource=p.override?'Admin override':null
      recordChange(p,p.override?'Set region override to '+p.region:'Restored automatic region · '+p.region)
   }
 }
 if($('reviewStatus'))$('reviewStatus').onclick=()=>reviewStatus(p)
 $('dialog').showModal()
}
function reviewStatus(p){
 if(!adminView()||p!==current||self(p))return
 const restore=p.offboarded
 const managed=p.teams.filter(([team,role])=>role==='Manager'&&!people.some(q=>q!==p&&!q.offboarded&&membership(q,team)==='Manager'))
 const lastManager=managed.map(([t])=>groups[t][0]).join(', ')
 $('subject').textContent=(restore?'Restore ':'Offboard ')+p.name+'?'
 $('dialogbody').innerHTML='<p class="sub">'+p.id+' · '+(restore?'Offboarded':badge(p))+'</p>'+
 (restore?'<p>Allow the next approved OIDC sign-in. This account starts without teams, roles, site admin access or a personal API key.</p>':
 '<p>Block SOCTools sign-in until a site admin restores this account. A successful OIDC login will not reopen it.</p>'+
 '<div class="changes">'+row('Active sessions','End all')+row('Personal API key',p.keyDate?'Revoke':'None')+row('Team memberships',p.teams.length?'Remove '+p.teams.length:'None')+row('Effective access',nlabel(access(p).length,'item')+' → 0')+(p.admin?row('Site admin','Remove'):'')+row('Activity history','Retain')+'</div>'+
 (lastManager?'<p class="warn">This leaves '+lastManager+' without a manager. A site admin will need to assign a replacement.</p>':'') )+
 '<p class="small sub">Preview only. No live accounts or credentials are affected.</p>'+
 '<div class="confirm"><button id="cancelStatus" class="link">Cancel</button><button class="btn '+(restore?'':'danger')+'" id="confirmStatus">'+(restore?'Restore account':'Confirm offboarding')+'</button></div>'
 $('cancelStatus').onclick=clearDialog
 $('cancelStatus').focus()
 $('confirmStatus').onclick=()=>{
   if(!adminView()||current!==p||self(p)||p.offboarded!==restore||!canRemove(p))return
   if(!restore){
     p.admin=false
     p.teams=[]
     p.revoked=!!p.keyDate||p.revoked
     p.keyDate=''
   }
   p.offboarded=!restore
   state.access=freshAccess()
   recordChange(p,restore?'Restored account':'Offboarded account')
 }
}
function scopeInfo(){
 $('subject').textContent='Team activity only'
 $('dialogbody').innerHTML='<p>Only '+groups[managedTeam][0]+' is in view. A run counts here if this team granted the member access when it happened.</p><p>One run can count for multiple teams. The member’s own totals count it once. This does not identify which team the work was for.</p>'
 $('dialog').showModal()
}
function summary(label,test){
 const rows=visibleEvents().filter(e=>e.day>=180-days&&test(e))
 const buckets=new Map()
 for(const e of rows)buckets.set(e.item,(buckets.get(e.item)||0)+1)
 const groupsHtml=Array.from(buckets).sort((a,b)=>b[1]-a[1]).map(([k,n])=>'<div class="line"><span class="person">'+glyph(k)+catalog[k]+'</span><strong>'+number(n)+'</strong></div>').join('')
 $('subject').textContent=label
 $('dialogbody').innerHTML='<p>'+groups[managedTeam][0]+' · '+period(180-days,179)+' UTC</p><div class="totals"><span>Team total</span><strong>'+number(rows.length)+'</strong></div>'+(groupsHtml||'<p>No matching team activity.</p>')
 $('dialog').showModal()
}

const business=e=>e.kind==='Tool'||e.kind==='App'
const measures=[
 ['Tool runs',e=>e.kind==='Tool','--graph'],
 ['App actions',e=>e.kind==='App','--mint'],
 ['Failed actions',e=>business(e)&&e.outcome==='Failed','--warm'],
 ['Access denials',e=>e.outcome==='Denied','--danger']
]
const metrics=()=>scoped()?[...measures.slice(0,3),['Successful actions',e=>business(e)&&e.outcome==='Success','--accent']]:measures
function clearLog(){Object.assign(state.log,{rule:null,kind:'All',outcome:'All',query:'',page:0})}
function drill(label,test){
 if(scoped()){summary(label,test);return}
 clearLog()
 const start=180-days
 state.log.rule={label:label+' · '+period(start,179),test:e=>e.day>=start&&test(e)}
 view(current,'log')
}
function filteredEvents(){
 const s=state.log
 return visibleEvents().filter(e=>(!s.rule||s.rule.test(e))&&(s.kind==='All'||s.kind===e.kind)&&(s.outcome==='All'||s.outcome===e.outcome)&&
 (e.text+' '+e.kind+' '+e.outcome+' '+dayLabel(e.day)).toLowerCase().includes(s.query.toLowerCase().trim()))
}
function report(){
 const log=tab==='log',s=state[tab]
 const kinds=log?['Tool','App','API','Account','Membership','Access','Administration']:['Tool','App']
 const rule=log&&s.rule
 const label=log?(rule?rule.label:'All recorded actions · UTC'):nlabel(access(current).length,'item')
 $('profileBody').insertAdjacentHTML('beforeend','<div class="overhead"><div class="keyline"><h2>'+tabsFor(current)[tab]+'</h2><span class="sub">· '+label+'</span></div>'+
 (log?(rule?'<button class="link" data-tab="overview">'+icon('arrow')+' '+tabsFor(current).overview+'</button>':''):'<button class="link" id="levelsInfo">'+icon('info')+' About labels</button>')+'</div>'+
 '<div class="panel tables"><div class="table-controls toolbar '+(log?'logFilters':'')+'">'+search(log?'Search actions':'Search item, team or role',s.query)+
 optionSet('kind','Type',[['All','All types'],...kinds.map(k=>[k,k])],s.kind)+
 (log?'':optionSet('sensitivity','Sensitivity level',choices(),s.sensitivity))+
 (log?'':optionSet('classification','Data classification',classifications(),s.classification))+
 (log?optionSet('outcome','Outcome',[['All','All outcomes'],['Success','Success'],['Failed','Failed'],['Denied','Denied']],s.outcome):'')+
 '<button class="link" id="clear">'+(log?'Show all actions':'Clear filters')+'</button></div><div id="list"></div></div>')
 renderList()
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
  return '<svg class="spark" viewBox="-1 0 72 28" aria-hidden="true" style="color:var('+metrics()[id][2]+')"><path d="'+d+' V27 H0 Z" opacity=".09" fill="currentColor"/><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
}

let series=[],ranks=[]
function overview(){
 const from=180-days
 const events=visibleEvents()
 const rows=events.filter(e=>e.day>=from)
 series=metrics().map(([,test])=>{
   const data=Array(days).fill(0)
   for(const e of rows)if(test(e))data[e.day-from]++
   return data
 })
 ranks=catalog.map((name,k)=>[k,rows.filter(e=>e.item===k&&business(e)).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]||a[0]-b[0])
 const stats=metrics().map(([label,test,tint],i)=>{
  const value=series[i].reduce((a,b)=>a+b,0)
  const prior=events.filter(e=>e.day<from&&e.day>=from-days&&test(e)).length
  const delta=value-prior
  const compare=delta===0?'No change':(delta>0?'+':'−')+number(Math.abs(delta))
  return '<button class="stat" data-metric="'+i+'" title="'+(scoped()?'Show team totals':'Show matching actions')+'"><span>'+label+icon('diagonal')+'</span><b>'+number(value)+'</b>'+spark(series[i],i)+'<small>'+compare+' vs prior '+days+'d</small></button>'
 }).join('')
 const active=series[0].filter((n,i)=>n+series[1][i]>0).length
 $('profileBody').insertAdjacentHTML('beforeend','<div class="range"><div class="keyline"><h2>Activity</h2><button id="deskInfo" class="icon" aria-label="About activity metrics">'+icon('info')+'</button></div>'+
 '<div class="dates"><span class="cal">'+icon('calendar')+period(from,179)+', 2026 · UTC</span><div class="tabs" role="group" aria-label="Activity period">'+
 [7,30,90].map(d=>'<button data-days="'+d+'" aria-pressed="'+selected(days,d)+'">'+d+'D</button>').join('')+'</div></div></div>'+
 '<div class="stats panel">'+stats+'</div><div class="grid"><section class="chart panel"><div class="line"><h2>Daily activity</h2><div class="key"><span>Tool runs</span><span>App actions</span></div></div>'+
 '<div id="plot"><svg id="graph" role="slider" tabindex="0" aria-label="Day of activity. Use arrow keys and Enter to inspect a day." aria-valuemin="1" aria-valuemax="'+days+'"></svg><div id="tip" hidden></div></div>'+
 '<div class="foot"><span><strong>'+active+'</strong> active '+(active===1?'day':'days')+' of '+days+'</span><button class="link" id="periodLog">'+(scoped()?'View team totals':'View period log')+' '+icon('arrow')+'</button></div></section>'+
 '<section class="used panel"><div class="line"><h2>Most used</h2><span class="small">Runs &amp; actions</span></div><div class="ranks" id="ranks"></div><div class="foot" id="rankFoot"></div></section></div>')
 rankList();drawChart()
}
function rankList(){
 const count=ranks.length
 rankPage=Math.min(rankPage,Math.max(0,Math.ceil(count/5)-1))
 const first=rankPage*5
 $('ranks').innerHTML=ranks.slice(first,first+5).map(([k,n])=>
 '<button class="rank" data-rank="'+k+'" title="View '+catalog[k]+(scoped()?' team totals':' in the user log')+'" style="--shade:var('+(isApp(k)?'--mint':'--graph')+');--amount:'+(n/ranks[0][1]*100)+'%"><span class="person">'+glyph(k)+catalog[k]+'</span><b>'+n+'</b><span class="track"></span></button>').join('')||'<div class="dayempty">No tool runs or app actions in this period.</div>'
 $('rankFoot').innerHTML='<span>'+(count?first+1+'–'+Math.min(first+5,count)+' of '+count:'0 items')+'</span>'+pages('rank',rankPage,Math.ceil(count/5))
}
function drawChart(){
 const g=$('graph')
 if(!g)return
 const w=$('plot').clientWidth,h=$('plot').clientHeight
 if(!w||!h)return
 const l=33,r=w-12,base=h-29,top=13
 const max=Math.max(4,Math.ceil(Math.max(...series[0],...series[1])/4)*4)
 const x=i=>l+i*(r-l)/(days-1),y=n=>base-n*(base-top)/max
 let html=''
 for(let i=0;i<=4;i++){
   const n=i*max/4,pos=y(n)
   html+='<path d="M'+l+' '+pos+'H'+r+'" stroke="var(--line)" stroke-dasharray="4 5"/><text x="'+(l-11)+'" y="'+(pos+4)+'" text-anchor="end">'+n+'</text>'
 }
 const labels=w<560?4:6
 for(let j=0;j<labels;j++){
  const i=Math.round(j*(days-1)/(labels-1))
  html+='<text x="'+x(i)+'" y="'+(h-4)+'" text-anchor="'+(!j?'start':j===labels-1?'end':'middle')+'">'+dayLabel(180-days+i)+'</text>'
 }
 for(let s=0;s<2;s++){
  const line=curve(series[s].map((n,i)=>[x(i),y(n)])),ink='var('+measures[s][2]+')'
  html+='<defs><linearGradient id="area'+s+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+ink+'" stop-opacity=".3"/><stop offset="1" stop-color="'+ink+'" stop-opacity=".012"/></linearGradient></defs><path d="'+line+' V'+base+' H'+l+'Z" fill="url(#area'+s+')"/><path d="'+line+'" fill="none" stroke-width="2.25" stroke="'+ink+'" stroke-linejoin="round"/>'
 }
 g.innerHTML=html+'<g id="hover"></g>'
 let index=days-1
 function show(i,tip){
   index=Math.min(days-1,Math.max(0,i))
   const v=x(index),text=dayLabel(180-days+index)
   g.setAttribute('aria-valuenow',index+1)
   g.setAttribute('aria-valuetext',text+', '+nlabel(series[0][index],'tool run')+', '+nlabel(series[1][index],'app action'))
   $('hover').innerHTML=(tip?'<path d="M'+v+' '+top+'V'+base+'" stroke="var(--muted)" stroke-dasharray="3 4"/>':'')+[0,1].map(s=>'<circle r="4.5" cx="'+v+'" cy="'+y(series[s][index])+'" fill="var('+measures[s][2]+')" stroke="var(--opaque)" stroke-width="2"/>').join('')
   $('tip').hidden=!tip
   if(tip){
    $('tip').innerHTML='<b>'+text+'</b><span>Tool runs · '+series[0][index]+'</span><span>App actions · '+series[1][index]+'</span>'
    $('tip').style.left=(v>w/2?v-$('tip').offsetWidth-14:v+14)+'px'
   }
 }
 const point=e=>Math.round((e.clientX-g.getBoundingClientRect().left-l)/(r-l)*(days-1))
 function inspect(){const day=180-days+index;drill(dayLabel(day)+' activity',e=>e.day===day&&business(e))}
 g.onpointermove=e=>show(point(e),true)
 g.onpointerleave=()=>show(index,false)
 g.onfocus=()=>show(index,true)
 g.onblur=()=>show(index,false)
 g.onclick=e=>{show(point(e),false);inspect()}
 g.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect();return}
  const keys={ArrowLeft:index-1,ArrowDown:index-1,ArrowUp:index+1,ArrowRight:index+1,Home:0,End:days-1}
  if(Object.hasOwn(keys,e.key)){e.preventDefault();show(keys[e.key],true)}
 }
 show(index,false)
}
function definitions(){
 if(scoped()){scopeInfo();return}
 $('subject').textContent='Activity metrics'
 $('dialogbody').innerHTML='<p><b>Tool runs and app actions</b>Each execution or recorded app operation counts once, including failures. Opening a card adds nothing. An active day has at least one of these events.</p><p><b>Failed actions and denials</b>Failures are part of tool and app totals. A denial happens before execution and adds no run. API requests appear separately in the user log.</p><p><b>Time and access</b>Changes compare equal periods ending on November 30, 2026 UTC. Access and favorites reflect the current sample account. A past action does not establish current access.</p>'
 $('dialog').showModal()
}
$('deskClose').onclick=clearDialog
document.addEventListener('click',e=>{
 if(!root.contains(e.target))return
 const b=e.target.closest('button')
 if(!b){
  const row=e.target.closest('tr[data-person]')
  if(row&&!e.target.closest('a'))view(people[+row.dataset.person],'overview')
  return
 }
 if(b.disabled)return
 const data=b.dataset

 if(people[viewer].offboarded||mode==='admin'&&!adminView())return
 if(b.id==='manageAccount'){manageAccount();return}
 if(b.id==='editRegion'){editMemberRegion();return}
 if((data.admin!=null||data.scope)&&!adminView())return
 if(b.id==='mine'){view(people[viewer],'details');return}
 if(b.id==='regionHelp'){regionExample();return}
 if(b.id==='roster'){view(null);return}
 if(b.id==='editName'||b.id==='keyAction'){editProfile(b.id==='keyAction');return}
 if(b.id==='scopeInfo'){scopeInfo();return}
 if(data.admin!=null){changeAdmin(people[+data.admin]);return}
 if(data.scope){source=data.scope;state.directory.page=0;render();document.querySelector('[data-scope="'+source+'"]').focus({preventScroll:true});return}
 if(b.id==='back'){view(null);return}
 if(data.tab&&Object.hasOwn(tabsFor(current),data.tab)){
   if(data.tab==='log')clearLog()
   view(current,data.tab)
   return
 }
 if(data.days){days=+data.days;rankPage=0;render();document.querySelector('[data-days="'+days+'"]').focus({preventScroll:true});return}
 if(data.pages){
   const key=data.pages
   if(key==='rank'){rankPage=+data.index;rankList()}
   else{state[key].page=+data.index;renderList()}
   const controls=[...document.querySelectorAll('[data-pages="'+key+'"]')]
   const next=controls[b.classList.contains('prev')?0:1]
   if(next)(next.disabled?controls.find(c=>!c.disabled):next)?.focus({preventScroll:true})
   return
 }
 if(b.id==='clear'){
    if(tab==='log')clearLog()
    else state.access=freshAccess()
    render();$('deskSearch').focus({preventScroll:true});return
 }
 if(data.metric!=null){const [label,test]=metrics()[+data.metric];drill(label,test);return}
 if(data.rank!=null){const k=+data.rank;drill(catalog[k],e=>business(e)&&e.item===k);return}
 if(b.id==='periodLog')drill(scoped()?'Team activity':'All actions',()=>true)
 if(b.id==='info')definitions()
 if(b.id==='levelsInfo'&&current&&tab==='access'&&(adminView()||self(current)))aboutLevels()
})
document.addEventListener('input',e=>{
 if(e.target.id!=='deskSearch')return
 const s=state[listKey()]
 s.query=e.target.value
 s.page=0
 renderList()
})
document.addEventListener('change',e=>{
 if(!['kind','outcome','sensitivity','classification'].includes(e.target.id))return
 const s=state[listKey()]
 s[e.target.id]=e.target.value;s.page=0;renderList()
})
function layout(){
 if($('list'))renderList()
 if($('graph'))drawChart()
}
window.addEventListener('resize',layout)
document.fonts.ready.then(layout)
window.addEventListener('hashchange',route)
route()
