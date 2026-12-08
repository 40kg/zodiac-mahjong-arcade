// Rank order is the tournament ladder. The earth-branch names keep their
// traditional pairing with each animal; the dragon is the final opponent.
export const RIVALS=Object.freeze([
 ['rat','子鼠','听风斥候','初学摸打，偶尔拆散好搭子。','#d8aa83','斥候'],
 ['rabbit','卯兔','月庭传令','起步轻快，偶尔忽略好进张。','#e2a9b5','传令'],
 ['goat','未羊','松纹掌簿','懂得留对，仍有错过听口的时候。','#c9c38e','掌簿'],
 ['rooster','酉鸡','金翎先锋','出手果断，开始抓住较宽的听口。','#e1a460','先锋'],
 ['monkey','申猴','千变游侠','看得懂复合搭子，较少拆坏好形。','#daa76a','游侠'],
 ['dog','戌狗','守门武卫','懂得收手，会留意对方牌河。','#beac8b','武卫'],
 ['horse','午马','赤鬃飞将','推进速度更快，听牌前少走弯路。','#db8c76','飞将'],
 ['snake','巳蛇','翠鳞谋士','读牌更细，面对立直趋于谨慎。','#83bfa3','谋士'],
 ['ox','丑牛','铁角重卫','攻守扎实，逐渐把危险牌扣在手中。','#c6af82','重卫'],
 ['pig','亥猪','玄牙统领','善算有效张，落后时仍能守住阵脚。','#d7998c','统领'],
 ['tiger','寅虎','金纹大将','进攻少有失误，防守难找破绽。','#e4ac58','大将'],
 ['dragon','辰龙','青苍雀王','最终守擂者，兼顾进张与放铳风险。','#82c8b4','雀王'],
].map(([slug,name,title,style,color,rank],i)=>Object.freeze({id:i+1,level:i+1,slug,name,title,style,color,rank})));
export function portraitPath(r,pose='idle'){const f='zodiac-'+r.slug+'-'+(['idle','riichi','win','lose'].includes(pose)?pose:'idle')+'.webp';return globalThis.RYUKO_PORTRAITS?.[f]??'./art/'+f}
