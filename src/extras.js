"use strict";
/* FUN */
const stg=$('#stage'), fxl=$('#fxLayer');
const otherOf=()=>{ const o=others(); return o.length?o[Math.floor(Math.random()*o.length)].seat:null; };
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
(function addStageBits(){ stg.insertAdjacentHTML('beforeend',`<div class="timerchip" id="timerChip" hidden></div>
  <div class="interm" id="interm" hidden><div class="card"><h2>Intermission</h2><p class="hintp">Playback is paused for everyone.</p><div class="row"><button class="btn primary" id="intermDone"><svg class="ic"><use href="#i-play"/></svg>Back to the movie</button></div></div></div>`); })();
function openModal(id){ closePops(); $(id).hidden=false; }
document.querySelectorAll('.modal [data-close]').forEach(b=>b.onclick=()=>{ b.closest('.modal').hidden=true; });
document.querySelectorAll('#wheelM,#logM,#wallM').forEach(m=>m.addEventListener('pointerdown',e=>{ if(e.target===m) m.hidden=true; }));

/* sound engine (all synthesized) */
const sfx=(()=>{
  const C=()=>audioCtx();
  function env(g,t,a,peak,d){ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+a); g.gain.exponentialRampToValueAtTime(0.0001,t+a+d); }
  function tone({type='sine',f0=440,f1=null,dur=.3,gain=.2,at=0,attack=.01,filter=null,q=1}){ const c=C(); if(!c) return; const t=c.currentTime+at;
    const o=c.createOscillator(), g=c.createGain(); o.type=type; o.frequency.setValueAtTime(f0,t); if(f1) o.frequency.exponentialRampToValueAtTime(f1,t+dur);
    let n=o; if(filter){ const f=c.createBiquadFilter(); f.type=filter[0]; f.frequency.value=filter[1]; f.Q.value=q; o.connect(f); n=f; }
    n.connect(g).connect(c.destination); env(g,t,attack,gain,dur); o.start(t); o.stop(t+attack+dur+.05); return o; }
  let nb=null; function noiseBuf(){ const c=C(); if(nb) return nb; nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate); const d=nb.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return nb; }
  function noise({dur=.2,gain=.2,at=0,type='bandpass',f=1000,f1=null,q=1,attack=.005}){ const c=C(); if(!c) return; const t=c.currentTime+at;
    const s=c.createBufferSource(); s.buffer=noiseBuf(); const fl=c.createBiquadFilter(); fl.type=type; fl.frequency.setValueAtTime(f,t); if(f1) fl.frequency.exponentialRampToValueAtTime(f1,t+dur); fl.Q.value=q;
    const g=c.createGain(); s.connect(fl).connect(g).connect(c.destination); env(g,t,attack,gain,dur); s.start(t); s.stop(t+dur+attack+.05); }
  function voice(f0,f1,dur,formants,at=0,gain=.18,vib=5){ const c=C(); if(!c) return; const t=c.currentTime+at; const o=c.createOscillator(); o.type='sawtooth';
    o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
    const l=c.createOscillator(), lg=c.createGain(); l.frequency.value=vib; lg.gain.value=f0*.03; l.connect(lg).connect(o.frequency);
    const g=c.createGain(); env(g,t,.06,gain,dur); g.connect(c.destination);
    formants.forEach(([ff,qq,gg])=>{ const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=ff; bp.Q.value=qq; const fg=c.createGain(); fg.gain.value=gg; o.connect(bp).connect(fg).connect(g); });
    o.start(t); l.start(t); o.stop(t+dur+.1); l.stop(t+dur+.1); }
  return {
    whoosh(){ noise({dur:.35,gain:.12,f:2400,f1:500,q:2}); },
    bonk(){ tone({f0:320,f1:70,dur:.18,gain:.35}); tone({type:'square',f0:900,f1:300,dur:.05,gain:.08}); },
    jingle(){ [523,659,784,1047,784,1047].forEach((f,i)=>tone({type:'triangle',f0:f,dur:.16,gain:.18,at:i*.12})); noise({dur:.6,gain:.05,type:'highpass',f:6000,at:.6}); },
    ding(){ tone({f0:1320,dur:1.4,gain:.2}); tone({f0:1760,dur:1.2,gain:.12,at:.15}); },
    shutter(){ noise({dur:.04,gain:.4,type:'highpass',f:2000}); noise({dur:.06,gain:.3,type:'highpass',f:1500,at:.09}); },
    tick(){ tone({type:'square',f0:1900,dur:.015,gain:.05}); },
    beep(){ tone({type:'square',f0:880,dur:.08,gain:.08}); },
    laugh(){ for(let i=0;i<6;i++) voice(340-i*18,300-i*18,.11,[[900,5,1],[1500,7,.4]],i*.17,.22,0); },
    drumroll(){ for(let i=0;i<38;i++) noise({dur:.035,gain:.08+Math.random()*.1,f:1700,q:1.5,at:i*.042}); noise({dur:1.3,gain:.25,type:'highpass',f:4000,at:1.62}); tone({f0:110,f1:50,dur:.3,gain:.5,at:1.6}); },
    badum(){ tone({f0:190,f1:90,dur:.16,gain:.5}); tone({f0:150,f1:70,dur:.2,gain:.5,at:.2}); noise({dur:1.1,gain:.22,type:'highpass',f:7000,at:.45}); },
    airhorn(){ [[0,.16],[.22,.16],[.44,.75]].forEach(([at,d])=>{ [466,470,233].forEach(f=>tone({type:'sawtooth',f0:f,f1:f*.97,dur:d,gain:.07,at,filter:['lowpass',2800]})); }); },
    boing(){ tone({f0:180,f1:700,dur:.4,gain:.25}); },
  };
})();
const SOUNDS=[['laugh','😂','Haha'],['drumroll','🥁','Drumroll'],['badum','🥁','Rimshot'],['airhorn','📯','Air horn'],['boing','🦘','Boing']];
SOUNDS.forEach(([k,e,l])=>{ const b=document.createElement('button'); b.innerHTML=`<b>${e}</b>${l}`; b.onclick=()=>playSfx(k,true); $('#soundboard').appendChild(b); });
function playSfx(k,mine){ if(!sfx[k]) return; sfx[k](); if(mine) send({t:'sfx',k}); const s=SOUNDS.find(x=>x[0]===k); if(s){ const d=document.createElement('div'); d.className='sfxlabel'; d.textContent=s[1]+' '+s[2];
  d.style.left=(10+Math.random()*60)+'%'; d.style.top=(25+Math.random()*40)+'%'; fxl.appendChild(d); setTimeout(()=>d.remove(),1500); } }

/* fun panel */
let funAnchor=null; function openFun(anchor){ funAnchor=anchor; const p=$('#funPop'); if(!p.hidden){ p.hidden=true; return; } closePops('#funPop'); $('#timerRow').hidden=true; placePop(p,anchor); }
$('#funBtn').onclick=e=>openFun(e.currentTarget);
$('#tCorn').onclick=()=>{ throwCorn(role,otherOf()); };
$('#tTimer').onclick=()=>{ $('#timerRow').hidden=!$('#timerRow').hidden; if(funAnchor&&!$('#funPop').hidden) placePop($('#funPop'),funAnchor); };
document.querySelectorAll('#timerRow [data-m]').forEach(b=>b.onclick=()=>{ const ms=+b.dataset.m*60000; startTimer(ms); send({t:'timer',ms}); closePops(); });
$('#tWheel').onclick=()=>openWheel();
$('#tLog').onclick=()=>openLog('');
$('#tBooth').onclick=()=>{ closePops(); if(!anyone()){ toast('Snapshots need someone else in the room'); return; } send({t:'booth'}); booth(); };
$('#tWall').onclick=()=>openWall();

/* popcorn throwing */
function camCenter(who){ const el=camEls[who]; if(!el) return null; const r=rectOf(who); return {x:r.l+r.w/2,y:r.t+r.h/2,r:r.w/2}; }
function throwCorn(from,to,remote){
  if(!remote){ if(!anyone()){ toast('Nobody else is here yet'); return; } send({t:'throw',from,to}); }
  const a=camCenter(from), b=camCenter(to); if(!a||!b) return;
  const k=document.createElement('div'); k.className='kernel'; k.textContent='🍿'; fxl.appendChild(k);
  const dur=620, peak=-Math.min(Math.max(90,Math.hypot(b.x-a.x,b.y-a.y)*.35),Math.max(40,Math.min(a.y,b.y)-36)), t0=performance.now(); sfx.whoosh();
  (function step(n){ const p=Math.min(1,(n-t0)/dur); const x=a.x+(b.x-a.x)*p, y=a.y+(b.y-a.y)*p+peak*4*p*(1-p);
    k.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) rotate(${p*720}deg) scale(${1+.4*Math.sin(p*Math.PI)})`;
    if(p<1) requestAnimationFrame(step); else { k.remove(); bonk(to); } })(t0);
}
function bonk(who){ const el=camEls[who]; if(!el) return; el.classList.remove('bonk'); void el.offsetWidth; el.classList.add('bonk'); sfx.bonk();
  const c=camCenter(who); for(let i=0;i<7;i++){ const d=document.createElement('div'); d.className='crumb'; d.textContent=Math.random()<.5?'🍿':'✨';
    d.style.left=c.x+'px'; d.style.top=c.y+'px'; const a=Math.random()*Math.PI*2, r=50+Math.random()*60; d.style.setProperty('--dx',Math.cos(a)*r+'px'); d.style.setProperty('--dy',Math.sin(a)*r+'px'); fxl.appendChild(d); setTimeout(()=>d.remove(),850); } }

/* snack timer */
let timerEnd=0, timerIv=null;
function startTimer(ms){ clearInterval(timerIv); const chip=$('#timerChip');
  if(!ms){ timerEnd=0; chip.hidden=true; return; } timerEnd=Date.now()+ms; chip.hidden=false; sfx.beep(); addSys('Intermission in '+Math.round(ms/60000)+' min');
  const upd=()=>{ const left=Math.max(0,timerEnd-Date.now()); const m=Math.floor(left/60000), s=Math.floor(left/1000)%60; chip.textContent=`Intermission in ${m}:${String(s).padStart(2,'0')}`;
    if(left<=0){ clearInterval(timerIv); chip.hidden=true; intermission(); } }; upd(); timerIv=setInterval(upd,500); }
$('#timerChip').onclick=()=>{ startTimer(0); send({t:'timer',ms:0}); toast('Break timer cancelled'); };
function intermission(){ sfx.ding(); $('#interm').hidden=false; floaty('🍿'); floaty('🥤');
  if(fileMeta && !fileVid.paused) fileVid.pause(); if(screenStream) toast('pause your tab ⏸️ so you both stop',5000); }
$('#intermDone').onclick=()=>{ $('#interm').hidden=true; };
