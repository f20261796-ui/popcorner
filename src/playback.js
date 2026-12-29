"use strict";
/* ---- same file + sync
   The old sync guessed network delay from the two laptops' clocks (Date.now), hard-seeked on any drift over 0.6s,
   and ignored its own events for a fixed 400ms, so a slow seek could echo back and forth.
   Now: delay = half the measured ping time, small drift is fixed by nudging speed a few percent (no hitch),
   only big jumps seek, and each play/pause/seek/rate change we make ourselves is skipped exactly once. */
let pingIv=null, baseRate=1;
function ping(){ send({t:'ping',ts:performance.now()}); }
function gotPong(ts,p){ const r=(performance.now()-ts)/1000; if(!(r>=0&&r<5)) return; p.rtts.push(r); if(p.rtts.length>7) p.rtts.shift(); const s=[...p.rtts].sort((a,b)=>a-b); p.rtt=s[s.length>>1]; }
function startPings(){ [0,700,1400].forEach(d=>setTimeout(ping,d)); clearInterval(pingIv); pingIv=setInterval(()=>{ if(anyone()) ping(); },15000); }
const quiet={play:[],pause:[],seeked:[],ratechange:[]};
function hush(ev){ quiet[ev].push(performance.now()+2500); }
function hushed(ev){ const q=quiet[ev], now=performance.now(); while(q.length&&q[0]<now) q.shift(); if(!q.length) return false; q.shift(); return true; }
function setRate(r){ if(Math.abs(fileVid.playbackRate-r)<1e-3) return; hush('ratechange'); fileVid.playbackRate=r; }
let ownSeek=null; // where we moved ourselves to. A slow jump can finish late, so match by place, not by time
function seekTo(t){ ownSeek=Math.max(0,t); fileVid.currentTime=ownSeek; }
function playQuiet(){ if(!fileVid.paused) return; hush('play'); fileVid.play().catch(()=>{ hushed('play'); $('#unmuteBtn').hidden=false; }); }
function pauseQuiet(){ if(fileVid.paused) return; hush('pause'); fileVid.pause(); }
function sendSync(a){ send({t:'sync',a,time:fileVid.currentTime,paused:fileVid.paused,rate:baseRate,at:Date.now()}); }
function pickFile(){ $('#fileIn').value=''; $('#fileIn').click(); }
$('#fileIn').onchange=e=>{ const f=e.target.files[0]; if(!f) return; if(screenStream) stopShare();
  if(fileVid.src) URL.revokeObjectURL(fileVid.src); fileVid.src=URL.createObjectURL(f); fileMeta={name:f.name}; fileVid.muted=false;
  send({t:'file',name:f.name}); showStage(); toast('Loaded “'+f.name+'”. Press play and it plays for everyone.',3200,true);
  const odd=others().find(p=>p.file&&p.file!==f.name); if(odd) toast(odd.name+' picked a different file: “'+odd.file+'”',5000,true);
  fileVid.addEventListener('loadedmetadata',()=>send({t:'sync',a:'ask'}),{once:true}); };
function closeFile(){ fileVid.pause(); if(fileVid.src) URL.revokeObjectURL(fileVid.src); fileVid.removeAttribute('src'); fileVid.load(); fileMeta=null; send({t:'fileoff'}); showStage(); }
fileVid.controls=true; fileVid.addEventListener('ended',()=>{ if(typeof openLog==='function') openLog(fileMeta?fileMeta.name.replace(/\.[^.]+$/,'').replace(/[._]+/g,' '):''); });
['play','pause','seeked','ratechange'].forEach(ev=>fileVid.addEventListener(ev,()=>{ if(ev==='seeked'&&ownSeek!=null){ const mine=Math.abs(fileVid.currentTime-ownSeek)<1; ownSeek=null; if(mine) return; } if(hushed(ev)) return;
  if(ev==='ratechange') baseRate=fileVid.playbackRate; else if(ev!=='seeked') setRate(baseRate);
  sendSync(ev); }));
setInterval(()=>{ if(fileMeta && !fileVid.paused && leads(null,p=>p.file)) sendSync('tick'); },4000);
function applySync(m,p){
  if(!fileMeta) return;
  if(m.a==='ask'){ if(fileVid.readyState>0&&leads(p.seat,q=>q.file)) sendSync('state'); return; }
  baseRate=+m.rate||1;
  const plan=syncPlan(m,fileVid.currentTime,p.rtt);
  if(plan.paused) pauseQuiet();
  if(plan.seek!=null) seekTo(plan.seek);
  setRate(plan.rate);
  if(!plan.paused) playQuiet();
  if(m.a==='play') floaty('🍿');
}
