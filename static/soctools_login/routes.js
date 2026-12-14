// Pure simulation over city coordinates. No traffic or location data is fetched.
export function createNetwork(data, geo, land, random = Math.random) {
  const sites = data.siteCities.map(name => ({name, coord:data.cities[name]}));
  const pick = list => list[Math.floor(random()*list.length)];
  function shuffled(items) {
    const order=items.slice();
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    return order;
  }

  const coordinates=sites.map(site=>site.coord);
  // Keep ten pairs cycling worldwide. Give Europe and Asia one extra pair
  // each, with both endpoints within 45 degrees of the regional center.
  // Routes stay on the globe when it turns or the user drags it.
  function pool(center){
    const inside=coord=>!center || geo.geoDistance(center,coord)<Math.PI/4;
    return {cities:coordinates.filter(inside),inside,blue:[],red:[]};
  }
  const world=pool();
  const pairs=[...Array(10).fill(world),pool([35,37]),pool([110,25])];

  // Every city gets a turn at each role. Favor distances where the whole
  // arc is easy to see.
  function newCycle(cities){
    const left=shuffled(cities),order=[left.pop()];
    while(left.length){
      const last=order.at(-1);
      const next=left.findIndex(coord=>{
        const d=geo.geoDistance(coord,last);
        return d>.29 && d<1.65;
      });
      order.push(next<0?left.pop():left.splice(next,1)[0]);
    }
    return shuffled(order.map((coord,i)=>[coord,order[(i+1)%order.length]]));
  }
  function landOrigin(target,inside) {
    // Rejection sample uniformly by area, excluding near-zero and antipodal arcs.
    // The bundled dots are pre-sampled land for the bounded fallback.
    function eligible(ll){
      if(!inside(ll))return false;
      const distance=geo.geoDistance(ll,target);
      return distance>.32 && distance<1.55;
    }
    for (let i=0;i<96;i++) {
      const ll = [random()*360-180, Math.asin(random()*2-1)*180/Math.PI];
      if (eligible(ll) && geo.geoContains(land,ll)) return ll;
    }
    return pick(data.dots.filter(eligible));
  }

  function launch(index,started) {
    const group=pairs[Math.floor(index/2)];
    const defense=index%2===0;
    let origin,target;
    if(defense){
      if(!group.blue.length)group.blue=newCycle(group.cities);
      [origin,target]=group.blue.pop();
    }else{
      if(!group.red.length)group.red=shuffled(group.cities);
      target=group.red.pop();
      origin=landOrigin(target,group.inside);
    }
    const between = geo.geoInterpolate(origin,target);
    const rise = Math.min(.138,.047+between.distance*.097);
    const duration = 5.9+random()*2.3;
    // Both the arcs and the moving trails use this function. Preserve exact
    // surface coordinates at both ends, including the arrival hold.
    function at(t) {
      if (t<=0) return [origin,1];
      if (t>=1) return [target,1];
      return [between(t),1+rise*Math.sin(Math.PI*t)];
    }
    const line = Array.from({length:65},(_,i)=>at(i/64));
    return {
      kind:defense?'defense':'inbound',origin,target,at,line,started,duration,
      progress(now){ return Math.min(1,Math.max(0,(now-this.started)/(duration*.88))); }
    };
  }

  const count=pairs.length*2;
  const routes = Array.from({length:count},(_,i)=>{
    const route=launch(i,0);
    // Spread the 24 starting phases evenly and stagger neighboring routes.
    route.started=-route.duration*((i*5)%count+.5)/count;
    return route;
  });
  function advance(now) {
    routes.forEach((route,i)=>{
      if (now>=route.started+route.duration) routes[i]=launch(i,now);
    });
    return routes;
  }
  return {sites,advance};
}
