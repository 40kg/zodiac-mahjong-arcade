// Original mono score and sound effects. No samples or game ROM are required.
const KEY='ryuko-cabinet-audio-v1';
let opts={muted:false,volume:.48};try{const p=JSON.parse(localStorage.getItem(KEY)||'{}');if(typeof p.muted==='boolean')opts.muted=p.muted;if(Number.isFinite(p.volume))opts.volume=Math.max(0,Math.min(1,p.volume))}catch{}
let ctx,out,noise,backing,ending,scene='off',timer=0,step=0,next=0,activated=false;
const midi=n=>440*Math.pow(2,(n-69)/12);
function gainLevel(){return opts.muted?0:opts.volume*.50}
function updateGain(){if(out)out.gain.setTargetAtTime(gainLevel(),ctx.currentTime,.016)}
function unlock(){
 activated=true;const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!AC)return;
 try{
  if(!ctx){ctx=new AC();out=ctx.createGain();out.channelCount=1;out.channelCountMode='explicit';
   const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=5;out.gain.value=gainLevel();out.connect(limiter);limiter.connect(ctx.destination);
   noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.45),ctx.sampleRate);const ch=noise.getChannelData(0);let z=2047;
   for(let i=0;i<ch.length;i++){z=(1664525*z+1013904223)>>>0;ch[i]=z/2147483648-1}
   next=ctx.currentTime+.045;
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  if(!timer)timer=setInterval(schedule,65);
 }catch{}
}
if(typeof window!=='undefined'){
 window.addEventListener('pointerdown',unlock,{once:true,capture:true});
 window.addEventListener('keydown',unlock,{once:true,capture:true});
 document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden){ctx.suspend().catch(()=>{})}else if(activated){ctx.resume().catch(()=>{});next=ctx.currentTime+.04}});
}
export const getAudio=()=>({...opts});
export function setAudio(p={}){if(typeof p.muted==='boolean')opts.muted=p.muted;if(Number.isFinite(p.volume))opts.volume=Math.min(1,Math.max(0,p.volume));try{localStorage.setItem(KEY,JSON.stringify(opts))}catch{}updateGain();return getAudio()}
function bus(){const b=ctx.createGain();b.connect(out);return b}
function fade(b){if(!b)return;const t=ctx.currentTime;b.gain.setTargetAtTime(0,t,.012);setTimeout(()=>b.disconnect(),90)}
function tone(t,f,sec,amp=.2,kind='sine',end=0,mod=0,dest=out){
 const a=ctx.createGain(),o=ctx.createOscillator();o.type=kind;o.frequency.setValueAtTime(f,t);if(end)o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+sec*.84);
 a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(amp,t+.005);a.gain.exponentialRampToValueAtTime(.0001,t+sec);o.connect(a);a.connect(dest);o.start(t);o.stop(t+sec+.012);
 if(mod){const m=ctx.createOscillator(),g=ctx.createGain();m.frequency.value=f*2.01;g.gain.setValueAtTime(f*mod,t);g.gain.exponentialRampToValueAtTime(.1,t+sec*.8);m.connect(g);g.connect(o.frequency);m.start(t);m.stop(t+sec+.01)}
}
function snap(t,len,freq,amp,q=1,dest=out){
 const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),a=ctx.createGain();n.buffer=noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;a.gain.setValueAtTime(amp,t);a.gain.exponentialRampToValueAtTime(.0001,t+len);n.connect(f);f.connect(a);a.connect(dest);n.start(t);n.stop(t+len+.005);
}
function notes(seq,t,unit=.1,amp=.24){seq.forEach((n,i)=>{if(n)tone(t+i*unit,midi(n),i===seq.length-1?.52:.22,amp,'sine',0,1.5)})}
export function sfx(name){
 if(!ctx||ctx.state!=='running'||opts.muted)return;const t=ctx.currentTime+.004;
 switch(name){
 case 'coin':tone(t,987.8,.12,.43,'sine',0,2.5);tone(t+.07,1568,.40,.37,'sine',0,2.3);break;
 case 'start':notes([62,69,74,78],t,.075);break;
 case 'draw':snap(t,.038,1900,.47);tone(t,270,.045,.16,'triangle',175);break;
 case 'discard':snap(t,.060,1750,.81,1.3);tone(t,470,.044,.22,'triangle',210);snap(t+.028,.033,2600,.31);break;
 case 'flip':snap(t,.083,3300,.48);tone(t,420,.13,.23,'sine',890,.72);break;
 case 'riichi':notes([74,81,86],t,.11,.31);break;
 case 'call':notes([67,74],t,.074);break;
 case 'opportunity':tone(t,midi(79),.11,.30,'sine',0,1.8);tone(t+.115,midi(86),.27,.29,'sine',0,1.8);break;
 case 'win-ready':notes([74,81,86],t,.085,.36);break;
 case 'yakuman':notes([57,62,69,74,73,74,78,81,86],t,.096,.32);tone(t+.70,midi(50),.7,.23,'triangle');break;
 case 'stage':notes([69,74,78,81,85,86],t,.09);break;
 case 'miss':tone(t,320,.13,.18,'sine',210);break;
 default:tone(t,680,.060,.13,'sine',900);
 }
}
// Each result is a one-shot phrase. A separate bus lets the next round cut its tail.
export function resultMusic({winner,yakuman}){
 bgm('off');fade(ending);ending=null;
 if(!ctx||ctx.state!=='running'||opts.muted)return;
 if(winner===null){notes([62,69,62],ctx.currentTime+.015,.17,.18);return}
 const win=winner===0,b=ending=bus(),start=ctx.currentTime+.025,beat=60/(win?144:82);
 const at=n=>start+n*beat;
 const voice=(when,pitch,length,volume,shape='sine',fm=0,bend=0)=>
   tone(at(when),midi(pitch),length*beat,volume,shape,bend?midi(bend):0,fm,b);
 const chord=(when,keys,len,vol)=>keys.forEach(n=>voice(when,n,len,vol,'triangle'));
 const drum=(when,base,vol)=>tone(at(when),base,.22,vol,'sine',45,0,b);
 if(win){
  // D-major cabinet fanfare: a drum pickup, answering brass, and a ringing tonic.
  const fanfare=[[0,69,.48],[.5,74,.72],[1.25,74,.23],[1.5,78,.48],[2,81,1.15],
    [3.25,79,.23],[3.5,78,.48],[4,76,.6],[4.75,78,.23],[5,81,.48],[5.5,85,.48],[6,86,2.1]];
  for(const [i,n,d] of fanfare){voice(i,n,d,.32,'sine',1.45);voice(i,n-12,d*.92,.15,'triangle')}
  chord(0,[50,57,66],1.9,.12);chord(2,[55,62,71],1.5,.12);chord(4,[57,64,73],1.65,.13);chord(6,[50,57,66,74],2.35,.14);
  for(const i of [0,2,4,5.5,6])drum(i,138,.36);
  for(const i of [1,3,4.75,5,5.25,5.5,5.75])snap(at(i),.10,2450,.24,1,b);
  snap(at(6),.42,5100,.42,.75,b);
  if(yakuman>0)for(const [j,n] of [86,90,93,98].entries())voice(6.35+j*.28,n,1,.16,'sine',1.8);
 }else{
  // A slower D-minor lament: falling lead, low drum, then a hollow open fifth.
  for(const [i,n,d,bend] of [[0,74,.85,0],[1,72,.52,0],[1.65,70,.32,0],[2,69,1.18,67],[3.4,65,.54,0],[4,62,1.55,61]])
    {voice(i,n,d,.36,'triangle',0,bend);voice(i,n-12,d,.16,'sine',.6)}
  chord(0,[50,57,65],1.62,.13);chord(2,[46,53,62],1.25,.13);chord(3.4,[45,52,61],.55,.11);chord(4,[38,45,50],1.9,.18);
  drum(0,112,.34);drum(2,96,.28);drum(4,82,.42);snap(at(4),.34,1100,.19,.85,b);
 }
}
const theme=[74,0,0,78,81,0,78,76, 74,0,69,0,71,73,74,0,
 78,0,81,83,0,81,78,0, 76,74,0,71,69,0,0,0,
 74,76,78,0,86,0,83,81, 78,0,76,74,71,0,69,0,
 73,0,76,78,81,0,78,76, 74,0,0,69,74,0,0,0];
const suspense=[69,0,74,0,76,0,73,0,69,0,78,0,76,74,73,0];
function playBeat(i,t,beat){
 let a=scene==='chance'?suspense:theme;let n=a[i%a.length];
 const b=backing??=bus();
 if(n)tone(t,midi(n+(scene==='attract'?0:scene==='chance'?-5:-12)),beat*(i%4===0?2.0:1.42),scene==='attract'?.12:.089,'sine',0,scene==='chance'?1.65:.9,b);
 const prog=scene==='chance'?[45,48,45,44]:[50,47,43,45],bass=prog[Math.floor(i/8)%4];
 if(i%4===0)tone(t,midi(bass),beat*2,.118,'triangle',0,0,b);
 if(i%4===2)tone(t,midi(bass+7),beat*1.05,.065,'sine',0,.65,b);
 if(i%8===0)tone(t,120,.105,.13,'sine',47,0,b);if(i%4===2)snap(t,.044,2300,.09,1,b);if(i%2===1)snap(t,.022,6500,.075,.8,b);
}
function schedule(){if(!ctx||ctx.state!=='running'||scene==='off'||opts.muted||document.hidden)return;const beat=60/({attract:118,play:96,chance:128}[scene]||100)/2;
 if(next<ctx.currentTime-.1)next=ctx.currentTime+.02;while(next<ctx.currentTime+.16){playBeat(step++,next,beat);next+=beat}}
export function bgm(name='off'){
 if(!['attract','play','chance','off'].includes(name))name='off';if(scene===name)return;
 fade(backing);backing=null;if(name!=='off'){fade(ending);ending=null}
 scene=name;step=0;if(ctx)next=ctx.currentTime+.03;
}
