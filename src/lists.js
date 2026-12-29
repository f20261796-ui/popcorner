"use strict";
/* shared lists (wheel + log) with tombstones */
function loadList(k){ return {list:store.get(k,[]), del:store.get(k+'Del',[])}; }
function saveList(k,d){ store.set(k,d.list); store.set(k+'Del',d.del.slice(-300)); }
/* spin wheel */
let wheel=loadList('wheel'), wheelRot=0, spinning=false, lastPick='';
const WCOL=[['#e09a12','#1b1204'],['#24212a','#f4f0eb'],['#e8e1d9','#17151a'],['#332e3a','#f4f0eb']];
function drawWheel(){ const cv=$('#wheelCv'), g=cv.getContext('2d'), n=wheel.list.length, R=296, cx=320, cy=320; g.clearRect(0,0,640,640);
  g.beginPath(); g.arc(cx,cy,R+14,0,Math.PI*2); g.fillStyle='#0c0b0f'; g.fill(); g.lineWidth=2; g.strokeStyle='rgba(255,255,255,.12)'; g.stroke();
  if(!n){ g.beginPath(); g.arc(cx,cy,R,0,Math.PI*2); g.fillStyle='#1c1a20'; g.fill(); g.fillStyle='#8a8392'; g.font='500 28px Geist, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('Add a few movies below',cx,cy); return; }
  const seg=Math.PI*2/n;
  wheel.list.forEach((it,i)=>{ let k=i%WCOL.length; if(n>1&&i===n-1&&k===0) k=2; const [bg,fg]=WCOL[k]; const a0=wheelRot+i*seg;
    g.beginPath(); g.moveTo(cx,cy); g.arc(cx,cy,R,a0,a0+seg); g.closePath(); g.fillStyle=bg; g.fill(); g.lineWidth=3; g.strokeStyle='#0c0b0f'; g.stroke();
    g.save(); g.translate(cx,cy); g.rotate(a0+seg/2); g.textAlign='right'; g.textBaseline='middle'; g.fillStyle=fg;
    const fs=Math.max(18,Math.min(30,260/Math.max(6,it.text.length)*1.5)); g.font=`600 ${fs}px Geist, sans-serif`; let t=it.text; if(t.length>18) t=t.slice(0,17)+'…'; g.fillText(t,R-26,0); g.restore(); });
  g.beginPath(); g.arc(cx,cy,44,0,Math.PI*2); g.fillStyle='#0c0b0f'; g.fill(); g.lineWidth=2; g.strokeStyle='rgba(255,255,255,.16)'; g.stroke();
  g.beginPath(); g.arc(cx,cy,11,0,Math.PI*2); g.fillStyle='#ffc857'; g.fill(); }
function renderIdeas(){ const box=$('#ideas'); box.innerHTML=''; wheel.list.forEach(it=>{ const d=document.createElement('span'); d.className='idea'; const s=document.createElement('span'); s.textContent=it.text; const x=document.createElement('button'); x.textContent='✕'; x.setAttribute('aria-label','remove '+it.text);
  x.onclick=()=>{ wheel.list=wheel.list.filter(z=>z.id!==it.id); wheel.del.push(it.id); saveList('wheel',wheel); send({t:'wheel',data:wheel}); renderIdeas(); drawWheel(); }; d.append(s,x); box.appendChild(d); }); }
function openWheel(){ openModal('#wheelM'); renderIdeas(); drawWheel(); }
$('#ideaForm').onsubmit=e=>{ e.preventDefault(); const t=$('#ideaIn').value.trim(); if(!t) return; $('#ideaIn').value=''; wheel.list.push({id:uid(),text:t,by:myName,ts:Date.now()}); saveList('wheel',wheel); send({t:'wheel',data:wheel}); renderIdeas(); drawWheel(); };
$('#spinBtn').onclick=()=>{ if(spinning) return; if(wheel.list.length<2){ toast('add at least 2 ideas first'); return; } const idx=Math.floor(Math.random()*wheel.list.length), extra=.15+Math.random()*.7, turns=5+Math.floor(Math.random()*3);
  send({t:'spin',idx,extra,turns,list:wheel.list}); spin(idx,extra,turns); };
function spin(idx,extra,turns){ const n=wheel.list.length, seg=Math.PI*2/n; spinning=true; $('#wheelResult').textContent=''; $('#wheelToLog').hidden=true;
  const start=wheelRot, base=-Math.PI/2-(idx+extra)*seg; let end=base; while(end>start-turns*Math.PI*2) end-=Math.PI*2; const dur=4800, t0=performance.now(); let lastSeg=null;
  (function step(now){ const p=Math.min(1,(now-t0)/dur), e=1-Math.pow(1-p,4); wheelRot=start+(end-start)*e; drawWheel();
    const cur=Math.floor(((-Math.PI/2-wheelRot)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)/seg); if(cur!==lastSeg){ lastSeg=cur; sfx.tick(); }
    if(p<1) requestAnimationFrame(step); else { spinning=false; lastPick=wheel.list[idx].text; $('#wheelResult').textContent='Tonight: '+lastPick; $('#wheelToLog').hidden=false; sfx.jingle(); for(let i=0;i<10;i++) setTimeout(()=>floaty(['🎉','🍿','✨','👏'][i%4]),i*120); } })(t0); }
$('#wheelToLog').onclick=()=>{ $('#wheelM').hidden=true; openLog(lastPick); };

/* movie log */
let movieLog=loadList('log'), myStars=0;
for(let i=1;i<=5;i++){ const b=document.createElement('button'); b.type='button'; b.innerHTML='<svg class="ic"><use href="#i-star"/></svg>'; b.setAttribute('aria-label',i+(i>1?' stars':' star')); b.onclick=()=>{ myStars=i; paintStars(); }; $('#logStars').appendChild(b); }
function paintStars(){ [...$('#logStars').children].forEach((b,i)=>b.classList.toggle('on',i<myStars)); }
function openLog(prefill){ openModal('#logM'); $('#logTitle').value=prefill||''; $('#logReview').value=''; myStars=0; paintStars(); renderLog(); if(prefill) $('#logReview').focus(); }
function renderLog(){ const box=$('#logs'); box.innerHTML=''; if(!movieLog.list.length){ box.innerHTML='<p class="hintp" style="padding-top:14px">Nothing logged yet. Rate a film here after you watch it.</p>'; return; }
  [...movieLog.list].reverse().forEach(it=>{ const c=document.createElement('div'); c.className='logcard'; const h=document.createElement('h4'); h.textContent=it.title; const d=document.createElement('div'); d.className='date'; d.textContent=new Date(it.ts).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
    c.append(h,d); Object.entries(it.reviews||{}).forEach(([who,r])=>{ const rv=document.createElement('div'); rv.className='rv'; const b=document.createElement('b'); b.textContent=who+' '; const hs=document.createElement('span'); hs.className='hrts'; const hn=Math.max(0,Math.min(5,+r.h||0)); hs.innerHTML=Array.from({length:5},(_,j)=>'<svg class="ic'+(j<hn?'':' no')+'"><use href="#i-star"/></svg>').join(''); rv.append(b,hs); if(r.txt) rv.append(document.createTextNode('“'+r.txt+'”')); c.appendChild(rv); });
    const x=document.createElement('div'); x.className='x'; const add=document.createElement('button'); add.textContent=(it.reviews&&it.reviews[myName])?'Edit mine':'Add my review'; add.onclick=()=>{ $('#logTitle').value=it.title; const r=(it.reviews||{})[myName]; myStars=r?r.h:0; $('#logReview').value=r?r.txt:''; paintStars(); $('#logM .card').scrollTop=0; $('#logReview').focus(); };
    const del=document.createElement('button'); del.innerHTML='<svg class="ic" style="width:14px;height:14px"><use href="#i-trash-2"/></svg>'; del.setAttribute('aria-label','Delete'); del.onclick=()=>{ movieLog.list=movieLog.list.filter(z=>z.id!==it.id); movieLog.del.push(it.id); saveList('log',movieLog); send({t:'logset',data:movieLog}); renderLog(); };
    x.append(add,del); c.appendChild(x); box.appendChild(c); }); }
$('#logForm').onsubmit=e=>{ e.preventDefault(); const title=$('#logTitle').value.trim(); if(!title){ toast('Enter a film title'); return; } if(!myStars){ toast('Choose a rating first'); return; }
  let it=movieLog.list.find(z=>z.title.toLowerCase()===title.toLowerCase()); if(!it){ it={id:uid(),title,ts:Date.now(),reviews:{}}; movieLog.list.push(it); }
  it.reviews={...(it.reviews||{}),[myName]:{h:myStars,txt:$('#logReview').value.trim()}}; saveList('log',movieLog); send({t:'logset',data:{list:[it],del:[]}});
  $('#logReview').value=''; myStars=0; paintStars(); renderLog(); toast('Saved to the watch log'); };
