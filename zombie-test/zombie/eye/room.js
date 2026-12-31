// Phần toán của «mắt»: từ bảng xa-gần của một hình → tỉ lệ mét theo mặt sàn, điểm nào là sàn, chỗ núp ở đâu.
// Chạy trong worker và trong bộ thử (không đụng DOM). Thế giới: sàn y = 0, máy ở pos, trục y lên trên.
export function readRoom(z,w,h,cam,mem){
  // cam: {fx,fy,cx,cy (theo điểm ảnh), R:[9] cột-trước (phải, lên, sau), pos:[x,y,z]}   mem: {ls} log tỉ lệ nhớ từ hình trước
  const {fx,fy,cx,cy,R,pos}=cam, H=pos[1], n=w*h, ry=new Float32Array(n), rx=new Float32Array(n), rz=new Float32Array(n);
  // hướng tia cho mỗi 1 mét theo trục nhìn
  for(let y=0,i=0;y<h;y++){ const b=-(y+.5-cy)/fy; for(let x=0;x<w;x++,i++){ const a=(x+.5-cx)/fx; rx[i]=a*R[0]+b*R[3]-R[6]; ry[i]=a*R[1]+b*R[4]-R[7]; rz[i]=a*R[2]+b*R[5]-R[8] } }
  // Tỉ lệ mét: sàn là thứ thấp nhất, nên (xa tới sàn)/(xa đo được) >= tỉ lệ đúng; không thấy sàn thì chỉ sai về phía LỚN hơn.
  // Đo 26 góc ảnh thật (12-30): thấy sàn → luôn quanh 0,63–0,83. Nên: nhớ các lần đo, tin nhóm thấp, khởi đầu từ prior.
  const B=120, lo=-2, hi=2, bw=(hi-lo)/B, hist=new Float32Array(B), bin=q=>Math.floor((q-lo)/bw); let tot=0; for(let i=0;i<n;i+=3){ if(ry[i]<-.12){ const k=bin(Math.log(H/-ry[i]/z[i])); if(k>=0&&k<B){hist[k]++;tot++} } }
  const prior=Math.log(mem.prior||.76), sum=k=>(hist[k]||0)+(hist[k+1]||0)+(hist[k+2]||0), mid=k=>{let a=0,b=0;for(let q=k;q<k+3;q++){const v=hist[q]||0;a+=v;b+=v*(lo+(q+.5)*bw)}return b/Math.max(a,1)}; let conf=0, own=null; mem.list=mem.list||[];
  if(tot>n/3*.06){ let cum=0,k0=0; while(k0<B&&cum+hist[k0]<tot*.02)cum+=hist[k0++]; let best=0; for(let k=k0;k<k0+10;k++)best=Math.max(best,sum(k)); let kb=k0; while(kb<k0+10&&(sum(kb)<best*.5||sum(kb+1)>sum(kb)))kb++; const e=mid(kb); conf=sum(kb)/tot; own=e; if(conf>.07&&e-prior<.3&&e-prior>-.5||mem.out&&conf>.25){mem.list.push(e);if(mem.list.length>40)mem.list.shift()} }
  const srt=[prior,...mem.list].sort((a,b)=>a-b), gl=srt[Math.floor((srt.length-1)*.2)]; let L=gl; if(tot>n/3*.06){ let kb=-1,bs=0; for(let k=bin(gl-.13);k<=bin(gl+.1);k++)if(sum(k)>bs){bs=sum(k);kb=k} if(bs>tot*.07)L=.6*mid(kb)+.4*gl; if(mem.out&&conf>.25)L=.7*mem.list[mem.list.length-1]+.3*gl }   /* ngoài trời: mặt đường chiếm gần hết hình, tin thẳng */ const s=Math.exp(L);
  const out=new Float32Array(n), floor=new Uint8Array(n), cells=new Map(); let nf=0;
  for(let i=0;i<n;i++){ const d=z[i]*s, y=H+ry[i]*d; if(y<.13+.02*d&&ry[i]<-.05){ floor[i]=1; nf++; out[i]=Math.max(d,H/-ry[i])*1.3; if(i%5===0){ const k=H/-ry[i]; const X=pos[0]+rx[i]*k,Z=pos[2]+rz[i]*k; if(k<6){const c=Math.round(X/.25)+','+Math.round(Z/.25);cells.set(c,(cells.get(c)||0)+1)} } } else out[i]=d }
  // mỗi cột ảnh: vật cản gần nhất (cao 0,2–1,6 m), nó cao tới đâu, phía sau nó trống tới đâu
  const step=3, C=Math.floor(w/step), r=new Float32Array(C).fill(9), top=new Float32Array(C), beh=new Float32Array(C).fill(9), az=new Float32Array(C), fl=new Float32Array(C), px=[], tmp=[];
  for(let c=0;c<C;c++){ const x=c*step+1; tmp.length=0; for(let y=0;y<h;y+=2){ const i=y*w+x; if(floor[i]){const k=H/-ry[i]*Math.hypot(rx[i],rz[i]);if(k<7&&k>fl[c])fl[c]=k;continue} const d=out[i], Y=H+ry[i]*d; if(Y<-.1||Y>2.3)continue; tmp.push([Math.hypot(rx[i],rz[i])*d,Y]) }
    const i=(h>>1)*w+x; az[c]=Math.atan2(rx[i],-rz[i]); const low=tmp.filter(t=>t[1]>.2&&t[1]<1.6).sort((a,b)=>a[0]-b[0]); if(low.length<4)continue; r[c]=low[Math.floor(low.length*.12)][0]; const near=tmp.filter(t=>t[0]<r[c]+.45); near.sort((a,b)=>b[1]-a[1]); top[c]=near[Math.min(near.length-1,1)][1]; const far=tmp.filter(t=>t[1]>top[c]+.08&&t[0]>r[c]+.45); if(far.length>3){far.sort((a,b)=>a[0]-b[0]);beh[c]=far[Math.floor(far.length*.15)][0]} else beh[c]=top[c]>1.35?r[c]:9 }
  const dA=(a,b)=>{let d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d}, at=(a,k)=>[pos[0]+Math.sin(a)*k,pos[2]-Math.cos(a)*k], spots=[];
  const far=mem.out?6.5:4.6;
  // núp BÊN HÔNG: vật đủ cao, ngay cạnh nó là khoảng trống sâu hơn
  for(let c=2;c<C-4;c++)for(const side of [-1,1]){ const inn=side<0?c:c+3, outc=side<0?c+3:c; if(inn<0||inn>=C||outc<0||outc>=C)continue; const rn=r[inn], rf=r[outc]; if(rn<.6||rn>far||rf-rn<.7)continue; 
    let wide=0,t=9,k=inn; while(k>=0&&k<C&&Math.abs(r[k]-rn)<.45+wide*.6){ t=Math.min(t,top[k]); wide=Math.abs(dA(az[k],az[inn]))*rn; if(wide>.55)break; k+=side } if(wide<.4||t<.95)continue;
    let gap=0,g=outc; while(g>=0&&g<C&&r[g]>rn+.55){ gap=Math.abs(dA(az[g],az[outc]))*rn; if(gap>.5)break; g-=side } if(gap<.28&&g>=0&&g<C)continue;
    const a=(az[inn]+az[outc])/2, p=at(a,rn); spots.push({t:'side',x:p[0],z:p[1],a,side,r:rn,q:rf-rn+wide}) }
  // núp PHÍA SAU: ghế, bàn, sofa thấp, nhìn qua được phía trên
  for(let c=0;c<C;){ if(!(top[c]>.36&&top[c]<1.12&&r[c]>.6&&r[c]<far&&beh[c]-r[c]>.6)){c++;continue} let e=c; while(e+1<C&&top[e+1]>.36&&top[e+1]<1.15&&beh[e+1]-r[e+1]>.55&&Math.abs(r[e+1]-r[e])<.3)e++; const m=(c+e)>>1, wide=Math.abs(dA(az[e],az[c]))*r[m]; if(wide>.42){ const v=[]; for(let k=c+((e-c)*.25|0);k<=e-((e-c)*.25|0);k++)v.push(top[k]); const T=Math.min(...v), k=Math.min(r[m]+.55,beh[m]-.12), p=at(az[m],k); spots.push({t:'pop',x:p[0],z:p[1],a:az[m],top:T,r:r[m],q:wide,sd:(e+2<C?r[e+2]:0)>=(c>1?r[c-2]:0)?1:-1}) } c=e+1 }
  spots.sort((a,b)=>b.q-a.q); const keep=[]; for(const q of spots)if(keep.every(k=>Math.hypot(k.x-q.x,k.z-q.z)>.5||k.t!==q.t))keep.push(q);
  // (mặt giường / mặt bàn hay bị tưởng là sàn → chỉ tin hình nào tự thấy sàn khớp với tỉ lệ đã nhớ)
  // DƯỚI CHÂN đồ thật: sàn thấy liền tới sát một mặt đứng (tường, tủ, ghế) → chỗ cho vũng nhớt / thùng giấy
  const foot=[], sure=own!==null&&conf>.1&&Math.abs(own-(mem.out?L:gl))<.16; for(let c=3;sure&&c<C-3;c++){ if(r[c]<1.4||r[c]>far||fl[c]<r[c]-.6||Math.abs(r[c-3]-r[c])>.4||Math.abs(r[c+3]-r[c])>.4)continue; const p=at(az[c],r[c]-.32); if(foot.every(k=>Math.hypot(k.x-p[0],k.z-p[1])>.9))foot.push({t:'foot',x:p[0],z:p[1],a:az[c],r:r[c],q:.1}) }
  return {out,floor,scale:s,conf,nf:nf/n,spots:[...keep.slice(0,6),...foot.slice(0,4)],cells:[...cells].filter(c=>c[1]>1).map(c=>c[0])} }
