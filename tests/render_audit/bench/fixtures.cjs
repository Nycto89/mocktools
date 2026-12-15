// Reconstruct the old offline page in memory. Offsets are UTF-8 bytes with LF
// line endings. Both hashes pin the 4ead7b4 comparison even in a shallow clone.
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
for(const [name,entry] of Object.entries(files)){
  const detail=name===page
  const source=load(detail?root:candidate,name)
  const baseline=detail?earlier(source,entry.edits):load(root,name)
  app.set(name,{
    baseline:verify(baseline,entry.baseHash,name),
    candidate:verify(source,entry.sourceHash,name)
  })
}
const detail=app.get(page)
app.delete(page)
module.exports={app,detail}
