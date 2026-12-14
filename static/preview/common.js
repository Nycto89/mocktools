// Small shared view helpers. Screen scripts run only on their Django route.
const root=document.getElementById('desk')
const $=id=>document.getElementById(id)
const icon=(name,cls='')=>'<svg class="'+cls+'" aria-hidden="true"><use href="#'+name+'"/></svg>'
const number=v=>v.toLocaleString('en-US')
const dayMs=86400000, end=Date.UTC(2026,10,30), month='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const date=index=>new Date(end+(index-179)*dayMs)
const dayLabel=index=>month[date(index).getUTCMonth()]+' '+date(index).getUTCDate()
const period=(a,b)=>dayLabel(a)+' – '+dayLabel(b)
const setPressed=(selector,fn)=>document.querySelectorAll(selector).forEach(b=>b.setAttribute('aria-pressed',String(fn(b))))
function options(rows){return rows.map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}
function pager(target,page,max,action,noun){
  target.innerHTML=[-1,1].map((delta,i)=>'<button class="icon" data-delta="'+delta+'" aria-label="'+(i?'Next':'Previous')+' '+noun+'" '+((i?page>=max-1:page===0)?'disabled':'')+'>'+icon('arrow',i?'':'flip')+'</button>').join('')
  target.onclick=e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled)return
    const delta=+b.dataset.delta
    action(page+delta)
    const next=target.querySelector('[data-delta="'+delta+'"]')
    ;(next.disabled?target.querySelector('button:enabled'):next)?.focus({preventScroll:true})
  }
}
const padded=(n,size=4)=>String(n).padStart(size,'0')
const stampUTC=r=>new Date(date(r.day).getTime()+1000*r.second).toISOString().replace('.000Z','Z')
const users=sample.users||sample.people||{}
const actor=(n,role='Member')=>({name:users[n]||'Team member',id:'USR-'+padded(n+1),role})
const reviewer=actor(sample.viewer,'Site admin')
