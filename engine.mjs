import {counts, ORPHANS, terminal, waits, shanten, scoreHand, nextDora} from './mahjong.mjs?v=9247a4792256';
export {waits,shanten,scoreHand,nextDora};
const seq=(n)=>Array.from({length:n},(_,i)=>i);
const sort=a=>a.sort((x,y)=>x-y);
const without=(a,t)=>{const b=a.slice();b.splice(b.indexOf(t),1);return b};
function rip(a,t){const i=a.indexOf(t);if(i<0)throw Error('Missing tile '+t);return a.splice(i,1)[0]}
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function rng(seed){let a=hash(seed);return()=>{a+=0x6d2b79f5;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function shuffle(a,R){for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function player(){return {hand:[],melds:[],discards:[],history:[],riichi:false,ippatsu:false,tempFuriten:false,riichiFuriten:false,drawn:null,draws:0}}
const themes=['三色连搭','同色一气','对对路线','七对路线','混一色路线','清一色路线'];
const rareThemes=['大三元挑战','大四喜挑战','国士无双挑战','四暗刻挑战'];
function opening(R,tier){
  if(tier==='normal')return [[], '普通配牌'];
  const d=Math.floor(R()*3)*9,r=Math.floor(R()*7),p=shuffle(seq(34),R);
  if(tier==='theme'){
    const k=Math.floor(R()*themes.length);return [[
      [r,r+1,r+9,r+10,r+18,r+19], [d,d+1,d+3,d+4,d+6,d+7],
      [p[0],p[0],p[0],p[1],p[1],p[2],p[2]], [p[0],p[0],p[1],p[1],p[2],p[2],p[3],p[3]],
      [d+r,d+r+1,d+r+2,d+r,27+Math.floor(R()*4),31+Math.floor(R()*3)],
      shuffle(seq(27).map(i=>d+i%9),R).slice(0,8)
    ][k],themes[k]];
  }
  const k=Math.floor(R()*rareThemes.length);
  return [[
    [31,31,31,32,32,33,33], [27,27,28,28,29,29,30,30], shuffle(ORPHANS.slice(),R).slice(0,9),
    [p[0],p[0],p[0],p[1],p[1],p[1],p[2],p[2]]
  ][k],rareThemes[k]];
}
function create(opts={},demo=null){
  const seed=String(opts.seed??(Date.now()+'-'+Math.random())),R=rng(seed);
  const pool=shuffle(seq(136).map(i=>i%34),R);
  const roll=R(), tier=roll<.65?'normal':roll<.95?'theme':'rare';
  const [preset,name]=opening(R,tier), dealer=demo?1:(opts.dealer===1?1:0),players=[player(),player()];
  let riggedNext=null;
  if(demo){for(const t of demo.hand)players[0].hand.push(rip(pool,t));riggedNext=rip(pool,demo.win);
    const past=[[3,12,21,14,6],[4,11,22,15,7]];
    for(let i=0;i<2;i++)for(const t of past[i]){players[i].discards.push(rip(pool,t));players[i].history.push(t)}
    players[1].hand.push(rip(pool,10));
  }else for(const t of preset)players[0].hand.push(rip(pool,t));
  for(const p of players){while(p.hand.length<13)p.hand.push(pool.pop());sort(p.hand)}
  const dead=pool.splice(-14),bonusTiles=pool.splice(-10),wall=pool.splice(-36);
  if(demo){pool.push(wall[wall.length-2]);wall[wall.length-2]=riggedNext}
  const s={seed,mode:'cpu',actor:dealer,dealer,difficulty:Math.max(1,Math.min(12,Math.trunc(Number(opts.difficulty))||1)),roundNo:opts.roundNo??1,roundWind:opts.roundWind??27,
    honba:opts.honba??0,sticks:opts.sticks??0,scores:(opts.scores??[25000,25000]).slice(),startScores:(opts.scores??[25000,25000]).slice(),
    players,wall,dead,unused:pool,bonusTiles,indicators:[dead[4]],kans:0,phase:'discard',bonus:null,
    lastDiscard:null,lastDrawWasWallEnd:false,rinshan:false,pendingKan:null,result:null,openingTier:demo?'demo':tier,openingTheme:demo?demo.title:name,lastEvent:'配牌',turn:0};
  draw(s,dealer);return s;
}
export function makeRound(opts={}){return create(opts)}
function draw(s,seat,replacement=false){
  const p=s.players[seat];
  if(!replacement&&!s.wall.length){exhaust(s);return}
  let tile;if(replacement){const i=s.kans-1;tile=s.dead[i];s.dead[i]=s.wall.shift()}
  else tile=s.wall.pop();
  sort(p.hand);p.hand.push(tile);p.drawn=tile;p.draws++;p.tempFuriten=false;
  s.rinshan=replacement;s.lastDrawWasWallEnd=!replacement&&!s.wall.length;s.actor=seat;s.phase='discard';s.turn++;
  s.lastEvent=replacement?'岭上补牌':'摸牌';
}
function context(s,seat,tsumo,extra={},reveal=false){
  const p=s.players[seat];return {tsumo,dealer:seat===s.dealer,seatWind:seat===s.dealer?27:28,roundWind:s.roundWind,
    riichi:p.riichi,ippatsu:p.ippatsu,rinshan:tsumo&&s.rinshan,last:s.lastDrawWasWallEnd,indicators:s.indicators,
    ura:reveal&&p.riichi?Array.from({length:s.indicators.length},(_,i)=>s.dead[5+i*2]):[],...extra};
}
function value(s,seat,tile,tsumo,extra={},reveal=false){
  const p=s.players[seat],h=tsumo&&p.hand.length===14-3*p.melds.length?p.hand:[...p.hand,tile];
  return scoreHand(h,p.melds,tile,context(s,seat,tsumo,extra,reveal));
}
function furiten(p,waiting=waits(p.hand,p.melds)){return p.tempFuriten||p.riichiFuriten||waiting.some(t=>p.history.includes(t))}
// An estimate for an ordinary next tile, never an observation of the wall.
// With a distinct draw, show the shape held before drawing; after chi/pon there
// is no such hand until a discard. A blocked ron retains its theoretical score.
export function waitPreview(s,seat=0){
  if(!s||s.phase==='end')return [];
  const p=s.players[seat];if(!p)return [];
  const short=13-3*p.melds.length;let h=p.hand;
  if(h.length===short+1&&p.drawn!==null&&h.includes(p.drawn))h=without(h,p.drawn);
  else if(h.length!==short)return [];
  const waiting=waits(h,p.melds),locked=furiten(p,waiting);
  const ctx={dealer:seat===s.dealer,seatWind:seat===s.dealer?27:28,roundWind:s.roundWind,riichi:p.riichi,indicators:s.indicators};
  return waiting.map(tile=>{
    const full=[...h,tile];return {tile,furiten:locked,ron:scoreHand(full,p.melds,tile,{...ctx,tsumo:false}),tsumo:scoreHand(full,p.melds,tile,{...ctx,tsumo:true})};
  });
}
function ronValue(s,tile){return value(s,s.actor,tile,false,s.pendingKan?{chankan:true,last:false}:{})}
// Only explain a missing ron when this exact tile completes the hand.
export function blockedRonReason(s){
  if(s.phase!=='react'||legal(s).some(a=>a.type==='ron'))return null;
  const p=s.players[s.actor],t=s.pendingKan?.tile??s.lastDiscard.tile;
  if(!waits(p.hand,p.melds).includes(t))return null;
  return furiten(p)?'furiten':null;
}
function exhaust(s){
  const p=s.players[0];s.rinshan=false;s.lastDrawWasWallEnd=false;s.pendingKan=null;
  if(waits(p.hand,p.melds).length){s.phase='bonus';s.actor=0;s.bonus={picks:[],revealed:Array(10).fill(-1),remaining:3};s.lastEvent='十选三';return}
  endDraw(s);
}
function endDraw(s){
  const ready=s.players.map(p=>waits(p.hand,p.melds).length>0);
  if(ready[0]!==ready[1]){const w=ready[0]?0:1;s.scores[w]+=1000;s.scores[1-w]-=1000}
  s.phase='end';s.result={type:'draw',winner:null,loser:null,tile:null,han:0,fu:0,points:0,yakuman:0,limit:'',yaku:[],details:[],delta:s.scores.map((v,i)=>v-s.startScores[i]),tenpai:ready,text:'流局'};s.lastEvent='流局';
}
function win(s,w,t,tsumo,bonus=false){
  const sc=value(s,w,t,tsumo,bonus?{last:false,rinshan:false}:s.pendingKan?{chankan:true,last:false}:{},true);
  if(!sc)return;
  const amount=sc.points+s.honba*300;s.scores[w]+=amount+s.sticks*1000;s.scores[1-w]-=amount;s.sticks=0;
  s.phase='end';s.actor=w;s.result={...sc,type:tsumo?'tsumo':'ron',winner:w,loser:1-w,tile:t,bonus,
    delta:s.scores.map((v,i)=>v-s.startScores[i]),text:bonus?'十选三 · 自摸':tsumo?'自摸':'荣和'};s.lastEvent=s.result.text;
}
function consumeDiscard(s){return s.players[s.lastDiscard.seat].discards.pop()}
const same=(a,b)=>a.type===b.type&&a.tile===b.tile&&a.index===b.index&&(a.tiles?.join()??'')===(b.tiles?.join()??'');
let legalCache=new WeakMap();
export function legal(s){
  if(legalCache.has(s))return legalCache.get(s);
  const a=options(s);legalCache.set(s,a);return a;
}
// A declared hand may run unattended only when the rules leave no decision.
export function forcedRiichiMove(s,seat=0){
  if(s.actor!==seat||!s.players[seat].riichi||!['discard','react'].includes(s.phase))return null;
  const moves=legal(s);if(moves.length!==1)return null;
  const [only]=moves;
  return (s.phase==='discard'&&only.type==='discard'&&only.tile===s.players[seat].drawn)||
    (s.phase==='react'&&only.type==='pass')?only:null;
}
function options(s){
  if(s.phase==='end')return [];
  if(s.phase==='bonus')return seq(10).filter(i=>s.bonus.revealed[i]===-1).map(index=>({type:'bonus',index}));
  const p=s.players[s.actor],h=p.hand,m=p.melds.length,c=counts(h),uniq=[...new Set(h)],out=[];
  if(s.phase==='discard'){
    if(p.drawn!==null&&value(s,s.actor,p.drawn,true))out.push({type:'tsumo'});
    if(s.kans<4&&s.wall.length&&p.drawn!==null){
      for(const t of uniq)if(c[t]===4){
        if(p.riichi){if(p.drawn!==t)continue;const pre=without(h,t);const withKan=h.filter(x=>x!==t);
          if(waits(pre,m).join()!==waits(withKan,m+1).join())continue}
        out.push({type:'kan',tiles:[t,t,t,t]});
      }
      if(!p.riichi)for(const meld of p.melds)if(meld.type==='pon'&&c[meld.tiles[0]])out.push({type:'kan',tiles:[meld.tiles[0]]});
    }
    if(!p.riichi&&s.scores[s.actor]>=1000&&s.wall.length>=4&&p.melds.every(x=>x.type==='ankan')&&shanten(h,m)<=0)
      for(const t of uniq){const v=without(h,t);if(shanten(v,m)===0&&waits(v,m).length)out.push({type:'riichi',tile:t})}
    for(const tile of p.riichi?[p.drawn]:uniq)if(tile!==null)out.push({type:'discard',tile});
  }else {
    const t=s.pendingKan?.tile??s.lastDiscard.tile;
    if(ronValue(s,t)&&!furiten(p))out.push({type:'ron'});
    if(!s.pendingKan&&!p.riichi&&s.wall.length){
      if(c[t]>=2)out.push({type:'pon',tiles:[t,t,t]});
      if(c[t]>=3&&s.kans<4)out.push({type:'kan',tiles:[t,t,t,t]});
      if(t<27)for(let b=t-2;b<=t;b++)if(b>=0&&Math.floor(b/9)===Math.floor(t/9)&&b%9<7&&[b,b+1,b+2].every(x=>x===t||c[x]>0))out.push({type:'chi',tiles:[b,b+1,b+2]});
    }
    out.push({type:'pass'});
  }
  return out;
}
function interrupt(s){for(const p of s.players)p.ippatsu=false}
function promote(s,seat,t){const p=s.players[seat];rip(p.hand,t);const meld=p.melds.find(m=>m.type==='pon'&&m.tiles[0]===t);meld.type='kakan';meld.tiles.push(t);s.pendingKan=null;newKan(s,seat)}
function newKan(s,seat){interrupt(s);s.kans++;s.indicators.push(s.dead[4+s.kans*2]);draw(s,seat,true)}
function nextAfterPass(s){if(s.pendingKan){const {seat,tile}=s.pendingKan;promote(s,seat,tile)}else draw(s,s.actor)}
function react(s){s.phase='react';const ls=legal(s);if(ls.length===1){legalCache.delete(s);nextAfterPass(s)}}
export function action(s,cmd){
  const ls=legal(s);const a=cmd&&ls.find(x=>same(x,cmd));if(!a)return s;
  legalCache.delete(s);const who=s.actor,p=s.players[who],t=a.tile;
  if(a.type==='bonus'){const b=s.bonus,idx=a.index,tile=s.bonusTiles[idx];b.picks.push(idx);b.revealed[idx]=tile;b.remaining--;
    if(value(s,0,tile,true,{last:false,rinshan:false})){win(s,0,tile,true,true)}
    else if(!b.remaining)endDraw(s);return s}
  if(a.type==='tsumo'){win(s,who,p.drawn,true);return s}
  if(a.type==='ron'){win(s,who,s.pendingKan?.tile??s.lastDiscard.tile,false);return s}
  if(a.type==='pass'){
    if(ls.some(x=>x.type==='ron')){p.tempFuriten=true;if(p.riichi)p.riichiFuriten=true}
    nextAfterPass(s);return s;
  }
  if(s.phase==='discard'){
    if(a.type==='kan'){const k=a.tiles[0];if(a.tiles.length===1){s.pendingKan={seat:who,tile:k};s.actor=1-who;react(s)}
      else{for(let i=0;i<4;i++)rip(p.hand,k);p.melds.push({type:'ankan',tiles:[k,k,k,k],from:who});newKan(s,who)}return s}
    if(a.type==='riichi'){p.riichi=true;p.ippatsu=true;s.scores[who]-=1000;s.sticks++}else if(p.riichi)p.ippatsu=false;
    rip(p.hand,t);sort(p.hand);p.drawn=null;p.history.push(t);p.discards.push(t);
    s.lastDiscard={seat:who,tile:t,riichi:a.type==='riichi'};s.actor=1-who;s.rinshan=false;react(s);return s;
  }
  const claimed=consumeDiscard(s),from=1-who;const need=without(a.tiles,claimed);
  for(const t of need)rip(p.hand,t);sort(p.hand);p.drawn=null;
  p.melds.push({type:a.type==='kan'?'daiminkan':a.type,tiles:a.tiles.slice(),from});
  // Passing a legal win to call also creates temporary furiten.
  if(ls.some(x=>x.type==='ron'))p.tempFuriten=true;
  interrupt(s);s.rinshan=false;s.lastDrawWasWallEnd=false;s.phase='discard';s.lastEvent=a.type==='chi'?'吃':a.type==='pon'?'碰':'明杠';
  if(a.type==='kan')newKan(s,who);return s;
}
export function inventory(s) {
  const all=[...s.wall,...s.dead,...s.bonusTiles,...s.unused];for(const p of s.players)all.push(...p.hand,...p.discards,...p.melds.flatMap(m=>m.tiles));return counts(all);
}
function visible(s,i){
  const a=[...s.indicators,...s.players[i].hand];for(const p of s.players)a.push(...p.discards,...p.melds.flatMap(m=>m.tiles));return counts(a);
}
function discardWeight(s,p,t,known,own,bonusSet){
  const h=without(p.hand,t),m=p.melds.length,distance=shanten(h,m);
  let worth=-distance*100;
  if(distance===0){let n=0;for(const tile of waits(h,m))n+=4-known[tile];worth+=n*3}
  // Estimate the value of keeping the tile only from our hand and public tiles.
  const seat=s.actor===s.dealer?27:28;
  let keep=own[t]>1?5+(own[t]>=3?4:0):0;
  if(t>=27){if(t===seat||t===s.roundWind||t>=31)keep+=1;keep-=known[t]-own[t]}
  else{const r=t%9;if(r>0&&own[t-1])keep+=2.6;if(r<8&&own[t+1])keep+=2.6;if(r>1&&own[t-2])keep+=1.1;if(r<7&&own[t+2])keep+=1.1;keep+=Math.min(4,r,8-r)*.25}
  if(bonusSet.has(t))keep+=3;worth-=keep/2;
  if(s.players[1-s.actor].riichi&&s.players[1-s.actor].history.includes(t))worth+=4;
  return worth;
}
// The CPU policy gets only its hand and exposed information, and never changes
// the shuffled wall. Each possible lapse uses its own reproducible decision RNG.
const lapse=[.56,.52,.47,.42,.375,.33,.26,.19,.13,.08,.035,0];
function danger(s,t,known){
  const opp=s.players[1-s.actor];if(!opp.riichi)return 0;
  if(opp.history.includes(t))return 0; // genbutsu: the opponent cannot ron this tile
  if(t>=27)return [1,.85,.52,.20,.04][known[t]];
  const rank=t%9;
  const outsideLeft=rank>=3&&opp.history.includes(t-3),outsideRight=rank<=5&&opp.history.includes(t+3);
  const suji=rank<=2?outsideRight:rank>=6?outsideLeft:outsideLeft&&outsideRight;
  let danger=suji ? .43 : 1;if(rank===0||rank===8)danger*=.78;
  if(rank!==0&&known[t-1]===4||rank!==8&&known[t+1]===4)danger*=.82;
  return danger;
}
function improving(h,m,after,known) {
  if(after===0)return waits(h,m).reduce((n,t)=>n+Math.max(0,4-known[t]),0);
  let available=0;for(let t=0;t<34;t++){if(known[t]>=4)continue;h.push(t);if(shanten(h,m)<after)available+=4-known[t];h.pop()}return available;
}
export function recommend(s){
  const ls=legal(s);if(ls.length<=1)return ls[0]??null;
  const win=ls.find(a=>a.type==='ron'||a.type==='tsumo');if(win)return win;
  if(s.phase==='bonus'){const order=[4,7,1,8,2,5,9,0,6,3];return ls.find(a=>a.index===order[s.bonus.picks.length])??ls[0]}
  const p=s.players[s.actor],h=p.hand,m=p.melds.length,own=counts(h);
  const skill=s.actor===1?(s.difficulty??1):0;
  const decision=skill?rng([s.seed,s.turn,p.history.length,p.melds.length,s.phase,'policy'].join('/')):null;
  if(s.phase==='react'){
    const pass=ls.find(x=>x.type==='pass'),before=shanten(h,m);
    if(skill&&decision()<lapse[skill-1]*.42)return pass;
    let best=null,bestDist=before;
    for(const a of ls){if(a.type==='pass')continue;const tile=s.lastDiscard.tile,after=h.slice();
      for(const t of without(a.tiles,tile))rip(after,t);
      const valueTile=t=>t>=31||t===(s.actor===s.dealer?27:28)||t===s.roundWind;
      const likelyYaku=(a.type!=='chi'&&valueTile(tile))||p.melds.some(q=>q.type!=='chi'&&valueTile(q.tiles[0]))||own.some((v,t)=>v>=3&&valueTile(t))||
        [...after,...a.tiles,...p.melds.flatMap(x=>x.tiles)].every(x=>!terminal(x));
      if(!likelyYaku)continue;
      const n=shanten(after,m+1);
      if(n<bestDist||(n===bestDist&&a.type==='kan'&&n<=before)){best=a;bestDist=n}
    }return best??pass;
  }
  const k=ls.find(a=>a.type==='kan');if(k&&(!skill||decision()>=lapse[skill-1]*.4))return k;
  const candidates=ls.filter(x=>x.type==='riichi');const opts=candidates.length?candidates:ls.filter(x=>x.type==='discard');
  const known=visible(s,s.actor),dora=new Set(s.indicators.map(nextDora));
  if(skill&&decision()<lapse[skill-1]){
    // Novices sometimes break a useful shape or leave an available riichi undeclared.
    const discards=ls.filter(a=>a.type==='discard');return discards[Math.floor(decision()*discards.length)];
  }
  if(skill>=7&&opts.length>1){
    const rows=opts.map(a=>{const hand=without(h,a.tile);return {a,hand,d:shanten(hand,m),v:discardWeight(s,p,a.tile,known,own,dora)}});
    const bestDistance=Math.min(...rows.map(r=>r.d));
    for(const q of rows){
      if(q.d===bestDistance){
        // Counts include our own hand, both rivers, exposed melds and visible dora.
        q.v+=improving(q.hand,m,q.d,known)*(.12+(skill-7)*.115);
      }
      if(s.players[1-s.actor].riichi){
        // Strong rivals may fold an unpromising hand instead of pushing into riichi.
        q.v-=danger(s,q.a.tile,known)*(bestDistance>=2?36+(skill-7)*18:bestDistance===1?12+(skill-7)*5:2+(skill-7));
      }
    }
    return rows.reduce((a,b)=>b.v>a.v?b:a).a;
  }
  let best=opts[0],max=-Infinity;
  for(const a of opts){const n=discardWeight(s,p,a.tile,known,own,dora);if(n>max){max=n;best=a}}
  return best;
}
export function cpuStep(s){const a=recommend(s);if(a)action(s,a);return s}
export function simulateRound(seed,options={}){
  const s=makeRound({...options,seed});for(let i=0;i<240&&s.phase!=='end';i++)cpuStep(s);
  if(s.phase!=='end')throw Error('round did not terminate: '+seed);return s;
}
const scenarios=[
  {title:'大三元',hand:[31,31,31,32,32,32,33,33,18,19,20,0,0],win:33},
  {title:'大四喜',hand:[27,27,27,28,28,28,29,29,29,30,30,13,13],win:30},
  {title:'国士无双',hand:[0,0,8,9,17,18,26,27,28,29,30,31,32],win:33}
];
export function makeDemoRound(index=0){
  const demo=scenarios[((index%3)+3)%3];const state=create({seed:'attract-'+index},demo);
  // CPU discards, then the player draws the winning tile. No possible call on 2p.
  const script=[{type:'discard',tile:10},{type:'tsumo'}];
  return {state,script,title:demo.title};
}
