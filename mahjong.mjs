// Tile types: 1-9 man, pin, sou, then east/south/west/north/white/green/red.
export const ORPHANS = [0,8,9,17,18,26,27,28,29,30,31,32,33];
export const counts = tiles => {const c = Array(34).fill(0); for(const t of tiles)c[t]++;return c};
export const terminal = t => t>=27 || t%9===0 || t%9===8;
// Cache nondominated (complete groups, incomplete groups, pair used) partitions
// per suit. Permits practical automated play without looking at the live wall.
const suitCache=[new Map(),new Map()];
function suitParts(c,honors){
  let key=0;for(const n of c)key=key*5+n;const map=suitCache[+honors];if(map.has(key))return map.get(key);
  let i=0;while(i<c.length&&!c[i])i++;
  if(i===c.length)return [[0,0,0]];
  const a=[];function walk(ids,m,t,p){for(const j of ids)c[j]--;for(const [mm,tt,pp] of suitParts(c,honors))if(pp+p<=1&&mm+m<=4)a.push([mm+m,Math.min(4,tt+t),pp+p]);for(const j of ids)c[j]++}
  walk([i],0,0,0);if(c[i]>=3)walk([i,i,i],1,0,0);
  if(c[i]>=2){walk([i,i],0,1,0);walk([i,i],0,0,1)}
  if(!honors){if(c[i+1])walk([i,i+1],0,1,0);if(c[i+2])walk([i,i+2],0,1,0);if(c[i+1]&&c[i+2])walk([i,i+1,i+2],1,0,0)}
  const r=[];const uniq=new Set();for(const v of a){const k=v.join('');if(uniq.has(k))continue;uniq.add(k);if(!a.some(w=>v[2]===w[2]&&w[0]>=v[0]&&w[1]>=v[1]&&(v[0]<w[0]||v[1]<w[1])))r.push(v)}
  map.set(key,r);return r;
}
export function shanten(hand,m=0){
  const c=counts(hand);let best=8;
  if(!m)best=Math.min(6-c.filter(x=>x>=2).length+Math.max(0,7-c.filter(Boolean).length),13-ORPHANS.filter(t=>c[t]).length-(ORPHANS.some(t=>c[t]>1)?1:0));
  const groups=[suitParts(c.slice(0,9),false),suitParts(c.slice(9,18),false),suitParts(c.slice(18,27),false),suitParts(c.slice(27),true)];
  function join(i,mm,tt,pp){if(pp>1||mm>4)return;if(i===4){best=Math.min(best,8-2*mm-Math.min(tt,4-mm)-pp);return}for(const v of groups[i])join(i+1,mm+v[0],tt+v[1],pp+v[2])}
  join(0,m,0,0);return best;
}
const cache=new Map();
function decomps(c,n,parts,out,firstOnly=false) {
  let i=0;while(i<34&&!c[i])i++;
  if(i===34){if(!n)out.push(parts.slice());return}
  if(!n)return;
  if(c[i]>=3){c[i]-=3;parts.push({kind:'trip',t:i});decomps(c,n-1,parts,out,firstOnly);parts.pop();c[i]+=3;if(firstOnly&&out.length)return}
  if(i<27&&i%9<7&&c[i+1]&&c[i+2]){c[i]--;c[i+1]--;c[i+2]--;parts.push({kind:'seq',t:i});decomps(c,n-1,parts,out,firstOnly);parts.pop();c[i]++;c[i+1]++;c[i+2]++}
}
function seven(c){return c.filter(x=>x===2).length===7}
function orphans(c){return ORPHANS.every(t=>c[t])&&ORPHANS.some(t=>c[t]===2)}
function complete(c,m) {
  if(!m&&(seven(c)||orphans(c)))return true;
  let residue=0;
  for(const [a,b] of [[0,9],[9,18],[18,27],[27,34]]){let n=0;for(let i=a;i<b;i++)n+=c[i];if(n%3===1)return false;if(n%3===2)residue++}
  if(residue!==1)return false;
  for(let i=0;i<34;i++)if(c[i]>=2){c[i]-=2;const r=[];decomps(c,4-m,[],r,true);c[i]+=2;if(r.length)return true}return false;
}
export function waits(hand,melds=[]) {
  const c=counts(hand),m=typeof melds==='number'?melds:melds.length;
  if(hand.length!==13-3*m)return [];
  const filter=a=>!Array.isArray(melds)||!melds.length?a:a.filter(t=>c[t]+melds.reduce((n,x)=>n+x.tiles.filter(y=>y===t).length,0)<4);
  const k=m+':'+c.join(''); if(cache.has(k))return filter(cache.get(k));
  const result=[];for(let t=0;t<34;t++)if(c[t]<4){c[t]++;if(complete(c,m))result.push(t);c[t]--}
  if(cache.size>16000)cache.clear();cache.set(k,result);return filter(result);
}
export function nextDora(t){return t<27?(Math.floor(t/9)*9+(t%9+1)%9):t<31?27+(t-27+1)%4:31+(t-31+1)%3}
function finish(y,fu,yak,ctx,all) {
  let han=y.reduce((a,v)=>a+v[1],0);
  // Cabinet rule, not a riichi yaku: formed hands without a scoring pattern
  // receive a flat minimum, even when they contain one or more dora.
  if(!yak&&!han)return {plain:true,han:0,fu:0,points:100,yakuman:0,limit:'',yaku:['素和'],details:[{name:'素和',han:0}]};
  if(!yak){
    const d=(ctx.indicators||[]).map(nextDora),u=ctx.riichi?(ctx.ura||[]).map(nextDora):[];
    const n=d.reduce((a,t)=>a+all.filter(x=>x===t).length,0),ur=u.reduce((a,t)=>a+all.filter(x=>x===t).length,0);
    if(n)y.push(['宝牌',n]);if(ur)y.push(['里宝牌',ur]);han+=n+ur;
  }
  const base=yak?8000*yak:han>=13?8000:han>=11?6000:han>=8?4000:han>=6?3000:Math.min(2000,fu*Math.pow(2,han+2));
  const points=Math.ceil(base*(ctx.dealer?6:4)/100)*100;
  const limit=yak?(yak===1?'役满':yak+'倍役满'):han>=13?'累计役满':han>=11?'三倍满':han>=8?'倍满':han>=6?'跳满':base===2000?'满贯':'';
  return {plain:false,han:yak?13*yak:han,fu:yak?0:fu,points,yakuman:yak,limit,yaku:y.map(([name])=>name),details:y.map(([name,han])=>({name,han}))};
}
// hand includes the winning tile. ctx.tsumo indicates how the tile was acquired.
export function scoreHand(hand,melds=[],win=hand[hand.length-1],ctx={}) {
  if(hand.length!==14-3*melds.length||!hand.includes(win))return null;
  const c=counts(hand),all=[...hand,...melds.flatMap(m=>m.tiles)],allC=counts(all);
  if(allC.some(n=>n>4)||!complete(c,melds.length))return null;
  const closed=melds.every(m=>m.type==='ankan'), whites=all.every(t=>t>=27),ends=all.every(t=>t<27&&terminal(t)),green=all.every(t=>[19,20,21,23,25,32].includes(t));
  const suits=new Set(all.filter(t=>t<27).map(t=>t/9|0)),noHon=all.every(t=>t<27), basicYak=[];
  if(whites)basicYak.push(['字一色',13]);if(ends)basicYak.push(['清老头',13]);if(green)basicYak.push(['绿一色',13]);
  if(!melds.length&&suits.size===1&&noHon){const a=[...suits][0]*9;if(c[a]>=3&&c[a+8]>=3&&c.slice(a+1,a+8).every(n=>n>=1))basicYak.push(['九莲宝灯',13])}
  let best=null;function consider(v){if(v&&(!best||v.points>best.points||v.points===best.points&&(v.han>best.han||v.han===best.han&&v.fu>best.fu)))best=v}
  function common(){
    const y=[];if(closed&&ctx.riichi)y.push(['立直',1]);if(closed&&ctx.riichi&&ctx.ippatsu)y.push(['一发',1]);
    if(closed&&ctx.tsumo)y.push(['门前清自摸和',1]);if(ctx.rinshan&&ctx.tsumo)y.push(['岭上开花',1]);
    if(ctx.chankan&&!ctx.tsumo)y.push(['抢杠',1]);if(ctx.last&&!ctx.rinshan)y.push([ctx.tsumo?'海底摸月':'河底捞鱼',1]);
    if(all.every(t=>!terminal(t)))y.push(['断幺九',1]);
    if(suits.size===1)y.push(noHon?['清一色',closed?6:5]:['混一色',closed?3:2]);
    if(all.every(terminal))y.push(['混老头',2]);
    return y;
  }
  if(!melds.length&&orphans(c))return finish([['国士无双',13]],0,1,ctx,all);
  if(!melds.length&&seven(c)){const y=basicYak.slice();consider(y.length?finish(y,0,y.length,ctx,all):finish([...common(),['七对子',2]],25,0,ctx,all))}
  for(let p=0;p<34;p++)if(c[p]>=2){
    c[p]-=2;const sets=[];decomps(c,4-melds.length,[],sets);c[p]+=2;
    for(const parts of sets){
      const fixed=melds.map(m=>({kind:m.type==='chi'?'seq':'trip',t:Math.min(...m.tiles),open:m.type!=='ankan',kan:m.tiles.length===4})), groups=[...parts,...fixed];
      const award=[];if(p===win)award.push(-1);
      for(let j=0;j<parts.length;j++){const g=parts[j];if(g.kind==='seq'?win>=g.t&&win<=g.t+2:g.t===win)award.push(j)}
      for(const which of award){
        const seq=groups.filter(g=>g.kind==='seq').map(g=>g.t),trips=groups.filter(g=>g.kind==='trip').map(g=>g.t);
        const hiddenTrips=groups.filter((g,j)=>g.kind==='trip'&&!g.open&&(ctx.tsumo||which!==j)).length,kans=groups.filter(g=>g.kan).length;
        const yak=basicYak.slice(),drag=trips.filter(t=>t>=31).length,wind=trips.filter(t=>t>=27&&t<=30).length;
        if(drag===3)yak.push(['大三元',13]);if(wind===4)yak.push(['大四喜',13]);else if(wind===3&&p>=27&&p<=30)yak.push(['小四喜',13]);
        if(hiddenTrips===4)yak.push(['四暗刻',13]);if(kans===4)yak.push(['四杠子',13]);
        if(yak.length){consider(finish(yak,0,yak.length,ctx,all));continue}
        const y=common(),seat=ctx.seatWind??27,round=ctx.roundWind??27;
        for(const [t,n] of [[31,'役牌·白'],[32,'役牌·发'],[33,'役牌·中'],[seat,'自风牌'],[round,'场风牌']])if(trips.includes(t))y.push([n,1]);
        if(drag===2&&p>=31)y.push(['小三元',2]);if(!seq.length)y.push(['对对和',2]);if(hiddenTrips===3)y.push(['三暗刻',2]);if(kans===3)y.push(['三杠子',2]);
        const g=which===-1?null:groups[which];
        const waitFu=!g||g.kind==='seq'&&(win===g.t+1||g.t%9===0&&win===g.t+2||g.t%9===6&&win===g.t)?2:0;
        const pairFu=(p>=31?2:0)+(seat===p?2:0)+(round===p?2:0);
        const pinfu=closed&&seq.length===4&&!pairFu&&!waitFu;
        if(pinfu)y.push(['平和',1]);
        let id=0;if(closed){for(const t of new Set(seq))id+=Math.floor(seq.filter(x=>x===t).length/2);if(id)y.push([id===2?'二杯口':'一杯口',id===2?3:1])}
        for(let r=0;r<7;r++)if([r,r+9,r+18].every(t=>seq.includes(t))){y.push(['三色同顺',closed?2:1]);break}
        for(let r=0;r<9;r++)if([r,r+9,r+18].every(t=>trips.includes(t))){y.push(['三色同刻',2]);break}
        for(let s=0;s<27;s+=9)if([s,s+3,s+6].every(t=>seq.includes(t))){y.push(['一气通贯',closed?2:1]);break}
        if(seq.length&&terminal(p)&&groups.every(g=>g.kind==='trip'?terminal(g.t):g.t%9===0||g.t%9===6))y.push(noHon?['纯全带幺九',closed?3:2]:['混全带幺九',closed?2:1]);
        let fu=20+pairFu+waitFu+(closed&&!ctx.tsumo?10:0)+(ctx.tsumo&&!pinfu?2:0);
        groups.forEach((g,j)=>{if(g.kind==='trip')fu+=2*(terminal(g.t)?2:1)*(g.kan?4:1)*(g.open||(!ctx.tsumo&&j===which)?1:2)});
        if(fu===20&&!ctx.tsumo)fu=30;fu=Math.ceil(fu/10)*10;consider(finish(y,fu,0,ctx,all));
      }
    }
  }
  return best;
}
