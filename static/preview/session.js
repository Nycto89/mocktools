// Shared by all server-rendered preview pages. No connection to the product API.
const sample = JSON.parse(document.getElementById('sample-data').textContent)
const previewSession = (() => {
  const token = document.currentScript.dataset.token
  const channel = 'soctools-preview-change'
  const status = document.getElementById('save-status')
  let pending = Promise.resolve(), failed = false
  function notify(message) {
    status.hidden = false
    status.textContent = message
    setTimeout(() => { if (status.textContent === message) status.hidden = true }, 3600)
  }
  function save(change) {
    const copy = JSON.stringify(change, (_, value) => value instanceof Set ? [...value] : value)
    pending = pending.then(async () => {
      if (failed) return
      const response = await fetch('/demo/sample/', {
        method:'POST', credentials:'same-origin', redirect:'error',
        headers:{'X-CSRFToken':token,'Content-Type':'application/json'},
        body:JSON.stringify({...JSON.parse(copy),version:sample.version})
      })
      const result = await response.json()
      if (!response.ok) throw Error(result.error)
      sample.version = result.version
      try {localStorage.setItem(channel, Date.now()+'-'+sample.version)} catch {}
      if (change.operation === 'reset' || (result.admin !== (sample.role === 'admin'))) {
        location.replace(result.admin ? '/demo/analytics/' : '/dashboard/')
      }
      return result
    }).catch(error => {
      failed = true
      document.querySelectorAll('dialog[open]').forEach(d=>d.close())
      notify(error.message || 'Could not save. Reloading sample data.')
      setTimeout(()=>location.reload(),1900)
    })
    return pending
  }
  window.addEventListener('storage',event=>{if(event.key===channel)location.reload()})
  document.querySelector('[data-reset-demo]').onclick=()=>{
    if (confirm('Reset all sample edits in this browser, including favorites and team changes?')) save({operation:'reset'})
  }
  return {save, notify}
})()
