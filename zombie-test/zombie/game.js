// Zombie Hide & Splat — bắn zombie qua camera iPad.
// Lớp dưới: hình camera (#feed do bộ định vị vẽ, hoặc <video>). Lớp giữa: zombie (#gl). Lớp trên: chữ và nút (#hud).
// WALK = bộ định vị 8th Wall (đi vòng quanh được). STAND = con quay + camera (đứng một chỗ xoay).
'use strict';
(function(){
const T=THREE, TAU=Math.PI*2, $=s=>document.querySelector(s), rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.floor(Math.random()*a.length)];
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2, wrap=a=>{a%=TAU;return a>Math.PI?a-TAU:a<-Math.PI?a+TAU:a};
const V=(x,y,z)=>new T.Vector3(x,y,z), hud=$('#hud');
// ---------- luật Nam chọn 12-30 ----------
const HITS=2, KINDS=['pajama','beach','plush'], GUNS=['water','bubble'], ENDS=['dizzy','balloon'], EYE=1.2;
const PLACE={ inside:{near:1.8,far:2.7,speed:.34}, outside:{near:2.8,far:5,speed:.6} };
const ZH={pajama:1.3,beach:1.46,plush:1.24}, SND={pajama:['froggy','babyfrog'],beach:['chicken','pillow'],plush:['babyfrog','chicken']};

// ---------- hình ----------
const R=new T.WebGLRenderer({canvas:$('#gl'),alpha:true,antialias:true}); R.setClearColor(0,0); R.outputEncoding=T.LinearEncoding;
const S=new T.Scene(), cam=new T.PerspectiveCamera(50,4/3,.05,60); cam.position.set(0,EYE,0); S.add(cam);
S.add(new T.HemisphereLight(0xffffff,0xb8a080,1)); const sun=new T.DirectionalLight(0xffffff,.55); sun.position.set(-2,4,1); S.add(sun);
const TL=new T.TextureLoader(), tex=u=>{const t=TL.load(u);t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;return t};
const zTex={}, zMask={}, B=window.ZBASE||'zombie/';
for(const n of KINDS){ zTex[n]=tex(B+'img/'+n+'.webp'); const im=new Image(); im.onload=()=>{const c=document.createElement('canvas');c.width=384;c.height=256;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,384,256);zMask[n]=x.getImageData(0,0,384,256).data}; im.src=B+'img/'+n+'.webp' }
const cvs=(w,f)=>{const c=document.createElement('canvas');c.width=c.height=w;f(c.getContext('2d'));return new T.CanvasTexture(c)};
const radial=st=>cvs(128,x=>{const g=x.createRadialGradient(64,64,2,64,64,63);st.forEach(s=>g.addColorStop(s[0],s[1]));x.fillStyle=g;x.fillRect(0,0,128,128)});
const shT=radial([[0,'rgba(20,14,8,.6)'],[.55,'rgba(20,14,8,.33)'],[1,'rgba(20,14,8,0)']]);
const slimeT=cvs(256,x=>{x.translate(128,128);const blob=(r,k,c)=>{x.beginPath();for(let i=0;i<=60;i++){const a=i/60*TAU,q=r*(1+k*Math.sin(a*5+1)+k*.7*Math.sin(a*3));x.lineTo(Math.cos(a)*q,Math.sin(a)*q)}x.fillStyle=c;x.fill()};blob(108,.06,'rgba(52,96,20,.55)');blob(102,.06,'#7cc436');blob(88,.05,'#94db45');blob(64,.05,'#4f8f1f');blob(54,.05,'#2f5d12');x.fillStyle='rgba(255,255,255,.75)';x.beginPath();x.ellipse(-52,-60,20,8,-.6,0,TAU);x.fill()});
const boxT=q=>cvs(256,x=>{x.fillStyle='#c98f52';x.fillRect(0,0,256,256);for(let i=0;i<256;i+=6){x.fillStyle=`rgba(90,50,15,${.05+.05*Math.random()})`;x.fillRect(0,i,256,2)}x.fillStyle='rgba(235,205,150,.8)';x.fillRect(104,0,48,256);x.strokeStyle='rgba(80,45,15,.55)';x.lineWidth=8;x.strokeRect(0,0,256,256);if(q){x.fillStyle='#1d4a4a';x.font='900 150px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('?',128,138)}});
const boxA=boxT(true), boxB=boxT(false), quad=new T.PlaneGeometry(1,1);
const dot=f=>cvs(96,x=>{x.translate(48,48);f(x)});
const TX={ star:dot(x=>{x.beginPath();for(let i=0;i<10;i++){const r=i%2?17:42,a=i/10*TAU-Math.PI/2;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fillStyle='#ffd23a';x.fill();x.lineWidth=5;x.strokeStyle='#e08a00';x.stroke()}),
 cloud:radial([[0,'rgba(255,255,255,.95)'],[.6,'rgba(255,255,255,.7)'],[1,'rgba(255,255,255,0)']]),
 water:dot(x=>{const g=x.createRadialGradient(-10,-12,2,0,0,40);g.addColorStop(0,'#fff');g.addColorStop(.35,'#7fd6ff');g.addColorStop(1,'#1c8ee6');x.fillStyle=g;x.beginPath();x.arc(0,0,36,0,TAU);x.fill()}),
 bubble:dot(x=>{const g=x.createRadialGradient(0,0,18,0,0,44);g.addColorStop(0,'rgba(200,245,255,.10)');g.addColorStop(.8,'rgba(150,220,255,.4)');g.addColorStop(1,'rgba(255,255,255,.95)');x.fillStyle=g;x.beginPath();x.arc(0,0,43,0,TAU);x.fill();x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.ellipse(-16,-18,9,5,-.7,0,TAU);x.fill()}) };
const VS='varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const FS='uniform sampler2D m;uniform vec2 cell;uniform float flip,clipV,flash;uniform vec3 fc;varying vec2 vU;void main(){if(vU.y<clipV)discard;vec2 u=vec2(flip>0.?vU.x:1.-vU.x,vU.y);vec4 c=texture2D(m,vec2((cell.x+u.x)/3.,(cell.y+u.y)/2.));if(c.a<.03)discard;c.rgb=mix(c.rgb,fc,flash);gl_FragColor=c;}';

// ---------- tiếng (tiếng thật Mixkit, dùng lại từ Bon's Smash) ----------
let AC=null, mute=false; const buf={laugh:{},scream:{}};
function audio(){ if(AC)return AC.resume(); const K=window.AudioContext||window.webkitAudioContext; if(!K)return; AC=new K();
  for(const k in buf)for(const n in SMASH_SOUNDS[k]){const s=atob(SMASH_SOUNDS[k][n].split(',')[1]),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);AC.decodeAudioData(a.buffer).then(b=>buf[k][n]=b).catch(e=>console.warn('sound',e))} }
function out(p,vol){const g=AC.createGain();g.gain.value=vol;let n=g;if(p&&AC.createStereoPanner){const q=AC.createStereoPanner();q.pan.value=clamp(Math.sin(relYaw(p)),-1,1)*.85;g.connect(q);n=q}n.connect(AC.destination);return g}
function voice(k,n,p,vol,len){ if(!AC||mute||!buf[k][n])return; const s=AC.createBufferSource();s.buffer=buf[k][n];const g=out(p,vol),t=AC.currentTime;g.gain.setValueAtTime(vol,t+len-.15);g.gain.linearRampToValueAtTime(0,t+len);s.connect(g);s.start(t);s.stop(t+len) }
function noise(d,f0,f1,vol){ if(!AC||mute)return;const n=AC.sampleRate*d|0,b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=AC.createBufferSource();s.buffer=b;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(f0,AC.currentTime);f.frequency.exponentialRampToValueAtTime(f1,AC.currentTime+d);s.connect(f);f.connect(out(null,vol));s.start() }
function tone(f0,f1,d,vol,type='sine'){ if(!AC||mute)return;const o=AC.createOscillator(),g=out(null,vol),t=AC.currentTime;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);o.start();o.stop(t+d) }

// ---------- trạng thái ----------
const G={mode:'',on:false,ready:false,mark:false,t:60,score:0,life:3,next:0,cool:0,heads:0,hits:0,place:'inside',hold:false,status:'',moved:0,want:null}, Z=[], FX=[], CORNERS=[];
const fwd=()=>V(0,0,-1).applyQuaternion(cam.quaternion), camYaw=()=>{const f=fwd();return Math.atan2(f.x,-f.z)};
const relYaw=p=>wrap(Math.atan2(p.x-cam.position.x,-(p.z-cam.position.z))-camYaw());
const flat=(x,z)=>Math.hypot(x-cam.position.x,z-cam.position.z);
let bag=[]; const nextHow=()=>{ if(!bag.length){bag=['puddle','box','puddle'];if(CORNERS.length)bag.push('corner','corner','corner');bag.sort(()=>Math.random()-.5)} return bag.pop() };
// bất kỳ đâu quanh Bon: phần nhiều ở trước và hai bên, thỉnh thoảng sau lưng
function anywhere(){ const P=PLACE[G.place]; let b=null; for(let i=0;i<14;i++){ const r=Math.random(), a=camYaw()+(r<.5?rnd(-.7,.7):(Math.random()<.5?-1:1)*(r<.85?rnd(.7,1.7):rnd(1.7,3.1))), d=rnd(P.near,P.far), q={x:cam.position.x+Math.sin(a)*d,z:cam.position.z-Math.cos(a)*d}; b=q; if(Z.every(z=>Math.hypot(z.x-q.x,z.z-q.z)>.95))break } return b }

class Zom{
  constructor(kind,how,at){ Object.assign(this,{k:kind,how,hp:HITS,t:0,pose:'peek',flip:1,lift:0,sx:1,sy:1,rot:0,flash:0,clip:-1,dead:0,wob:rnd(0,9),ph:0,open:true,end:pick(ENDS)});
    this.mat=new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,uniforms:{m:{value:zTex[kind]},cell:{value:new T.Vector2()},flip:{value:1},clipV:{value:-1},flash:{value:0},fc:{value:new T.Color()}}});
    this.mesh=new T.Mesh(quad,this.mat); this.sh=this.floor(shT); S.add(this.mesh); const H=ZH[kind];
    if(how==='corner'){ const c=this.c=at; c.busy=true; this.open=false; this.flip=c.side>0?-1:1; this.pt=k=>({x:c.p.x+c.a.x*.35+c.s.x*k,z:c.p.z+c.a.z*.35+c.s.z*k}); Object.assign(this,this.pt(.8)); this.st='hide'; this.peeks=0 }
    else { Object.assign(this,at); this.x0=at.x; this.z0=at.z; this.face=Math.atan2(cam.position.x-this.x,cam.position.z-this.z);
      if(how==='puddle'){ this.st='puddle'; this.sl=this.floor(slimeT); this.sl.scale.setScalar(.01); this.lift=-H }
      else { this.st='box'; this.bx=new T.Group(); const w=.58,h=.46,ms=[boxB,boxB,boxB,boxB,boxA,boxB].map(t=>new T.MeshLambertMaterial({map:t})), pl=(a,b,c,x,y,z)=>{const q=new T.Mesh(new T.BoxGeometry(a,b,c),ms);q.position.set(x,y,z);this.bx.add(q)};
        pl(w,h,.03,0,h/2,w/2);pl(w,h,.03,0,h/2,-w/2);pl(.03,h,w,-w/2,h/2,0);pl(.03,h,w,w/2,h/2,0);pl(w,.03,w,0,.02,0);
        this.lid=[-1,1].map(q=>{const g=new T.Group();g.position.set(q*w/2,h,0);const m=new T.Mesh(new T.BoxGeometry(w/2,.02,w),ms[0]);m.position.x=-q*w/4;g.add(m);g.q=q;this.bx.add(g);return g});
        this.bsh=this.floor(shT); S.add(this.bx); this.lift=-H*.75; this.mesh.visible=false; this.by=4 } }
    this.place() }
  floor(t){ const m=new T.Mesh(quad,new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})); m.rotation.x=-Math.PI/2; S.add(m); return m }
  get dist(){ return flat(this.x,this.z) }
  place(){ const P=POSES[this.k][this.pose], h=ZH[this.k], w=h*this.sx, hh=h*this.sy, u=this.mat.uniforms, r=this.yaw=Math.atan2(cam.position.x-this.x,cam.position.z-this.z), d=this.dist, o=100-d;
    const ox=-((this.flip>0?P.ax:1-P.ax)-.5)*w, oy=(.5-(1-P.foot))*hh, cr=Math.cos(this.rot), sr=Math.sin(this.rot), rx=ox*cr-oy*sr, ry=ox*sr+oy*cr;
    this.mesh.scale.set(w,hh,1); this.mesh.position.set(this.x+Math.cos(r)*rx,this.lift+ry,this.z-Math.sin(r)*rx); this.mesh.rotation.set(0,r,this.rot,'YXZ'); this.mesh.renderOrder=o; this.sh.renderOrder=o-.2;
    u.cell.value.set(P.c%3,P.c<3?1:0); u.flip.value=this.flip; u.flash.value=this.flash; u.clipV.value=this.clip;
    const k=clamp(1-this.lift*.6,.3,1)*(this.lift<-.05?0:1); this.sh.position.set(this.x-Math.sin(r)*.06,.005,this.z-Math.cos(r)*.06); this.sh.scale.set(.85*k,.85*k,1);
    if(this.sl){this.sl.position.set(this.x0,.004,this.z0);this.sl.renderOrder=1}
    if(this.bx){this.bx.position.set(this.x0,this.by,this.z0);this.bx.rotation.y=this.face;this.bsh.position.set(this.x0,.003,this.z0);this.bsh.renderOrder=1;this.bsh.scale.setScalar(clamp(1.15-this.by*.2,.4,1.15))} }
  laugh(){ voice('laugh',SND[this.k][0],this,.6,1.1) }
  go(st){ this.st=st; this.t=0 }
  free(){ this.open=true; if(this.c){this.c.busy=false} }
  toward(d){ const l=this.dist||1; this.x+=(cam.position.x-this.x)/l*d; this.z+=(cam.position.z-this.z)/l*d }
  walk(dt){ this.ph+=dt*2.1; const b=Math.abs(Math.sin(this.ph*Math.PI)); this.pose=this.ph%2<1?'walkA':'walkB'; this.lift=b*.03; this.rot=.07*Math.sin(this.ph*Math.PI); this.sx=1; this.sy=1+.03*b }
  breathe(){ this.sy=1+.018*Math.sin(this.wob*5); this.sx=1-.012*Math.sin(this.wob*5) }
  slide(a,b,q){ Object.assign(this,this.pt(lerp(a,b,q))) }
  update(dt){ const t=this.t+=dt, H=ZH[this.k]; this.wob+=dt; this.flash=Math.max(0,this.flash-dt*3.2);
    switch(this.st){
     case 'hide': this.pose='peek'; if(t>.6){this.go('out');this.laugh()} break;
     case 'out': this.slide(.8,.08,ease(clamp(t/.7,0,1))); this.breathe(); if(t>.75)this.go('peek'); break;
     case 'peek': this.breathe(); this.rot=.05*Math.sin(this.wob*7)*-this.flip; if(t>1.5){this.rot=0;this.go(++this.peeks<2?'back':'step')} break;
     case 'back': this.slide(.08,.8,ease(clamp(t/.45,0,1))); if(t>1.1)this.go('hide'); break;
     case 'step': this.slide(.08,-.6,clamp(t/1.3,0,1)); this.walk(dt); if(t>1.3){this.free();this.go('walk')} break;
     case 'puddle': { const g=ease(clamp(t/.5,0,1)); this.sl.scale.set(1.05*g,1.05*g,1); if(t>.45&&!this.lg){this.lg=1;this.laugh()} const q=clamp((t-.45)/1.15,0,1); this.lift=lerp(-H*.93,0,ease(q)); this.pose='walkA'; this.rot=.05*Math.sin(t*12)*(1-q); this.clip=1-POSES[this.k].walkA.foot-this.lift/H; if(q>=1){this.clip=-1;this.rot=0;this.left=0;this.go('walk')} } break;
     case 'box': { const f=clamp(t/.55,0,1), j=t-.55; this.by=lerp(4,0,f*f); if(f>=1&&!this.bd){this.bd=1;noise(.16,300,110,.8)} this.bx.rotation.z=j>0&&j<.7?.06*Math.sin(j*30):0; const o=clamp((t-1.25)/.2,0,1); this.lid.forEach(l=>l.rotation.z=l.q*-2.2*o); if(o>0){ if(!this.lg){this.lg=1;this.laugh();this.mesh.visible=true} this.lift=lerp(-H*.75,.02,ease(clamp((t-1.3)/.4,0,1))); this.pose='peek'; this.breathe() } if(t>2.8)this.go('hop') } break;
     case 'hop': { const q=clamp(t/.55,0,1); this.toward(dt*1.3); this.lift=Math.sin(q*Math.PI)*.5; this.pose='throw'; if(q>=1){this.lift=0;this.left=0;this.go('walk')} } break;
     case 'walk': { this.toward(PLACE[G.place].speed*dt); const s=Math.sin(this.wob*1.3)*dt*.14; this.x+=Math.cos(this.yaw)*s; this.z-=Math.sin(this.yaw)*s; this.walk(dt); if(this.dist<.95)this.steal() } break;
     case 'gone': if(t>1.5)this.kill(); break;
     case 'hurt': this.pose='hit'; this.rot=.16*Math.sin(clamp(t/.45,0,1)*Math.PI)*this.flip; if(this.open&&t<.25)this.toward(-dt*.9); if(t>.5){this.rot=0;this.st=this.pst;this.t=this.ptm} break;
     case 'dizzy': this.pose=t<.25?'hit':'ko'; this.lift=0; this.sy=this.sx=1; this.rot=.05*Math.sin(t*6); if(!this.stars&&t>.25){this.stars=1;starRing(this)} if(t>2.1){puff(this.mesh.position,12);this.kill()} break;
     case 'balloon': { this.pose='hit'; const q=clamp(t/.9,0,1); if(t<1.1){this.sx=1+.75*q;this.sy=1+.22*q;this.lift+=dt*.35;this.rot=.05*Math.sin(t*20)}else{ if(!this.wh){this.wh=1;tone(900,180,1.1,.18,'sawtooth')} const w=t-1.1,s=Math.sin(w*9)*dt*2.6;this.x+=Math.cos(this.yaw)*s;this.z-=Math.sin(this.yaw)*s;this.lift+=dt*(1.3+Math.sin(w*13)*2.2);this.rot+=dt*15;const z=clamp(1-w/1.2,.05,1);this.sx=1.75*z;this.sy=1.22*z } if(t>2.3){puff(this.mesh.position,8);tone(500,90,.1,.4);this.kill()} } break;
    }
    if(this.gone)return;
    if(this.left!=null){ this.left+=dt; if(this.sl)this.sl.material.opacity=clamp(1-this.left*.7,0,1); if(this.bx&&this.left>1.6&&this.bx.visible){this.bx.visible=this.bsh.visible=false;puff(V(this.x0,.3,this.z0),8)} }
    this.place() }
  steal(){ G.life--; drawLife(); stealFx(this); this.laugh(); this.mesh.visible=this.sh.visible=false; this.go('gone'); if(G.life<=0)setTimeout(()=>finish(false),900) }
  hit(head,gun){ if(this.dead||this.gone)return; this.flash=.75; this.mat.uniforms.fc.value.set(gun==='bubble'?0xd8f7a8:0x9be4ff); G.hits++; this.hp=head?0:this.hp-1;
    if(this.hp>0){ pop(this,pick(['Splat!','Oops!','Wah!'])); if(this.st!=='hurt'){this.pst=this.st;this.ptm=this.t} if(['walk','peek','hurt'].includes(this.st)){this.st='hurt';this.t=0} return }
    this.dead=1; if(head)G.heads++; G.score+=head?3:1; pop(this,head?'BONK! +3':'+1',head); voice('scream',SND[this.k][1],this,.6,.9); this.rot=0; this.clip=-1; if(!this.open)this.free(); if(this.how!=='corner'&&this.left==null){this.left=0;if(this.bx&&this.end==='dizzy')this.toward(.55)} this.lift=Math.max(0,this.lift); this.go(this.end) }
  // tia giữa màn trúng đâu? có tường che (góc đã đánh dấu) thì không tính
  test(ray){ if(this.dead||this.gone||this.st==='gone'||!this.mesh.visible)return null; const o=ray.intersectObject(this.mesh,false)[0]; if(!o||!o.uv)return null; if(CORNERS.some(c=>{const w=ray.intersectObject(c.wall,false)[0];return w&&w.distance<o.distance}))return null;
    const u=this.flip>0?o.uv.x:1-o.uv.x, v=o.uv.y, P=POSES[this.k][this.pose], M=zMask[this.k]; if(v<this.clip||!M)return null;
    const e=clamp(this.dist*2.4,4,9); let on=false;   // nới tay cho Bon: xa thì nới nhiều hơn
    for(let i=-1;i<=1&&!on;i+=.5)for(let j=-1;j<=1;j+=.5){const px=Math.round(clamp(u*128+i*e,0,127)+P.c%3*128),py=Math.round(clamp((1-v)*128+j*e,0,127)+(P.c<3?0:128));if(M[(py*384+px)*4+3]>110){on=true;break}}
    return on?{z:this,d:o.distance,p:o.point,head:Math.hypot(u-P.head[0],(1-v)-P.head[1])<P.head[2]*1.05}:null }
  spot(head){ const P=POSES[this.k][this.pose]; let u=P.head[0], y=P.head[1]; if(!head){ y+=P.head[2]+.06; const M=zMask[this.k], py=Math.round(((P.c<3?0:1)+y)*128); let n=0,q=0; for(let i=0;i<128;i++)if(M[(py*384+P.c%3*128+i)*4+3]>200){n++;q+=i} if(n)u=q/n/128 } this.mesh.updateMatrixWorld(); return this.mesh.localToWorld(V((this.flip>0?u:1-u)-.5,.5-y,0)) }
  kill(){ this.gone=true; this.free(); [this.mesh,this.sh,this.sl,this.bx,this.bsh].forEach(m=>m&&S.remove(m)); this.mat.dispose() }
}
// ---------- hiệu ứng ----------
const spr=(t,s,p)=>{const m=new T.Sprite(new T.SpriteMaterial({map:TX[t],transparent:true,depthWrite:false,depthTest:false}));m.scale.setScalar(s);m.position.copy(p);m.renderOrder=200;S.add(m);return m};
function part(t,s,p,v,life,g=0){ const m=spr(t,s,p); let k=0; FX.push({up(dt){k+=dt;v.y-=g*dt;m.position.addScaledVector(v,dt);m.material.opacity=clamp((1-k/life)*3,0,1);return k<life},end(){S.remove(m);m.material.dispose()}}) }
const rv=k=>V(rnd(-1,1),rnd(-.4,1),rnd(-1,1)).multiplyScalar(k);
function puff(p,n){ for(let i=0;i<n;i++)part('cloud',rnd(.18,.4),p.clone().add(rv(.2)),rv(.8),rnd(.4,.8)) }
function starRing(z){ const ms=[0,1,2,3,4].map(()=>spr('star',.12,z.mesh.position)); let k=0; FX.push({up(dt){k+=dt;const c=z.spot(true),r=z.yaw;ms.forEach((m,i)=>{const a=k*4+i/5*TAU,q=Math.cos(a)*.33;m.position.set(c.x+Math.cos(r)*q,c.y+.24+Math.sin(a)*.07,c.z-Math.sin(r)*q)});return k<1.8&&!z.gone},end(){ms.forEach(m=>S.remove(m))}}) }
function pop(z,txt,big){ const e=document.createElement('b'), q=z.spot(true).project(cam); e.className='pop'+(big?' big':''); e.textContent=txt; e.style.left=clamp((q.x+1)*50,12,88)+'%'; e.style.top=clamp((1-q.y)*50-10,12,80)+'%'; hud.append(e); setTimeout(()=>e.remove(),900) }
function stealFx(z){ const e=document.createElement('div'); e.className='ov steal'; e.innerHTML=`<i class="zface" style="background-image:url(${B}img/${z.k}.webp);background-position:100% 100%"></i><i class="ck"></i>`; hud.append(e); setTimeout(()=>e.remove(),1500); tone(700,1400,.25,.2,'square') }
function say(t){ const s=$('#say'); if(s.textContent!==t)s.textContent=t; s.hidden=!t }

// ---------- bắn ----------
let gun='water'; function setGun(g){ gun=g; $('#gun').src=B+'img/gun_'+g+'.webp' }
const RC=new T.Raycaster(); function aimed(){ RC.set(cam.position,fwd()); let a=null; for(const z of Z){const h=z.test(RC);if(h&&(!a||h.d<a.d))a=h} return a }
function shoot(){ if(!G.on||G.mark||G.cool>0)return; G.cool=.32; const g=$('#gun'); g.classList.remove('kick'); void g.offsetWidth; g.classList.add('kick');
  gun==='water'?noise(.22,2600,900,.7):(tone(420,900,.12,.25),setTimeout(()=>tone(620,1200,.1,.18),70));
  const a=aimed(), f=fwd(), far=f.y<-.05?Math.min(6,cam.position.y/-f.y):6, end=a?a.p.clone():cam.position.clone().addScaledVector(f,far), st=cam.position.clone().add(V(.12,-.16,-.55).applyQuaternion(cam.quaternion)), tm=clamp(st.distanceTo(end)*.055,.08,.3), my=gun, n=my==='water'?6:1;
  for(let i=0;i<n;i++){ const m=spr(my,my==='water'?.05+.011*i:.14,st); let k=-i*.02; FX.push({up(dt){k+=dt;const q=clamp(k/tm,0,1);m.position.lerpVectors(st,end,q);m.position.y+=Math.sin(q*Math.PI)*.05;return q<1},end(){S.remove(m);if(i)return;for(let j=0;j<11;j++)part(my,rnd(.03,.09),end.clone(),rv(1.2),rnd(.25,.5),my==='bubble'?-.6:4);if(a){my==='water'?noise(.25,1200,500,.7):tone(1300,500,.09,.35);a.z.hit(a.head,my)}}}) } }

// ---------- đánh dấu góc tường ----------
const aimT=cvs(128,x=>{x.strokeStyle='#a5ec45';x.lineWidth=14;x.beginPath();x.arc(64,64,48,0,TAU);x.stroke();x.fillStyle='#fff';x.beginPath();x.arc(64,64,12,0,TAU);x.fill()});
const mk=new T.Group(), mkRing=new T.Mesh(quad,new T.MeshBasicMaterial({map:aimT,transparent:true,depthTest:false})), mkPole=new T.Mesh(new T.BoxGeometry(.025,2.2,.025),new T.MeshBasicMaterial({color:0xa5ec45,transparent:true,opacity:.75,depthTest:false})); mkRing.rotation.x=-Math.PI/2; mkRing.scale.setScalar(.28); mkPole.position.y=1.1; mk.add(mkRing,mkPole); mk.visible=false; S.add(mk);
function floorHit(){ const f=fwd(); if(f.y>-.08)return null; const k=cam.position.y/-f.y, p=cam.position.clone().addScaledVector(f,k); p.y=0; return flat(p.x,p.z)<7&&flat(p.x,p.z)>.5?p:null }
function setMark(v){ G.mark=v; document.body.classList.toggle('mark',v); mk.visible=false; for(const c of CORNERS)c.pole.visible=v }
function addCorner(side){ const p=floorHit(); if(!p){say('Aim lower, at the floor');setTimeout(()=>G.mark||say(''),1200);return null} const l=flat(p.x,p.z), a=V((p.x-cam.position.x)/l,0,(p.z-cam.position.z)/l), s=V(-a.z*side,0,a.x*side);   // s = phía có tường che
  const W=2.4, wall=new T.Mesh(new T.PlaneGeometry(W,2.6),new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})); wall.position.set(p.x+s.x*W/2,1.3,p.z+s.z*W/2); wall.rotation.y=Math.atan2(-a.x,-a.z); wall.renderOrder=-5; S.add(wall); wall.updateMatrixWorld();
  const pole=mkPole.clone(); pole.position.set(p.x,1.1,p.z); pole.visible=false; S.add(pole); const c={p,a,s,side,wall,pole,busy:false}; CORNERS.push(c); if(CORNERS.length>8){const o=CORNERS.shift();S.remove(o.wall,o.pole)} G.want=c; setMark(false); say(''); G.next=.3; tone(500,1000,.15,.3); return c }

// ---------- ván chơi ----------
function spawn(how,kind,at){ how=how||nextHow(); kind=kind||pick(KINDS); if(!at&&how==='corner'){ const f=CORNERS.filter(c=>!c.busy); if(!f.length)how='puddle'; else at=pick(f) } const z=new Zom(kind,how,at||anywhere()); Z.push(z); return z }
function clear(){ Z.forEach(z=>z.gone||z.kill()); Z.length=0; FX.forEach(f=>f.end()); FX.length=0; hud.querySelectorAll('.ov,.pop').forEach(e=>e.remove()) }
function start(){ clear(); Object.assign(G,{on:true,mark:false,t:60,score:0,life:3,next:.5,heads:0,hits:0,hold:false}); bag=[]; document.body.className='play'; drawLife(); say('') }
function finish(win){ if(!G.on)return; G.on=false; G.hold=false; document.body.className='end'; $('#endT').textContent=win?'TIME!':'THEY GOT YOUR HEARTS!'; $('#endS').textContent=`Score ${G.score}  ·  Head shots ${G.heads}`; clear() }
function drawLife(){ $('#life').innerHTML=[0,1,2].map(i=>`<svg viewBox="0 0 32 30" class="${i<G.life?'':'off'}"><path d="M16 28C5 19 2 14 2 9a7 7 0 0 1 14-2a7 7 0 0 1 14 2c0 5-3 10-14 19Z"/></svg>`).join('') }
let arrowsH='';
function step(dt){ G.cool-=dt; if(G.hold)shoot();
  if(G.mark){ const p=floorHit(); mk.visible=!!p; if(p)mk.position.copy(p); say(p?'Aim at the bottom of a wall corner':'Aim lower, at the floor') }
  else { if(G.on){ G.t-=dt; G.next-=dt; const live=Z.filter(z=>!z.dead&&z.st!=='gone').length, max=G.t>42?1:G.t>20?2:3; if(G.want&&!G.want.busy){spawn('corner',null,G.want);G.want=null;G.next=2} else if(live<max&&G.next<=0){spawn();G.next=rnd(1,2.2)} if(G.t<=0){finish(true);return} }
    for(const z of [...Z])z.update(dt); for(let i=Z.length-1;i>=0;i--)if(Z[i].gone)Z.splice(i,1); }
  for(let i=FX.length-1;i>=0;i--){const f=FX[i];if(!f.up(dt)){FX.splice(i,1);f.end()}}
  if(!G.on)return; const a=G.mark?null:aimed(), c=a?(a.head?'head':'body'):''; if($('#ret').dataset.a!==c)$('#ret').dataset.a=c; $('#score').textContent=G.score; const s=Math.max(0,Math.ceil(G.t)); $('#time').textContent=s>59?'1:00':'0:'+String(s).padStart(2,'0');
  let h=''; const half=Math.atan(1/cam.projectionMatrix.elements[0]); for(const z of Z){ if(z.dead||z.st==='gone'||z.st==='hide')continue; const w=relYaw(z); if(Math.abs(w)>half*.92)h+=`<i class="${w<0?'l':'r'}" style="top:${Math.round(44+z.dist*3)}%"><svg viewBox="0 0 40 40"><path d="M8 4L34 20L8 36L14 20Z"/></svg></i>` } if(h!==arrowsH)$('#arrows').innerHTML=arrowsH=h }

// ---------- khung hình ----------
let last=0, fps=0, fc=0, ft=0; function tick(){ const n=performance.now(), dt=Math.min(.05,(n-last)/1000); last=n; fc++; if(n-ft>1000){fps=Math.round(fc*1000/(n-ft));fc=0;ft=n;$('#dbg').textContent=`${G.mode} · ${G.status} · ${fps} fps · moved ${G.moved.toFixed(1)}`} cam.updateMatrixWorld(); if(!api.pause)step(dt); R.render(S,cam) }
function size(){ R.setPixelRatio(Math.min(devicePixelRatio||1,1.5)); R.setSize(innerWidth,innerHeight,false); const f=$('#feed'), k=Math.min(devicePixelRatio||1,1.25); if(G.mode!=='STAND'){ f.width=Math.round(innerWidth*k); f.height=Math.round(innerHeight*k) } else fovStand() }
addEventListener('resize',()=>{size();setTimeout(size,400)}); addEventListener('orientationchange',()=>setTimeout(size,500));

// ----- STAND: con quay + <video> -----
const eul=new T.Euler(), qz=new T.Quaternion(), qx=new T.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2), Zax=V(0,0,1), D2R=Math.PI/180; let ori=null;
const screenA=()=>((screen.orientation&&screen.orientation.angle)??window.orientation??0)*D2R;
function onOri(e){ if(e.beta==null)return; ori=e; }
function fromGyro(){ if(!ori)return; eul.set(ori.beta*D2R,ori.alpha*D2R,-ori.gamma*D2R,'YXZ'); const q=new T.Quaternion().setFromEuler(eul).multiply(qx).multiply(qz.setFromAxisAngle(Zax,-screenA())); cam.quaternion.slerp(q,.6) }
function fovStand(){ const v=$('#vid'), vw=v.videoWidth||4, vh=v.videoHeight||3, W=innerWidth, H=innerHeight, k=Math.max(W/vw,H/vh), long=Math.tan(30*D2R), per=long/(Math.max(vw,vh)/2); cam.fov=2*Math.atan(H/k/2*per)/D2R; cam.aspect=W/H; cam.updateProjectionMatrix() }   // cạnh dài của camera ~60°, cắt theo khung phủ kín
async function runStand(){ G.mode='STAND'; G.status='gyro'; const v=$('#vid'); const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}}); v.srcObject=s; v.hidden=false; $('#feed').hidden=true; await v.play(); addEventListener('deviceorientation',onOri); size(); v.addEventListener('resize',size);
  cam.position.set(0,EYE,0); const lp=()=>{fromGyro();tick();requestAnimationFrame(lp)}; lp(); setTimeout(()=>{if(!ori)say('Motion is off. Reload and tap Allow.')},2500); begin() }

// ----- WALK: 8th Wall -----
let xrFrames=0, okAt=0;
function runWalk(){ G.mode='WALK'; G.status='starting'; $('#feed').hidden=false; size(); const c=$('#feed'); say('Move the iPad slowly, look at the floor');
  XR8.XrController.configure({scale:'responsive'});
  XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(),XR8.XrController.pipelineModule(),{ name:'zombie',
    onStart(){ XR8.XrController.updateCameraProjectionMatrix({origin:{x:0,y:EYE,z:0},facing:{w:1,x:0,y:0,z:0},cam:{pixelRectWidth:c.width,pixelRectHeight:c.height,nearClipPlane:.05,farClipPlane:60}}) },
    onUpdate({processCpuResult:r}){ const q=r&&r.reality; if(!q||!q.rotation)return; xrFrames++; cam.quaternion.set(q.rotation.x,q.rotation.y,q.rotation.z,q.rotation.w); cam.position.set(q.position.x,q.position.y,q.position.z); cam.projectionMatrix.fromArray(q.intrinsics); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); G.moved=Math.hypot(q.position.x,q.position.z);
      G.status=q.trackingStatus+(q.trackingReason==='INITIALIZING'?' init':''); if(q.trackingStatus==='NORMAL'){ if(!okAt)okAt=performance.now(); if(!G.ready&&performance.now()-okAt>900)begin() } else if(!G.ready)okAt=0 },
    onRender(){ tick() },
    onCameraStatusChange({status}){ if(status==='failed')fail('Camera is off. Allow it in Safari, then reload.') },
    onException(e){ console.error(e); G.status='error' } }]);
  XR8.run({canvas:c,allowedDevices:XR8.XrConfig.device().ANY});
  setTimeout(()=>{ if(!G.ready&&xrFrames>20)begin() },9000);   // chưa "NORMAL" vẫn cho chơi
  setTimeout(()=>{ if(!xrFrames&&G.mode==='WALK')fail('Tracking did not start. Reload and try STAND STILL.') },14000) }
function begin(){ if(G.ready)return; G.ready=true; start() }
function fail(t){ document.body.className='fail'; $('#failT').textContent=t }
async function ask(){ const rs=await Promise.all([window.DeviceMotionEvent,window.DeviceOrientationEvent].filter(K=>K&&K.requestPermission).map(K=>K.requestPermission())); if(rs.some(r=>r!=='granted')){ throw new Error('Motion is off. Close Safari, open again and tap Allow.') } }
async function launch(walk){ audio(); document.body.className='wait'; try{ await ask(); if(walk&&!window.XR8){ say('Loading…'); await new Promise((ok,no)=>{const t=Date.now(),i=setInterval(()=>{if(window.XR8){clearInterval(i);ok()}else if(Date.now()-t>20000){clearInterval(i);no(new Error('Could not load tracking. Reload and try STAND STILL.'))}},100)}) } if(walk&&XR8.loadChunk)await XR8.loadChunk('slam'); walk?runWalk():await runStand() }catch(e){ console.warn(e); fail(e.name==='NotAllowedError'?'Camera is off. Allow it in Safari, then reload.':e.message||String(e)) } }

// ---------- nút ----------
const tap=(s,f)=>$(s).addEventListener('click',f);
tap('#walk',()=>launch(true)); tap('#stand',()=>launch(false)); tap('#again',start); tap('#reload',()=>location.reload());
document.querySelectorAll('[data-place]').forEach(b=>b.addEventListener('click',()=>{G.place=b.dataset.place;document.querySelectorAll('[data-place]').forEach(q=>q.setAttribute('aria-pressed',q===b))}));
const sb=$('#shoot'); sb.addEventListener('pointerdown',e=>{e.preventDefault();G.hold=true;shoot()}); for(const n of ['pointerup','pointercancel','pointerleave'])sb.addEventListener(n,()=>G.hold=false);
tap('#swap',()=>setGun(GUNS[(GUNS.indexOf(gun)+1)%GUNS.length])); tap('#corner',()=>setMark(true)); tap('#ml',()=>addCorner(-1)); tap('#mr',()=>addCorner(1)); tap('#mx',()=>{setMark(false);say('')});
document.addEventListener('contextmenu',e=>e.preventDefault()); document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false}); document.addEventListener('gesturestart',e=>e.preventDefault());
setGun('water'); drawLife(); size();
const api=window.__z={G,Z,FX,CORNERS,cam,POSES,step,start,spawn,shoot,addCorner,setMark,aimed,setGun,launch,pause:false,ready:()=>Object.keys(zMask).length===3,render:()=>{cam.updateMatrixWorld();R.render(S,cam)},get gun(){return gun},get xr(){return xrFrames}};
})();
