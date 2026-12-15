const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const test=require('node:test');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
const src=fs.readFileSync(path.join(__dirname,'candidate/static/soctools_login/soctools.js'),'utf8').replaceAll('\r\n','\n');
const geo=require(path.join(root,'static/soctools_login/vendor/d3-7.9.0.min.js'));
const rad=Math.PI/180;
const cx=710,cy=494,r=430;
const cells=[];
for(let y=-84;y<84;y+=12)for(let x=-180;x<180;x+=12)cells.push([[x,y],[x+12,y+12]]);

function visibility(coord,lon,lat){
  const [x,y]=coord;
  const east=Math.sin((x-lon)*rad)*Math.cos(y*rad),north=Math.sin(y*rad);
  const forward=Math.cos((x-lon)*rad)*Math.cos(y*rad);
  const screenY=forward*Math.sin(lat*rad)-north*Math.cos(lat*rad);
  const z=forward*Math.cos(lat*rad)+north*Math.sin(lat*rad);
  return [cx+east*r,cy+screenY*r,z>1e-12];
}
// Exercise the private painter helper directly without changing its browser exports.
const helper=src.match(/^function prepareWireDiagonals\(\)\{[\s\S]*?^\}/m);
assert.ok(helper,'Cannot locate prepareWireDiagonals in the login painter');
const draw=new Function('"use strict";\n'+helper[0]+'\nreturn prepareWireDiagonals();')();
function render(path,lon,lat){
  draw(path,cx,cy,r,Math.sin(lon*rad),Math.cos(lon*rad),Math.sin(lat*rad),Math.cos(lat*rad));
}
test('the login painter parses as a module and initializes the mesh only in Wireframe',()=>{
  assert.match(src,/if\(wire\)\{\s*map\.beginPath\(\);\s*wireDiagonals\?\?=prepareWireDiagonals\(\);\s*wireDiagonals\(map,cx,cy,radius,s1,c1,s2,c2\);/);
  const syntax=spawnSync(process.execPath,['--input-type=module','--check'],{input:src,encoding:'utf8'});
  assert.equal(syntax.status,0,syntax.stderr);
});

test('preserve near ends, hide both far ends and clip the other cases to the spherical rim',()=>{
  let entering=0,exiting=0,hidden=0,visible=0;
  for(const lat of [-76,-28,0,28,76])for(const lon of [-180,-179.99,-61,0,37,90,102.05,179.99,180,364]){
    const seen=[];
    render({moveTo(x,y){seen.push([[x,y]]);},lineTo(x,y){seen.at(-1).push([x,y]);}},lon,lat);
    let count=0;
    for(const [a,b] of cells){
      const p=visibility(a,lon,lat),q=visibility(b,lon,lat);
      if(!p[2]&&!q[2]){hidden++;continue;}
      const seg=seen[count++];
      assert.equal(seg.length,2);
      for(const [x,y] of seg)assert.ok(Math.hypot(x-cx,y-cy)<=r+1e-7);
      const near=(v,expected)=>Math.hypot(v[0]-expected[0],v[1]-expected[1])<1e-6;
      if(p[2])assert.ok(near(seg[0],p));
      if(q[2])assert.ok(near(seg[1],q));
      if(p[2]&&q[2]){visible++;continue;}
      if(p[2])exiting++;else entering++;
      // Independent great circle lookup by bisection, including the dateline.
      const interpolate=geo.geoInterpolate(a,b);
      let lo=0,hi=1;
      for(let i=0;i<44;i++){
        const t=(lo+hi)/2;
        if(visibility(interpolate(t),lon,lat)[2]===p[2])lo=t;
        else hi=t;
      }
      const end=seg[p[2]?1:0];
      assert.ok(near(end,visibility(interpolate((lo+hi)/2),lon,lat)));
      assert.ok(Math.abs(Math.hypot(end[0]-cx,end[1]-cy)-r)<1e-7);
    }
    assert.equal(seen.length,count);
  }
  assert.ok(visible>0&&hidden>0&&entering>0&&exiting>0);
});

test('default tilt 360-degree sweep at 30 steps per second avoids disappearing full chords',()=>{
  let oldMax=0,newMax=0,entryExit=0,entries=0,exits=0;
  const savedOld=new Float64Array(420),savedNew=new Float64Array(420);
  const segments=new Float64Array(420);
  let i,x0,y0;
  const pen={moveTo(x,y){x0=x;y0=y;},lineTo(x,y){segments[i++]=Math.hypot(x0-x,y0-y);}};
  for(let frame=0;frame<=7200;frame++){
    const lon=-61+frame*.05;
    i=0;render(pen,lon,28);
    let n=0;
    for(let cell=0;cell<cells.length;cell++){
      const [a,b]=cells[cell],p=visibility(a,lon,28),q=visibility(b,lon,28);
      const current=p[2]||q[2]?segments[n++]:0;
      const before=p[2]&&q[2]?Math.hypot(p[0]-q[0],p[1]-q[1]):0;
      if(frame){
        oldMax=Math.max(oldMax,Math.abs(before-savedOld[cell]));
        newMax=Math.max(newMax,Math.abs(current-savedNew[cell]));
        if((savedNew[cell]>0)!==(current>0)){
          entryExit=Math.max(entryExit,savedNew[cell],current);
          if(current>0)entries++;else exits++;
        }
      }
      savedOld[cell]=before;savedNew[cell]=current;
    }
    assert.equal(i,n);
  }
  console.log({oldMax,newMax,entryExit,entries,exits});
  assert.ok(oldMax>120&&newMax<5.1&&entryExit<2.6);
  assert.ok(entries===exits&&entries>0);
});
