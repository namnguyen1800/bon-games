// «Mắt»: nhận một hình nhỏ + vị trí máy → bảng xa-gần tính bằng mét. Chạy riêng để game không khựng. Không gửi hình đi đâu.
import * as ort from './ort.webgpu.min.mjs';
import {readRoom} from './room.js?v=12302240';
const base=new URL('./',import.meta.url).href; ort.env.wasm.wasmPaths=base; ort.env.wasm.numThreads=1; ort.env.logLevel='error';
let ses=null,kind='',mem={}; const POS={};
const feeds=(a,w,h)=>{const f={pixel_values:new ort.Tensor('float32',a,[1,3,h,w])};if(kind==='gpu')f.pos=new ort.Tensor('float32',POS[w+'x'+h],[1,384,h/14,w/14]);return f};   // pos = bảng vị trí tính sẵn (tools/make_depth_fp16.py)
const M=[.485,.456,.406],D=[.229,.224,.225];
async function get(f){ let c=null; try{c=await caches.open('zombie-eye-1');const h=await c.match(base+f);if(h)return new Uint8Array(await h.arrayBuffer())}catch(e){c=null}
  const r=await fetch(base+f); if(!r.ok)throw new Error(f+' '+r.status); const tot=+r.headers.get('content-length')||5e7, rd=r.body.getReader(), ps=[]; let n=0; for(;;){const {done,value}=await rd.read();if(done)break;ps.push(value);n+=value.length;postMessage({t:'load',p:Math.min(.99,n/tot)})} const b=new Uint8Array(n); let o=0; for(const p of ps){b.set(p,o);o+=p.length} try{c&&await c.put(base+f,new Response(b.slice()))}catch(e){} return b }
async function init(force){ let f16=false; if(force!=='cpu')try{ const a=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'}); f16=!!a&&a.features.has('shader-f16') }catch(e){}
  const tries=f16?[['gpu','depth_fp16.onnx','webgpu'],['cpu','depth_q8.onnx','wasm']]:[['cpu','depth_q8.onnx','wasm']]; let err;
  for(const [k,f,ep] of tries)try{ ses=await ort.InferenceSession.create(await get(f),{executionProviders:[ep],graphOptimizationLevel:'all'}); kind=k; if(k==='gpu')for(const q of ['336x252','252x336'])POS[q]=new Float32Array((await get('pos_'+q+'.bin')).buffer); const s=k==='gpu'?[336,252]:[252,196]; const t=new Float32Array(3*s[0]*s[1]); const o=await ses.run(feeds(t,s[0],s[1])); for(const v of Object.values(o))v.dispose&&v.dispose(); mem={...mem,prior:(k==='gpu'?.76:.66)*(mem.out?1.2:1)}; postMessage({t:'ready',kind,long:s[0],short:s[1]}); return }catch(e){err=e;ses=null;postMessage({t:'note',m:k+': '+(e.message||e)})} throw err }
onmessage=async({data:m})=>{ try{ if(m.t==='init')return await init(m.force); if(m.t==='reset'){mem={prior:(kind==='gpu'?.76:.66)*(m.out?1.2:1),out:m.out};return}
  if(m.t==='img'){ const t0=performance.now(), {w,h}=m, n=w*h, px=new Uint8ClampedArray(m.px), a=new Float32Array(3*n); for(let i=0;i<n;i++)for(let c=0;c<3;c++)a[c*n+i]=(px[i*4+c]/255-M[c])/D[c];
    const o=await ses.run(feeds(a,w,h)), k=Object.keys(o)[0], z=Float32Array.from(await o[k].getData()); o[k].dispose&&o[k].dispose(); const t1=performance.now(), q=readRoom(z,w,h,m.cam,mem);
    postMessage({t:'room',w,h,id:m.id,ms:t1-t0,ms2:performance.now()-t1,scale:q.scale,conf:q.conf,nf:q.nf,spots:q.spots,cells:q.cells,z:q.out.buffer,floor:q.floor.buffer},[q.out.buffer,q.floor.buffer]) } }catch(e){ postMessage({t:'err',m:String(e.message||e),stage:m.t}) } };
