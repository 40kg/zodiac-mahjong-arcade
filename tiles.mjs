// Hand-painted motifs are rendered as vectors so the tile faces stay legible at phone size.
const names=['一萬','二萬','三萬','四萬','五萬','六萬','七萬','八萬','九萬','一筒','二筒','三筒','四筒','五筒','六筒','七筒','八筒','九筒','一索','二索','三索','四索','五索','六索','七索','八索','九索','東','南','西','北','白','發','中'];
export const tileName=t=>names[t]||'暗牌';
const red='#ac1b29',jade='#146344',ink='#1c2537',paper='#fff7df',blue='#243d76';
const face='<path d="M4 1h43l4 4v59l-4 5H5l-4-4V6z" fill="#491b1c"/><path d="M3 48h46v16l-3 3H6l-3-2z" fill="#bc3538"/><path d="M3 5l2-3h41l3 3v54l-3 4H6l-3-3z" fill="#bdb6a4"/><path d="M4 6l2-3h39l2 2v53l-2 3H7l-3-3z" fill="#f7f0da"/><path d="M5 6l2-2h37" fill="none" stroke="#fffdf5" stroke-width="2"/>';
const svg=(v,label)=>'<svg class="tile-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 70" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" data-face="'+label+'">'+v+'</svg>';
const places={
1:[[26,31]],2:[[26,18],[26,44]],3:[[14,15],[26,31],[38,47]],
4:[[15,19],[37,19],[15,43],[37,43]],
5:[[14,15],[38,15],[26,31],[14,47],[38,47]],
6:[[16,15],[36,15],[16,32],[36,32],[16,49],[36,49]],
7:[[13,13],[26,18],[39,23],[16,34],[36,34],[16,49],[36,49]],
8:[[16,12],[36,12],[16,25],[36,25],[16,38],[36,38],[16,51],[36,51]],
9:[[13,15],[26,15],[39,15],[13,32],[26,32],[39,32],[13,49],[26,49],[39,49]]};
const dotColors={1:[jade],2:[jade,blue],3:[jade,red,blue],4:[blue,jade,jade,blue],5:[blue,jade,red,jade,blue],6:[jade,jade,red,red,red,red],7:[jade,jade,jade,red,red,red,red],8:Array(8).fill(blue),9:[jade,jade,jade,red,red,red,blue,blue,blue]};
function dot(x,y,r,c){
  let ring='<circle r="'+r+'" fill="'+c+'"/><circle r="'+(r*.65)+'" fill="none" stroke="'+paper+'" stroke-width="'+Math.max(.8,r*.13)+'"/><circle r="'+(r*.24)+'" fill="'+red+'"/>';
  if(r>=8){for(let a=0;a<8;a++)ring+='<path d="M0 '+(-r*.87)+'v'+(r*.16)+'" transform="rotate('+a*45+')" stroke="'+paper+'" stroke-width="1"/>'}
  return '<g transform="translate('+x+' '+y+')">'+ring+'</g>';
}
function bamboo(x,y,k,c){
 return '<g transform="translate('+x+' '+y+') scale('+k+')"><path d="M-2.1-7.5Q0-9 2.7-7.2L2.1 6.7l-1 1.1h-3.6z" fill="'+c+'"/><path d="M-3-6.5h6m-6 7h6m-6 6h6" stroke="'+c+'" stroke-width="2.4"/><path d="M-.6-5v4m0 3v3" stroke="#e9e2ad" stroke-width=".8"/></g>';
}
const bird='<g stroke-linejoin="round"><path d="M29 23C18 16 11 13 7 12c1 14 3 22 14 28-4-7-8-13-10-19 7 9 12 13 16 15z" fill="#218453" stroke="#164f43"/><path d="M23 26C16 16 14 11 16 8c7 6 10 12 13 21M25 25c-3-12-2-15 0-18 4 9 5 14 5 21" fill="#438e5b" stroke="#1b5552"/><path d="M34 45l-3 8-7 1m11-9 3 7 5 1" fill="none" stroke="#a44b27" stroke-width="2"/><path d="M14 25c7 1 12 4 17 9 3-4-1-12 2-16 3-5 8-4 10-1 1 4-3 7-3 11 1 8 3 15-4 19-9 5-20-6-22-22z" fill="#146a55" stroke="#143d3d" stroke-width="1.6"/><path d="M17 28c13 7 13 10 18 12-5 2-10 1-13-3z" fill="#4e9f84"/><path d="M33 18c2-5 7-7 8-3l-4 4z" fill="#c42138"/><path d="M41 18l6 2-6 2z" fill="#b3732b"/><circle cx="39.4" cy="17.9" r="1.2" fill="#fff6d6"/><circle cx="39.6" cy="17.9" r=".55"/><path d="M10 17l6 10m3-12 5 11" fill="none" stroke="#e4c65d" stroke-width="1.5"/></g>';
const typeface="KaiTi,STKaiti,'Kaiti SC','Noto Serif CJK SC','Songti SC',SimSun,serif";
function txt(v,x,y,size,c){return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="900" fill="'+c+'" text-anchor="middle" font-family="'+typeface+'">'+v+'</text>'}
const cache=[];
export function tileSVG(t){
 if(!Number.isInteger(t)||t<0||t>33)return tileBack();
 if(cache[t])return cache[t];
 let motif='';const n=t%9+1;
 if(t<9){motif=txt('一二三四五六七八九'[n-1],26,29,27,ink)+txt('萬',26,55,29,red)}
 else if(t<18){
  const radius=[0,16,10,8.2,8.2,7.3,7.1,6.5,6,5.6][n];
  motif=places[n].map(([x,y],i)=>dot(x,y,radius,dotColors[n][i])).join('');
  if(n===1)motif+=dot(26,31,7.6,red);
 }else if(t<27){
  if(n===1)motif=bird;else if(n===8){
    let b='';for(const y of [17,43])for(const x of [12,19,32,39]){const a=(x<26)===(y<30)?-20:20;b+='<g transform="rotate('+a+' '+x+' '+y+')">'+bamboo(x,y,.96,jade)+'</g>'}motif=b;
  }else{
   const bp={2:[[26,17],[26,44]],3:[[26,16],[16,43],[36,43]],4:places[4],5:places[5],6:[[13,20],[26,20],[39,20],[13,43],[26,43],[39,43]],7:[[26,12],[13,31],[26,31],[39,31],[13,49],[26,49],[39,49]],9:places[9]};
   motif=bp[n].map(([x,y],i)=>bamboo(x,y,n===2?1.32:n===9?.9:1.03,(n===7&&i===0)||(n===5&&i===2)?red:jade)).join('');
  }
 }else if(t===31){
  motif='<path d="M12 11h28v43H12z M15 14h22v37H15z" fill="'+blue+'" fill-rule="evenodd"/><path d="M13 21v7m26 8v7M21 12h7m-8 41h7" stroke="#7190ab" stroke-width="2"/>';
 }else{motif=txt(names[t],26,47,t===32?35:39,t===32?jade:t===33?red:ink)}
 return cache[t]=svg(face+motif,t);
}
const back=svg('<path d="M4 1h43l4 4v60l-4 4H5l-4-4V6z" fill="#4d1723"/><path d="M3 6l3-4h39l4 4v55l-3 4H6l-3-4z" fill="#bf3739"/><path d="M5 7l2-3h37l3 3v50l-2 3H7l-2-2z" fill="#d94342"/><path d="M7 6h36M6 8v47" fill="none" stroke="#f69275" stroke-width="2"/><path d="M46 9v47l-2 4H9" fill="none" stroke="#9c242b" stroke-width="2"/>','back');
export function tileBack(){return back}
