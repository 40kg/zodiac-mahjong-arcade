import {bindPoints} from './skeleton-bind.mjs?v=9247a4792256';
import {sampleClip,tileCue} from './skeleton-clips.mjs?v=9247a4792256';
import {bindMesh,poseMesh,bonePoint,skinPoint,BONES,PARENT} from './skeleton-mesh.mjs?v=9247a4792256';
import {createSkinSurface} from './skin-surface.mjs?v=9247a4792256';
import {createSleeveHand} from './sleeve-hand.mjs?v=9247a4792256';
import {tileSVG} from './tiles.mjs?v=9247a4792256';

const NS='http://www.w3.org/2000/svg',svg=(tag,attrs={})=>{
 const node=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);return node;
};
const textures=new Map();
function texture(url){
 if(textures.has(url))return textures.get(url);
 const img=new Image();img.decoding='async';img.src=url;textures.set(url,img);
 // The single-file edition embeds all artwork already; only keep the recent
 // bitmap decodes alive, rather than four large surfaces per opponent.
 if(textures.size>12)textures.delete(textures.keys().next().value);
 return img;
}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>(x=clamp(x),x*x*(3-2*x));
const between=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const opposite=side=>side==='L'?'R':'L';
function casting(action){return action==='discard'||action==='riichi'}
let rigNumber=0;

export function createPortraitRig({centered=false}={}){
 const element=document.createElement('div');element.className='zm-art zm-puppet'+(centered?' zm-center':'');element.setAttribute('role','img');
 const poster=new Image();poster.className='zm-poster';poster.alt='';poster.draggable=false;
 const overlay=svg('svg',{class:'zm-overlay',viewBox:'0 0 480 560',preserveAspectRatio:centered?'xMidYMid meet':'xMidYMax meet','aria-hidden':'true'});
 const glove=createSleeveHand(),tile=svg('g',{'class':'zm-held-tile',visibility:'hidden'}),guide=svg('g',{'class':'zm-joints',visibility:'hidden'});
 // Bring just the painted fingertip back above the tile. Its patch inherits
 // the same local mesh differential as the skin beneath it.
 const maskId='zm-grip-'+(++rigNumber),defs=svg('defs'),clip=svg('clipPath',{id:maskId}),tipMask=svg('ellipse',{cx:0,cy:0,rx:7,ry:5});
 const tip=svg('g',{visibility:'hidden'}),cut=svg('g',{'clip-path':'url(#'+maskId+')'}),pixels=svg('image',{width:480,height:560});
 clip.append(tipMask);defs.append(clip);cut.append(pixels);tip.append(cut);
 const lines=BONES.map((name,i)=>{const g=svg('g',{'data-bone':name}),line=svg('line'),dot=svg('circle',{r:i===0?6:4});g.append(line,dot);guide.append(g);return {line,dot}});
 const extra=svg('path',{class:'zm-grip-guide'});guide.append(extra);
 overlay.append(defs,glove.back,tile,tip,glove.front,guide);element.append(poster,overlay);glove.hide();
 let rig=null,surface=null,image=null,rival=null,pose='',dead=false,debug=false,reduced=false,running=true,ready=false;
 let movement={action:'idle',callKind:'',duration:0},clock=0,phase=0,last=0,frame=0,stillTimer=0,finish=null,anchor=null;
 let shownTile=null,gestureSide='R',skinImage=null;
 function stop(){cancelAnimationFrame(frame);clearTimeout(stillTimer);frame=stillTimer=0;last=0}
 function setArt(r,p,url){
  if(dead)return;
  if(rival?.slug===r.slug&&pose===p&&image)return;
  rival=r;pose=p;rig=bindMesh(bindPoints(r.slug,p),r.slug);
  element.dataset.bones=String(BONES.length);element.dataset.vertices=String(rig.rest.length/2);
  element.setAttribute('aria-label',r.name+' · '+({idle:'待机',riichi:'立直',win:'获胜',lose:'落败'}[p]||p));
  ready=false;skinImage=null;anchor=null;
  tip.setAttribute('visibility','hidden');
  if(rig.p.tileAttach){pixels.setAttribute('href',url);pixels.setAttribute('x',-rig.p.grip[0]);pixels.setAttribute('y',-rig.p.grip[1])}
  else pixels.removeAttribute('href');
  const next=texture(url);image=next;
  const display=()=>{if(dead||next!==image)return;poster.src=url;ready=true;last=0;draw();wake()};
  if(next.complete&&next.naturalWidth)display();
  else{
   if(!poster.hasAttribute('src'))poster.src=url;
   next.decode().then(display,()=>{if(next===image&&!dead){poster.src=url;element.classList.remove('zm-painted')}});
  }
 }
 function showGuide(hand){
  guide.setAttribute('visibility',debug?'visible':'hidden');if(!debug||!rig)return;
  const at=BONES.map(name=>bonePoint(rig,name));
  lines.forEach(({line,dot},i)=>{const a=at[PARENT[i]]||at[i],b=at[i];line.setAttribute('x1',a[0]);line.setAttribute('y1',a[1]);line.setAttribute('x2',b[0]);line.setAttribute('y2',b[1]);dot.setAttribute('cx',b[0]);dot.setAttribute('cy',b[1])});
  extra.setAttribute('d',hand&&!hand.natural?'M'+hand.elbow.join(' ')+'L'+hand.wrist.join(' ')+'L'+hand.grip.join(' '):'');
 }
 function mountSurface(){
  if(surface)return;
  surface=createSkinSurface();surface.element.className='zm-surface';surface.element.setAttribute('aria-hidden','true');element.insertBefore(surface.element,overlay);
 }
 // When the original palm is behind a sleeve, the added forearm is pinned to
 // that moving elbow. The overlaid gauntlet, its fingers and the tile share a
 // contact point; a visible painted hand instead uses its authored grip.
 function handAt(t){
  const p=rig.p,s=gestureSide,sign=s==='L'?1:-1,natural=p.tileAttach&&s===p.lead,elbow=skinPoint(rig,p['fore'+s]);
  if(natural)return {natural,elbow,wrist:skinPoint(rig,p['hand'+s]),grip:skinPoint(rig,p.grip)};
  const baseWrist=skinPoint(rig,p['hand'+s]),reach=movement.action==='riichi'?.62:.56;
  const carry=t<reach?ease(t/(reach*.76)):1-ease((t-reach)/(1-reach));
  const sleeve=between(elbow,baseWrist,.68),span=clamp(Math.hypot(baseWrist[0]-elbow[0],baseWrist[1]-elbow[1]),68,120);
  const aim=[elbow[0]+sign*span*.76,elbow[1]-span*.31],wrist=between(sleeve,aim,.16+.84*carry);
  return {natural,elbow,wrist,grip:[wrist[0]+sign*(18+15*carry),wrist[1]-25+4*carry]};
 }
 function sample(t,sec){
  const angles=sampleClip(rival.slug,movement.action,movement.callKind,t,sec,gestureSide);poseMesh(rig,angles);
 }
 function draw(){
  if(!rig||dead)return;
  const t=movement.duration?clamp(clock/movement.duration):0,cue=tileCue(movement.action,movement.callKind,t);
  gestureSide=casting(movement.action)&&rig.p.gripMode==='occupied'?opposite(rig.p.lead):rig.p.lead;
  let hand=null;
  if(reduced){
   if(debug)poseMesh(rig,{});
   element.classList.remove('zm-painted');tile.setAttribute('visibility','hidden');tip.setAttribute('visibility','hidden');glove.hide();showGuide(null);return;
  }
  if(!ready)return;
  if(!cue.attached&&cue.visible&&!anchor){
   const beat=movement.action==='riichi'?.62:.56;
   sample(beat,phase-(t-beat)*movement.duration/1000);anchor=handAt(beat).grip;
  }
  sample(t,phase);
  mountSurface();
  if(skinImage!==image){surface.setTexture(image);skinImage=image}
  const painted=surface.draw(rig.rest,rig.posed,rig.indices);element.classList.toggle('zm-painted',painted);
  if(casting(movement.action)&&t>0&&t<1){
   hand=handAt(t);const release=movement.action==='riichi'?.62:.56;
   if(!hand.natural){
    const alpha=ease(t/.16)*(1-ease((t-.83)/.17));
    glove.update({slug:rival.slug,side:gestureSide,...hand,alpha,scale:1,curl:1-ease((t-release+.03)/.13)});
   }else glove.hide();
  }else glove.hide();
  if(cue.visible&&hand){
   const s=gestureSide==='L'?1:-1;
   let pt=hand.grip,rot=-s*13;
   if(!cue.attached){
    const a=anchor||pt,land=[clamp(a[0]+s*75,32,452),clamp(a[1]+69,60,523)],f=cue.release;
    pt=between(a,land,f);pt[1]-=Math.sin(f*Math.PI)*31;rot+=s*f*(movement.action==='riichi'?86:27);
   }
   tile.setAttribute('visibility','visible');tile.setAttribute('opacity',cue.alpha.toFixed(3));
   tile.setAttribute('transform','translate('+pt[0]+' '+pt[1]+') rotate('+rot+')');
  }else tile.setAttribute('visibility','hidden');
  if(hand?.natural&&cue.attached){
   const [x,y]=rig.p.grip,pt=hand.grip,dx=skinPoint(rig,[x+2,y]),dy=skinPoint(rig,[x,y+2]);
   tip.setAttribute('transform','matrix('+[(dx[0]-pt[0])/2,(dx[1]-pt[1])/2,(dy[0]-pt[0])/2,(dy[1]-pt[1])/2,...pt].join(' ')+')');tip.setAttribute('visibility','visible');
  }else tip.setAttribute('visibility','hidden');
  showGuide(hand);
 }
 function complete(){
  const callback=finish;finish=null;movement={action:'idle',callKind:'',duration:0};clock=0;anchor=null;
  callback?.();draw();
 }
 function tick(now){
  frame=0;if(dead||!running||reduced||!ready)return;
  const dt=last?now-last:0,interval=surface?.element.dataset.renderer==='canvas2d'?(movement.duration?37:65):(movement.duration?16:33);
  if(!last||dt>=interval-.8){
   const ms=Math.min(dt,160);last=now;clock+=ms;phase+=ms*(movement.pace||1)/1000;
   if(movement.duration&&clock>=movement.duration)complete();else draw();
  }
  wake();
 }
 function wake(){
  if(dead||!running||!ready)return;
  if(reduced){if(!stillTimer&&movement.duration)stillTimer=setTimeout(()=>{stillTimer=0;complete()},Math.max(1,movement.duration-clock));return}
  if(!frame)frame=requestAnimationFrame(tick);
 }
 function play(move,value,done){
  stop();movement=move;clock=0;anchor=null;finish=done;phase=move.action==='idle'?0:phase;
  if(casting(move.action)&&shownTile!==value){
   shownTile=value;tile.innerHTML=tileSVG(value);const face=tile.firstElementChild;
   face.setAttribute('x','-15');face.setAttribute('y','-33');face.setAttribute('width','30');face.setAttribute('height','40');
  }
  draw();wake();
 }
 function setActivity(on,reduce){stop();running=!!on;reduced=!!reduce;if(reduced||running)draw();wake()}
 function setBones(on){debug=!!on;draw()}
 function destroy(){dead=true;stop();surface?.destroy();poster.removeAttribute('src');element.remove();image=rival=rig=finish=null}
 return {element,setArt,play,setBones,setActivity,destroy};
}
