import {RIVALS} from './zodiac.mjs?v=9247a4792256';
import {mountRivalMotion} from './rival-motion.mjs?v=9247a4792256';
import {resolveMotion} from './motion-profiles.mjs?v=9247a4792256';

const zh='〇一二三四五六七八九十';
const num=n=>n<11?zh[n]:'十'+zh[n-10];
const clampId=n=>Math.max(0,Math.min(RIVALS.length-1,(Math.trunc(Number(n))||1)-1));
const actions=[
 {key:'idle',name:'待机'}, {key:'enter',name:'登场'}, {key:'discard',name:'出牌'},
 {key:'chi',name:'吃'}, {key:'pon',name:'碰'}, {key:'kan',name:'杠'},
 {key:'riichi',name:'立直'}, {key:'win',name:'获胜'}, {key:'lose',name:'落败'}
];

export function installRoster(current=()=>1){
 const entry=document.getElementById('roster-btn');
 if(!entry||document.getElementById('bestiary'))return;
 const box=document.createElement('dialog');box.id='bestiary';box.className='bestiary';
 box.setAttribute('aria-labelledby','bestiary-title');
 box.innerHTML=[
  '<div class="bz-head"><div><small>THE TWELVE GUARDIANS</small><h2 id="bestiary-title">生肖名册</h2></div><button class="bz-close" type="button" aria-label="关闭生肖名册">×</button></div>',
  '<div class="bz-body"><nav class="bz-list" aria-label="十二生肖雀士"></nav><article class="bz-card">',
  '<div class="bz-picture"><span class="bz-water" aria-hidden="true"></span><div class="bz-actor" role="img"></div></div>',
  '<div class="bz-bio"><small class="bz-rank"></small><h3></h3><div class="bz-strength"><span>牌 力</span><b></b></div><p></p></div>',
  '<section class="bz-preview" aria-labelledby="bz-preview-title"><div class="bz-preview-head"><h4 id="bz-preview-title">动作预览</h4><span class="bz-current" role="status" aria-live="polite" aria-atomic="true"></span></div>',
  '<div class="bz-actions" role="group" aria-label="试演角色动作"></div>',
  '<div class="bz-study"><label><input type="checkbox" class="bz-bones"> 显示骨架</label><label class="bz-speed"><input type="checkbox" class="bz-slow"> 半速播放</label><label class="bz-speed"><input type="checkbox" class="bz-loop" checked> 循环</label></div>',
  '<p class="bz-tip"><span class="bz-tip-motion">再点动作可重播，切换生肖可比较同一招。</span><span class="bz-tip-still">已减少动态效果，当前显示静态姿势。</span></p></section></article></div>',
  '<div class="bz-foot"><span>逐关两胜晋级 · 龙守终擂</span><button type="button" class="bz-prev" aria-label="上位雀士">◂ 上一位</button><button type="button" class="bz-next" aria-label="下位雀士">下一位 ▸</button></div>'
 ].join('');
 document.body.append(box);
 const $=q=>box.querySelector(q),nav=$('.bz-list'),host=$('.bz-actor'),options=$('.bz-actions'),status=$('.bz-current');
 let i=0,active=0,choice=2,serial=0,actor=null,repeat=0;

 function preview(k){
  clearTimeout(repeat);choice=k;const rival=RIVALS[i],a=actions[choice],motion=resolveMotion(rival.slug,a.key);
  const description=motion.signature+' · '+a.name;
  host.setAttribute('aria-label',rival.name+' · '+description);
  if(status.textContent!==description)status.textContent=description;
  [...options.children].forEach((b,n)=>b.setAttribute('aria-pressed',String(n===choice)));
  if(!actor)actor=mountRivalMotion(host);
  actor.setBones($('.bz-bones').checked);
  const cue=++serial;
  actor.show(rival,{pose:motion.pose,action:motion.action,callKind:motion.callKind,cue,tile:(rival.id+25)%34,pace:$('.bz-slow').checked ? .5 : 1,onEnd:()=>{
   if($('.bz-loop').checked&&!matchMedia('(prefers-reduced-motion: reduce)').matches)repeat=setTimeout(()=>{if(box.open&&!document.hidden&&cue===serial)preview(k)},960);
  }});
 }

 function show(j){
  i=(j+RIVALS.length)%RIVALS.length;const r=RIVALS[i];box.style.setProperty('--bz-accent',r.color);
  $('.bz-water').textContent=r.name[0];$('.bz-rank').textContent='第'+num(r.id)+'席  /  '+r.title;
  $('h3').textContent=r.name;$('.bz-bio p').textContent=r.style;
  const power=$('.bz-strength b');power.innerHTML=Array.from({length:12},(_,k)=>'<i class="'+(k<r.level?'on':'')+'"></i>').join('');power.setAttribute('aria-label','牌力 '+r.level+' / 12');
  [...nav.children].forEach((b,k)=>{b.setAttribute('aria-pressed',String(k===i));b.classList.toggle('is-current',k===active)});
  preview(choice);
 }
 for(const [k,r] of RIVALS.entries()){
  const b=document.createElement('button');b.type='button';b.dataset.rival=r.slug;
  b.innerHTML='<small>'+String(r.id).padStart(2,'0')+'</small><strong>'+r.name+'</strong><em aria-hidden="true">●</em>';b.onclick=()=>show(k);nav.append(b);
 }
 for(const [k,a] of actions.entries()){
  const b=document.createElement('button');b.type='button';b.dataset.motion=a.key;b.textContent=a.name;
  b.onclick=()=>preview(k);options.append(b);
 }
 $('.bz-bones').onchange=()=>actor?.setBones($('.bz-bones').checked);
 $('.bz-slow').onchange=()=>preview(choice);
 $('.bz-loop').onchange=()=>{clearTimeout(repeat);if($('.bz-loop').checked)preview(choice)};
 function openRival(id,action){
  active=clampId(current());if(!box.open){choice=2;box.showModal()}
  const k=actions.findIndex(a=>a.key===action);if(k!==-1)choice=k;
  const named=RIVALS.findIndex(r=>r.slug===id);show(id==null?active:named>=0?named:clampId(id));
 }
 entry.addEventListener('click',()=>openRival());
 $('.bz-close').onclick=()=>box.close();
 $('.bz-prev').onclick=()=>show(i-1);$('.bz-next').onclick=()=>show(i+1);
 box.addEventListener('close',()=>{if(!box.open){clearTimeout(repeat);actor?.destroy();actor=null}});
 document.addEventListener('visibilitychange',()=>{if(box.open&&!document.hidden&&$('.bz-loop').checked)preview(choice)});
 box.addEventListener('click',e=>{if(e.target===box){const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()}});
 box.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();const d=e.key==='ArrowLeft'?-1:1;
   if(options.contains(e.target)){const k=(choice+actions.length+d)%actions.length;options.children[k].focus();preview(k)}
   else{show(i+d);if(nav.contains(e.target))nav.children[i].focus()}
  }
  e.stopPropagation();
 });
 return openRival;
}
