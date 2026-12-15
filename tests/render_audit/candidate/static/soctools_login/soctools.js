import data from './geography.js';
import {createNetwork} from './routes.js';
import {preparePaths} from './sphere.js';
import {backgroundClock,backgroundFps} from '../dashboard/motion.js';

const {sin,cos,PI,max,min} = Math;
const tau=2*PI, rad=PI/180, spin=1.5;

// Project each grid vertex once per turn. Keep a partial diagonal
// to the rim when its other endpoint has crossed behind the globe.
function prepareWireDiagonals(){
  const step=12,columns=360/step,bands=168/step,stride=3*columns;
  const grid=new Float64Array((bands+1)*stride);
  const view=new Float64Array(grid.length);
  for(let row=0;row<=bands;row++){
    const b=(row*step-84)*Math.PI/180;
    for(let col=0;col<columns;col++){
      const a=(col*step-180)*Math.PI/180,i=row*stride+col*3;
      grid[i]=Math.cos(b)*Math.sin(a);
      grid[i+1]=Math.sin(b);
      grid[i+2]=Math.cos(b)*Math.cos(a);
    }
  }
  return function diagonals(path,cx,cy,radius,s1,c1,s2,c2){
    for(let i=0;i<grid.length;i+=3){
      const x=grid[i],y=grid[i+1],z=grid[i+2],forward=z*c1+x*s1;
      view[i]=x*c1-z*s1;
      view[i+1]=forward*s2-y*c2;
      const depth=forward*c2+y*s2;
      view[i+2]=Math.abs(depth)<1e-12?0:depth;
    }
    for(let row=0;row<bands;row++){
      for(let col=0;col<columns;col++){
        const i=row*stride+3*col,j=(row+1)*stride+3*((col+1)%columns);
        const az=view[i+2],bz=view[j+2];
        if(az<=0&&bz<=0)continue;
        let ax=view[i],ay=view[i+1],bx=view[j],by=view[j+1];
        if(az<=0||bz<=0){
          const t=az/(az-bz),x=ax+t*(bx-ax),y=ay+t*(by-ay);
          const k=1/Math.sqrt(x*x+y*y);
          if(az<=0){ax=x*k;ay=y*k;}
          else{bx=x*k;by=y*k;}
        }
        path.moveTo(cx+radius*ax,cy+radius*ay);
        path.lineTo(cx+radius*bx,cy+radius*by);
      }
    }
  };
}

// The renderer only needs canvas surfaces and camera state. The local
// comparison can run exactly the same drawing code on an OffscreenCanvas.
export function createGlobePainter(canvas,makeCanvas,seed,routeRandom=Math.random,landPattern){
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const countries = data.world.objects.features;
  const land = topojson.merge(data.world,countries.geometries);
  const borders = topojson.mesh(data.world,countries,(a,b)=>a!==b);
  let width,height,cx,cy,radius,dpr,lon,lat,wire,paused,drag,time;
  const coast=preparePaths(land);
  const boundaries=preparePaths(borders);
  const mesh=preparePaths(d3.geoGraticule().step([12,12])());
  // Cache terrain, land dots and illumination together. Sites and packets
  // stay on the foreground canvas and use the current rotation every frame.
  const atlas=makeCanvas();
  const map=atlas.getContext('2d');
  let mapLon,mapLat,mapWire,nextLand,texture;
  let s1,c1,s2,c2;
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const network=createNetwork(data,d3,land,routeRandom);

  // Sample land once in a flat map and rotate the resulting sphere of dots.
  // Vary longitude spacing with latitude so polar dots maintain their density.
  function particles(){
    const mask=makeCanvas();mask.width=1440;mask.height=720;
    const m=mask.getContext('2d',{willReadFrequently:true});
    const map=d3.geoEquirectangular().scale(720/PI).translate([720,360]);
    m.beginPath();d3.geoPath(map,m)(land);m.fill();
    const pixels=m.getImageData(0,0,1440,720).data;
    const dots=[];
    function add(x,y,brightness){
      const px=Math.floor((x+180)*4),py=Math.floor((90-y)*4);
      if(!pixels[(py*1440+px)*4+3])return;
      const a=x*rad,b=y*rad;
      dots.push(cos(b)*sin(a),sin(b),cos(b)*cos(a),brightness);
    }
    for(let y=-66;y<84;y+=.665){
      const step=.76/cos(y*rad);
      for(let x=-180+random()*step;x<180;x+=step)add(x+random()*.2,y+random()*.18,random());
    }
    const lightsStart=dots.length;
    for(const {coord} of network.sites){
      for(let i=0;i<12;i++){
        const a=random()*tau,distance=random()**2*5.5;
        add(coord[0]+cos(a)*distance,coord[1]+sin(a)*distance,.5+random());
      }
    }
    return {dots:Float32Array.from(dots),lightsStart};
  }
  const {dots,lightsStart}=particles();
  function disc(x,y,r,fill,stroke,weight=1){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke();}
  }
  function bloom(x,y,r,rgb,a){
    const light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'rgba('+rgb+','+a+')');
    light.addColorStop(.25,'rgba('+rgb+','+(a*.44)+')');
    light.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=light;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function geo(obj,stroke,weight,fill){
    // A late frame or a manual turn can invalidate the prepared outline.
    if(obj===coast && nextLand && cameraShift(nextLand.lon,nextLand.lat)<.12){
      map.fillStyle=fill;map.fill(nextLand.path);
      map.strokeStyle=stroke;map.lineWidth=weight;map.stroke(nextLand.path);
      return;
    }
    // In Flow the faint grid stays aligned with the viewing angle. The
    // coast, borders, sites, routes and Wireframe always turn together.
    const fixedGrid=texture&&!wire&&obj===mesh;
    map.beginPath();obj(map,cx,cy,radius,fixedGrid?0:lon,lat);
    if(fill){map.fillStyle=fill;map.fill();}
    map.strokeStyle=stroke;map.lineWidth=weight;map.stroke();
  }
  function position(coord){
    // Apply the same camera rotation as paintDots directly in Cartesian
    // space. No intermediate geographic angles or inverse trig per vertex.
    const a=(coord[0]-lon)*rad,b=coord[1]*rad;
    const equator=cos(b),north=sin(b),forward=cos(a)*equator;
    const x=sin(a)*equator,y=forward*s2-north*c2,z=forward*c2+north*s2;
    return {x:cx+x*radius,y:cy+y*radius,z};
  }
  let wireDiagonals;
  function paintMap(){
    mapLon=lon;mapLat=lat;mapWire=wire;
    map.clearRect(0,0,width,height);
    const gradient=map.createRadialGradient(cx+radius*.5,cy-radius*.77,0,cx,cy,radius*1.65);
    gradient.addColorStop(0,wire?'#112030':'#323452');
    gradient.addColorStop(.44,'#0c1d3a');gradient.addColorStop(.82,'#060f22');gradient.addColorStop(1,'#19243a');
    map.beginPath();map.arc(cx,cy,radius,0,tau);
    map.fillStyle=gradient;map.fill();
    map.save();map.clip();
    geo(mesh,wire?'#b4d9ff66':'#a2b7e228',.6);
    if(wire){
      map.beginPath();
      wireDiagonals??=prepareWireDiagonals();
      wireDiagonals(map,cx,cy,radius,s1,c1,s2,c2);
      map.strokeStyle='#cbe2ff66';map.lineWidth=.55;map.stroke();
      geo(coast,'#d7ecff',1,'#a6bcd514');geo(boundaries,'#92abca99',.5);
    }else{
      geo(coast,'#a0c9ff62',.7,texture||'#689fea16');geo(boundaries,'#d1d1ef26',.55);
      paintDots();
    }
    const rim=map.createRadialGradient(cx,cy,radius*.5,cx,cy,radius);
    rim.addColorStop(0,'#00000000');rim.addColorStop(.72,'#10122718');
    rim.addColorStop(.95,wire?'#b5deff21':'#568cff27');rim.addColorStop(1,wire?'#bcdaff60':'#c8dfff7a');
    map.beginPath();map.arc(cx,cy,radius,0,tau);
    map.fillStyle=rim;map.fill();
    map.restore();

    const edge=map.createLinearGradient(cx-radius,cy+radius*.5,cx+radius,cy-radius*.5);
    edge.addColorStop(0,'#9ac3ff');edge.addColorStop(.45,'#7fbaff9c');edge.addColorStop(.78,'#c5d6ff');edge.addColorStop(1,'#ffc797');
    map.save();map.shadowColor=wire?'#718bfb':'#489aff';map.shadowBlur=13*dpr;
    map.strokeStyle=edge;map.lineWidth=1.4;map.stroke();
    map.restore();
  }
  const tones=['#558fd382','#86afe19c','#9acbffb8','#c4dbf5bd','#ffd1a6de','#fff0d7'];
  const batches=tones.map(()=>[]);
  const lengths=new Uint32Array(tones.length);
  const fieldEnds=new Uint32Array(tones.length);
  function projectDots(start,end){
    const unit=max(.9,radius/215);
    for(let i=start;i<end;i+=4){
      const x=dots[i],y=dots[i+1],z=dots[i+2],l=dots[i+3];
      const zz=z*c1+x*s1,depth=zz*c2+y*s2;
      if(depth<0)continue;
      const dx=x*c1-z*s1,dy=y*c2-zz*s2;
      const sz=unit*(.51+l*.77)*(.66+.34*depth);
      const bright=min(5,max(0,Math.floor(l*3.4+dx*.94+dy*.76+.32)));
      // Reuse each color buffer up to its high-water mark.
      const batch=batches[bright],at=lengths[bright];
      batch[at]=cx+dx*radius;
      batch[at+1]=cy-dy*radius;
      batch[at+2]=sz;
      lengths[bright]=at+3;
    }
  }
  function paintDots(){
    lengths.fill(0);
    if(!texture)projectDots(0,lightsStart);
    fieldEnds.set(lengths);
    projectDots(lightsStart,dots.length);
    // One fill per color for the background. Keep separate fills for the
    // clustered city lights so their translucent edges still accumulate.
    for(let n=0;n<tones.length;n++){
      map.fillStyle=tones[n];
      const batch=batches[n];
      if(fieldEnds[n]){
        map.beginPath();
        for(let i=0;i<fieldEnds[n];i+=3)map.rect(batch[i],batch[i+1],batch[i+2],batch[i+2]);
        map.fill();
      }
      for(let i=fieldEnds[n];i<lengths[n];i+=3)map.fillRect(batch[i],batch[i+1],batch[i+2],batch[i+2]);
    }
  }
  function cameraShift(x,y){
    return (Math.abs(lon-x)+Math.abs(lat-y))*radius*rad;
  }
  function surface(spinning){
    const shift=cameraShift(mapLon,mapLat);
    const threshold=min(.55,1/dpr);
    const turn=spin/backgroundFps;
    // High-contrast grid lines visibly step if they share the dot layer's
    // subpixel cache threshold. Repaint every turn, reuse a stationary grid.
    if(wire!==mapWire||shift>=threshold||((wire||drag||paused)&&shift>0)){
      paintMap();
      nextLand=null;
    }else if(spinning && !nextLand && shift+turn*radius*rad>=threshold){
      // Use the intervening frame to project the next coastline. This keeps
      // the coastline and the land dots off the same automatic frame.
      nextLand={lon:lon+turn,lat,path:new Path2D()};
      coast(nextLand.path,cx,cy,radius,nextLand.lon,lat);
    }
    ctx.drawImage(atlas,0,0,width,height);
  }
  function drawRoute(route){
    const from=position(route.origin),to=position(route.target);
    // As either endpoint goes over the horizon, fade the whole arc. This
    // prevents detached lines or glowing heads floating beyond the rim.
    const visibility=min(1,from.z/.16,to.z/.16);
    if(visibility<=0)return;
    const phase=(time-route.started)/route.duration;
    const progress=route.progress(time);
    const fade=visibility*min(1,phase/.065,(1-phase)/.12);
    const defense=route.kind==='defense';
    const ink=defense?'#56b3ff':'#ff5269';
    const rgb=defense?'43,157,255':'255,43,76';

    ctx.save();
    ctx.lineCap='round';
    ctx.lineJoin='round';
    ctx.strokeStyle=ink;
    ctx.globalAlpha=fade*(wire?.58:.78);
    ctx.lineWidth=defense?1.35:1.1;
    if(!defense)ctx.setLineDash([3,4]);
    ctx.beginPath();ctx.moveTo(from.x,from.y);
    const ax=from.x-cx,ay=from.y-cy,bx=to.x-cx,by=to.y-cy;
    const path=route.path;
    for(let i=2;i<path.length;i+=2){
      const a=path[i],b=path[i+1];
      ctx.lineTo(cx+ax*a+bx*b,cy+ay*a+by*b);
    }
    ctx.stroke();ctx.setLineDash([]);
    // An inbound launch point flashes briefly. Only the city endpoints
    // retain permanent markers on the surface.
    if(!defense&&phase<.26){
      ctx.globalAlpha=fade*(1-phase/.26);
      bloom(from.x,from.y,10,rgb,.9);
      disc(from.x,from.y,1.6,ink);
    }
    const tail=Math.max(0,progress-.17);
    function point(t){
      const [a,b]=route.weights(t);
      return {x:cx+ax*a+bx*b,y:cy+ay*a+by*b};
    }
    let head=point(tail);
    for(let i=1;i<=12;i++){
      const next=point(tail+(progress-tail)*i/12);
      ctx.globalAlpha=fade*(i/12)**1.4;
      ctx.lineWidth=1+i*.14;
      ctx.beginPath();ctx.moveTo(head.x,head.y);
      ctx.lineTo(next.x,next.y);ctx.stroke();
      head=next;
    }
    ctx.globalAlpha=fade;
    bloom(head.x,head.y,14,rgb,1);
    if(defense)disc(head.x,head.y,2.7,'#eefaff',ink,1.8);
    else{
      ctx.save();ctx.translate(head.x,head.y);ctx.rotate(PI/4);
      ctx.fillStyle=ink;ctx.fillRect(-2.8,-2.8,5.6,5.6);
      ctx.fillStyle='#fff5ed';ctx.fillRect(-1.2,-1.2,2.4,2.4);ctx.restore();
    }
    if(phase>.88){
      const ring=(phase-.88)/.12;
      ctx.globalAlpha=visibility*(1-ring);
      disc(to.x,to.y,4+ring*16,null,ink,1.8);
      bloom(to.x,to.y,18,rgb,.65);
    }
    ctx.restore();
    return true;
  }
  function pathways(){
    const active=new Set();
    for(const route of network.advance(time)){
      if(drawRoute(route)){
        active.add(route.target);
        if(route.kind==='defense')active.add(route.origin);
      }
    }
    // A quiet point for every location. Only the endpoints of visible
    // routes have halos so nearby towns read as a single patch of light.
    for(const {coord} of network.sites){
      const p=position(coord);
      if(p.z<=0)continue;
      ctx.globalAlpha=min(1,p.z/.12);
      if(active.has(coord)){
        bloom(p.x,p.y,14,'22,136,255',.91);
        disc(p.x,p.y,3,'#3194ff','#daefff',1);
      }else disc(p.x,p.y,min(1.75,radius*.0055),'#78bdff');
    }
    ctx.globalAlpha=1;
  }
  return function paint(view){
    const resize=width!==view.width||height!==view.height||dpr!==view.dpr;
    ({width,height,cx,cy,radius,dpr,lon,lat,wire,paused,drag,time}=view);
    if(resize){
      for(const layer of [ctx,map]){
        const surface=layer.canvas;
        surface.width=Math.round(width*dpr);surface.height=Math.round(height*dpr);
        layer.setTransform(surface.width/width,0,0,surface.height/height,0,0);
      }
      // Only the isolated Flow trial supplies a fixed dot texture.
      texture=landPattern?.(map,cx,cy,radius,tones);
      mapWire=undefined;nextLand=null;
    }
    s1=sin(lon*rad);c1=cos(lon*rad);
    s2=sin(lat*rad);c2=cos(lat*rad);
    ctx.clearRect(0,0,width,height);
    surface(view.spinning);pathways();
  };
}

function mountGlobe(){
  const canvas = document.getElementById('network-globe');
  if(!canvas||!window.d3||!window.topojson)return;
  const stage = canvas.closest('.orbit');
  const control = selector => stage.querySelector(selector);
  // Pause applies only to this visit. Every fresh login starts in motion.
  let width,height,cx,cy,radius,dpr;
  const start=[-61,28];
  let [lon,lat]=start;
  let wire=false,paused=false;
  let time=0,frame=0,step=backgroundClock(),drag=null,hold=0,velocity=0,inView=true;
  let seed=417;
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  // Draw the sky once, outside the animated canvas. A page-sized field
  // lets the stars continue beyond the globe's rectangular drawing area.
  function starfield(){
    const ns='http://www.w3.org/2000/svg';
    const sky=document.createElementNS(ns,'svg');
    sky.setAttribute('class','stars');
    sky.setAttribute('viewBox','0 0 1600 900');
    sky.setAttribute('preserveAspectRatio','none');
    sky.setAttribute('aria-hidden','true');
    function points(d,size,alpha){
      const path=document.createElementNS(ns,'path');
      path.setAttribute('d',d);
      path.setAttribute('stroke-width',size);
      path.setAttribute('stroke-opacity',alpha);
      path.setAttribute('vector-effect','non-scaling-stroke');
      sky.append(path);
    }
    for(const [count,size,alpha] of [[1400,.85,.46],[540,1.2,.6],[150,1.6,.78],[44,2,.96]]){
      let d='';
      for(let i=0;i<count;i++)d+='M'+(random()*1600).toFixed(1)+','+(random()*900).toFixed(1)+'h.01';
      if(size===2){points(d,9,.05);points(d,4,.21);}
      points(d,size,alpha);
    }
    document.body.prepend(sky);
  }
  starfield();
  // Only the standalone rendering check supplies a trial factory.
  const trial=window.atlasRenderTrial;
  const paint=trial?.globe
    ? trial.globe(canvas,seed,createGlobePainter)
    : createGlobePainter(canvas,()=>document.createElement('canvas'),seed);
  if(!paint)return;
  function draw(spinning=false){
    if(!width||!height)return;
    paint({width,height,cx,cy,radius,dpr,lon,lat,wire,paused,drag:!!drag,time,spinning});
    canvas.classList.add('drawn');
  }
  function positionLight(){
    const box=canvas.getBoundingClientRect(),page=document.body.getBoundingClientRect();
    const style=document.body.style;
    style.setProperty('--globe-x',box.left-page.left+cx+'px');
    style.setProperty('--globe-y',box.top-page.top+cy+'px');
    style.setProperty('--globe-radius',radius+'px');
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    // Match the screen without allocating a huge surface on high-DPI displays.
    const ratio=min(2,devicePixelRatio||1,Math.sqrt(3000000/(w*h)));
    if(width===w&&height===h&&dpr===ratio){positionLight();return;}
    width=w;height=h;dpr=ratio;
    radius=min(.413*height,.385*width);
    cx=width*.503;cy=height*.474;
    positionLight();
    draw();
  }
  function tick(now){
    frame=0;
    if(!inView||document.hidden)return;
    if(paused){draw();return;} // A single scheduled drag or keyboard update.
    frame=requestAnimationFrame(tick);
    const dt=step(now);
    if(dt===null)return;
    time+=dt;
    let spinning=false;
    // In the opt-in comparison, hold the detailed map between manual turns.
    // Packet progress uses the same clock regardless of camera movement.
    if(!drag && !trial?.steady){
      if(Math.abs(velocity)>.3){lon-=velocity*dt;velocity*=Math.exp(-dt*4.2);}
      else if(now>hold){
        lon+=dt*spin;
        lat+=(start[1]-lat)*(1-Math.exp(-dt*.75));
        spinning=Math.abs(lat-start[1])<.01;
      }
    }
    draw(spinning);
  }
  function sync(){
    const b=control('[data-motion]');
    b.title=paused?'Play animation':'Pause animation';b.setAttribute('aria-label',b.title);
    b.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    cancelAnimationFrame(frame);frame=0;step=backgroundClock();
    if(!paused&&inView&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function move(dx,dy){
    lon-=dx;lat=max(-76,min(76,lat+dy));hold=performance.now()+2600;
    // Many pointer events can arrive before the next screen refresh.
    if(!frame)frame=requestAnimationFrame(tick);
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,at:e.timeStamp};velocity=0;canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    const dx=(e.clientX-drag.x)*57/radius;
    velocity=max(-145,min(145,dx*1000/max(12,e.timeStamp-drag.at)));
    move(dx,(e.clientY-drag.y)*57/radius);
    drag={x:e.clientX,y:e.clientY,at:e.timeStamp};
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;};
  canvas.addEventListener('keydown',e=>{
    const dirs={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]};
    if(dirs[e.key]){e.preventDefault();move(...dirs[e.key]);}
  });
  control('[data-motion]').onclick=()=>{
    paused=!paused;
    sync();
  };
  control('[data-wire]').onclick=e=>{wire=!wire;e.currentTarget.setAttribute('aria-pressed',wire);draw();};
  const signature=control('.signature');
  const reset=()=>{
    signature.hidden=true;[lon,lat]=start;velocity=0;wire=false;hold=0;
    control('[data-wire]').setAttribute('aria-pressed','false');draw();
  };
  control('[data-reset]').onclick=reset;
  control('[data-return]').onclick=()=>{reset();canvas.focus();};
  document.addEventListener('keydown',e=>{
    if(!inView||e.target.closest('input,select,textarea,dialog,[contenteditable]'))return;
    if(e.key==='Escape'&&!signature.hidden){reset();canvas.focus();}
    if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='c'){
      e.preventDefault();lon=-96.797;lat=32.7767;velocity=0;hold=Infinity;draw();
      signature.hidden=false;control('[data-return]').focus();
    }
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)paused=false;sync();});
  document.addEventListener('visibilitychange',sync);
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync();}).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize',resize);
  new ResizeObserver(positionLight).observe(document.body);
  document.fonts.ready.then(resize);
  resize();sync();
}

if(typeof document!=='undefined')mountGlobe();
