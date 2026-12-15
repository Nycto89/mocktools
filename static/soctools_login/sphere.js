// Orthographic paths for the fixed, low-resolution world in geography.js.
// Prepare the unit sphere once. Camera changes then need only a rotation
// and clipping at depth zero, even for a turn across the antimeridian.
const {sin,cos,sqrt,atan2,PI}=Math;
const rad=PI/180,turn=2*PI;
// A 4 degree great-circle segment deviates from its chord by at most
// 0.00061 radii. Most coast points are already much closer than this.
const step=cos(4*rad);
function vectors(points){
  const out=[];
  function segment(x,y,z){
    const n=out.length;
    if(n){
      const a=out[n-3],b=out[n-2],c=out[n-1];
      if(a*x+b*y+c*z<step){
        const u=a+x,v=b+y,w=c+z,k=1/sqrt(u*u+v*v+w*w);
        segment(u*k,v*k,w*k);
        segment(x,y,z);
        return;
      }
    }
    out.push(x,y,z);
  }
  for(const [lon,lat] of points){
    const a=lon*rad,b=lat*rad;
    segment(sin(a)*cos(b),sin(b),cos(a)*cos(b));
  }
  return Float64Array.from(out);
}

// Return the angle of the great-circle crossing on the rim. Normalizing
// the chord intersection and taking its angle give the same direction.
function crossing(p,i,j){
  const t=p[i+2]/(p[i+2]-p[j+2]);
  return atan2(p[i+1]+t*(p[j+1]-p[i+1]),p[i]+t*(p[j]-p[i]));
}

function lines(path,p,end,x,y,r){
  let visible=p[2]>0;
  if(visible)path.moveTo(x+r*p[0],y+r*p[1]);
  for(let i=3;i<end;i+=3){
    const front=p[i+2]>0;
    if(visible!==front){
      const a=crossing(p,i-3,i);
      if(front)path.moveTo(x+r*cos(a),y+r*sin(a));
      else path.lineTo(x+r*cos(a),y+r*sin(a));
      visible=front;
    }
    if(front)path.lineTo(x+r*p[i],y+r*p[i+1]);
  }
}

// Each bundled exterior ring is smaller than a hemisphere and clockwise
// on screen. Walk the rim to the next entrance, reversing for holes. A
// concave shore can split into several disconnected visible pieces.
function clippedRing(path,p,end,hidden,hole,x,y,r){
  const runs=[];
  let start,entry;
  for(let i=hidden;;){
    const j=i+3===end?0:i+3;
    if(p[i+2]<=0 && p[j+2]>0){
      start=j;
      entry=crossing(p,i,j);
    }else if(p[i+2]>0 && p[j+2]<=0){
      runs.push({start,entry,stop:j,exit:crossing(p,i,j)});
    }
    if(j===hidden)break;
    i=j;
  }
  for(const first of runs){
    if(first.used)continue;
    path.moveTo(x+r*cos(first.entry),y+r*sin(first.entry));
    let run=first;
    do{
      run.used=true;
      for(let i=run.start;i!==run.stop;i=i+3===end?0:i+3){
        path.lineTo(x+r*p[i],y+r*p[i+1]);
      }
      let next=first,best=Infinity;
      for(const candidate of runs){
        if(candidate.used&&candidate!==first)continue;
        const delta=hole?run.exit-candidate.entry:candidate.entry-run.exit;
        const distance=delta<0?delta+turn:delta;
        if(distance<best){best=distance;next=candidate;}
      }
      path.arc(x,y,r,run.exit,next.entry,hole);
      run=next;
    }while(run!==first);
    path.closePath();
  }
}

export function preparePaths(shape){
  const rings=shape.type==='MultiPolygon';
  const parts=[];
  for(const part of shape.coordinates){
    if(rings)part.forEach((loop,i)=>parts.push({v:vectors(loop),hole:i>0}));
    else parts.push({v:vectors(part)});
  }
  // One scratch buffer per layer, reused for all paths and frames.
  const p=new Float64Array(Math.max(...parts.map(part=>part.v.length)));
  return function draw(path,x,y,r,lon,lat){
    const c1=cos(lon*rad),s1=sin(lon*rad),c2=cos(lat*rad),s2=sin(lat*rad);
    for(const {v,hole} of parts){
      // Polygon rings repeat the first vertex at the end.
      const end=rings?v.length-3:v.length;
      let hidden=-1,front=false;
      for(let i=0;i<end;i+=3){
        const a=v[i],b=v[i+1],c=v[i+2],f=c*c1+a*s1;
        p[i]=a*c1-c*s1;
        p[i+1]=f*s2-b*c2;
        p[i+2]=f*c2+b*s2;
        if(p[i+2]>0)front=true;
        else hidden=i;
      }
      if(!front)continue;
      if(!rings||hidden===-1){
        lines(path,p,end,x,y,r);
        if(rings)path.closePath();
      }else clippedRing(path,p,end,hidden,hole,x,y,r);
    }
  };
}
