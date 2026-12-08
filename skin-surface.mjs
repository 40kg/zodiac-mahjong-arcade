// The rig supplies already skinned positions. The same indexed triangles and
// original pixel-space texture coordinates drive both rendering paths.
const W=480,H=560;
const vertexSource=`
  attribute vec2 dst;
  attribute vec2 src;
  varying vec2 uv;
  void main(){
    uv=src/vec2(480.,560.);
    gl_Position=vec4(dst.x/240.-1.,1.-dst.y/280.,0.,1.);
  }`;
const fragmentSource=`
  precision mediump float;
  varying vec2 uv;
  uniform sampler2D atlas;
  void main(){gl_FragColor=texture2D(atlas,uv);}`;

function canvas(){
  const c=document.createElement('canvas');c.width=W;c.height=H;
  c.setAttribute('aria-hidden','true');
  c.style.cssText='display:block;width:100%;height:100%;object-fit:contain;object-position:inherit;pointer-events:none';
  return c;
}
function program(gl){
  const p=gl.createProgram(),shaders=[];
  try{
    for(const [type,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
      const s=gl.createShader(type);if(!s)throw Error('shader unavailable');
      shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);
    }
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    return p;
  }catch(e){if(p)gl.deleteProgram(p);throw e}
  finally{for(const s of shaders)gl.deleteShader(s)}
}
function gpuPainter(gl){
  const p=program(gl),buf=[],tex=gl.createTexture();
  function release(){for(const b of buf)if(b)gl.deleteBuffer(b);if(tex)gl.deleteTexture(tex);gl.deleteProgram(p)}
  try{
    for(let i=0;i<3;i++)buf.push(gl.createBuffer());
    if(!tex||buf.some(x=>!x))throw Error('GPU resources unavailable');
    gl.useProgram(p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.uniform1i(gl.getUniformLocation(p,'atlas'),0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    // First uploaded row is v=0 (top of our atlas); clip-space Y is flipped
    // in the vertex stage only. Premultiplication before linear filtering avoids
    // dark fringes from fully transparent texels.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE);
    for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR);
    for(const [i,name] of [[0,'src'],[1,'dst']]){
      const loc=gl.getAttribLocation(p,name);gl.bindBuffer(gl.ARRAY_BUFFER,buf[i]);
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf[2]);
    gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
    gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);
  }catch(e){release();throw e}
  let oldRest=null,oldIndices=null,currentImage=null,poseBytes=0;
  return {
    paint(image,r,v,idx){
      if(gl.isContextLost())return false;
      if(currentImage!==image){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);currentImage=image;
      }
      if(r!==oldRest){gl.bindBuffer(gl.ARRAY_BUFFER,buf[0]);gl.bufferData(gl.ARRAY_BUFFER,r,gl.STATIC_DRAW);oldRest=r}
      if(idx!==oldIndices){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf[2]);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);oldIndices=idx}
      gl.bindBuffer(gl.ARRAY_BUFFER,buf[1]);
      if(poseBytes!==v.byteLength){gl.bufferData(gl.ARRAY_BUFFER,v.byteLength,gl.DYNAMIC_DRAW);poseBytes=v.byteLength}
      gl.bufferSubData(gl.ARRAY_BUFFER,0,v);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);
      return !gl.isContextLost();
    },
    clear(){currentImage=null;gl.clear(gl.COLOR_BUFFER_BIT)},
    destroy:release
  };
}

// A software triangle rasterizer avoids the seams from drawing adjacent
// antialiased Canvas2D clipping paths. Both triangles can own a boundary pixel:
// writes replace it with the same sample, so translucent edges do not darken.
function cpuPainter(output){
  const ctx=output.getContext('2d',{alpha:true});if(!ctx)return null;
  const frame=ctx.createImageData(W,H),out=frame.data;
  let source=null,staging=null,sctx=null,nonempty=null,lastImage=null;
  const block=16,cols=W/block|0;
  function prepare(image){
    if(!staging){staging=canvas();sctx=staging.getContext('2d',{willReadFrequently:true});if(!sctx)throw Error('texture readback unavailable')}
    sctx.clearRect(0,0,W,H);sctx.drawImage(image,0,0,W,H);source=sctx.getImageData(0,0,W,H).data;
    // RGB in the sampling buffer is premultiplied once; ImageData output is
    // unpremultiplied only after interpolation. Opaque interior needs no divide.
    nonempty=new Uint8Array(cols*Math.ceil(H/block));
    for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
      const a=source[i+3];if(a)nonempty[(y>>4)*cols+(x>>4)]=1;
      if(a<255){const f=a/255;source[i]*=f;source[i+1]*=f;source[i+2]*=f}
    }
    lastImage=image;
  }
  let checkedRest=null,checkedIndex=null,visible=[];
  function findVisible(r,idx){
    visible=[];
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i]*2,b=idx[i+1]*2,c=idx[i+2]*2;
      const x0=Math.max(0,Math.floor((Math.min(r[a],r[b],r[c])-1)/block)),x1=Math.min(cols-1,Math.floor((Math.max(r[a],r[b],r[c])+1)/block));
      const y0=Math.max(0,Math.floor((Math.min(r[a+1],r[b+1],r[c+1])-1)/block)),y1=Math.min(Math.ceil(H/block)-1,Math.floor((Math.max(r[a+1],r[b+1],r[c+1])+1)/block));
      let ok=false;for(let y=y0;y<=y1&&!ok;y++)for(let x=x0;x<=x1&&!ok;x++)ok=!!nonempty[y*cols+x];
      if(ok)visible.push(a,b,c);
    }
    checkedRest=r;checkedIndex=idx;
  }
  function triangle(r,v,a,b,c){
    const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
    const bax=bx-ax,bay=by-ay,cax=cx-ax,cay=cy-ay,det=bax*cay-bay*cax;
    if(!Number.isFinite(det)||Math.abs(det)<1e-6)return;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.500001)),x1=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)-.499999));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.500001)),y1=Math.min(H-1,Math.floor(Math.max(ay,by,cy)-.499999));
    const w1x=cay/det,w1y=-cax/det,w2x=-bay/det,w2y=bax/det;
    const du1=r[b]-r[a],du2=r[c]-r[a],dv1=r[b+1]-r[a+1],dv2=r[c+1]-r[a+1];
    const baseU=r[a]-.5,baseV=r[a+1]-.5,udx=du1*w1x+du2*w2x,vdx=dv1*w1x+dv2*w2x;
    const px=x0+.5-ax,src=source;
    for(let y=y0;y<=y1;y++){
      const py=y+.5-ay;let u1=px*w1x+py*w1y,u2=px*w2x+py*w2y;
      let u=baseU+du1*u1+du2*u2,vv=baseV+dv1*u1+dv2*u2;
      for(let x=x0,o=(y*W+x0)*4;x<=x1;x++,o+=4,u1+=w1x,u2+=w2x,u+=udx,vv+=vdx){
        if(u1<-.000001||u2<-.000001||u1+u2>1.000001)continue;
        const sx=Math.max(0,Math.min(W-1,u)),sy=Math.max(0,Math.min(H-1,vv));
        const ix=sx|0,iy=sy|0,fx=sx-ix,fy=sy-iy;
        const i=(iy*W+ix)*4,j=ix===W-1?i:i+4,k=iy===H-1?i:i+W*4,l=k+j-i;
        const w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy;
        const alpha=src[i+3]*w00+src[j+3]*w10+src[k+3]*w01+src[l+3]*w11;
        if(alpha<.5){out[o]=out[o+1]=out[o+2]=out[o+3]=0;continue}
        const factor=alpha>254.999?1:255/alpha;
        out[o]=(src[i]*w00+src[j]*w10+src[k]*w01+src[l]*w11)*factor;
        out[o+1]=(src[i+1]*w00+src[j+1]*w10+src[k+1]*w01+src[l+1]*w11)*factor;
        out[o+2]=(src[i+2]*w00+src[j+2]*w10+src[k+2]*w01+src[l+2]*w11)*factor;out[o+3]=alpha;
      }
    }
  }
  return {
    paint(image,r,v,idx){
      if(image!==lastImage){prepare(image);checkedRest=null}
      if(r!==checkedRest||idx!==checkedIndex)findVisible(r,idx);
      out.fill(0);for(let j=0;j<visible.length;j+=3)triangle(r,v,visible[j],visible[j+1],visible[j+2]);
      ctx.putImageData(frame,0,0);return true;
    },
    clear(){ctx.clearRect(0,0,W,H);lastImage=null},
    destroy(){source=null;nonempty=null;visible=[];checkedRest=checkedIndex=lastImage=null;if(staging)staging.width=staging.height=0;staging=sctx=null}
  };
}

export function createSkinSurface(){
  const element=document.createElement('div');element.className='zm-art';element.dataset.ready='false';
  const gpuCanvas=canvas();
  let gl=null,gpu=null,cpu=null,cpuCanvas=null,image=null,pending=null,dead=false;
  let rest=null,posed=null,indices=null;
  const show=(mode,c)=>{element.dataset.renderer=mode;element.replaceChildren(c)};
  function useCpu(){if(!cpuCanvas){cpuCanvas=canvas();cpu=cpuPainter(cpuCanvas)}show('canvas2d',cpuCanvas)}
  function useGpu(){gpu=gpuPainter(gl);show('webgl',gpuCanvas)}
  function paint(){
    if(dead||!image||!rest||!posed||!indices)return false;
    let ok=false;
    if(element.dataset.renderer==='webgl'){
      try{ok=gpu.paint(image,rest,posed,indices)}catch{/* Some browsers deny GPU texture upload but permit 2D. */}
      if(!ok)useCpu();
    }
    if(!ok&&cpu){try{ok=cpu.paint(image,rest,posed,indices)}catch{/* A restricted/undecoded image cannot be sampled in software. */}}
    element.dataset.ready=String(ok);return ok;
  }
  function lost(e){e.preventDefault();if(dead)return;gpu=null;useCpu();paint()}
  function restored(){if(dead)return;try{useGpu();paint()}catch{useCpu();paint()}}
  gpuCanvas.addEventListener('webglcontextlost',lost);gpuCanvas.addEventListener('webglcontextrestored',restored);
  try{
    gl=gpuCanvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:false,depth:false,stencil:false});
    if(gl)useGpu();else useCpu();
  }catch{useCpu()}
  function stopWaiting(){
    if(!pending)return;pending.img.removeEventListener('load',pending.load);pending.img.removeEventListener('error',pending.error);pending=null;
  }
  function setTexture(img){
    if(dead)return false;stopWaiting();
    if(!img){
      image=null;gpu?.clear();cpu?.clear();element.dataset.ready='false';return false;
    }
    if('complete' in img&&!img.complete){
      const load=()=>{if(!dead)setTexture(img)},error=()=>{stopWaiting()};
      pending={img,load,error};img.addEventListener('load',load);img.addEventListener('error',error);return false;
    }
    if(!(img.naturalWidth||img.videoWidth||img.width))return false;
    image=img;return paint();
  }
  function draw(r,v,idx){
    if(dead||!r||!v||!idx||r.length!==v.length||r.length<6||idx.length<3)return false;
    rest=r;posed=v;indices=idx;return paint();
  }
  function destroy(){
    if(dead)return;dead=true;stopWaiting();gpuCanvas.removeEventListener('webglcontextlost',lost);gpuCanvas.removeEventListener('webglcontextrestored',restored);
    if(gl&&!gl.isContextLost()){gpu?.destroy();gl.getExtension('WEBGL_lose_context')?.loseContext()}
    cpu?.destroy();if(cpuCanvas)cpuCanvas.width=cpuCanvas.height=0;gpuCanvas.width=gpuCanvas.height=0;
    rest=posed=indices=image=cpu=gpu=gl=cpuCanvas=null;element.dataset.ready='false';element.replaceChildren();element.remove();
  }
  return {element,setTexture,draw,destroy};
}
