// Loaded only in the comparison's two isolated fixtures. No storage or reporting.

// Use the same routes in the main-thread and worker trials.
export function routeSequence() {
  let seed=318;
  return ()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
}

// In Flow the continents reveal a fixed halftone pattern. The rim,
// city lights, camera and routes use exactly the normal map projection.
function landPattern(map,cx,cy,r,tones){
  const tile=document.createElement('canvas');
  tile.width=map.canvas.width;tile.height=map.canvas.height;
  const pen=tile.getContext('2d'),scale=map.getTransform();
  pen.setTransform(scale);
  pen.fillStyle='#689fea16';
  pen.fillRect(0,0,tile.width/scale.a,tile.height/scale.d);
  const random=routeSequence(),rad=Math.PI/180;
  const paths=tones.map(()=>new Path2D());
  for(let lat=-89.8;lat<90;lat+=.665){
    const ring=Math.cos(lat*rad),step=.76/ring;
    for(let lon=-90+random()*step;lon<90;lon+=step){
      const angle=(lon+random()*.2)*rad;
      const x=ring*Math.sin(angle),y=Math.sin((lat+random()*.18)*rad);
      const light=random(),z=ring*Math.cos(angle);
      const size=Math.max(.9,r/215)*(.51+light*.77)*(.66+.34*z);
      const tone=Math.min(5,Math.max(0,Math.floor(light*3.4+x*.94+y*.76+.32)));
      paths[tone].rect(cx+x*r,cy-y*r,size,size);
    }
  }
  paths.forEach((path,i)=>{pen.fillStyle=tones[i];pen.fill(path);});
  const pattern=map.createPattern(tile,'no-repeat');
  pattern.setTransform(scale.inverse());
  return pattern;
}

// A fixed matrix of larger digits. Each cell takes its brightness and color
// from the strongest passing wave, so two characters never overlap.
function lightWaves(layers,seconds,surface,width,height,top,put){
  const pitch=19;
  for(const [column,base] of layers[0].streams.entries()){
    const x=base.x;
    if(x<0||x>width)continue;
    const anchor=surface(layers[0],x,0,0);
    for(const layer of layers){
      const c=layer.streams[column],t=seconds*layer.speed;
      c.visible=false;
      c.peak=surface(layer,x,0,t);
      c.glint=.66+.34*Math.pow(.5+.5*Math.cos(x*39/width-3*t+layer.phase),4);
    }
    for(let row=Math.ceil((top-anchor+11)/pitch);row<=(height-anchor)/pitch;row++){
      const y=anchor+row*pitch;
      let alpha=.025,ink=-1;
      for(let k=0;k<layers.length;k++){
        const layer=layers[k],c=layer.streams[column];
        const d=(y-c.peak)/pitch;
        if(d<=-1.2 || d>layer.rows+1)continue;
        const crest=Math.max(0,1-Math.abs(d)/1.2);
        const trail=d<=0?0:.2*Math.max(0,1-d/(layer.rows+1));
        const strength=c.strength*(c.glint*crest+trail*(1-crest));
        if(strength>alpha){alpha=strength;ink=k;}
      }
      if(ink<0)continue;
      put(x,y,ink,base.chars[(row*7)&31],alpha);
      const c=layers[ink].streams[column];
      if(alpha>.28&&Math.abs(y-c.peak)<=pitch/2){
        c.visible=true;c.crestX=x;c.crestY=y;
      }
    }
  }
}

function install(){
  const mode=new URLSearchParams(location.search).get('renderer');
  let worker;
  const trial=window.atlasRenderTrial={
    mode,
    flow:mode==='flow'?lightWaves:null,
    steady:mode==='steady',
    ready:false,
    failed:false,
    record(started,main){
      if(trial.failed)return;
      const elapsed=performance.now()-started;
      trial.ready=true;
      trial.sample?.(main??elapsed,elapsed);
    },
    close(){
      worker?.terminate();
      worker=null;
      trial.sample=null;
    },
    fail(){
      trial.failed=true;
      trial.close();
    },
    globe(canvas,seed,makePainter){
      if(mode!=='worker'){
        const paint=makePainter(canvas,()=>document.createElement('canvas'),seed,routeSequence(),
          trial.flow?landPattern:undefined);
        if(!paint){trial.fail();return ()=>{};}
        return view=>{
          const started=performance.now();
          paint(view);
          trial.record(started);
        };
      }
      try{
        worker=new Worker('/globe-worker.js',{type:'module'});
        const target=canvas.transferControlToOffscreen();
        // Allow just one outstanding frame. If the worker falls behind, the
        // next browser tick will supply the latest state instead of a backlog.
        let busy=false,started,main;
        worker.onmessage=({data})=>{
          if(!data.width){trial.fail();return;}
          trial.width=data.width;
          trial.record(started,main);
          busy=false;
        };
        worker.onerror=event=>{event.preventDefault();trial.fail();};
        worker.onmessageerror=trial.fail;
        worker.postMessage({target,seed},[target]);
        return view=>{
          if(busy||!worker)return;
          busy=true;
          started=performance.now();
          worker.postMessage({view});
          main=performance.now()-started;
        };
      }catch{
        trial.fail();
        return ()=>{};
      }
    }
  };
  window.addEventListener('pagehide',trial.close,{once:true});
}

if(typeof document!=='undefined')install();
