// Motion direction describes the character's weight transfer, not the direction
// in which they face. Each signature is visible with the same four portrait files.
const rows = [
  // slug     signature       rhythm    ink        pivot   lead   lift   twist  heel  lean   idle-ms  tempo
  ['rat',    '探风点步',       'dart',   '#efc491',  '49%',   1,   6,    2.6,   5,  -.55,   3150,    .84],
  ['rabbit', '双拍轻跃',       'hop',    '#ffc5cf',  '52%',   1,  11,   -2.0,   4,   .44,   3520,    .90],
  ['goat',   '敛袖颔首',       'bow',    '#e3d6a0',  '49%',  -1,   6,    2.2,   4,  -.37,   5250,   1.10],
  ['rooster','振翎啄势',       'peck',   '#ffc580',  '54%',   1,   8,    3.1,   7,   .48,   3550,    .88],
  ['monkey', '探身回挑',       'feint',  '#f8c080',  '48%',  -1,   8,   -3.0,   8,   .54,   3600,    .92],
  ['dog',    '沉肩护势',       'guard',  '#ddd2ac',  '47%',  -1,   4,   -1.8,   5,  -.34,   4150,   1.00],
  ['horse',  '踏蹄昂首',       'gallop', '#ffb49b',  '51%',   1,  10,   -2.6,   8,   .45,   4070,    .99],
  ['snake',  '游鳞回旋',       'sway',   '#93e8bf',  '48%',  -1,   5,   -3.1,   9,   .70,   4550,   1.10],
  ['ox',     '低角踏阵',       'stamp',  '#ecd59b',  '53%',   1,   5,    2.3,   6,  -.32,   5170,   1.13],
  ['pig',    '拱肩落定',       'roll',   '#efb9a7',  '51%',  -1,   6,   -2.2,   6,   .44,   4760,   1.08],
  ['tiger',  '伏身扑势',       'pounce', '#ffc665',  '48%',   1,  11,   -3.3,   9,   .45,   4420,    .98],
  ['dragon', '盘身升云',       'rise',   '#a9eed7',  '50%',  -1,  12,    2.8,   8,   .69,   5900,   1.13],
];

const frozen = Object.freeze;
const ACTIONS = frozen(['idle','call','riichi','win','lose','enter','discard']);
const POSES = frozen({idle:'idle',call:'riichi',riichi:'riichi',win:'win',lose:'lose',enter:'idle',discard:'idle'});
const TIMINGS = frozen({idle:0,call:620,riichi:1000,win:1180,lose:960,enter:715,discard:720});
const MELDS = frozen({
  chi:'chi',chii:'chi',chow:'chi','吃':'chi',
  pon:'pon',peng:'pon',pong:'pon','碰':'pon',
  kan:'kan',kang:'kan',kong:'kan',ankan:'kan',kakan:'kan',daiminkan:'kan',minkan:'kan',
  '杠':'kan','槓':'kan','暗杠':'kan','加杠':'kan','明杠':'kan','暗槓':'kan','加槓':'kan','明槓':'kan',
});
const profiles = Object.create(null);
for (const [slug,signature,rhythm,color,pivot,direction,lift,twist,heel,lean,idle,tempo] of rows) {
  const vars = {
    '--zm-color':color, '--zm-pivot':pivot, '--zm-idle-time':idle+'ms',
    '--zm-lean':lean+'deg', '--zm-turn':twist+'deg',
    '--zm-x':(direction*heel)+'px', '--zm-up':(-lift)+'px',
    '--zm-sign':String(direction),
  };
  for (const [token,ms] of Object.entries({...TIMINGS,chi:575,pon:620,kan:840}))
    if (ms) vars['--zm-ms-'+token]=Math.round(ms*tempo)+'ms';
  profiles[slug]=frozen({slug,signature,rhythm,color,tempo,vars:frozen(vars)});
}
export const MOTION_PROFILES=frozen(profiles);
export const MOTION_ACTIONS=ACTIONS;

export function motionProfile(slug) {return profiles[slug?.slug ?? slug] ?? profiles.rat}
/** Milliseconds for the whole performance; idle is continuous and has no timeout. */
export function resolveMotion(slug,action='idle',callKind='') {
  const p=motionProfile(slug);
  const input=String(action??'idle').toLowerCase();
  const detected=Object.hasOwn(MELDS,input)?MELDS[input]:'';
  const normalized=detected?'call':ACTIONS.includes(input)?input:'idle';
  const requested=String(callKind??'').toLowerCase();
  const meld=normalized==='call'?((Object.hasOwn(MELDS,requested)&&MELDS[requested])||detected||'call'):'';
  const beats=normalized==='call'?({chi:575,pon:620,kan:840,call:620})[meld]:TIMINGS[normalized];
  return {action:normalized,pose:POSES[normalized],duration:Math.round(beats*p.tempo),callKind:meld,signature:p.signature};
}
/** Set per-character CSS tokens once on mount/change. Playback owns data-motion. */
export function applyMotionProfile(stage,slug) {
  const p=motionProfile(slug);
  stage.dataset.rival=p.slug;
  stage.dataset.rhythm=p.rhythm;
  for (const [key,value] of Object.entries(p.vars)) stage.style.setProperty(key,value);
  return p;
}
