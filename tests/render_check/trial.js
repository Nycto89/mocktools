// Loaded only in the comparison's two isolated fixtures. No storage or reporting.
import {glyphBatch} from './glyph-batch.js';

// Use the same routes in the main-thread and worker trials.
export function routeSequence() {
  let seed=318;
  return ()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
}

function install(){
  const mode=new URLSearchParams(location.search).get('renderer');
  let worker;
  const trial=window.atlasRenderTrial={
    mode,
    large:mode==='large',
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
        const paint=makePainter(canvas,()=>document.createElement('canvas'),seed,routeSequence());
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
  if(mode==='webgl'){
    trial.batch=canvas=>{
      try{
        canvas.addEventListener('webglcontextlost',trial.fail,{once:true});
        return glyphBatch(canvas,trial.fail);
      }catch{
        trial.fail();
        // A failed WebGL context cannot be reused as a 2D canvas.
        return {begin(){},add(){},end(){}};
      }
    };
  }
  window.addEventListener('pagehide',trial.close,{once:true});
}

if(typeof document!=='undefined')install();
