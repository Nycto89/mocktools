// One quad per character. Use the existing glyph sheet at its native size
// and submit every visible character in one instanced WebGL2 draw.
const vertex=`#version 300 es
layout(location=0) in vec4 sprite;
layout(location=1) in float opacity;
uniform vec2 viewport;
uniform float cell;
out vec2 pixel;
out float alpha;
void main(){
  vec2 corner=vec2(gl_VertexID & 1,gl_VertexID >> 1);
  vec2 position=(sprite.xy+corner*cell)/viewport;
  gl_Position=vec4(position.x*2.-1.,1.-position.y*2.,0.,1.);
  pixel=(sprite.zw+corner)*cell;
  alpha=opacity;
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D sheet;
in vec2 pixel;
in float alpha;
out vec4 color;
void main(){
  color=texelFetch(sheet,ivec2(pixel),0)*alpha;
}`;

export function glyphBatch(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,
    antialias:false,depth:false,stencil:false});
  if(!gl)throw Error('WebGL2 unavailable');
  const program=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Glyph shaders unavailable');
  gl.useProgram(program);
  const viewport=gl.getUniformLocation(program,'viewport');
  const cellSize=gl.getUniformLocation(program,'cell');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const index of [0,1]){
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,index===0?4:1,gl.FLOAT,false,20,index*16);
    gl.vertexAttribDivisor(index,1);
  }
  let batch=new Float32Array(5*2048),used,previous,check;
  return {
    begin(sheet,cell){
      used=0;
      if(previous!==sheet){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
        gl.uniform1f(cellSize,cell);
        previous=sheet;
        check=true;
      }
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(viewport,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    add(x,y,column,row,alpha){
      if(used===batch.length){
        const larger=new Float32Array(batch.length*2);
        larger.set(batch);
        batch=larger;
      }
      batch[used++]=x;batch[used++]=y;
      batch[used++]=column;batch[used++]=row;
      batch[used++]=alpha;
    },
    end(){
      if(!used)return;
      gl.bufferData(gl.ARRAY_BUFFER,batch,gl.STREAM_DRAW,0,used);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,used/5);
      // Check setup once, outside measured frames. Never force a GPU readback.
      if(check){
        check=false;
        if(gl.getError()!==gl.NO_ERROR)throw Error('Glyph upload failed');
      }
    },
    dispose(){
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
