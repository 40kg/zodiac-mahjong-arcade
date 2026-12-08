// Bones have local rotations; vertices are stored in bind space. Each matrix
// maps the original artwork directly into the current world pose (G * invBind).
export const BONES=['root','chest','neck','head','earL','earR','upperL','foreL','handL','upperR','foreR','handR','trim'];
export const PARENT=[-1,0,1,2,3,3,1,6,7,1,9,10,1];
const K=4,STEP=16,COLS=31,ROWS=36,deg=Math.PI/180;
const rest=new Float32Array(COLS*ROWS*2),indices=new Uint16Array((COLS-1)*(ROWS-1)*6);
for(let y=0,i=0,j=0;y<ROWS;y++)for(let x=0;x<COLS;x++,i++){
 rest[2*i]=x*STEP;rest[2*i+1]=y*STEP;
 if(x+1<COLS&&y+1<ROWS){const a=i,b=a+1,c=a+COLS,d=c+1;
  indices.set((x+y)%2?[a,b,c,b,d,c]:[a,b,d,a,d,c],j);j+=6}
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ellipse=(x,y,p,rx,ry)=>Math.exp(-.5*(((x-p[0])/rx)**2+((y-p[1])/ry)**2));
function tube(x,y,a,b,width){
 const dx=b[0]-a[0],dy=b[1]-a[1],f=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),.12,.9);
 return Math.exp(-.5*((x-a[0]-dx*f)**2+(y-a[1]-dy*f)**2)/(width*width));
}
function weights(p,slug,x,y){
 const s=Math.abs(p.upperR[0]-p.upperL[0]),wide=clamp(s/252,.84,1.22),h=p.head;
 const faceWidth=clamp(Math.abs(p.earL[0]-p.earR[0])*.61,52,91);
 const head=ellipse(x,y,[h[0],h[1]-6],faceWidth,Math.max(54,Math.abs(p.neck[1]-h[1])*.71));
 const score=[1.2*ellipse(x,y,[p.root[0],p.root[1]+25],105*wide,68)+.0003,
  1.5*tube(x,y,p.root,p.chest,48*wide)+.65*ellipse(x,y,p.chest,81*wide,61),
  1.45*tube(x,y,p.neck,p.head,35),3.8*head,0,0,0,0,0,0,0,0,0];
 for(const [side,e,u] of [['L',4,6],['R',5,9]]){
  const a=p['ear'+side],dir=side==='L'?-1:1;
  const ext=slug==='rabbit'?96:['goat','ox','dragon'].includes(slug)?55:33;
  const tip=[a[0]+dir*(slug==='rabbit'?16:28),Math.max(8,a[1]-ext)];
  score[e]=2.7*tube(x,y,a,tip,slug==='rabbit'?22:26);
  const shoulder=p['upper'+side],elbow=p['fore'+side],wrist=p['hand'+side];
  const tipHand=side===p.lead&&p.gripVisible?p.grip:[wrist[0]+(wrist[0]-elbow[0])*.27,wrist[1]+(wrist[1]-elbow[1])*.27];
  score[u]=3.7*tube(x,y,shoulder,elbow,37*wide);
  score[u+1]=4.2*tube(x,y,elbow,wrist,31*wide);
  score[u+2]=(p.gripVisible&&side===p.lead?8.3:4.6)*tube(x,y,wrist,tipHand,26*wide);
 }
 score[12]=1.2*ellipse(x,y,[p.trim[0],p.trim[1]+24],24,36);
 return score;
}
const cache=new WeakMap();
export function bindMesh(p,slug){
 let saved=cache.get(p);
 if(!saved){
  const ids=new Uint8Array(COLS*ROWS*K),weight=new Float32Array(ids.length);
  for(let i=0;i<rest.length/2;i++){
   const scores=weights(p,slug,rest[2*i],rest[i*2+1]),top=BONES.map((_,j)=>j).sort((a,b)=>scores[b]-scores[a]).slice(0,K);
   const sum=top.reduce((n,j)=>n+scores[j],0);for(let k=0;k<K;k++){ids[i*K+k]=top[k];weight[i*K+k]=scores[top[k]]/sum}
  }
  saved={ids,weight};cache.set(p,saved);
 }
 return {p,rest,indices,...saved,posed:new Float32Array(rest),bones:new Float32Array(BONES.length*4),strength:1};
}
// [cos,sin,tx,ty] is sufficient for a rigid joint in the plane.
function updateBones(r,angles,gain){
 const {p,bones:m}=r;
 BONES.forEach((name,i)=>{
  const [x,y]=p[name],j=PARENT[i]*4,k=i*4,angle=(angles[name]||0)*deg*gain;
  const c=Math.cos(angle),s=Math.sin(angle),pc=j<0?1:m[j],ps=j<0?0:m[j+1],a=pc*c-ps*s,b=ps*c+pc*s;
  const px=j<0?x+(angles.rootX||0)*gain:pc*x-ps*y+m[j+2],py=j<0?y+(angles.rootY||0)*gain:ps*x+pc*y+m[j+3];
  m[k]=a;m[k+1]=b;m[k+2]=px-a*x+b*y;m[k+3]=py-b*x-a*y;
 });
}
function skin(r){
 const {weight,ids,bones,posed}=r;
 for(let i=0;i<rest.length;i+=2){
  const x=rest[i],y=rest[i+1];let X=0,Y=0;
  for(let j=0;j<K;j++){const k=i*2+j,m=ids[k]*4,w=weight[k],a=bones[m],b=bones[m+1];X+=w*(a*x-b*y+bones[m+2]);Y+=w*(b*x+a*y+bones[m+3])}
  posed[i]=X;posed[i+1]=Y;
 }
}
export function minArea(r){
 let min=Infinity;const v=r.posed;
 for(let i=0;i<indices.length;i+=3){const a=2*indices[i],b=2*indices[i+1],c=2*indices[i+2];
  min=Math.min(min,(v[b]-v[a])*(v[c+1]-v[a+1])-(v[b+1]-v[a+1])*(v[c]-v[a]));}
 return min/(STEP*STEP);
}
export function poseMesh(r,angles){
 // Extreme overlapping arms in the painted three-quarter poses must not fold
 // triangles over a face. Back off only the offending frame's joint amplitude.
 updateBones(r,angles,1);skin(r);let gain=1;
 if(minArea(r)<.12){
  let low=0,high=1;
  for(let n=0;n<7;n++){const mid=(low+high)/2;updateBones(r,angles,mid);skin(r);if(minArea(r)>=.12)low=mid;else high=mid}
  gain=low;updateBones(r,angles,gain);skin(r);
 }
 r.strength=gain;return r;
}
export function bonePoint(r,name,point=r.p[name]){
 const k=BONES.indexOf(name)*4,m=r.bones,[x,y]=point;
 return [m[k]*x-m[k+1]*y+m[k+2],m[k+1]*x+m[k]*y+m[k+3]];
}
// An attachment on a painted fingertip must follow the visible pixels, which
// blend several joints, rather than the transform of the nearest bone alone.
export function skinPoint(r,point){
 const x=clamp(point[0]/STEP,0,COLS-1),y=clamp(point[1]/STEP,0,ROWS-1);
 const i=Math.min(COLS-2,Math.floor(x)),j=Math.min(ROWS-2,Math.floor(y)),u=x-i,v=y-j;
 const a=(j*COLS+i)*2,b=a+2,c=a+2*COLS,d=c+2,l=r.posed;
 let k,wt;
 if((i+j)%2){[k,wt]=u+v<=1?[[a,b,c],[1-u-v,u,v]]:[[b,d,c],[1-v,u+v-1,1-u]]}
 else{[k,wt]=u>=v?[[a,b,d],[1-u,u-v,v]]:[[a,d,c],[1-v,u,v-u]]}
 return [0,1].map(n=>wt[0]*l[k[0]+n]+wt[1]*l[k[1]+n]+wt[2]*l[k[2]+n]);
}
