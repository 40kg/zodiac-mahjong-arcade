import {makeRound,makeDemoRound,legal,action,recommend,waits,waitPreview,blockedRonReason,forcedRiichiMove} from './engine.mjs?v=9247a4792256';
import {tileSVG,tileName,tileBack} from './tiles.mjs?v=9247a4792256';
import {sfx,bgm,resultMusic,setAudio,getAudio} from './audio.mjs?v=9247a4792256';
import {RIVALS} from './zodiac.mjs?v=9247a4792256';
import {mountRivalMotion} from './rival-motion.mjs?v=9247a4792256';
import {installRoster} from './roster.mjs?v=9247a4792256';

const $=s=>document.querySelector(s), by=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0'),qaMode=new URLSearchParams(location.search).get('qa')==='1';
const storeKey='zodiac-arcade-session-v2'+(qaMode?':qa':''), letters='ABCDEFGHIJKLMN';
const soundIcon=on=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>'+(on?'<path d="M15.5 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>':'<path d="m16 9 6 6m0-6-6 6"/>')+'</svg>';
let cabinet={credits:0,stage:0,wins:0,roundNo:0},mode='demo',state=null,settled=false,demo=null,demoNo=0,demoStep=0;
let timer=0,sel=-1,riichiChoosing=false,choiceList=[],handList=[],lastPlain='',lastCall='',lastCredit=0,settleRevealUntil=0,portraitIndex=0;
const boardActor=mountRivalMotion(by('rival-actor'),{artId:'portrait'});
let rivalSignal={action:'idle',callKind:'',cue:0};
function signal(action,callKind='',tile=null){rivalSignal={action,callKind,tile,cue:rivalSignal.cue+1}}
function rivalMoved(who,cmd){
 const type=cmd.type;
 if(state.phase==='end'){signal(state.result.winner===1?'win':state.result.winner===0?'lose':'idle');return}
 if(who!==1)return;
 if(type==='chi'||type==='pon'||type==='kan')signal('call',type);
 else if(type==='riichi'||type==='discard')signal(type,'',cmd.tile);
}
let shownOpportunity='';
const rival=()=>RIVALS[mode==='demo'?portraitIndex:cabinet.stage]??RIVALS[0];
const textInto=(id,str)=>{const el=by(id);str=String(str??'');if(el.textContent!==str)el.textContent=str};
const markup=(id,html)=>{const el=by(id);if(el._markup!==html){el.innerHTML=html;el._markup=html}};
const announce=msg=>textInto('announce',msg);
function save(){try{sessionStorage.setItem(storeKey,JSON.stringify({cabinet,mode,state:mode==='play'?state:null,settled,lastCredit}))}catch{}}
function restore(){
 try{const r=JSON.parse(sessionStorage.getItem(storeKey)||'null');if(!r?.cabinet||r.cabinet.stage<0||r.cabinet.stage>=RIVALS.length||!Number.isFinite(r.cabinet.credits))return false;
  cabinet=r.cabinet;if(r.mode==='play'&&r.state?.players?.length===2){state=r.state;mode='play';settled=r.settled;lastCredit=r.lastCredit??0;return true}
 }catch{}return false;
}
function stop(){clearTimeout(timer);timer=0}
const tablePaused=()=>document.hidden||!!document.querySelector('dialog[open]');
function later(fn,ms){stop();if(!tablePaused())timer=setTimeout(()=>{timer=0;if(!tablePaused())fn()},ms)}
const RIICHI_DELAY=1100;
function reward(r){return r?.yakuman>0?50:r.han>=8?30:r.han>=6?15:r.han>=5?8:r.han===4?5:r.han===3?3:r.han===2?2:1}
function settle(){
 if(mode!=='play'||settled||state?.phase!=='end')return;
 settled=true;const r=state.result;lastCredit=r.winner===0?reward(r):0;
 if(r.winner===0){cabinet.wins++;cabinet.credits+=lastCredit}
 save();announce(r.winner===0?'你和牌了，获得 '+lastCredit+' 积分。':r.winner===1?'对手和牌。':'本局流局。');
}
function setSound(){const muted=getAudio().muted;markup('sound-btn',soundIcon(!muted)+'<span>'+(muted?'静音':'声音')+'</span>');by('sound-btn').setAttribute('aria-label',muted?'开启声音':'关闭声音');by('sound-btn').setAttribute('aria-pressed',String(!muted))}
function track(){
 const st=mode==='demo'?portraitIndex:cabinet.stage;
 markup('stage-track','<span class="stage-label">生肖关卡</span><strong>'+pad(st+1)+' <small>/ '+pad(RIVALS.length)+'</small></strong>');
}
function face(){
 const r=rival(), p=state.players[1],res=state.result;
 const mood=res&&res.winner!==null?(res.winner===1?'win':'lose'):p.riichi?'riichi':'idle';
 boardActor.show(r,{...rivalSignal,pose:mood});
 by('rival-side').style.setProperty('--accent',r.color);
 markup('rival-index','神将 <strong>'+pad(r.id)+'</strong>');
 textInto('rival-kana',r.title+'  /  '+r.slug.toUpperCase());textInto('rival-name',r.name);
 textInto('rival-rank','实力 '+pad(r.level));
 textInto('rival-style','实力 '+pad(r.level)+'  ·  '+r.style);
 const wins=mode==='demo'?0:Math.min(2,cabinet.wins);
 markup('wins','<span>本关战绩</span><i class="'+(wins>=1?'filled':'')+'"></i><i class="'+(wins>=2?'filled':'')+'"></i><span>'+wins+' / 2 胜</span>');
}
function demoStart(index=0){
 stop();mode='demo';demoNo=index;portraitIndex=index%RIVALS.length;demo=makeDemoRound(index);state=demo.state;demoStep=0;sel=-1;riichiChoosing=false;lastPlain='';lastCall='';settled=false;settleRevealUntil=0;signal('enter');render();schedule();
}
function schedule(){
 stop();if(tablePaused()||!state)return;
 if(mode==='demo'){
  const wait=demoStep===0?2600:demoStep===1?2000:3950;
  later(()=>{if(demoStep>=demo.script.length){demoStart(demoNo+1);return}
   const cmd=demo.script[demoStep++],who=state.actor;action(state,cmd);rivalMoved(who,cmd);if(cmd.type==='discard'){sfx('discard');lastPlain='对手出牌 · 摸进和牌张'}else{sfx('yakuman');lastPlain='和牌确认 · '+demo.title}render();schedule()},wait);
 }else if(state.phase==='end'&&settleRevealUntil>Date.now()){later(()=>{settleRevealUntil=0;render()},settleRevealUntil-Date.now()+8)}
 else if(state.phase!=='end'&&state.actor===1){later(()=>{const cmd=recommend(state);if(cmd)perform(cmd,1)},state.phase==='react'?520:780)}
 else if(forcedRiichiMove(state)){later(()=>{const cmd=forcedRiichiMove(state);if(cmd)perform(cmd)},RIICHI_DELAY)}
}
function newSeed(){return globalThis.crypto?.randomUUID?.()??(Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))}
function begin(seed){
 if(mode==='play'&&state.phase!=='end')return;
 if(cabinet.credits<1){announce('请先投币，每枚可得十积分。');by('coin-btn').focus();return}
 const old=state,playing=mode==='play';stop();
 const cleared=playing&&cabinet.wins>=2,all=cleared&&cabinet.stage===RIVALS.length-1;
 if(cleared){cabinet.stage=all?0:cabinet.stage+1;cabinet.wins=0;if(all)cabinet.roundNo=0}
 cabinet.roundNo++;cabinet.credits--;const round=cabinet.roundNo;
 const roundWind=[27,28,29,30][Math.floor((round-1)/2)%4];
 state=makeRound({seed:seed??newSeed(),mode:'cpu',dealer:(round-1)%2,difficulty:RIVALS[cabinet.stage].level,roundWind,roundNo:round,sticks:playing&&!all?old.sticks:0});
 mode='play';lastCredit=0;settled=false;settleRevealUntil=0;sel=-1;riichiChoosing=false;lastPlain='';lastCall='';
 signal('enter');sfx(cleared?'stage':'start');save();announce('第'+(cabinet.stage+1)+'关，'+rival().name+'。对局开始。');render();schedule();
}
function coin(){cabinet.credits+=10;sfx('coin');save();render();announce('已投币，当前 '+cabinet.credits+' 积分。')}
function perform(cmd,who=0){
 if(!state||mode!=='play'||state.phase==='end'||state.actor!==who||!cmd)return false;
 const offered=legal(state).find(x=>x.type===cmd.type&&(x.tile??-1)===(cmd.tile??-1)&&(x.index??-1)===(cmd.index??-1)&&(x.tiles??[]).join()===(cmd.tiles??[]).join());if(!offered)return false;
 stop();sel=-1;riichiChoosing=false;const p=who===0?'你':'对手',t=offered.type;
 const actNames={discard:'出牌',riichi:'立直',ron:'荣和',tsumo:'自摸',pon:'碰',chi:'吃',kan:'杠',pass:'跳过',bonus:'翻牌'};
 if(t==='discard'||t==='riichi')lastPlain=p+'打出 '+tileName(offered.tile);else if(t!=='pass')lastPlain=p+actNames[t];
 if(['riichi','pon','chi','kan','ron','tsumo'].includes(t))lastCall=actNames[t];else if(t!=='pass')lastCall='';
 action(state,offered);rivalMoved(who,offered);
 if(t==='bonus'){
  const v=state.bonus.revealed[offered.index];lastPlain='第 '+(offered.index+1)+' 张是 '+tileName(v);
  if(state.phase==='end')settleRevealUntil=Date.now()+850;
 }
 if(state.phase==='end')resultMusic(state.result);
 else if(t==='bonus')sfx('flip');else if(t==='riichi')sfx('riichi');else if(['chi','pon','kan'].includes(t))sfx('call');else if(t==='discard')sfx('discard');else if(t==='pass')sfx('draw');
 if(state.phase==='bonus'&&t!=='bonus'){sfx('stage');announce('听牌流局，进入十选三。')}
 settle();save();render();schedule();return true;
}
function renderRiver(id,p,seat){
 const s=state;let html=p.discards.map((v,i)=>'<span class="river-tile '+(s.lastDiscard?.seat===seat&&i===p.discards.length-1?'last':'')+'" title="'+tileName(v)+'">'+tileSVG(v)+'</span>').join('');
 if(!html)html='<span class="empty-tile"></span>'.repeat(5);
 const river=by(id),changed=river._markup!==html;markup(id,html);
 textInto(id+'-info',p.discards.length?'最近 '+tileName(p.discards.at(-1))+' · '+p.discards.length+' 张':'尚未出牌');
 if(changed){river.scrollTop=river.scrollHeight;river.scrollLeft=river.scrollWidth}
}
function renderBoard(){
 face();track();const s=state,enemy=s.players[1],mine=s.players[0];
 const open=s.phase==='end'&&s.result.winner===1;
 const enemyHand=open?handOrder(enemy):enemy.hand;
 if(open&&s.result.type==='ron'&&enemyHand.length===13-3*enemy.melds.length)enemyHand.push(s.result.tile);
 let html=enemyHand.map(v=>open?'<span class="showtile" title="'+tileName(v)+'">'+tileSVG(v)+'</span>':'<span class="back">'+tileBack()+'</span>').join('');
 for(const m of enemy.melds)html+=m.tiles.map((v,i)=>'<span class="showtile '+(!i?'op-meld':'')+'">'+(m.type==='ankan'&&(i===0||i===3)?tileBack():tileSVG(v))+'</span>').join('');
 markup('opponent-rack',html);by('opponent-rack').setAttribute('aria-label','对手手牌 '+enemy.hand.length+' 张'+(enemy.melds.length?'，另有 '+enemy.melds.length+' 组副露':''));
 textInto('enemy-sanction',enemy.riichi?'立直':(s.dealer===1?'庄家':'闲家'));
 renderRiver('enemy-river',enemy,1);renderRiver('player-river',mine,0);
 textInto('round-text',['東','南','西','北'][s.roundWind-27]+(s.roundNo%2?'一':'二')+'局');textInto('wall-text',s.wall.length+' 枚');
 markup('dora-tiles',s.indicators.map(v=>'<span class="dora-piece" title="'+tileName(v)+'">'+tileSVG(v)+'</span>').join(''));
 let kicker,title;
 if(mode==='demo'){kicker=s.phase==='end'?'役満成立  /  YAKUMAN':'役満演武  /  REPLAY';title=demo.title}
 else if(s.phase==='bonus'){kicker='LAST CHANCE';title='十选三'}
 else if(s.phase==='end'){kicker='ROUND END';title=s.result.text}
 else if(s.actor===0&&['react','discard'].includes(s.phase)&&legal(s).some(a=>a.type==='ron'||a.type==='tsumo')){kicker='和牌机会  /  WIN';title=legal(s).some(a=>a.type==='ron')?'可以荣和':'可以自摸'}
 else if(s.actor===0&&s.phase==='react'){kicker='应牌机会  /  CALL';const calls=[...new Set(legal(s).filter(a=>a.type!=='pass').map(a=>nameAction(a)))];title=calls.length?'可'+calls.join('・'):'跳过'}
 else if(s.actor===0&&s.phase==='discard'&&mine.riichi){kicker='立直  /  RIICHI';title=forcedRiichiMove(s)?'自动出牌':'请选择'}
 else if(lastCall){kicker='宣言  /  CALL';title=lastCall}
 else{kicker=s.actor===0?'PLAYER 01':'OPPONENT';title=s.actor===0?(s.phase==='react'?'应牌':'你的回合'):'对手回合'}
 textInto('call-kicker',kicker);if(by('call-title').textContent!==title){textInto('call-title',title);const c=by('callout');c.classList.remove('pulse');void c.offsetWidth;c.classList.add('pulse')}
}
function handOrder(p){
 const h=p.hand.slice().sort((a,b)=>a-b);
 if(p.drawn!==null&&h.includes(p.drawn)){h.splice(h.indexOf(p.drawn),1);h.push(p.drawn)}
 return h;
}
function renderHand(){
 const s=state,p=s.players[0],ours=mode==='play'&&s.actor===0&&s.phase==='discard',legalMoves=ours?legal(s):[];
 handList=handOrder(p);
 if(s.phase==='end'&&s.result.winner===0&&(s.result.type==='ron'||s.result.bonus)&&handList.length===13-3*p.melds.length)handList.push(s.result.tile);
 const offered=new Set(legalMoves.filter(a=>a.type===(riichiChoosing?'riichi':'discard')).map(a=>a.tile));
 let html=handList.map((v,i)=>{
  const draw=i===handList.length-1&&(p.drawn!==null||(s.phase==='end'&&s.result.winner===0));
  const enabled=ours&&!p.riichi&&offered.has(v),key=letters[i]??'';
  return '<button type="button" class="hand-tile'+(draw?' drawn':'')+(sel===i?' selected':'')+(riichiChoosing?(enabled?' eligible':' subdued'):'')+'" data-hand="'+i+'" aria-label="'+key+' '+tileName(v)+'" aria-pressed="'+(sel===i)+'" '+(enabled?'':'disabled')+' title="'+tileName(v)+' ['+key+']">'+tileSVG(v)+'<kbd>'+key+'</kbd></button>';
 }).join('');
 for(const m of p.melds)html+='<div class="meld-set" aria-label="副露">'+m.tiles.map((v,i)=>'<span class="meld-tile">'+(m.type==='ankan'&&(i===0||i===3)?tileBack():tileSVG(v))+'</span>').join('')+'</div>';
 const demoNote=s.phase==='end'?'自摸 · '+(s.result.yakuman>1?s.result.yakuman+'倍役满':'役满')+' · '+s.result.points+' 点':demoStep===1?'摸进 '+tileName(p.drawn)+'  ·  自摸机会':'役满牌谱回放';
 markup('hand',html);textInto('hand-notice',p.riichi?'已立直':riichiChoosing?'选择立直宣言牌':mode==='demo'?demoNote:s.phase==='bonus'?'听牌 · 最后机会':s.dealer===0?'东家  ·  庄':'南家  ·  闲');
}
const cmdBtn=(id,label,kind='',disabled=false)=>'<button type="button" data-ui="'+id+'" class="cmd '+kind+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const winType=t=>t==='tsumo'||t==='ron';
const skipType=t=>t==='pass'||t==='discard';
const shortScore=r=>!r?'—':r.yakuman>0?(r.yakuman===1?'役满':r.yakuman+'倍役满'):r.plain?'0番素和':r.han+'番';
function renderWaits(){
 const pane=by('waits-panel'),s=state;
 const rows=mode==='play'&&s.phase!=='end'?waitPreview(s,0):[];
 const badge=by('ready-badge');badge.hidden=pane.hidden=!rows.length;by('waits-idle').hidden=!!rows.length;
 if(!rows.length){textInto('waits-idle-text',mode==='demo'?'实战听牌后显示听口与番数':s.phase==='end'?'本局已结束':'听牌后逐张显示荣和、自摸番数');return}
 textInto('ready-badge','已听牌 · '+rows.length+' 种');
 const locked=rows.some(row=>row.furiten);
 textInto('waits-title',(locked?'振听':'听牌')+' · '+rows.length+' 种听口');
 textInto('waits-state',locked?'振听：不能荣和，仍可自摸':'分列荣和 / 自摸');
 pane.classList.toggle('furiten',locked);
 const html=rows.map(({tile,ron,tsumo,furiten})=>{
  const detail=(label,r,blocked)=>'<div class="wait-value'+(blocked?' blocked':'')+'"><dt>'+label+'</dt><dd title="'+(r?(r.yaku?.join('、')??'')+' · '+r.points+' 点':'')+(blocked?' · 振听，当前不能荣和':'')+'">'+shortScore(r)+(blocked?'<small>禁</small>':'')+'</dd></div>';
  return '<li class="wait-item" data-wait="'+tile+'"><div class="wait-face" aria-hidden="true">'+tileSVG(tile)+'</div><div class="wait-data"><b>'+tileName(tile)+'</b><dl>'+detail('荣和',ron,furiten)+detail('自摸',tsumo,false)+'</dl></div></li>';
 }).join('');
 markup('waits-list',html);
 markup('all-waits-list',html);textInto('all-waits-title','全部听口 · '+rows.length+' 种');
 textInto('all-waits-state',locked?'振听：当前只能自摸。':'每张牌分列荣和与自摸的预计番数。');
 const before=s.phase==='discard'&&s.actor===0&&s.players[0].drawn!==null?'按摸牌前的手牌估算；':'';
 textInto('waits-note',before+'按普通来牌估算，计明宝牌，不预加里宝牌、一发或海底等临场役。'+(rows.some(x=>x.ron?.plain||x.tsumo?.plain)?'素和为 0 番、100 点。':''));
}
function renderOpportunity(){
 const bar=by('action-rail'),s=state,cs=choiceList;
 if(mode!=='play'||s.actor!==0||!cs.length||riichiChoosing){bar.hidden=true;by('turn-idle').hidden=false;shownOpportunity='';return}
 const incoming=s.phase==='react',tile=incoming?(s.pendingKan?.tile??s.lastDiscard?.tile):s.players[0].drawn;
 const winning=cs.some(a=>winType(a.type)),ks=cs.filter(a=>a.type==='kan').length;
 const source=incoming?(s.pendingKan?'对手加杠':'对手打出'):'你摸到';
 const key=[s.seed,s.turn,s.phase,s.players.map(p=>p.history.length).join(','),tile,JSON.stringify(cs)].join('|');
 by('turn-idle').hidden=true;bar.hidden=false;bar.classList.toggle('can-win',winning);
 textInto('offer-kicker',winning?'和牌机会  /  WIN':incoming?'应牌机会  /  CALL':'杠牌机会  /  KAN');
 textInto('offer-title',tile!=null?source+' '+tileName(tile):'选择操作');markup('offer-face',tile!=null?tileSVG(tile):'');
 const order={ron:0,tsumo:0,chi:1,pon:2,kan:3,pass:4,discard:4};
 const sorted=cs.map((a,i)=>({a,i})).sort((x,y)=>order[x.a.type]-order[y.a.type]);
 const groups=new Set();
 for(const t of ['chi','kan'])if(cs.filter(a=>a.type===t).length>1)groups.add(t);
 bar.dataset.slots=String(new Set(cs.map(a=>a.type)).size);
 let nChi=0;
 let passButton='';
 const html=sorted.map(({a,i})=>{
  const t=a.type;
  if(groups.has(t)){
   if(cs.findIndex(x=>x.type===t)!==i)return '';
   const label=nameAction(a),count=cs.filter(x=>x.type===t).length;
   return '<button type="button" data-ui="choose-'+t+'" data-command="'+t+'" class="offer-btn call" aria-haspopup="dialog" aria-label="'+label+'，选择组合"><span><b>'+label+'</b></span><small>'+count+' 种组合 ›</small></button>';
  }
  const name=t==='kan'?(incoming?'明杠':a.tiles.length===1?'加杠':'暗杠'):nameAction(a);
  const hint=t==='chi'?a.tiles.map(v=>v%9+1).join('·')+' '+['萬','筒','索'][Math.floor(a.tiles[0]/9)]:t==='pon'||t==='kan'?tileName(a.tiles[0])+' ×'+(t==='kan'?'4':'3'):t==='ron'?'收对手来牌':t==='tsumo'?'以摸牌和牌':t==='discard'?'打出'+tileName(a.tile):winning&&s.players[0].riichi?'本局仅自摸':'不取来牌';
  const key=winType(t)?'Z':skipType(t)?'P':t==='chi'?String(2+nChi++):t==='pon'?'X':ks===1?'T':'';
  const aria=name+(a.tiles?'：'+a.tiles.map(tileName).join('、'):skipType(t)?'：'+hint:'');
  const button='<button type="button" data-ui="act-'+i+'" data-command="'+t+'" class="offer-btn '+(winType(t)?'win':skipType(t)?'pass':'call')+'" aria-label="'+aria+'"'+(key?' aria-keyshortcuts="'+key+'"':'')+'><span><b>'+name+'</b>'+(key?'<kbd>'+key+'</kbd>':'')+'</span><small>'+hint+'</small></button>';
  if(skipType(t)){passButton=button;return ''}return button;
 }).join('');
 markup('offer-options',html);markup('offer-pass',passButton);
 updateOfferOverflow();
 if(shownOpportunity!==key){
  shownOpportunity=key;by('offer-options').scrollLeft=0;bar.classList.remove('just-opened');void bar.offsetWidth;bar.classList.add('just-opened');
  let previous='';try{previous=sessionStorage.getItem(storeKey+':cue');sessionStorage.setItem(storeKey+':cue',key)}catch{}
  if(cs.some(a=>a.type!=='pass')&&previous!==key)sfx(winning?'win-ready':'opportunity');
  announce((tile!=null?source+tileName(tile)+'。':'')+'可以'+[...new Set(cs.map(a=>nameAction(a)))].join('、')+'。');
 }
}
function updateOfferOverflow(){
 const strip=by('offer-options'),btn=by('offer-pan');btn.hidden=by('action-rail').hidden||strip.scrollWidth<=strip.clientWidth+1;
 const atEnd=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2;btn.textContent=atEnd?'‹ 前面操作':'更多操作 ›';
 btn.setAttribute('aria-label',atEnd?'查看前面的操作':'查看更多操作');
}
function nameAction(a,count=1){
 const names={chi:'吃',pon:'碰',kan:'杠',ron:'荣和',tsumo:'自摸',pass:'跳过',discard:'跳过'};
 if(a.type==='chi'&&count>1)return '吃 '+a.tiles.map(n=>n%9+1).join('');
 if(a.type==='kan'&&count>1)return '杠 '+tileName(a.tiles[0]);return names[a.type]??a.type;
}
function reactionHint(s,moves){
 if(moves.some(a=>a.type==='ron'))return '可以荣和：点「荣和」或按 Z。';
 const reason=blockedRonReason(s);
 if(reason==='furiten')return '振听：不能荣和对手的牌，仍可自摸。';
 const calls=[...new Set(moves.filter(a=>a.type!=='pass').map(a=>nameAction(a)))];
 return calls.length?'可以'+calls.join('、')+'，也可以跳过。':'可以跳过。';
}
function controls(){
 const s=state;let title='',sub='',html='';choiceList=[];
 if(mode==='demo'){
  title=cabinet.credits?'积分已就绪':'请投币';sub=cabinet.credits?'按「开始对局」挑战十二神将。':'一枚币得 10 积分，每局消耗 1 分。';
  html=cmdBtn('start','开始对局','primary',!cabinet.credits);
 }else if(s.phase==='end'){
  const r=s.result,clear=cabinet.wins>=2,finished=clear&&cabinet.stage===RIVALS.length-1;
  title=finished?'十二关制霸':clear?'本关突破':r.winner===0?'和牌成功':r.winner===1?'对手和牌':'本局流局';
  sub=cabinet.credits?(finished?'从子鼠开始新一轮挑战。':clear?'下一位：'+RIVALS[cabinet.stage+1].name+' · '+RIVALS[cabinet.stage+1].title:'本关 '+cabinet.wins+' / 2 胜，下一局消耗 1 分。'):'投币续局，当前关卡与胜场保留。';
  html=cmdBtn('start',finished?'再战十二关':clear?'进入下一关':'下一局','primary',!cabinet.credits);
 }else if(s.phase==='bonus'){
  title='最后机会 · 十选三';sub=s.bonus.picks.length?lastPlain+'，还可翻 '+s.bonus.remaining+' 张。':'选择一张暗牌；最多翻三张，和牌即停。';
 }else if(s.actor===1){
  title='对手思考中';sub=lastPlain||('第 '+(cabinet.stage+1)+' 关 · '+rival().title);
 }else if(s.phase==='discard'||s.phase==='react'){
  const ls=legal(s);title=s.phase==='react'?(s.pendingKan?'对手加杠 ':'对手打出 ')+tileName(s.pendingKan?.tile??s.lastDiscard.tile):riichiChoosing?'选择立直宣言牌':'轮到你出牌';
  sub=riichiChoosing?'亮起的牌可以打出并立直。':s.phase==='react'?reactionHint(s,ls):sel>=0?'已选 '+tileName(handList[sel])+'，再点一次或按出牌。':lastPlain||'点击手牌，或按下方对应字母出牌。';
  choiceList=ls.filter(a=>!['discard','riichi'].includes(a.type));
  if(s.players[0].riichi){
   if(forcedRiichiMove(s)){title='立直 · 自动出牌';sub=s.phase==='discard'?'摸到 '+tileName(s.players[0].drawn)+'，稍后自动打出。':'没有可选操作，继续摸牌。';choiceList=[]}
   else if(s.phase==='discard'&&choiceList.length){choiceList.push(ls.find(a=>a.type==='discard'));title='立直 · 请选择';sub='自动出牌已暂停，由你决定。'}
  }
  if(riichiChoosing)html=cmdBtn('riichi','取消立直');
  else{
   if(ls.some(a=>a.type==='riichi'))html+=cmdBtn('riichi','立直','primary');
  }
  if(sel>=0&&s.phase==='discard')html+=cmdBtn('throw',riichiChoosing?'确认立直':'出牌','gold');
 }
 textInto('status-title',title);textInto('status-sub',sub);markup('actions',html);renderOpportunity();
}
function overlay(){
 const s=state,field=$('.play-field');let panel=by('play-overlay');
 const showBonus=mode==='play'&&(s.phase==='bonus'||s.bonus&&settleRevealUntil>Date.now()),showResult=mode==='play'&&s.phase==='end'&&!showBonus;
 if(!showBonus&&!showResult){panel?.remove();return}
 if(!panel){panel=document.createElement('section');panel.id='play-overlay';panel.setAttribute('aria-label','本局信息');field.append(panel)}
 let html='',cls='board-overlay ';
 if(showBonus){
  cls+='bonus-panel';const w=waits(s.players[0].hand,s.players[0].melds);
  html='<div class="overlay-eyebrow">LAST CHANCE  /  最后机会</div><div class="overlay-heading"><h2>十选三</h2><b>剩余 '+s.bonus.remaining+' 次</b></div><div class="bonus-grid">'+s.bonus.revealed.map((v,i)=>'<button type="button" class="chance-card '+(v===-1?'':'revealed')+'" data-bonus="'+i+'" aria-label="'+(v===-1?'翻开第 '+(i+1)+' 张':'第 '+(i+1)+' 张 '+tileName(v))+'" '+(v===-1&&s.phase==='bonus'?'':'disabled')+'><span class="bonus-tile">'+(v===-1?tileBack():tileSVG(v))+'</span><kbd>'+letters[i]+'</kbd></button>').join('')+'</div><div class="wait-list">听牌：'+w.map(tileName).join(' · ')+'</div>';
 }else{
  cls+='result-panel';const r=s.result,win=r.winner===0,draw=r.type==='draw',clear=cabinet.wins>=2;
  const who=win?'玩家和牌':draw?'本局结束':'对手和牌',last=clear&&cabinet.stage===RIVALS.length-1;
  const resultName=last?'十二关制霸':clear?'本关突破':draw?'荒牌流局':r.bonus?'最后机会 · 自摸':r.text;
  const yaku=Array.isArray(r.yaku)?r.yaku:[],score=draw?'':r.plain?'素和 · 0番':r.yakuman>0?(r.yakuman>1?r.yakuman+'倍役满':'役满'):(r.han+'番 · '+r.fu+'符'+(r.limit?' · '+r.limit:''));
  const pointsText=draw?(r.tenpai?.[0]?'你已听牌':'你未听牌')+'  /  '+(r.tenpai?.[1]?'对手听牌':'对手未听牌'):score+(r.plain?' · 底分 ':'  /  ')+r.points+' 点';
  const progress=(r.plain&&win?'素和计一胜。 ':'')+(last?'十二神将全数击破。':clear?'已取得两胜，可以挑战下一位神将。':'本关胜场  '+cabinet.wins+' / 2');
  html='<div class="overlay-eyebrow">ROUND RESULT  /  '+who+'</div><div class="overlay-heading"><h2>'+resultName+'</h2><b>'+(win?'+'+lastCredit+' 积分':draw?'DRAW':'CPU WIN')+'</b></div><div class="result-line">'+pointsText+'</div><div class="result-yaku">'+yaku.map(t=>'<span>'+t+'</span>').join('')+'</div><div class="result-progress">'+progress+'</div>';
 }
 panel.className=cls;if(panel._html!==html){panel.innerHTML=html;panel._html=html}
}
function render(){
 if(!state)return;const s=state;
 textInto('mode-text',mode==='demo'?'自动演示':s.phase==='end'?'本局结算':s.phase==='bonus'?'最后机会':'闯关对局');textInto('mode-en',mode==='demo'?'ATTRACT MODE':s.phase==='end'?'RESULT':s.phase==='bonus'?'LAST CHANCE':'STORY MODE');
 by('mode-led').classList.toggle('live',mode==='play');textInto('credits',pad(cabinet.credits));
 renderBoard();renderHand();controls();renderWaits();overlay();setSound();
 bgm(mode==='demo'?'attract':s.phase==='end'?'off':s.phase==='bonus'?'chance':'play');
}
function pickTile(i,direct=false){
 if(mode!=='play'||state.actor!==0||state.phase!=='discard'||state.players[0].riichi||i<0||i>=handList.length)return;
 const t=handList[i],cmd=legal(state).find(a=>a.tile===t&&a.type===(riichiChoosing?'riichi':'discard'));if(!cmd)return;
 if(direct||sel===i){perform(cmd);return}
 sel=i;sfx('select');renderHand();controls();
}
function chooseRiichi(){if(mode!=='play'||state.actor!==0||!legal(state).some(a=>a.type==='riichi'))return;riichiChoosing=!riichiChoosing;sel=-1;sfx('select');renderHand();controls()}
function flip(i){if(mode==='play'&&state.phase==='bonus')perform(legal(state).find(a=>a.index===i))}
function openMeldChoices(type){
 const box=by('meld-dialog'),incoming=state.pendingKan?.tile??state.lastDiscard?.tile;
 const rows=choiceList.flatMap((a,i)=>{
  if(a.type!==type)return [];
  const label=type==='chi'?'吃':a.tiles.length===1?'加杠':'暗杠';
  const tiles=a.tiles.length===1?Array(4).fill(a.tiles[0]):a.tiles;
  const faces=tiles.map(v=>'<i class="'+(type==='chi'&&v===incoming?'incoming':'')+'">'+tileSVG(v)+'</i>').join('');
  return ['<button type="button" class="meld-choice" data-choice="'+i+'"><b>'+label+'</b><span class="choice-faces" aria-hidden="true">'+faces+'</span><span>'+a.tiles.map(tileName).join('、')+'</span></button>'];
 });
 if(!rows.length||box.open)return;
 textInto('meld-title',type==='chi'?'选择吃牌组合':'选择杠牌组合');markup('meld-options',rows.join(''));
 box.showModal();pauseForDialog();
}
function actUi(key){if(key==='start')begin();else if(key==='riichi')chooseRiichi();else if(key==='throw')pickTile(sel,true);else if(key.startsWith('choose-'))openMeldChoices(key.slice(7));else if(key.startsWith('act-'))perform(choiceList[Number(key.slice(4))])}
by('coin-btn').onclick=coin;by('actions').onclick=e=>{const b=e.target.closest('[data-ui]');if(b&&!b.disabled)actUi(b.dataset.ui)};
by('offer-choices').onclick=e=>{const b=e.target.closest('[data-ui]');if(b&&!b.disabled)actUi(b.dataset.ui)};
by('offer-pan').onclick=()=>{const strip=by('offer-options');strip.scrollLeft=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2?0:strip.scrollLeft+strip.clientWidth*.8};
by('offer-options').addEventListener('scroll',updateOfferOverflow,{passive:true});
if(globalThis.ResizeObserver){
 new ResizeObserver(updateOfferOverflow).observe(by('offer-options'));
 const rivers=new ResizeObserver(entries=>{for(const {target} of entries){target.scrollLeft=target.scrollWidth;target.scrollTop=target.scrollHeight}});
 rivers.observe(by('enemy-river'));rivers.observe(by('player-river'));
}
by('hand').onclick=e=>{const b=e.target.closest('[data-hand]');const touch=e.pointerType?e.pointerType==='touch'||e.pointerType==='pen':matchMedia('(any-pointer:coarse)').matches;if(b&&!b.disabled)pickTile(+b.dataset.hand,!touch)};
$('.play-field').addEventListener('click',e=>{const b=e.target.closest('[data-bonus]');if(b&&!b.disabled)flip(+b.dataset.bonus)});
by('sound-btn').onclick=()=>{const a=getAudio();setAudio({muted:!a.muted});if(a.muted)sfx('click');setSound()};
function pauseForDialog(){stop();boardActor.setSuspended(true)}
function resumeFromDialog(){boardActor.setSuspended(!!document.querySelector('dialog[open]'));render();schedule()}
function helpOpen(){if(!by('help').open){by('help').showModal();pauseForDialog();sfx('click')}}
by('help-btn').onclick=helpOpen;by('help').onclick=e=>{if(e.target.closest('[data-close]')||e.target===by('help'))by('help').close()};
by('all-waits-btn').onclick=()=>{const dialog=by('waits-dialog');if(!dialog.open){dialog.showModal();pauseForDialog()}};
by('waits-dialog').onclick=e=>{if(e.target===by('close-waits')||e.target===by('waits-dialog'))by('waits-dialog').close()};
by('meld-dialog').onclick=e=>{
 const box=by('meld-dialog'),b=e.target.closest('[data-choice]');
 if(b){const cmd=choiceList[Number(b.dataset.choice)];box.close();perform(cmd)}
 else if(e.target===box||e.target.closest('[data-close]'))box.close();
};
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.repeat)return;
 const k=e.key.toUpperCase();let handled=true;
 if(k==='5')coin();else if(k==='1'){if(mode==='demo'||state.phase==='end')begin()}
 else if(k==='?'||k==='F1')helpOpen();
 else if(mode!=='play'||state.actor!==0)handled=false;
 else if(state.phase==='bonus'&&k.length===1&&letters.includes(k))flip(letters.indexOf(k));
 else if(k.length===1&&letters.includes(k)&&state.phase==='discard')pickTile(letters.indexOf(k),true);
 else if(k==='R')chooseRiichi();else if(k==='ESCAPE'&&riichiChoosing)chooseRiichi();
 else if(k==='Z')perform(legal(state).find(a=>a.type==='tsumo'||a.type==='ron'));
 else if(k==='P')perform(choiceList.find(a=>skipType(a.type)));
 else if(k==='X')perform(choiceList.find(a=>a.type==='pon'));
 else if(k==='T'){const ks=choiceList.filter(a=>a.type==='kan');if(ks.length===1)perform(ks[0]);else if(ks.length>1)openMeldChoices('kan')}
 else if(/^[234]$/.test(k))perform(choiceList.filter(a=>a.type==='chi')[Number(k)-2]);
 else if(['ARROWLEFT','ARROWRIGHT'].includes(k)&&state.phase==='discard'&&!state.players[0].riichi){
  const step=k==='ARROWRIGHT'?1:-1,n=handList.length,from=sel<0?(step>0?-1:0):sel,offered=legal(state).filter(a=>a.type===(riichiChoosing?'riichi':'discard'));
  for(let j=1;j<=n;j++){const i=(from+n+step*j)%n;if(offered.some(x=>x.tile===handList[i])){sel=i;sfx('select');renderHand();controls();by('hand').querySelector('[data-hand="'+i+'"]')?.focus({preventScroll:true});break}}
 }else if(k==='ENTER'&&state.phase==='discard'&&sel>=0&&(!e.target.closest?.('button')||e.target.closest?.('[data-hand]')))pickTile(sel,true);
 else handled=false;if(handled)e.preventDefault();
});
const previewRival=installRoster(()=>cabinet.stage+1);
by('roster-btn').addEventListener('click',()=>{if(document.querySelector('dialog[open]'))pauseForDialog()});
document.addEventListener('close',e=>{if(e.target.tagName==='DIALOG')resumeFromDialog()},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else{render();schedule()}});
if(restore()){render();schedule()}else demoStart();
const preview=new URLSearchParams(location.search);
if(RIVALS.some(r=>r.slug===preview.get('rival'))){previewRival(preview.get('rival'),preview.get('move'));pauseForDialog()}
if(qaMode){
 const clone=v=>JSON.parse(JSON.stringify(v));
 globalThis.__cabinetQA={snapshot:()=>clone({mode,...cabinet,stageNumber:cabinet.stage+1,settled,state,legal:legal(state)}),start:seed=>{begin(seed);return state?.seed},act:cmd=>perform(cmd,state.actor),
  loadRound:(s,opts={})=>{stop();mode='play';state=clone(s);cabinet={...cabinet,...opts};cabinet.stage=Math.max(0,Math.min(RIVALS.length-1,Number(cabinet.stage)||0));sel=-1;riichiChoosing=false;settled=false;settleRevealUntil=0;lastCredit=0;lastPlain='';lastCall='';signal('idle');settle();save();render();schedule()},
  reset:()=>{stop();try{sessionStorage.removeItem(storeKey)}catch{}cabinet={credits:0,stage:0,wins:0,roundNo:0};demoStart(0)}
 };
}
