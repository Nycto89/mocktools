import '/static/soctools_login/vendor/d3-7.9.0.min.js';
import '/static/soctools_login/vendor/topojson-client-3.1.0.min.js';
import {createGlobePainter} from '/static/soctools_login/soctools.js';
import {routeSequence} from './trial.js';

let paint,canvas;
self.onmessage=({data})=>{
  if(data.target){
    canvas=data.target;
    paint=createGlobePainter(canvas,()=>new OffscreenCanvas(1,1),data.seed,routeSequence());
    if(!paint)self.postMessage({width:0});
  }else if(paint){
    paint(data.view);
    self.postMessage({width:canvas.width});
  }
};
