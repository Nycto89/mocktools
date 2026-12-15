// Independent one-second H.264 sample of the composited artwork crop.
// Keep PNG readback and encoding separate from the live timing check.
const {spawnSync}=require('node:child_process')
const {PNG}=require('pngjs')

function changes(previous,data,w,h){
  let changed=0
  const cols=Math.ceil(w/16),blocks=new Uint8Array(cols*Math.ceil(h/16))
  for(let j=0,k=0;j<h;j++)for(let x=0;x<w;x++,k+=4){
    const d=Math.max(Math.abs(previous[k]-data[k]),Math.abs(previous[k+1]-data[k+1]),Math.abs(previous[k+2]-data[k+2]))
    if(d>=8){
      changed++
      blocks[(j>>4)*cols+(x>>4)]=1
    }
  }
  return {changed,tiles:blocks.reduce((s,n)=>s+n,0)}
}
function encodedBytes(frames){
  const ffmpeg=process.env.FFMPEG_PATH||'ffmpeg'
  const run=spawnSync(ffmpeg,[
    '-nostdin','-loglevel','error','-f','image2pipe','-vcodec','png','-framerate','30','-i','pipe:0',
    '-an','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p','-c:v','libx264','-preset','veryfast',
    '-tune','zerolatency','-crf','20','-threads','4','-g','120','-f','h264','pipe:1'
  ],{windowsHide:true,input:Buffer.concat(frames),maxBuffer:32*1024*1024,timeout:60000})
  if(run.error)throw run.error
  if(run.status||!run.stdout.length)throw Error('FFmpeg with libx264 required. '+run.stderr.toString())
  return run.stdout.length
}
module.exports=async function capture(page,meta,mode,width,height){
  const waveHeight=Math.max(220,Math.min(430,Math.round(.31*height)))
  const clip=mode.includes('wave')?{x:0,y:height-waveHeight,width,height:waveHeight}:
    {x:Math.round(meta.left),y:Math.round(meta.top),width:meta.area[0],height:meta.area[1]}
  const frames=[],stats=[],tiles=[]
  let previous
  for(let i=0;i<30;i++){
    await page.evaluate(i=>new Promise(resolve=>{
      window.advance(i)
      window.vsync(()=>window.vsync(()=>resolve()))
    }),i)
    const buf=await page.screenshot({clip,type:'png',timeout:8000})
    frames.push(buf)
    const {data,width:w,height:h}=PNG.sync.read(buf)
    if(previous){
      const delta=changes(previous,data,w,h)
      stats.push(delta.changed)
      tiles.push(delta.tiles)
    }
    previous=data
  }
  const mean=a=>Math.round(a.reduce((s,v)=>s+v,0)/a.length)
  return {
    count:frames.length,bytes:encodedBytes(frames),change:mean(stats),
    tiles:mean(tiles),min:Math.min(...stats),max:Math.max(...stats)
  }
}
