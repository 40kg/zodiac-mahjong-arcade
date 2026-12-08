// All angles are local to a joint, clockwise on the screen. Choreography is
// authored with the screen-right hand leading and reflected about the pelvis
// for a left-hand binding. Translation is in the 480 x 560 artist's space.
const unit=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);
const tau=2*Math.PI;

// Shape-preserving cubic Hermite interpolation. A pass-through key keeps its
// velocity; a reversal (a catch, release or settle) naturally comes to rest.
// Each track starts and ends at the bind pose with zero velocity.
function track(...keys){
  const k=[0,0,...keys,1,0],m=new Float64Array(k.length/2);
  for(let i=2;i<k.length-2;i+=2){
    const l=k[i]-k[i-2],r=k[i+2]-k[i];
    const a=(k[i+1]-k[i-1])/l,b=(k[i+3]-k[i+1])/r;
    if(a*b>0)m[i/2]=3*(l+r)/((l+2*r)/a+(2*l+r)/b);
  }
  return t=>{
    if(t<=0||t>=1)return 0;
    let i=0;while(k[i+2]<t)i+=2;
    const dt=k[i+2]-k[i],v=(t-k[i])/dt,w=1-v;
    return k[i+1]*w*w*(1+2*v)+k[i+3]*v*v*(3-2*v)+dt*v*w*(w*m[i/2]-v*m[i/2+1]);
  };
}

// x/y: centre of mass; body: chest twist; gaze: head counter-turn.
// upper/elbow/wrist: primary arm; guard: the other arm's countermovement.
// whip drives the ear/ornament tips and loose hem after a direction change.
const clips={
  enter:{
    x:track(.18,-4.8,.46,3.4,.72,-.6),y:track(.19,4.1,.47,-3.2,.72,1.1),
    body:track(.18,-3.5,.43,4.0,.72,-1.2),gaze:track(.24,2.8,.52,-3.0,.77,.8),
    upper:track(.18,5.2,.44,-12.5,.67,-6,.82,2.4),elbow:track(.23,-4,.51,14,.73,7,.86,-2.0),
    wrist:track(.30,3,.56,-8.5,.78,3.0),guard:track(.22,2.8,.52,-6.4,.80,1.3),
    whip:track(.27,2.7,.56,-4.8,.79,2.2,.92,-.6),
  },
  discard:{
    x:track(.17,2.0,.47,-3.4,.69,-2.7,.87,.5),y:track(.18,-1.8,.52,3.8,.71,2.8),
    body:track(.16,-2.4,.44,3.5,.64,2.9,.86,-.7),gaze:track(.20,1.5,.51,-2.1,.77,-1),
    upper:track(.15,-5.0,.45,12.2,.57,11.4,.76,4.6,.88,-1.3),
    elbow:track(.21,6.8,.52,-16.7,.59,-16,.75,-8,.90,2),
    wrist:track(.27,-4.7,.49,-2.3,.56,9.0,.67,4.4,.82,-2.2),
    guard:track(.22,-1.8,.58,4.8,.84,-.6),whip:track(.26,-1.9,.63,3.9,.86,-1.5),
  },
  // Chii scoops inward, pon strikes and checks, kan gathers with both arms
  // before a heavier accent. They have distinct path shapes as well as timing.
  chi:{
    x:track(.22,2.1,.47,-4,.70,-1.7),y:track(.23,2.6,.55,-2.7,.77,.8),
    body:track(.19,-2.8,.49,3.4,.79,-.9),gaze:track(.22,1.7,.56,-2.3,.82,.8),
    upper:track(.21,-7.5,.47,11.4,.72,4.5,.84,-1.3),elbow:track(.27,7.8,.54,-13.8,.74,4.7,.88,-1.1),
    wrist:track(.32,-5.4,.59,9.8,.77,-5.2,.90,1.2),guard:track(.30,-4.0,.57,5.8,.83,-1),
    whip:track(.29,-2.2,.63,4.7,.85,-1.5),
  },
  pon:{
    x:track(.19,2.8,.39,-4.7,.57,-3.8,.82,.7),y:track(.19,-2.9,.40,5.0,.56,2.2,.73,3.0),
    body:track(.17,-3.4,.38,4.4,.52,3.6,.80,-1.1),gaze:track(.20,2.1,.44,-2.8,.67,-.9),
    upper:track(.18,-7,.38,14.1,.51,12.7,.68,5.4,.83,-2.4),
    elbow:track(.23,9.2,.43,-17.7,.54,-16.2,.72,-5.6,.87,2.3),
    wrist:track(.28,-7,.46,11.5,.55,7.7,.71,-4.1,.87,1.6),
    guard:track(.23,-3.9,.45,6.4,.65,4.1,.86,-1.2),whip:track(.29,-3.3,.50,6.1,.70,-2.8,.84,1.1),
  },
  kan:{
    x:track(.25,3.0,.49,-3.8,.67,-1.1),y:track(.24,4.0,.40,-3.1,.56,6.3,.74,1.2,.85,2.3),
    body:track(.25,-3.5,.48,4.8,.63,3.4,.81,-1.0),gaze:track(.28,2.7,.53,-3.8,.68,-2,.85,.8),
    upper:track(.23,-10.1,.37,-5.5,.48,15.0,.61,13.5,.77,5,.90,-1.6),
    elbow:track(.29,14.5,.43,7,.54,-19.2,.66,-15.0,.80,-5,.91,1.8),
    wrist:track(.34,-8.2,.47,-4.9,.58,12.2,.72,-4.2,.86,2),
    guard:track(.28,-10,.45,-3,.57,12.4,.70,8.4,.88,-2.1),whip:track(.33,-4,.59,6.5,.74,-3.3,.87,1.5),
  },
  riichi:{
    x:track(.18,1.4,.36,2.2,.53,-4.2,.72,-3.5,.89,.4),y:track(.22,-2.2,.45,-1.8,.60,4.5,.74,3.8),
    body:track(.20,-3,.35,-3.2,.54,4.1,.72,3.6,.89,-.5),gaze:track(.22,2.2,.39,2.4,.58,-3.0,.78,-2.1),
    upper:track(.19,-8.2,.36,-8.0,.51,14.0,.64,13.5,.78,9.0,.91,-1.2),
    elbow:track(.24,11.8,.40,11.5,.57,-18.0,.65,-17.7,.80,-8,.92,1.6),
    wrist:track(.30,-7.7,.48,-6.8,.62,13.2,.70,11.0,.83,-2.8),
    guard:track(.24,-4.3,.40,-4.1,.61,7.0,.81,4.6,.92,-.6),whip:track(.29,-2.8,.65,5.2,.83,-2.0),
  },
  win:{
    x:track(.16,1.6,.40,-3.3,.66,1.4,.83,-.7),y:track(.17,4.0,.40,-6.2,.58,-2.0,.73,-3.7,.88,.8),
    body:track(.16,-3.0,.36,4.2,.60,1.5,.73,2.8,.88,-.6),gaze:track(.22,2.1,.44,-3.6,.61,-1.1,.78,-2.0),
    upper:track(.16,6.5,.37,-14.5,.55,-10.2,.70,-12.0,.87,-3.3),
    elbow:track(.22,-7.8,.44,17.8,.61,10,.75,14.5,.90,3.0),
    wrist:track(.28,5.4,.49,-10.8,.60,4.1,.70,-6.1,.80,2.4,.90,-.8),
    guard:track(.22,4.7,.48,-10.3,.62,-5.5,.76,-7.3,.91,-2.0),whip:track(.26,3.1,.51,-6.1,.66,3.0,.80,-2.1,.92,.7),
  },
  lose:{
    x:track(.16,-1.5,.49,2.5,.76,1.8),y:track(.16,-2.3,.51,5.1,.76,3.7),
    body:track(.18,2.6,.50,-3.6,.77,-2.5),gaze:track(.21,-2.2,.54,3.7,.76,3.1),
    upper:track(.17,-5.2,.43,8.2,.64,6.8,.83,3.8),elbow:track(.23,7.7,.50,-10.7,.73,-8.4,.87,-3.4),
    wrist:track(.27,-6.8,.58,8.7,.77,7.2,.89,2.7),guard:track(.24,-3.8,.54,6.6,.80,4.2),
    whip:track(.29,-2.8,.62,4.8,.78,2.7,.91,-.8),
  },
};

// Each motif is a hand-keyed periodic phrase plus where it travels through
// the skeleton: head, ears, shoulders, hem and centre of mass. The second
// ear reads the phrase a little later. No wall clock or randomness is used.
//                          period offset  head  ears   arm  trim    y  timing bias
const motifs={
  rat:    [3.15,.03, 1.4, 3.5, 1.4, 1.3,-.8,-.08,track(.12,0,.20,1,.31,-.50,.43,.69,.54,0,.83,0)],
  rabbit: [3.52,.08,-.7, 5.2, 1.0, 1.6,-2.5,-.05,track(.11,0,.19,-.5,.30,1,.40,-.36,.51,.83,.66,0,.86,0)],
  goat:   [5.25,.14, 2.3,-2.1,-1.7, 1.7,1.4,.08,track(.17,0,.42,.98,.58,.78,.78,-.25,.92,0)],
  rooster:[3.55,.11, 2.2, 3.1,-1.0, 2.0,.9,-.07,track(.10,-.25,.23,1,.33,-.38,.46,.77,.55,-.17,.74,0)],
  monkey: [3.60,.19,-1.9,-2.5, 2.2,-1.5,-1.0,-.09,track(.12,.45,.28,-.70,.46,1,.61,-.39,.78,.17)],
  dog:    [4.15,.12,-1.5, 3.7, 1.9,-1.3,1.35,.02,track(.16,0,.31,1,.46,.76,.64,-.36,.78,0)],
  horse:  [4.07,.07,-2.0, 2.8,-1.5, 2.2,-1.8,-.03,track(.13,-.4,.25,.75,.38,-.5,.56,1,.70,-.26,.86,0)],
  snake:  [4.55,.22, 2.5,-1.9, 1.6,-2.8,-.55,.07,track(.17,.65,.32,1,.52,-.25,.72,-.98,.87,-.55)],
  ox:     [5.17,.15, 1.9,-2.4,-1.9,-1.5,2.2,.09,track(.16,-.18,.34,-.53,.52,1,.66,.59,.79,.72,.92,0)],
  pig:    [4.76,.17, 1.4, 2.1, 1.7, 2.0,1.7,.06,track(.18,.5,.37,1,.56,-.45,.72,.33,.89,-.12)],
  tiger:  [4.42,.06,-1.7,-3.6, 2.1,-1.9,1.8,-.09,track(.19,.32,.36,.70,.52,.95,.64,-1,.74,-.30,.87,-.13)],
  dragon: [5.90,.20,-2.1, 2.6,-1.6, 3.3,-2.0,.08,track(.21,-.40,.41,.35,.62,1,.78,.56,.92,-.18)],
};
const cycle=x=>x-Math.floor(x);
const later=(t,lag)=>unit((t-lag)/(1-lag));
function warped(t,bias,release){
  // Preserve the physical hand-off at exactly the release beat for all
  // characters, even if their wind-up and recoil have different weights.
  const start=release&&t>release?release:0,end=release&&t<=release?release:1;
  const p=(t-start)/(end-start);
  return start+(end-start)*(p+bias*4*p*(1-p));
}
function finite(n){return Number.isFinite(n)?n:0}
// Compress the last degrees gently when idle and an action lean in the
// same direction. This keeps shared skins intact without a clipped plateau.
function limit(value,knee,max){
  const a=Math.abs(value);
  return a<=knee?value:Math.sign(value)*(knee+(max-knee)*Math.tanh((a-knee)/(max-knee)));
}

export function sampleClip(slug,action='idle',callKind='',t=0,seconds=0,lead='R'){
  const s=Object.hasOwn(motifs,slug)?motifs[slug]:motifs.rat;
  const [period,offset,head,ear,arm,hem,lift,bias,phrase]=s;
  const phase=cycle(finite(seconds)/period+offset),b=Math.sin(tau*phase),drag=Math.sin(tau*(phase-.07));
  const p=phrase(phase),q=phrase(cycle(phase-.055)),r=phrase(cycle(phase-.11));
  let x=.68*drag, y=-1.14*b+lift*p,root=.31*drag,chest=.62*b+.38*arm*p;
  let neck=.40*drag-.22*head*p,skull=-.37*b+head*p;
  let earA=ear*p+.38*b,earB=-.76*ear*q-.46*drag,trim=hem*r+.68*drag;
  let upper=.62*b+arm*p,fore=-.64*drag-.76*arm*q,hand=.44*drag+.66*arm*r;
  let upperB=-.48*b-.54*arm*q,foreB=.48*drag+.44*arm*r,handB=-.31*drag;
  const name=action==='call'?(callKind==='kan'?'kan':callKind==='chi'?'chi':'pon'):action;
  const c=Object.hasOwn(clips,name)?clips[name]:null;
  if(c){
    const release=name==='discard' ? .56 : name==='riichi' ? .62 : 0;
    const a=warped(unit(finite(t)),bias,release),late=later(a,.065),tail=later(a,.115);
    const torso=c.body(a),look=c.gaze(a),force=c.guard(a),w=c.whip(a),wLate=c.whip(late);
    // A secondary accent unique to each rival. It resolves exactly back to
    // the same continuous idle pose whichever expression is displayed next.
    const flourish=phrase(a)*Math.sin(Math.PI*a);
    x+=c.x(a);y+=c.y(a)+.37*lift*flourish;
    root+=torso*.34;chest+=torso+.20*arm*flourish;neck+=c.gaze(late)*.39;
    skull+=look+.30*head*flourish;earA+=.71*w+.47*ear*flourish;earB-=.62*wLate+.28*ear*flourish;
    trim+=.91*c.whip(tail)+.55*(c.body(tail)-torso)+.43*hem*flourish;
    upper+=c.upper(a);fore+=c.elbow(a);hand+=c.wrist(a);
    upperB-=force;foreB+=.91*c.guard(late)+.23*arm*flourish;handB-=.59*c.guard(tail);
  }
  y=limit(y,6.0,8.0);skull=limit(skull,3.8,5.0);
  upper=limit(upper,14.5,17);upperB=limit(upperB,14.5,17);
  const left=lead==='L',k=left?-1:1;
  return {
    rootX:k*x,rootY:y,root:k*root,chest:k*chest,neck:k*neck,head:k*skull,trim:k*trim,
    earL:k*(left?earA:earB),earR:k*(left?earB:earA),
    upperL:k*(left?upper:upperB),foreL:k*(left?fore:foreB),handL:k*(left?hand:handB),
    upperR:k*(left?upperB:upper),foreR:k*(left?foreB:fore),handR:k*(left?handB:hand),
  };
}

// While attached, release is zero. After detaching it is the normalized
// elapsed flight time, reaching one on landing. The final hold fades in
// place; coordinates remain the renderer's responsibility.
export function tileCue(action,callKind,t){
  if(action!=='discard'&&action!=='riichi')return {visible:false,attached:false,release:0,alpha:0};
  const riichi=action==='riichi',pickup=riichi ? .14 : .075,unbind=riichi ? .62 : .56,
    land=riichi ? .88 : .86,done=riichi ? .995 : .985;
  const a=unit(finite(t)),attached=a>pickup&&a<unbind;
  const release=unit((a-unbind)/(land-unbind));
  const alpha=a<pickup?0:a<unbind?smooth(unit((a-pickup)/.07)):1-smooth(unit((a-land)/(done-land)));
  return {visible:alpha>0,attached,release,alpha};
}
