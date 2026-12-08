// Original mono score and sound effects. No samples or game ROM are required.
const KEY='ryuko-cabinet-audio-v1';
let opts={muted:false,volume:.48};try{const p=JSON.parse(localStorage.getItem(KEY)||'{}');if(typeof p.muted==='boolean')opts.muted=p.muted;if(Number.isFinite(p.volume))opts.volume=Math.max(0,Math.min(1,p.volume))}catch{}
let ctx,out,noise,scene='off',timer=0,step=0,next=0,activated=false;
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
function tone(t,f,sec,amp=.2,kind='sine',end=0,mod=0){
 const a=ctx.createGain(),o=ctx.createOscillator();o.type=kind;o.frequency.setValueAtTime(f,t);if(end)o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+sec*.84);
 a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(amp,t+.005);a.gain.exponentialRampToValueAtTime(.0001,t+sec);o.connect(a);a.connect(out);o.start(t);o.stop(t+sec+.012);
 if(mod){const m=ctx.createOscillator(),g=ctx.createGain();m.frequency.value=f*2.01;g.gain.setValueAtTime(f*mod,t);g.gain.exponentialRampToValueAtTime(.1,t+sec*.8);m.connect(g);g.connect(o.frequency);m.start(t);m.stop(t+sec+.01)}
}
function snap(t,len,freq,amp,q=1){
 const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),a=ctx.createGain();n.buffer=noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;a.gain.setValueAtTime(amp,t);a.gain.exponentialRampToValueAtTime(.0001,t+len);n.connect(f);f.connect(a);a.connect(out);n.start(t);n.stop(t+len+.005);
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
 case 'win':notes([62,66,69,74,76,78,81],t,.087,.30);break;
 case 'yakuman':notes([57,62,69,74,73,74,78,81,86],t,.096,.32);tone(t+.70,midi(50),.7,.23,'triangle');break;
 case 'stage':notes([69,74,78,81,85,86],t,.09);break;
 case 'miss':tone(t,320,.13,.18,'sine',210);break;
 case 'lose':notes([68,65,61,57],t,.125,.23);break;
 default:tone(t,680,.060,.13,'sine',900);
 }
}
const theme=[74,0,0,78,81,0,78,76, 74,0,69,0,71,73,74,0,
 78,0,81,83,0,81,78,0, 76,74,0,71,69,0,0,0,
 74,76,78,0,86,0,83,81, 78,0,76,74,71,0,69,0,
 73,0,76,78,81,0,78,76, 74,0,0,69,74,0,0,0];
const suspense=[69,0,74,0,76,0,73,0,69,0,78,0,76,74,73,0];
function playBeat(i,t,beat){
 let a=scene==='chance'?suspense:theme;let n=a[i%a.length];
 if(scene==='result'&&i%2)n=0;
 if(n)tone(t,midi(n+(scene==='attract'?0:scene==='chance'?-5:-12)),beat*(i%4===0?2.0:1.42),scene==='attract'?.12:.089,'sine',0,scene==='chance'?1.65:.9);
 const prog=scene==='chance'?[45,48,45,44]:[50,47,43,45];let b=prog[Math.floor(i/8)%4];
 if(i%4===0)tone(t,midi(b),beat*2,.118,'triangle');
 if(scene!=='result'&&i%4===2)tone(t,midi(b+7),beat*1.05,.065,'sine',0,.65);
 if(scene!=='result'){if(i%8===0)tone(t,120,.105,.13,'sine',47);if(i%4===2)snap(t,.044,2300,.09);if(i%2===1)snap(t,.022,6500,.075,.8)}
}
function schedule(){if(!ctx||ctx.state!=='running'||scene==='off'||opts.muted||document.hidden)return;const beat=60/({attract:118,play:96,chance:128,result:84}[scene]||100)/2;
 if(next<ctx.currentTime-.1)next=ctx.currentTime+.02;while(next<ctx.currentTime+.16){playBeat(step++,next,beat);next+=beat}}
export function bgm(name='off'){if(!['attract','play','chance','result','off'].includes(name))name='off';if(scene===name)return;scene=name;step=0;if(ctx)next=ctx.currentTime+.03}
