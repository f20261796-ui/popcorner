"use strict";
/* ---------------- live movie stats: press I or tap the status pill ---------------- */
const statsEl=document.createElement('div'); statsEl.className='statschip'; statsEl.hidden=true; $('#stage').appendChild(statsEl);
let statsIv=null; const statsPrev=new WeakMap();
async function vstat(pc,type){ if(!pc) return null; let o=null; (await pc.getStats()).forEach(s=>{ if(s.type===type&&s.kind==='video') o=s; }); if(!o) return null;
  const prev=statsPrev.get(pc), key=type==='inbound-rtp'?'bytesReceived':'bytesSent'; statsPrev.set(pc,o);
  o.mbps=prev?((o[key]-prev[key])*8/(o.timestamp-prev.timestamp)/1000).toFixed(1):'…'; return o; }
async function paintStats(){ const L=[];
  try{
    const i=await vstat(people.get(screenFrom)?.screenIn?.peerConnection,'inbound-rtp');
    if(i) L.push(`${camLabel(screenFrom)}'s tab  ${i.frameWidth||'?'}×${i.frameHeight||'?'} · ${i.framesPerSecond||0} fps · ${i.mbps} Mbps\n    buffer ${i.jitterBufferEmittedCount?(i.jitterBufferDelay/i.jitterBufferEmittedCount).toFixed(2):'?'}s · freezes ${i.freezeCount||0}`);
    const o=await vstat(others()[0]?.screenOut?.peerConnection,'outbound-rtp');
    if(o) L.push(`Your tab, per guest  ${o.frameWidth||'?'}×${o.frameHeight||'?'} · ${o.framesPerSecond||0} fps · ${o.mbps} Mbps\n    ${o.qualityLimitationReason&&o.qualityLimitationReason!=='none'?'held back by '+o.qualityLimitationReason:'all good'}`);
    const c=await vstat(others()[0]?.camCall?.peerConnection,'outbound-rtp'); if(c) L.push(`Your camera, per guest  ${c.frameWidth||'?'}px · ${c.mbps} Mbps`);
  }catch{}
  statsEl.textContent=L.join('\n')||'Nothing shared right now'; }
function toggleStats(force){ statsEl.hidden=force!=null?!force:!statsEl.hidden; clearInterval(statsIv); if(!statsEl.hidden){ paintStats(); statsIv=setInterval(paintStats,1000); } }
$('#connPill').title='Click for connection stats (or press I)'; $('#connPill').addEventListener('click',()=>toggleStats());
addEventListener('keydown',e=>{ if($('#room').hidden||e.target.closest('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey) return; if(e.key.toLowerCase()==='i') toggleStats(); });

