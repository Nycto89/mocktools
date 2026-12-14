import test from 'node:test';
import assert from 'node:assert/strict';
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

test('all example cities have an unlabeled marker and unique coordinates',()=>{
  const network=simulation(73);
  assert.ok(network.sites.length>100);
  assert.deepEqual(network.sites.map(s=>s.name),data.siteCities);
  assert.equal(new Set(data.siteCities).size,network.sites.length);
  assert.equal(new Set(network.sites.map(s=>s.coord.join(','))).size,network.sites.length);
  assert.equal(network.labels,undefined);
  for(const name of ['New York','Irving','London','Budapest','Singapore','Mississauga','Heredia','Nairobi','São Paulo']){
    assert.ok(data.siteCities.includes(name),name);
  }
  for(const {name,coord} of network.sites){
    assert.ok(Object.hasOwn(data.cities,name),name);
    assert.ok(Math.abs(coord[0])<=180 && Math.abs(coord[1])<=90,name);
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
