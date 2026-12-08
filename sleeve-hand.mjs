// Foreground cutout used where the source bust crops the wrist. Back and
// front are separate depth slots so a tile really fits between palm and thumb.
const ns='http://www.w3.org/2000/svg';
const g=()=>document.createElementNS(ns,'g');
const palette={
 rat:['#38516a','#172737','#d0af74'],rabbit:['#68475e','#352533','#ddc4ac'],
 goat:['#71805a','#35422e','#c6a878'],rooster:['#386f72','#183c41','#e6b669'],
 monkey:['#964e39','#48241b','#d9a761'],dog:['#3e5265','#202c38','#c6b68c'],
 horse:['#974a3b','#46221e','#d9a262'],snake:['#52766a','#1c3c39','#d8be82'],
 ox:['#70604b','#302a24','#d3ab65'],pig:['#713d4b','#34202b','#b98f68'],
 tiger:['#735044','#25222b','#e4b268'],dragon:['#4d7667','#213c37','#e1bc70']
};
let serial=0;
export function createSleeveHand(){
 const back=g(),front=g(),sleeve=g(),palm=g(),digits=g();
 const id='cuff-weave-'+(++serial);
 back.dataset.part='sleeve-and-palm';front.dataset.part='thumb-and-index';
 const shape=(node,html)=>{node.innerHTML=html;return node};
 const defs=document.createElementNS(ns,'defs');shape(defs,`
  <linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="-91" y1="0" x2="-33" y2="0">
   <stop stop-color="white" stop-opacity="0"/><stop offset=".64" stop-color="white" stop-opacity=".95"/><stop offset="1" stop-color="white"/>
  </linearGradient><mask id="${id}-fade" maskUnits="userSpaceOnUse" x="-104" y="-40" width="120" height="80">
   <rect x="-104" y="-40" width="120" height="80" fill="url(#${id})"/>
  </mask>`);
 shape(sleeve,`<g mask="url(#${id}-fade)" stroke="#292329" stroke-width="1.8" stroke-linejoin="round">
  <path d="M-95-17Q-73-24-53-20L-18-13-1-10 3-3 0 11Q-18 17-39 20L-64 28Q-83 22-96 12Z" fill="var(--cloth)"/>
  <path d="M-91 7Q-68 16-51 12L-22 2-15 12Q-45 17-64 25L-85 17Z" fill="var(--shade)" stroke="none"/>
  <path d="M-87-13Q-67-4-52-8M-71-18Q-57-8-39-9M-63 14Q-43 9-32 5" fill="none" stroke="var(--shade)"/>
  <path d="M-66-16Q-42-15-27-10M-60 19L-34 13" fill="none" stroke="var(--brass)" opacity=".52" stroke-width="1.2"/>
  <path d="M-34-17Q-21-17-9-12L-4 11Q-17 18-30 18L-35 10Z" fill="#4b3830"/>
  <path d="M-32-15Q-18-16-11-11L-9 1-27 5-33 2Z" fill="var(--shade)"/>
  <path d="M-32-12L-15-13-13-10-29-7ZM-28 13L-9 7-8 11-27 17Z" fill="var(--brass)" stroke-width="1"/>
  <path d="M-23-5l9-1 2 5-9 2-5-2Z" fill="var(--cloth)" stroke-width="1"/>
  <path d="M-20-3l3 1-2 2-3-1Z" fill="var(--brass)" stroke="none"/>
  <path d="M-9-13Q-3-13 3-10L4 10-3 14-9 12Z" fill="#322926"/>
  <path d="M-6-10L-5 10" stroke="var(--brass)" fill="none"/>
 </g>`);
 shape(palm,`<g stroke="#2b2223" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">
  <path d="M-6-8Q2-12 9-12L17-17Q24-17 28-12L32-7 29 0 25 8 16 12Q8 15-1 10L-5 5Z" fill="#795443"/>
  <path d="M-5-6Q7-12 16-12L18-8 12-1 7 7 0 8-5 4Z" fill="#614334"/>
  <path d="M1-9L12-12 15-9 10-4 2-3Z" fill="var(--shade)"/><path d="M2-8L10-10" stroke="var(--brass)"/>
  <path d="M10 10Q17 8 21 2M14-2q4-4 8-5" fill="none" stroke="#ad7d56" stroke-width="1.25"/>
 </g>`);
 for(const [dx,dy,f] of [[0,0,0],[-3,5,1],[-7,9,2]]){
  const finger=g();finger.dataset.finger=String(f);
  const ph=g();ph.setAttribute('transform','translate('+dx+' '+dy+')');
  shape(ph,`<path d="M17-8Q21-12 26-10L33-8Q38-7 37-3L35 1Q33 4 30 2L27-1 20-1Q16-2 17-8Z" fill="#75503d" stroke="#2c2322" stroke-width="1.6"/><path d="M21-8l5-.4m3 1 4 1M32 0l2-1" fill="none" stroke="#c6986a" stroke-width="1.3" stroke-linecap="round"/><path d="M27-7l-1 4" stroke="#49362d" fill="none"/>`);
  finger.append(ph);digits.append(finger);
 }
 back.append(defs,sleeve,palm);palm.append(digits);
 const palmFront=g();front.append(palmFront);
 shape(palmFront,`<g stroke="#312421" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
  <path data-f="index" d="M14-12Q17-18 22-19L32-19 40-14Q43-11 41-8L38-7 31-12 24-12 20-7Z" fill="#805c48"/>
  <path d="M19-15l4-2 8 0 7 4" stroke="#c59b6b" stroke-width="1.4" fill="none"/>
  <g data-f="thumb"><path d="M9 4Q11-1 17-2L24-1 30-4 35-6Q39-7 40-4 41-1 38 1L29 7 22 9 15 13 11 12Z" fill="#8d6247"/>
  <path d="M11 6q3-4 8-5l6 1" stroke="#bd8d64" fill="none"/>
  <path d="M30-2l5-3q3-1 3 1l-1 2-5 3Z" fill="#b28a61" stroke="#654832" stroke-width="1"/>
  <path d="M24 3l2 3" stroke="#624534" fill="none"/></g></g>`);
 const thumb=palmFront.querySelector('[data-f=thumb]');
 function basis(origin,to,len,thickness,flip){
  const dx=to[0]-origin[0],dy=to[1]-origin[1],mag=Math.max(.001,Math.hypot(dx,dy)),x=dx/mag,y=dy/mag;
  return 'matrix('+[dx/len,dy/len,-y*thickness*flip,x*thickness*flip,origin[0],origin[1]].join(' ')+')';
 }
 let previous='';
 function update({slug,side,elbow,wrist,grip,alpha=1,curl=1,scale=1}){
  const flip=side==='L'?1:-1;
  if(previous!==slug){const [col,shade,metal]=palette[slug]||palette.rat;for(const group of [back,front]){
   group.style.setProperty('--cloth',col);group.style.setProperty('--shade',shade);group.style.setProperty('--brass',metal);
  }previous=slug}
  for(const group of [back,front]){group.removeAttribute('visibility');group.setAttribute('opacity',alpha.toFixed(3))}
  // The negative sleeve axis points back to the elbow; finger tips end at x=38.
  sleeve.setAttribute('transform',basis(wrist,elbow,-94,scale,-flip));
  const hand=basis(wrist,grip,38,scale,flip);palm.setAttribute('transform',hand);palmFront.setAttribute('transform',hand);
  for(let i=0;i<3;i++)digits.children[i].setAttribute('transform','rotate('+((1-curl)*(-9-i*4))+' 17 -5)');
  thumb.setAttribute('transform','rotate('+((1-curl)*15)+' 10 5)');
 }
 function hide(){back.setAttribute('visibility','hidden');front.setAttribute('visibility','hidden')}
 hide();return {back,front,update,hide};
}
