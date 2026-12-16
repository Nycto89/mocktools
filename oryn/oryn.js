/* Oryn • self-contained, transparent chat mark. See README.md for the API. */
(() => {
  'use strict';
  if (customElements.get('oryn-mark')) return;
  const { sin, cos, PI, min, max, abs, sqrt, floor, round } = Math;
  const TAU = 2 * PI;
  const clamp = v => min(1, max(0, v));
  const ease = x => (x = clamp(x), x*x*(3-2*x));
  const configs = {
    idle:     [1,    0,   0, 0],
    typing:   [1.4, .45,  0, 0],
    thinking: [2.5, .68,  1, 0],
    replying: [1.34,.55,  0, 1]
  };
  function rng(seed) {
    return () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
  }
  function disc(c, x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = color;
    c.fill();
  }
  function radial(c, x, y, r, stops) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    for (const [where, color] of stops) g.addColorStop(where, color);
    return g;
  }
  function glow(c,x,y,r,color,a=1) {
    c.save();
    c.globalAlpha *= a;
    c.fillStyle = radial(c,x,y,r,[[0,color+'f0'],[.15,color+'85'],[.44,color+'32'],[1,color+'00']]);
    c.fillRect(x-r,y-r,2*r,2*r);
    c.restore();
  }
  function stroke(c, color, width, a) {
    c.globalAlpha = clamp(a);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function canvas() { return document.createElement('canvas'); }
  function fit(el, w, h, scale) {
    const width = max(1, round(w*scale)), height = max(1, round(h*scale));
    if (el.width !== width) el.width = width;
    if (el.height !== height) el.height = height;
  }

  // Stable samples avoid flicker and keep the same frame on a theme change.
  const random = rng(1662);
  const grains = Array.from({length:1200}, () => ({
    phase: random()*TAU, scatter: (random()+random()+random()-1.5),
    radius: random(), light: random(), pitch: random()*TAU
  }));
  for (const p of grains) {
    p.cx=cos(p.phase); p.cy=sin(p.phase);
    p.wx=cos(3*p.phase+p.pitch); p.wy=sin(3*p.phase+p.pitch);
    p.spread=p.scatter*(p.radius*16+1.5);
  }
  // Store static geometry once. A phase shift rotates the same points each frame.
  const arc=Array.from({length:81},(_,k)=>{
    const u=k*PI/80;
    return {x:cos(u),y:sin(u),c2:cos(2*u),s2:sin(2*u),c3:cos(3*u),s3:sin(3*u)};
  });
  const meridian=Array.from({length:63},(_,k)=>{
    const v=PI*(k/62-.5);
    return [cos(v),sin(v)];
  });
  function prepareSphere(size) {
    const rows=size<125 ? 13 : min(44,round(62*size/500));
    const bands=[];
    let count=0;
    for (let j=1;j<rows;j++) {
      const v=PI*(j/rows-.5),band=cos(v),n=max(7,round(2.15*rows*band));
      const points=[];
      for (let k=0;k<n;k++) {
        const u=k*TAU/n;
        points.push({u,seed:grains[(k*31+j*13)%1200].light,
          along:3*u+4*v,across:6*u-7*v,crest:13*v-u*2});
      }
      bands.push({v,band,points});
      count+=n;
    }
    const bins=['#fff2c9','#d2fffc','#7ac6ff','#55ffe5'].map(color=>({
      color,points:new Float32Array(count*4),used:0
    }));
    return {bands,bins};
  }
  const inks = [
    {line:'#69afff',hot:'#e4f8ff',glow:'#297dff', shadow:'#2462bf',day:'#0557bd'},
    {line:'#64f6e0',hot:'#e2fff9',glow:'#10dfca', shadow:'#04959c',day:'#007e7b'}
  ];

  // Two projected circular orbits, matching the 16 : 7.5 ellipses of oryn.svg.
  // Each has a dim far arc, a travelling highlight and a foreground arc.
  function orbit(c, id, near, t, size, light, energy, thinking, reply) {
    const sign = id ? -1 : 1;
    const ink = inks[id];
    const tight = size < 95, small = size < 150;
    const a = 157 - thinking*8 + reply*3*sin(t*4);
    const b = 74 + 3*sin(2*t + id*2) - thinking*4 + reply*4*sin(t*5+id);
    const angle = sign*(.562 + .025*cos(t+id) + thinking*.105 - reply*.055) + .095*energy*sin(2*t);
    const start = near ? 0 : PI;
    const head = (id ? -t + 5.98 : t + 2.86);
    const strength = near ? 1 : (light ? .69 : .61);
    const w = max(1, 300/size);
    const color = light ? ink.day : ink.line;
    const ct=cos(t),st=sin(t),half=near?1:-1;
    c.save();
    c.rotate(angle);
    c.lineCap = 'round';
    c.beginPath();
    c.ellipse(0,0,a,b,0,start,start+PI);
    if (!tight) {
      stroke(c,ink.glow,13*w**.32,.045*strength);
      stroke(c,ink.glow,6*w**.45,.11*strength);
    }
    stroke(c,color, (tight ? 1.5 : 1.25)*w, strength*(tight ? 1 : .88));
    if (!tight) {
      stroke(c,light ? ink.day : ink.hot,.5*w,strength*.87);
      // Fine trails corkscrew around the main path without changing its silhouette.
      for (let j=0;j<(small ? 2 : 6);j++) {
        c.beginPath();
        const a0=sign*t+j*2.34, s=sin(a0), co=cos(a0);
        for (let k=0;k<=80;k++) {
          const p=arc[k];
          const off=(2.4+j*.92)*half*(p.s3*co+p.c3*s)*(.77+.23*(p.c2*ct-p.s2*st));
          c.lineTo(half*(a+off)*p.x,half*(b+off)*p.y);
        }
        stroke(c,color,.54*w, strength*(.42-.045*j));
      }
    }
    if (!small) {
      c.fillStyle = color;
      const cx=cos((3*sign+1)*t),cy=sin((3*sign+1)*t);
      for (let k=0;k<min(860, size*2.3);k++) {
        const p=grains[k+id*197], y=p.cy*ct+p.cx*st*sign;
        if ((y>0)!==near) continue;
        const d=p.spread+2*(p.wx*cx-p.wy*cy);
        const r=(.45+p.light*1.32)*w;
        c.globalAlpha=(.17+.75*p.light)*strength;
        c.fillRect((a+d)*(p.cx*ct-p.cy*st*sign)-r/2,(b+d)*y-r/2,r,r);
      }
    }
    // The bright head leads a tapered tail. A second, smaller light is offset by half a turn.
    for (let j=0;j<(tight?1:2);j++) {
      const q=head+PI*j;
      const strength2=strength*(j ? .63:1);
      const n=small?12:32;
      for (let k=n-1;k>=0;k--) {
        const u=q-sign*k/n*(j ? .78 : 1.45);
        if ((sin(u)>0)!==near) continue;
        const v=1-k/n;
        c.beginPath();
        c.moveTo(a*cos(u),b*sin(u));
        const next=u-sign*(j ? .78 : 1.45)/n;
        c.lineTo(a*cos(next),b*sin(next));
        if (!small) stroke(c,ink.glow,v*9,.21*v*strength2);
        stroke(c,light ? color:ink.hot, (.75+v*(2+energy))*w, v*strength2);
      }
      const sy=sin(q);
      if ((sy>0)!==near) continue;
      const x=a*cos(q), y=b*sy, r=(j ? 2.6:4.65)*(.92+.18*sy)*w**.62;
      c.globalAlpha=1;
      glow(c,x,y,min(35,r*6.8),ink.glow,light?.52:.96);
      glow(c,x,y,min(25,r*3.5),ink.line,.85);
      disc(c,x,y,r*1.14,light ? ink.day : ink.line);
      disc(c,x,y,r*.74,'#f3ffff');
      if (!small && !j) {
        c.beginPath();
        c.moveTo(x-13,y);c.lineTo(x+13,y);
        c.moveTo(x,y-13);c.lineTo(x,y+13);
        stroke(c,'#ffffff',.72,.72);
      }
    }
    c.restore();
  }

  function nucleus(c, t, size, light, energy, thinking, reply, level, sphere) {
    const small = size<125, tiny = size<72;
    const pulse = sin(2*t-.4);
    const r = 62 + 1.8*pulse + (tiny?5:0) + 4*energy + 3*thinking*sin(t*4)
      - reply*4 + 12*level;
    const unit = max(1,280/size);
    c.save();
    if (level>.002) {
      // One smooth envelope controls expansion and light. Keep the orbits stable.
      glow(c,0,0,105+40*level,light?'#24bec5':'#0de0c5',level*(light?.40:.76));
      disc(c,0,0,r*1.43,radial(c,0,0,r*1.43,
        [[0,'#28faca00'],[.67,'#20e9c1'+Math.round(88*level).toString(16).padStart(2,'0')],[1,'#23fff000']]));
    }
    if (!tiny) {
      glow(c,0,0,r*2.16,light?'#22c3d0':'#007dff',light?.32:.55);
      glow(c,0,0,r*1.58,'#19efdd',.36+energy*.2);
    }
    const glass = radial(c,-.20*r,-.32*r,r*1.4,light ?
      [[0,'#17cbbd'],[.42,'#089baf'],[.72,'#095797'],[.96,'#204e8f'],[1,'#117987']] :
      [[0,'#168f9f'],[.38,'#075872'],[.67,'#07325e'],[.88,'#0b2e60'],[1,'#158ca6']]);
    disc(c,0,0,r,glass);
    disc(c,0,0,r,radial(c,0,0,r,[[0,'#05133200'],[.64,'#16578300'],[.87,'#249df034'],
       [.97,'#59efed70'],[1,'#a9fffdde']]));
    if (!tiny) {
      c.save();
      c.clip();
      // Meridians and stippled, rippling latitude bands are projected in 3D.
      const tilt = -.285 + .15*cos(t);
      const ct=cos(tilt), st=sin(tilt);
      c.rotate(-.24+.13*sin(t));
      // Project visible points into four reusable color buffers. The crest
      // calculation cancels the common spin of the globe and its grid.
      const {bands,bins}=sphere;
      for(const bin of bins)bin.used=0;
      for (const {v,band,points} of bands) {
        const shift=.085*sin(4*v+t*2);
        const off1=t+3*shift,off2=7*t+6*shift;
        for (let k=0;k<points.length;k++) {
          const p=points[k],u=p.u+t+shift;
          const lat = v + band*(.063*sin(p.along+off1)+.034*sin(p.across+off2));
          const horizontal=cos(lat),z=horizontal*cos(u),ly=sin(lat);
          const depth = z*ct + ly*st;
          if (depth<0) continue;
          const x = r*horizontal*sin(u), y = r*(ly*ct-z*st);
          const seed=p.seed;
          const crest = (.5+.5*cos(p.crest-2*shift))**2;
          const d = (.65 + .54*seed + .64*crest)*(small?1.65:1)*(.7+.33*depth);
          const bin=bins[seed>.955?0:crest>.58?1:y>r*.2?2:3], data=bin.points, i=bin.used;
          data[i]=x-d*.5; data[i+1]=y-d*.5; data[i+2]=d;
          data[i+3]=clamp(.25+.37*seed+.24*crest+.14*energy);
          bin.used+=4;
        }
      }
      for (const {color,points,used} of bins) {
        c.fillStyle=color;
        for(let k=0;k<used;k+=4) {
          c.globalAlpha=points[k+3];
          c.fillRect(points[k],points[k+1],points[k+2],points[k+2]);
        }
      }
      if (!small) {
        for (let j=0;j<10;j++) {
          const lon=TAU*j/10+t, sl=sin(lon),cl=cos(lon);
          c.beginPath();
          for (let k=0;k<=62;k++) {
            const cv=meridian[k][0],z=cv*cl,y=meridian[k][1];
            const x0=r*cv*sl,y0=r*(y*ct-z*st);
            if(z*ct+y*st<0) c.moveTo(x0,y0);
            else c.lineTo(x0,y0);
          }
          stroke(c,'#adf9ff',.63,.25);
        }
      }
      c.restore();
    }
    c.beginPath();
    c.arc(0,0,r,0,TAU);
    stroke(c,light?'#0b829f':'#adfffa',(1.15+level*.86)*unit,.9);
    c.globalAlpha=1;
    if (!small) {
      glow(c,r*.62,-r*.75,23,'#66fbed',.8);
      glow(c,-r*.46,r*.86,26,'#308eff',.9);
    }
    glow(c,0,0,r*(.82+.13*level),'#1fead6',.40+.12*energy+.35*level);
    glow(c,0,0,r*(.45+.25*level+.03*pulse),'#84f8e9',.53+.18*level);
    if (reply>.002) {
      for(let j=0;j<2;j++) {
        const f=(t*5/TAU+j*.5)%1;
        c.beginPath();
        c.arc(0,0,63+47*f,0,TAU);
        stroke(c,light?'#057883':'#72fff4',unit*(1.85-f),(.08*reply+.81*level)*(1-f)*ease(f*5));
      }
    }
    c.restore();
  }

  // A small atlas keeps text shaping out of the animation loop.
  function digits(light) {
    const sheet=canvas();
    sheet.width=48; sheet.height=96;
    const c=sheet.getContext('2d');
    c.font='bold 21px Consolas, monospace';
    c.textAlign='center'; c.textBaseline='middle';
    const colors=light?['#007674','#3a68a5','#a25b24','#075faa']:['#55e5c9','#97c6ff','#ffca89','#6dbdff'];
    for (let i=0;i<colors.length;i++) {
      c.fillStyle=colors[i];
      c.fillText('0',12,i*24+12); c.fillText('1',36,i*24+12);
    }
    return sheet;
  }
  function heavens(c, w, h, size, light) {
    const rand=rng(8327);
    c.clearRect(0,0,w,h);
    const cx=w/2, cy=h/2;
    if (!light) {
      c.save();
      c.translate(cx,cy); c.scale(min(w*.8,h*1.65),h*.5);
      glow(c,0,0,1,'#104fb3',.30);
      c.restore();
    }
    for (let i=0;i<w*h/570;i++) {
      const x=rand()*w, y=rand()*h;
      const alpha=rand()**2 * ease(min(y,h-y)/(.24*h)) * ease(min(x,w-x)/(.17*w));
      if (alpha<.024) continue;
      c.globalAlpha=alpha*(light?.56:.9);
      const r=.32+(rand()**5)*.92;
      if (r>.9) glow(c,x,y,r*5,light?'#317bc5':'#66b6ff',.72);
      disc(c,x,y,r,light?'#1a7397':(i%8?'#b3dbff':'#ffdaae'));
    }
    c.globalAlpha=1;
  }
  // The digit atlas and all geometry that depends on size live across frames.
  const phases=[2.25,4.16,.72,5.43];
  function prepareOcean(field,w,h,size,light,dpr) {
    const compact=h<160, f=min(h/315,1.45), amp=min(48,h*.14);
    const charSize=min(13,max(8,10.6*f)), step=max(4,w/455);
    const rows=compact?5:13;
    const palette=light?['#028c8c','#306cbb','#a85c26','#116ec6']:['#4af5d4','#7ab3ff','#ffc584','#6bbaff'];
    const length=Math.ceil(w/step)+1;
    const columns=[], trails=[];
    const strength=(light?.78:1)*(compact?.57:1);
    for (let k=0;k<length;k++) {
      const x=k*step, offset=x-w/2, u=offset/max(660,min(w,1800));
      const side=ease((abs(offset)-size*.245)/min(size*.55,w*.265));
      const ends=ease(min(w-x,x)/(w*(w<540?.165:.22)));
      const vis=(.04+.96*side)*(.1+.9*ends)*strength;
      if(vis<.015)continue;
      columns.push({x,u,vis,k});
    }
    // The last row has zero weight. Build only the visible rows.
    for(let n=compact?0:1;n<rows;n++) {
      const d=n/rows;
      trails.push({d,dy:13*f*d*d,dx:6*f*d*d,weight:(1-d)**1.62});
    }
    const front=new Float32Array(4*columns.length);
    const top=max(0,floor(h*.477-amp*1.42-charSize*.5-2));
    const bottom=min(h,Math.ceil(h*(compact?.605:.669)+2.32*amp+18*f+charSize*.5+3));
    const height=bottom-top;
    // The star field is static. Only allocate the moving band's vertical extent.
    fit(field,w,height,min(dpr,1.5,2460/w));
    field.style.cssText='top:'+top+'px;height:'+height+'px;bottom:auto';
    const sx=field.width/w, sy=field.height/height;
    return {w,h,top,compact,f,amp,charSize,columns,trails,front,palette,sx,sy,
      sheet:digits(light),capacity:columns.length*(compact?10:52)};
  }

  // One premultiplied, instanced batch for both binary characters and their dots.
  // Fractional coverage of each dot matches subpixel Canvas rectangles.
  const vertex=`#version 300 es
    layout(location=0) in vec4 box;
    layout(location=1) in float code;
    uniform vec2 scale, viewport;
    out vec2 sampleAt;
    flat out vec2 extent;
    flat out float opacity;
    flat out int shape;
    void main(){
      vec2 corner=vec2(gl_VertexID & 1,gl_VertexID >> 1);
      vec2 origin=box.xy*scale;
      extent=box.z*scale;
      opacity=box.w;
      shape=int(code);
      vec2 point=origin+corner*extent;
      if(shape<4) point=floor(origin)+corner*(ceil(origin+extent)-floor(origin));
      gl_Position=vec4(point/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      sampleAt=(shape<4) ? point-origin : (vec2((shape-4)&1,(shape-4)>>1)+corner)/vec2(2.,4.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D atlas;
    uniform vec3 ink[4];
    in vec2 sampleAt;
    flat in vec2 extent;
    flat in float opacity;
    flat in int shape;
    out vec4 pixel;
    void main(){
      if(shape<4){
        vec2 cov=clamp(min(sampleAt+.5,extent-sampleAt+.5),0.,1.);
        pixel=vec4(ink[shape],1.)*(opacity*cov.x*cov.y);
      }else{
        pixel=textureLod(atlas,sampleAt,0.)*opacity;
      }
    }`;
  function gpuOcean(field) {
    const gl=field.getContext('webgl2',{alpha:true,antialias:false,depth:false,
      stencil:false,premultipliedAlpha:true,failIfMajorPerformanceCaveat:true});
    if(!gl)throw Error('WebGL2 unavailable');
    const program=gl.createProgram();
    for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,code);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      const message=gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw Error(message);
    }
    gl.useProgram(program);
    const tex=gl.createTexture(), buffer=gl.createBuffer();
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(let i=0;i<2;i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,i?1:4,gl.FLOAT,false,20,i*16);
      gl.vertexAttribDivisor(i,1);
    }
    const loc=name=>gl.getUniformLocation(program,name);
    const scale=loc('scale'),viewport=loc('viewport'),ink=loc('ink[0]');
    let data,used;
    field.dataset.renderer='webgl2';
    return {
      setup(o){
        data=new Float32Array(o.capacity*5);
        gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
        gl.viewport(0,0,field.width,field.height);
        gl.uniform2f(viewport,field.width,field.height);
        gl.uniform2f(scale,o.sx,o.sy);
        gl.uniform3fv(ink,new Float32Array(o.palette.flatMap(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255))));
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,o.sheet);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Ocean setup failed');
      },
      begin(){used=0;gl.clear(gl.COLOR_BUFFER_BIT)},
      put(x,y,side,alpha,shape){
        data[used++]=x;data[used++]=y;data[used++]=side;data[used++]=alpha;data[used++]=shape;
      },
      end(){
        if(used===0)return;
        gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,used);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,used/5);
      },
      dispose(){
        gl.deleteBuffer(buffer);gl.deleteTexture(tex);gl.deleteProgram(program);
        if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }
  function cpuOcean(field) {
    const c=field.getContext('2d');
    field.dataset.renderer='canvas';
    let sheet,palette,last,cw,ch;
    return {
      setup(o){c.setTransform(o.sx,0,0,o.sy,0,0);sheet=o.sheet;palette=o.palette;cw=o.w;ch=o.h},
      begin(){last=-1;c.clearRect(0,0,cw,ch)},
      put(x,y,side,alpha,shape){
        c.globalAlpha=alpha;
        if(shape<4) {
          if(last!==shape)c.fillStyle=palette[last=shape];
          c.fillRect(x,y,side,side);
        } else {
          const index=shape-4;
          c.drawImage(sheet,(index&1)*24,(index>>1)*24,24,24,x,y,side,side);
        }
      },
      end(){c.globalAlpha=1},
      dispose(){}
    };
  }
  function ocean(batch,o,t,energy,reply) {
    const {h,top,columns,trails,front,compact,f,amp,charSize}=o;
    const dotBase=compact?1.15:1.32;
    batch.begin();
    for (let j=compact?2:3;j>=0;j-=compact?2:1) {
      const phase=phases[j],rate=j%2?t:-t;
      const y0=h*(.477+j*.064)-top;
      for(let i=0;i<columns.length;i++){
        const {x,u,k,vis}=columns[i];
        const a=11*u+phase-rate, b=17*u-.7*phase+rate, d=29*u+2.6*phase-rate*2;
        const ca=cos(a), sb=sin(b);
        const crest=y0+amp*(.82*sin(a)+.42*sb+.18*sin(d));
        let clear=1;
        if(!compact) {
          front[i*4+j]=crest;
          for(let m=j+1;m<4;m++)
            clear=min(clear,.11+.89*ease((abs(front[i*4+m]-crest)-1)/(charSize*1.6)));
        }
        const shift=.5+.5*cos(26*u-rate*2+phase);
        const power=vis*(.62+.38*shift)*(1+.28*energy)*clear;
        const x0=x+4*f*ca;
        // Exactly one digit per crest column, with the same dot trail on every color.
        if(!compact && k%3===0){
          const bit=grains[k+147*j].light>.5?1:0;
          batch.put(x0-charSize*.5,crest-charSize*.5,charSize,clamp(power*.86),4+2*j+bit);
        }
        const dy=amp*(.35+.55*(.25+.75*(.5+.5*cos(14*u+phase+t))))+5*f;
        const sway=8*f*(ca-.45*sb);
        const ripple=reply>.002?max(0,cos(abs(u)*34-t*5))**3*reply:0;
        const opacity=power*(.64+ripple*.42);
        const radius=.9+.26*shift;
        for(let n=0;n<trails.length;n++) {
          const row=trails[n], alpha=opacity*row.weight;
          if(alpha<.017)break;
          if(!compact&&row.d*dy<5)continue;
          batch.put(x0+row.d*sway-row.dx,crest+row.d*dy+row.dy,
            dotBase*(radius+.28*row.d),min(alpha,1),j);
        }
      }
    }
    batch.end();
  }

  // Brightness targets at 30 Hz. The short gaps preserve pauses between phrases.
  const defaultPulse = new Uint8Array([
    0,0,0,0,9,63,100,100,100,85,56,0,0,0,0,0,0,0,0,0,0,0,37,100,94,78,72,58,
    100,100,100,94,67,62,40,15,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,72,100,100,100,54,54,13,53,100,100,36,44,96,86,57,32,8,62,100,98,83,75,
    48,38,23,10,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,30,80,53,78,86,46,100,100,100,100,88,88,69,49,36,69,91,85,30,5,81,72,55,32,64,80,51,
    90,63,11,50,26,63,89,100,88,90,96,59,14,45,16,31,80,92,52,0,7,64,74,59,66,73,69,88,
    100,79,63,55,86,100,89,33,0,10,52,100,100,58,0,7,72,83,77,53,52,74,69,70,64,76,96,99,
    100,81,92,63,40,9,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
  ]);
  class OrynMark extends HTMLElement {
    static get observedAttributes() {return ['state','paused','theme','ocean','motion'];}
    constructor() {
      super();
      const root=this.attachShadow({mode:'open'});
      const style=document.createElement('style');
      style.textContent = [
        ':host{display:inline-block;width:96px;height:96px;position:relative;vertical-align:middle;contain:layout paint;isolation:isolate}',
        ':host([hidden]){display:none}',
        'canvas{position:absolute;pointer-events:none;inset:0;width:100%;height:100%}',
        'i{display:block;position:absolute;visibility:hidden;width:var(--oryn-size,100%);height:0}',
        'canvas:last-child{margin:auto;inset:0}',
      ].join('');
      this._meter=document.createElement('i');
      this._stars=canvas(); this._water=canvas(); this._mark=canvas();
      root.append(style,this._meter,this._stars,this._water,this._mark);
      this._dark=matchMedia('(prefers-color-scheme: dark)');
      this._reduce=matchMedia('(prefers-reduced-motion: reduce)');
      this._visible=true;
      this._time=0;
      this._level=null;
      this._pattern=defaultPulse;
      this._pulseFrame=0;
      this._envelope=0;
      this._current=configs.idle.slice();
      this._refresh=()=>this._update(true);
      this._contextLost=()=>{
        this._noGPU=true;
        this._removeOcean();
        this._key=null;
        if(this.isConnected)this._refresh();
      };
      this._frame = stamp => {
        this._id=0;
        if (!this._playing()) return;
        let cycleEnded=false;
        const interval=1000/30;
        if (this._last===undefined) {
          this._last=stamp;
          this._input=stamp;
          this._lead=10;
          this._earliest=stamp+1000/30.5-12;
          this._due=stamp+interval;
        }
        // Mocktools' jitter-tolerant 30 Hz clock. Preserve nominal deadlines on
        // fast displays, accept uneven near-30 Hz delivery and skip missed draws.
        const dt = stamp-this._last;
        if (dt>0) {
          this._lead=min(40,max(0,this._lead+1000/30.5-(stamp-this._input)));
          this._input=stamp;
        }
        const early=stamp<this._due-12;
        if (dt>=12 && stamp+1e-7>=this._earliest && (!early||this._lead<=20.0000001)) {
          this._due=(early||stamp-this._due>=interval?stamp:this._due)+interval;
          this._earliest=max(stamp,this._earliest+1000/30.5);
          this._last=stamp;
          const seconds=min(.08,dt/1000);
          const target=configs[this.state];
          const easeState=1-Math.exp(-seconds*5.4);
          for (let i=0;i<4;i++) this._current[i]+=(target[i]-this._current[i])*easeState;
          this._time=(this._time+seconds*this._current[0])%12;
          if (this.state==='replying') {
            this._pulseFrame+=seconds*30;
            if(this._pulseFrame>=this._pattern.length) {
              this._pulseFrame%=this._pattern.length;
              cycleEnded=true;
            }
          }
          const amplitude=this._amplitude();
          const timeConstant=amplitude>this._envelope?.043:.145;
          this._envelope+=(amplitude-this._envelope)*(1-Math.exp(-seconds/timeConstant));
          this._render();
        }
        this._id=requestAnimationFrame(this._frame);
        if(cycleEnded) this.dispatchEvent(new Event('pulsecycle'));
      };
    }
    get state() {const value=this.getAttribute('state'); return Object.hasOwn(configs,value)?value:'idle';}
    set state(value) {this.setAttribute('state',value);}
    // Optional host control. A null level returns to the built-in rhythm.
    set pulseLevel(value) {this._level=Number.isFinite(value)?clamp(value):null;}
    get pulseLevel() {return this._level;}
    // Preserve the numeric input used by existing integrations.
    set voiceLevel(value) {this.pulseLevel=value;}
    get voiceLevel() {return this.pulseLevel;}
    set pulsePattern(points) {
      this._pattern=points?.length ? Uint8Array.from(points,n=>min(100,max(0,n))) : defaultPulse;
      this._pulseFrame=0;
    }
    _amplitude() {
      if(this.state!=='replying') return 0;
      if(this._level!==null) return this._level;
      const i=floor(this._pulseFrame), f=this._pulseFrame-i;
      const a=this._pattern[i], b=this._pattern[(i+1)%this._pattern.length];
      return (a+(b-a)*f)/100;
    }
    get paused() {return this.hasAttribute('paused');}
    set paused(value) {this.toggleAttribute('paused',Boolean(value));}
    get reduced() {return this._reduce.matches && this.getAttribute('motion')!=='play';}
    get light() {
      const theme=this.getAttribute('theme') || this.closest('[data-theme]')?.dataset.theme || 'dark';
      return theme==='light' || (theme==='auto' && !this._dark.matches);
    }
    connectedCallback() {
      this._resize=new ResizeObserver(this._refresh);
      this._resize.observe(this);
      this._resize.observe(this._meter);
      this._intersection=new IntersectionObserver(entries=>{
        const visible=entries[entries.length-1].isIntersecting;
        if(visible===this._visible)return;
        this._visible=visible;
        this._update(false);
      });
      this._intersection.observe(this);
      this._dark.addEventListener('change',this._refresh);
      this._reduce.addEventListener('change',this._refresh);
      document.addEventListener('visibilitychange',this._refresh);
      window.addEventListener('resize',this._refresh);
      this._current=configs[this.state].slice();
      this._refresh();
    }
    disconnectedCallback() {
      this._level=null;
      this._resize.disconnect();this._intersection.disconnect();
      this._dark.removeEventListener('change',this._refresh);
      this._reduce.removeEventListener('change',this._refresh);
      document.removeEventListener('visibilitychange',this._refresh);
      window.removeEventListener('resize',this._refresh);
      this._stop();
      this._removeOcean();
      this._key=null;
    }
    attributeChangedCallback(name,old,value) {
      if(name==='state' && value==='replying' && old!==value) this._pulseFrame=0;
      if (this.isConnected && value!==old) this._update(name==='theme'||name==='ocean');
    }
    _stop() {
      cancelAnimationFrame(this._id);
      this._id=0; this._last=undefined;
    }
    _playing() {
      return this.isConnected && this._size>0 && this._visible && !document.hidden && !this.paused && !this.reduced;
    }
    _removeOcean() {
      this._water.removeEventListener('webglcontextlost',this._contextLost);
      this._batch?.dispose();
      this._batch=null;
      this._waves=null;
      // Once WebGL has bound a canvas, Canvas 2D needs a fresh surface.
      const next=canvas();
      this._water.replaceWith(next);
      this._water=next;
    }
    _setupOcean(w,h,size,light,dpr) {
      const o=prepareOcean(this._water,w,h,size,light,dpr);
      try {
        if(!this._batch) {
          this._batch=this._noGPU ? cpuOcean(this._water) : gpuOcean(this._water);
          if(!this._noGPU)this._water.addEventListener('webglcontextlost',this._contextLost);
        }
        this._batch.setup(o);
      }catch(error) {
        if(this._noGPU)throw error;
        this._noGPU=true;
        this._removeOcean();
        return this._setupOcean(w,h,size,light,dpr);
      }
      this._waves=o;
    }
    _update(layout) {
      if (layout) {
        const w=this.clientWidth,h=this.clientHeight;
        const size=min(w,h*1.22,this._meter.offsetWidth);
        const light=this.light, sea=this.hasAttribute('ocean');
        const dpr=min(2,devicePixelRatio||1);
        const key=[w,h,size,light,sea,dpr].join('/');
        if(this._key!==key) {
          this._key=key;
          if(size!==this._size)this._sphere=size<72?null:prepareSphere(size);
          this._size=size;this._light=light;
          this._stars.hidden=this._water.hidden=!sea;
          if (sea && size>0) {
            const scale=min(dpr,1.5,2460/w);
            fit(this._stars,w,h,scale);
            this._setupOcean(w,h,size,light,dpr);
            const c=this._stars.getContext('2d');
            c.setTransform(this._stars.width/w,0,0,this._stars.height/h,0,0);
            heavens(c,w,h,size,light);
          } else {
            if (this._batch)this._removeOcean();
            this._water.hidden=true;
            fit(this._stars,1,1,1); fit(this._water,1,1,1);
          }
          const mw=min(w,1.32*size), mh=min(h,1.2*size);
          this._mark.style.width=mw+'px';
          this._mark.style.height=mh+'px';
          const ss=min(1280/max(1,mw),max(dpr,size>160?1.5:2));
          fit(this._mark,mw,mh,ss);
          this._sx=this._mark.width/mw*size/320;
          this._sy=this._mark.height/mh*size/320;
        }
      }
      if (!this._playing()) {
        this._stop();
        if (this.reduced || this.paused) this._current=configs[this.state].slice();
      } else if (!this._id) this._id=requestAnimationFrame(this._frame);
      if(this._visible && !document.hidden)this._render();
    }
    // Sample any instant of the native twelve-second cycle, including while paused.
    seek(seconds) {
      if (!Number.isFinite(seconds)) return;
      this._time=((seconds%12)+12)%12;
      const count=this._pattern.length;
      this._pulseFrame=((seconds*30%count)+count)%count;
      this._current=configs[this.state].slice();
      this._envelope=this._amplitude();
      this._render();
    }
    _render() {
      if (!(this._size>0)) return;
      const t=TAU*this._time/12;
      const [,energy,thinking,reply]=this._current;
      const level=reply*this._envelope;
      const light=this._light, size=this._size;
      if (this._batch) ocean(this._batch,this._waves,t,energy+level*.48,level);
      const mark=this._mark, c=mark.getContext('2d');
      c.resetTransform();
      c.clearRect(0,0,mark.width,mark.height);
      const pad=size<64?.92:size<130?.97:1;
      c.setTransform(this._sx*pad,0,0,this._sy*pad,mark.width*.5,mark.height*.5);
      if (size>125) {
        glow(c,0,0,142,light?'#34a8dd':'#1d71e4',light?.11:.22);
        c.fillStyle=light?'#05788e':'#bfe5ff';
        for(let i=0;i<215;i++) {
          const p=grains[i];
          const v=p.phase+t, r=66+104*p.radius;
          const x=r*cos(v), y=r*sin(v)*.815;
          const d=(.5+p.light**3*1.15);
          c.globalAlpha=ease((122-abs(y))/25)*(.08+.65*p.light**2)*(.74+.25*cos(t*2+p.pitch));
          c.fillRect(x,y,d,d);
        }
        c.globalAlpha=1;
      }
      for (const id of [0,1]) orbit(c,id,false,t,size,light,energy,thinking,reply);
      nucleus(c,t,size,light,energy,thinking,reply,level,this._sphere);
      for (const id of [0,1]) orbit(c,id,true,t,size,light,energy,thinking,reply);
    }
  }
  customElements.define('oryn-mark', OrynMark);
})();
