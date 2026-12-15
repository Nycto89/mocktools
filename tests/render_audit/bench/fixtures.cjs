// Reconstruct the old offline page in memory. Offsets are UTF-8 bytes with LF
// line endings. Pin the renderer versions independently of the shared map.
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const root=join(__dirname,'../../..')
const candidate=join(__dirname,'../candidate')
const files=require('./baseline.json')
const app=new Map()
const page='/tests/render_check/detail.html'

function load(base,name){
  return Buffer.from(readFileSync(join(base,name),'utf8').replaceAll('\r\n','\n'))
}
function verify(bytes,hash,name){
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,
    'Fixture changed. Use the benchmark revision of '+name+' or review the baseline.')
  return bytes.toString('utf8')
}
function earlier(bytes,edits){
  const parts=[]
  let start=0
  for(const [at,remove,previous] of edits){
    assert(at>=start && at+remove<=bytes.length)
    parts.push(bytes.subarray(start,at),Buffer.from(previous))
    start=at+remove
  }
  return Buffer.concat([...parts,bytes.subarray(start)])
}
const geography=load(root,'static/soctools_login/geography.js').toString('utf8').trim().replace(/^export default /,'const data=')
const placeholder='const data={};'
for(const [name,entry] of Object.entries(files)){
  const detail=name===page
  let source=load(detail?root:candidate,name)
  if(detail){
    const html=source.toString('utf8')
    assert.ok(html.includes(geography),'Run node tests/sync_globe_cities.cjs to update the comparison')
    source=Buffer.from(html.replace(geography,placeholder))
  }
  const restore=text=>detail?text.replace(placeholder,()=>geography):text
  const baseline=detail?earlier(source,entry.edits):load(root,name)
  app.set(name,{
    baseline:restore(verify(baseline,entry.baseHash,name)),
    candidate:restore(verify(source,entry.sourceHash,name))
  })
}
const detail=app.get(page)
app.delete(page)
module.exports={app,detail}
