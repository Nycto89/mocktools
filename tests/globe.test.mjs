import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import data from '../static/soctools_login/geography.js';
import geo from '../static/soctools_login/vendor/d3-7.9.0.min.js';
import topo from '../static/soctools_login/vendor/topojson-client-3.1.0.min.js';
import {createNetwork} from '../static/soctools_login/routes.js';

const land = topo.merge(data.world,data.world.objects.features.geometries);
function simulation(seed){
  const random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  return createNetwork(data,geo,land,random);
}
const sites = new Set(data.siteCities.map(name => data.cities[name]));

test('login and offline comparison use exactly the reviewed office city centers',()=>{
  const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
  const offices=JSON.parse(read('../docs/soctools_login/corporate-cities.json'));
  assert.equal(data.siteCities.length,offices.length);
  assert.deepEqual(data.siteCities,offices.map(row=>row.city));
  assert.deepEqual(data.cities,Object.fromEntries(offices.map(row=>[row.city,row.center])));
  for(const {city,country,type,url,evidence} of offices){
    assert.match(country,/^[A-Z]{2}$/,city);
    assert.ok(['headquarters','campus','office','services','technology'].includes(type),city);
    const source=new URL(url);
    assert.equal(source.protocol,'https:',city);
    assert.doesNotMatch(source.hostname,/(^|\.)(jobs|careers)\./i,city);
    assert.ok(evidence.trim(),city);
  }
  const inline=read('render_check/detail.html').match(/^const data=(\{.+\});\r?$/m);
  assert.ok(inline,'standalone page needs bundled geography');
  assert.deepEqual(JSON.parse(inline[1]),data);
});

test('sampling new inbound routes does not scan every coastline',()=>{
  let seed=318,checked=0;
  const random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const counting={...geo,geoContains(shape,point){
    checked+=shape.type==='Polygon'?1:shape.coordinates.length;
    return geo.geoContains(shape,point);
  }};
  const network=createNetwork(data,counting,land,random);
  for(let now=0;now<90;now+=9)network.advance(now);
  // Allow several candidate polygons per launch even near overlapping bounds.
  assert.ok(checked < 120*12,'polygons checked for 120 inbound launches = '+checked);
});

test('prepared geometry rotates without reading geographic coordinates again',async()=>{
  const {preparePaths}=await import('../static/soctools_login/sphere.js');
  const lines=[[[0,0],[1,1]],[[179,0],[-179,0]]];
  const draw=preparePaths({type:'MultiLineString',coordinates:lines});
  for(const line of lines)line.length=0;
  for(const lon of [0,180,-180,360]){
    const points=[];
    draw({moveTo:(x,y)=>points.push([x,y]),lineTo:(x,y)=>points.push([x,y])},210,200,175,lon,28);
    const reference=geo.geoOrthographic().rotate([-lon,-28]).translate([210,200]).scale(175);
    const expected=Math.abs(lon)===180?[[179,0],[-179,0]]:[[0,0],[1,1]];
    assert.equal(points.length,2);
    points.forEach(([x,y],i)=>{
      const [px,py]=reference(expected[i]);
      assert.ok(Math.hypot(x-px,y-py)<1e-6);
    });
  }
});

test('arcs close a cut coastline and its hole along the rim in opposite directions',async()=>{
  const {preparePaths}=await import('../static/soctools_login/sphere.js');
  const draw=preparePaths({type:'MultiPolygon',coordinates:[[
    [[85,-12],[85,12],[100,12],[100,-12],[85,-12]],
    [[87,-3],[96,-3],[96,3],[87,3],[87,-3]],
  ]]});
  const arcs=[];
  let closed=0;
  draw({moveTo(){},lineTo(){},closePath(){closed++},arc(x,y,r,a,b,reverse){
    assert.deepEqual([x,y,r],[20,30,200]);
    assert.ok(Math.abs(a)<.25 && Math.abs(b)<.25 && (b<a)===reverse);
    arcs.push(reverse);
  }},20,30,200,0,0);
  assert.deepEqual(arcs,[false,true]);
  assert.equal(closed,2);
});

test('all example cities have an unlabeled marker and unique coordinates',()=>{
  const network=simulation(73);
  assert.ok(network.sites.length>100);
  assert.deepEqual(network.sites.map(s=>s.name),data.siteCities);
  assert.equal(new Set(data.siteCities).size,network.sites.length);
  assert.equal(new Set(network.sites.map(s=>s.coord.join(','))).size,network.sites.length);
  assert.equal(network.labels,undefined);
  for(const name of ['New York','Irving','London','Budapest','Singapore','Olsztyn','Mississauga','Heredia','Nairobi','São Paulo']){
    assert.ok(data.siteCities.includes(name),name);
  }
  for(const {name,coord} of network.sites){
    assert.ok(Object.hasOwn(data.cities,name),name);
    assert.ok(Math.abs(coord[0])<=180 && Math.abs(coord[1])<=90,name);
  }
});

test('projected arcs and moving packets follow the same lifted great circles',()=>{
  const project=geo.geoOrthographic().translate([0,0]).scale(470).rotate([-37,-28]);
  for(const route of simulation(318).advance(0)){
    const from=project(route.origin),to=project(route.target);
    function compare([a,b],[coord,lift]){
      const expected=project(coord);
      for(let axis=0;axis<2;axis++){
        const actual=from[axis]*a+to[axis]*b;
        assert.ok(Math.abs(actual-expected[axis]*lift)<1e-7);
      }
    }
    assert.equal(route.path.length,130);
    route.line.forEach((sample,i)=>compare(route.path.subarray(2*i,2*i+2),sample));
    for(const t of [0,.0123,.41,.782,1])compare(route.weights(t),route.at(t));
  }
});

test('the ten worldwide pairs still give every site a turn in one shuffle',()=>{
  const sim=simulation(42);
  const from=new Set(),to=new Set(),inbound=new Set();
  for(let now=0;now<Math.ceil(sites.size/10)*9;now+=9){
    for(const r of sim.advance(now)){
      if(r.kind==='defense'){
        from.add(r.origin);
        to.add(r.target);
      }else inbound.add(r.target);
    }
  }
  for(const points of [from,to,inbound])assert.equal(points.size,sites.size);
});

test('both colors have complete routes in view across Europe and Asia',()=>{
  const sim=simulation(318);
  // Test the actual default tilt. A route fades if either end nears the rim.
  const limit=Math.acos(.16);
  for(let now=0;now<180;now++){
    const routes=sim.advance(now);
    for(const lon of [0,19,73,103,138]){
      const near=coord=>geo.geoDistance([lon,28],coord)<limit;
      const visible=routes.filter(r=>near(r.origin)&&near(r.target));
      for(const kind of ['defense','inbound']){
        assert.ok(visible.some(r=>r.kind===kind),`No ${kind} route near ${lon}° at ${now}s`);
      }
    }
  }
});

test('each packet travels from its own origin to a marked site, then pulses there',()=>{
  const network=simulation(73);
  const origins=new Set();
  for(let now=0;now<160;now+=8){
    const routes=network.advance(now);
    assert.equal(routes.length,24);
    assert.equal(routes.filter(r=>r.kind==='defense').length,12);
    for(const r of routes){
      assert.ok(sites.has(r.target));
      assert.notDeepEqual(r.origin,r.target);
      if(r.kind==='defense')assert.ok(sites.has(r.origin));
      else{
        assert.equal(r.kind,'inbound');
        assert.ok(geo.geoContains(land,r.origin));
        origins.add(r.origin.join(','));
      }
      assert.deepEqual(r.at(0),[r.origin,1]);
      assert.deepEqual(r.at(1),[r.target,1]);
      assert.ok(r.at(.5)[1]>1);
      assert.deepEqual(r.line[0],r.at(0));
      assert.deepEqual(r.line.at(-1),r.at(1));
      assert.equal(r.progress(r.started),0);
      assert.equal(r.progress(r.started+r.duration*.95),1);
      assert.ok(r.started<=now && r.started+r.duration>now);
    }
  }
  assert.ok(origins.size>100);
});
