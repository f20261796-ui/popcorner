"use strict";
/* photo booth */
const idb={ p:null, open(){ return this.p||(this.p=new Promise((res,rej)=>{ const r=indexedDB.open('popcorner',1); r.onupgradeneeded=()=>r.result.createObjectStore('photos',{keyPath:'id'}); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); })); },
  async tx(mode,fn){ const d=await this.open(); return new Promise((res,rej)=>{ const t=d.transaction('photos',mode); const r=fn(t.objectStore('photos')); t.oncomplete=()=>res(r&&r.result); t.onerror=()=>rej(t.error); }); },
  put(v){ return this.tx('readwrite',s=>s.put(v)); }, all(){ return this.tx('readonly',s=>s.getAll()); }, del(id){ return this.tx('readwrite',s=>s.delete(id)); } };
const UNIT={
  blob:'M.52,.02 C.74,0 .95,.14 .98,.4 C1.01,.64 .88,.92 .6,.98 C.34,1.03 .08,.9 .02,.62 C-.03,.36 .14,.06 .52,.02Z',
  star:'M.5,.02 C.56,.2 .62,.3 .8,.34 L.98,.38 C.86,.52 .78,.6 .8,.78 L.82,.97 C.66,.89 .58,.84 .5,.84 C.42,.84 .34,.89 .18,.97 L.2,.78 C.22,.6 .14,.52 .02,.38 L.2,.34 C.38,.3 .44,.2 .5,.02Z' };
function unitPath(shape){ const p=new Path2D();
  if(UNIT[shape]) return new Path2D(UNIT[shape]);
  if(shape==='circle'){ p.arc(.5,.5,.5,0,Math.PI*2); return p; }
  if(shape==='flower'){ [[.5,.5,.3],[.5,.22,.22],[.5,.78,.22],[.24,.36,.22],[.76,.36,.22],[.24,.64,.22],[.76,.64,.22]].forEach(([x,y,r])=>{ p.moveTo(x+r,y); p.arc(x,y,r,0,Math.PI*2); }); return p; }
  if(shape==='burst'){ const n=14; for(let i=0;i<n*2;i++){ const a=Math.PI*i/n-Math.PI/2, r=i%2?.42:.5; const x=.5+Math.cos(a)*r, y=.5+Math.sin(a)*r; i?p.lineTo(x,y):p.moveTo(x,y); } p.closePath(); return p; }
  const rr=shape==='tv'?.14:.3; p.roundRect?p.roundRect(0,0,1,1,rr):p.rect(0,0,1,1); return p; }
function drawBubble(g,who,x,y,s){ const c=cams[who], el=camEls[who]; const v=el&&el.querySelector('video'); const shape=c.shape, h=shape==='tv'?s*.75:s; const path=unitPath(shape);
  g.save(); g.shadowColor='rgba(0,0,0,.6)'; g.shadowBlur=48; g.shadowOffsetY=18; g.translate(x,y); g.scale(s,h); g.fillStyle='#0c0b0f'; g.fill(path); g.restore();
  g.save(); g.translate(x,y); g.scale(s,h); g.lineWidth=8/s; g.strokeStyle=c.color; g.stroke(path); g.restore();
  g.save(); g.translate(x,y); g.scale(s,h); g.clip(path); g.setTransform(1,0,0,1,0,0);
  const on=who===role?camOn:people.get(who)?.cam;
  if(v&&v.videoWidth&&on){ const vw=v.videoWidth, vh=v.videoHeight, ar=s/h; let sw=vw, sh=vw/ar; if(sh>vh){ sh=vh; sw=vh*ar; } const sx=(vw-sw)/2, sy=(vh-sh)/2;
    if(who===role&&c.mirror){ g.translate(x+s,y); g.scale(-1,1); g.drawImage(v,sx,sy,sw,sh,0,0,s,h); } else g.drawImage(v,sx,sy,sw,sh,x,y,s,h); }
  else { g.fillStyle=c.color; g.fillRect(x,y,s,h); g.fillStyle='#fff'; g.font=`600 ${s*.38}px Geist, sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText((camLabel(who)[0]||'?').toUpperCase(),x+s/2,y+h/2); }
  g.restore(); }
function snap(){ const cv=document.createElement('canvas'); cv.width=1200; cv.height=900; const g=cv.getContext('2d');
  const frame=()=>{ g.beginPath(); if(g.roundRect) g.roundRect(40,40,1120,660,28); else g.rect(40,40,1120,660); };
  g.fillStyle='#0c0b0f'; g.fillRect(0,0,1200,900);
  g.save(); frame(); g.clip();
  const gr=g.createRadialGradient(600,140,30,600,420,780); gr.addColorStop(0,'#3a2a12'); gr.addColorStop(.55,'#17121a'); gr.addColorStop(1,'#0c0b0f'); g.fillStyle=gr; g.fillRect(40,40,1120,660);
  const beam=g.createLinearGradient(0,40,0,700); beam.addColorStop(0,'rgba(255,236,226,.15)'); beam.addColorStop(1,'rgba(255,236,226,0)'); g.fillStyle=beam;
  g.beginPath(); g.moveTo(470,40); g.lineTo(730,40); g.lineTo(1040,700); g.lineTo(160,700); g.closePath(); g.fill();
  g.fillStyle='rgba(255,255,255,.05)'; for(let i=0;i<1400;i++) g.fillRect(40+Math.random()*1120,40+Math.random()*660,1.5,1.5);
  g.restore(); g.strokeStyle='rgba(255,255,255,.09)'; g.lineWidth=2; frame(); g.stroke();
  const seats=SEATS.filter(w=>camEls[w]), n=seats.length, cols=n<3?2:3, rows=Math.ceil(n/cols), s=[0,440,440,320,280,280,280][n];
  seats.forEach((w,i)=>{ const row=Math.floor(i/cols), inRow=Math.min(cols,n-row*cols), gapX=(1120-inRow*s)/(inRow+1), gapY=(660-rows*s)/(rows+1); drawBubble(g,w,40+gapX+(i%cols)*(s+gapX),40+gapY+row*(s+gapY)+(cams[w].shape==='tv'?s/8:0),s); });
  g.textAlign='center'; g.textBaseline='alphabetic'; g.fillStyle='#f4f0eb'; const names=seats.map(camLabel).join(', '); g.font=`600 ${Math.min(56,1900/names.length)}px Geist, sans-serif`; g.fillText(names,600,806);
  g.font='500 24px Geist, sans-serif'; g.fillStyle='#8a8392'; g.fillText('PopCorner  ·  '+new Date().toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}),600,856);
  return cv.toDataURL('image/jpeg',.9); }
let boothBusy=false;
async function booth(){ if(boothBusy) return; boothBusy=true; closePops(); const cd=document.createElement('div'); cd.className='countdown'; stg.appendChild(cd);
  for(const n of ['3','2','1']){ cd.innerHTML=`<span>${n}</span>`; sfx.beep(); await new Promise(r=>setTimeout(r,1000)); } cd.remove();
  const url=snap(); sfx.shutter(); const f=document.createElement('div'); f.className='flash'; stg.appendChild(f); setTimeout(()=>f.remove(),650);
  try{ await idb.put({id:uid(),ts:Date.now(),url}); toast('Snapshot saved'); }catch{ toast('Snapshot taken, but this browser blocked saving it'); lastShot=url; }
  boothBusy=false; }
let lastShot=null, curPhoto=null;
async function openWall(){ openModal('#wallM'); $('#wallView').hidden=true; $('#wall').hidden=false; let list=[]; try{ list=await idb.all(); }catch{} if(lastShot) list.push({id:'tmp',ts:Date.now(),url:lastShot});
  list.sort((a,b)=>b.ts-a.ts); $('#wallEmpty').hidden=!!list.length; const w=$('#wall'); w.innerHTML='';
  wallList=list; list.forEach((p,i)=>{ const im=new Image(); im.src=p.url; im.alt='photo from '+new Date(p.ts).toLocaleDateString(); im.onclick=()=>openPhoto(i); w.appendChild(im); }); }
let wallList=[], wallIdx=0;
function openPhoto(i){ if(!wallList.length) return; wallIdx=(i+wallList.length)%wallList.length; const p=wallList[wallIdx]; curPhoto=p;
  $('#bigPhoto').src=p.url; $('#dlPhoto').href=p.url; $('#dlPhoto').download='popcorner-'+new Date(p.ts).toISOString().slice(0,10)+'.jpg';
  $('#prevPhoto').hidden=$('#nextPhoto').hidden=wallList.length<2; $('#wallView').hidden=false; $('#wall').hidden=true; }
$('#prevPhoto').onclick=()=>openPhoto(wallIdx-1); $('#nextPhoto').onclick=()=>openPhoto(wallIdx+1);
$('#backWall').onclick=()=>{ $('#wallView').hidden=true; $('#wall').hidden=false; };
$('#delPhoto').onclick=async()=>{ if(curPhoto){ if(curPhoto.id==='tmp') lastShot=null; else { try{ await idb.del(curPhoto.id); }catch{} } } openWall(); };
