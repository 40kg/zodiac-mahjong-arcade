import {portraitPath} from './zodiac.mjs?v=9247a4792256';
import {applyMotionProfile,resolveMotion} from './motion-profiles.mjs?v=9247a4792256';
import {createPortraitRig} from './portrait-rig.mjs?v=9247a4792256';

// The cabinet and the roster each own a stage. A render may run many times
// during a single move; only a new cue should replay a gesture.
export function mountRivalMotion(host,{artId}={}){
 const stage=document.createElement('div');stage.className='zm-stage';
 const art=createPortraitRig({centered:!!artId});if(artId)art.element.id=artId;
 stage.append(art.element);host.append(stage);
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let retired=false,suspended=false,lastCue=null,lastSlug='',lastPose='',lastAction='',lastKind='',currentArt='';
 function syncActivity(){
  const paused=document.hidden||suspended;
  stage.dataset.paused=String(paused);
  art.setActivity(!paused,reduced.matches);
 }
 reduced.addEventListener('change',syncActivity);document.addEventListener('visibilitychange',syncActivity);
 syncActivity();
 function paint(r,pose){
  const key=r.slug+':'+pose;
  if(currentArt===key)return;
  currentArt=key;stage.dataset.pose=pose;
  art.setArt(r,pose,portraitPath(r,pose));
 }
 function show(r,{pose='idle',action='idle',cue=0,callKind='',tile=null,pace=1,onEnd}={}){
  if(retired||!r)return;
  if(lastSlug===r.slug&&lastPose===pose&&lastCue===cue&&lastAction===action&&lastKind===callKind)return;
  const change=lastSlug!==r.slug,move=resolveMotion(r.slug,action,callKind);
  move.duration/=pace;move.pace=pace;
  lastSlug=r.slug;lastPose=pose;lastCue=cue;lastAction=action;lastKind=callKind;
  if(change)applyMotionProfile(stage,r.slug);
  paint(r,move.action==='call'?move.pose:pose);
  if(stage.dataset.motion===move.action&&move.action!=='idle'){
   stage.removeAttribute('data-motion');void stage.offsetWidth;
  }
  stage.dataset.callKind=move.callKind;stage.dataset.motion=move.action;stage.style.setProperty('--zm-dur',move.duration+'ms');
  art.play(move,tile,()=>{stage.dataset.motion='idle';stage.dataset.callKind='';paint(r,pose);onEnd?.()});
 }
 function setSuspended(on){if(!retired){suspended=!!on;syncActivity()}}
 function destroy(){
  if(retired)return;retired=true;
  reduced.removeEventListener('change',syncActivity);document.removeEventListener('visibilitychange',syncActivity);
  art.destroy();stage.remove();
 }
 return {show,setSuspended,setBones:art.setBones,destroy};
}
