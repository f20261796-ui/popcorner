"use strict";
/* controls */
function setIc(el,n){ const u=el&&el.querySelector('use'); if(u) u.setAttribute('href','#i-'+n); }
function updateButtons(){ const mb=$('#micBtn'), cb=$('#camBtn'); mb.classList.toggle('off',!micOn); setIc(mb,micOn?'mic':'mic-off'); mb.querySelector('.t').textContent=micOn?'Mute':'Unmute';
  cb.classList.toggle('off',!camOn); setIc(cb,camOn?'video':'video-off'); cb.querySelector('.t').textContent=camOn?'Stop video':'Start video';
  setIc(document.querySelector('.fsdock [data-act="mic"]'),micOn?'mic':'mic-off'); setIc(document.querySelector('.fsdock [data-act="cam"]'),camOn?'video':'video-off'); }
async function toggleMic(){ const t=localStream.getAudioTracks()[0];
  if(t._fake){ try{ const s=await navigator.mediaDevices.getUserMedia({audio:AUDIO_C}); micOn=true; await swapTrack('audio',s.getAudioTracks()[0]); }catch{ toast('Mic blocked. Allow it from the lock icon in the address bar.',5000); return; } }
  else { micOn=!micOn; t.enabled=micOn; }
  updateButtons(); renderCams(); send({t:'state',mic:micOn,cam:camOn}); }
async function toggleCam(){ const t=localStream.getVideoTracks()[0];
  if(t._fake){ try{ const s=await navigator.mediaDevices.getUserMedia({video:VIDEO_C}); camOn=true; await swapTrack('video',s.getVideoTracks()[0]); }catch{ toast('Camera blocked. Allow it from the lock icon in the address bar.',5000); return; } }
  else { camOn=!camOn; t.enabled=camOn; }
  updateButtons(); renderCams(); send({t:'state',mic:micOn,cam:camOn}); }
$('#micBtn').onclick=toggleMic; $('#camBtn').onclick=toggleCam;
$('#shareBtn').onclick=toggleShare; $('#shareBig').onclick=toggleShare;
$('#fileBtn').onclick=()=>{ if(fileMeta){ closeFile(); } else pickFile(); }; $('#fileBig').onclick=pickFile;
function toggleFull(){ const st=$('#stage'); if(document.fullscreenElement) document.exitFullscreen(); else st.requestFullscreen&&st.requestFullscreen().catch(()=>{}); }
$('#fullBtn').onclick=toggleFull;
document.querySelectorAll('.fsdock [data-act]').forEach(b=>b.onclick=e=>{ const a=b.dataset.act; if(a==='fun') openFun(b); if(a==='mic') toggleMic(); if(a==='cam') toggleCam(); if(a==='full') toggleFull(); if(a==='react') openTray(b); });
let pokeT; $('#stage').addEventListener('pointermove',()=>{ const st=$('#stage'); st.classList.add('poke'); clearTimeout(pokeT); pokeT=setTimeout(()=>st.classList.remove('poke'),2200); });
$('#leaveBtn').onclick=()=>{ destroyed=true; try{ stopShare(); }catch{} others().forEach(p=>{ try{ p.conn.close(); }catch{} }); try{ peer&&peer.destroy(); }catch{}
  localStream&&localStream.getTracks().forEach(t=>t.stop()); location.href=location.pathname+location.search; };
function copyLink(){ const l=$('#linkText').textContent; const ok=()=>toast('Invite link copied');
  if(navigator.clipboard) navigator.clipboard.writeText(l).then(ok).catch(()=>prompt('copy this link',l)); else prompt('copy this link',l); }
$('#copyLinkBtn').onclick=copyLink; $('#copyLink2').onclick=copyLink;

/* reactions */
const EMO=['👍','👏','😂','😮','😢','🔥','🍿','🎉','🤔','👀','💯','✨'];
EMO.forEach(e=>{ const b=document.createElement('button'); b.textContent=e; b.onclick=()=>{ react(e); }; $('#tray').appendChild(b); });
function openTray(anchor){ const t=$('#tray'); if(!t.hidden){ t.hidden=true; return; } closePops('#tray'); placePop(t,anchor); }
$('#reactBtn').onclick=e=>openTray(e.currentTarget);
function react(e){ floaty(e); send({t:'react',e}); }
function floaty(e){ const f=document.createElement('div'); f.className='floaty'; f.textContent=e; f.style.left=(8+Math.random()*80)+'%'; $('#fxLayer').appendChild(f); blip(500+Math.random()*500); setTimeout(()=>f.remove(),3000); }
$('#stage').addEventListener('dblclick',e=>{ if(e.target.closest('.cam')||e.target===fileVid) return; react('👏'); });

/* volume */
$('#volBtn').onclick=e=>{ const p=$('#volPop'); if(!p.hidden){ p.hidden=true; return; } closePops('#volPop'); placePop(p,e.currentTarget); };
$('#movieVol').value=store.get('mv',100); $('#voiceVol').value=store.get('vv',100);
function applyVolumes(){ const mv=$('#movieVol').value/100, vv=$('#voiceVol').value/100; screenVid.volume=mv; fileVid.volume=mv;
  Object.entries(camEls).forEach(([w,el])=>{ const v=el.querySelector('video'); if(w!==role) v.volume=vv; }); }
$('#movieVol').oninput=e=>{ store.set('mv',+e.target.value); applyVolumes(); }; $('#voiceVol').oninput=e=>{ store.set('vv',+e.target.value); applyVolumes(); };

/* chat */
let unread=0;
function toggleChat(force){ const c=$('#chat'); c.hidden=force!=null?!force:!c.hidden; if(!c.hidden){ unread=0; $('#unread').hidden=true; $('#chatIn').focus(); } setTimeout(()=>SEATS.forEach(w=>applyCam(w,false)),30); }
$('#chatBtn').onclick=()=>toggleChat(); $('#chatClose').onclick=()=>toggleChat(false);
function addMsg(text,from,me){ $('#emptyChat').hidden=true; const d=document.createElement('div'); d.className='msg'+(me?' me':''); const s=document.createElement('small'); s.textContent=from; d.append(s,document.createTextNode(text)); $('#msgs').appendChild(d); $('#msgs').scrollTop=1e9;
  if(!me && $('#chat').hidden){ unread++; $('#unread').textContent=unread; $('#unread').hidden=false; toast(from+': '+text.slice(0,80),3200,true); blip(990); } }
function addSys(t){ t=tidy(t); const l=$('#msgs').lastElementChild; if(l&&l.classList.contains('sys')&&l.textContent===t&&Date.now()-(+l.dataset.ts||0)<20000) return; const d=document.createElement('div'); d.className='msg sys'; d.dataset.ts=Date.now(); d.textContent=t; $('#msgs').appendChild(d); $('#msgs').scrollTop=1e9; }
$('#chatForm').onsubmit=e=>{ e.preventDefault(); const t=$('#chatIn').value.trim(); if(!t) return; $('#chatIn').value=''; addMsg(t,myName,true); send({t:'chat',text:t}); };

/* keyboard */
addEventListener('keydown',e=>{ if($('#room').hidden||e.target.closest('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey) return;
  const k=e.key.toLowerCase(); if(k==='m') toggleMic(); else if(k==='v') toggleCam(); else if(k==='f') toggleFull(); else if(k==='c') toggleChat(); else if(k==='h') react('👏'); else if(k==='p') throwCorn(role,otherOf()); else if(k===' ' && fileMeta){ e.preventDefault(); fileVid.paused?fileVid.play():fileVid.pause(); } });

/* settings */
async function fillDevices(){ let list=[]; try{ list=await navigator.mediaDevices.enumerateDevices(); }catch{}
  const fill=(sel,kind,cur)=>{ sel.innerHTML=''; list.filter(d=>d.kind===kind).forEach((d,i)=>{ const o=document.createElement('option'); o.value=d.deviceId; o.textContent=d.label||(kind+' '+(i+1)); if(d.deviceId===cur) o.selected=true; sel.appendChild(o); }); if(!sel.options.length){ const o=document.createElement('option'); o.textContent='none found'; sel.appendChild(o); } };
  fill($('#micSel'),'audioinput',localStream?.getAudioTracks()[0]?.getSettings?.().deviceId); fill($('#camSel'),'videoinput',localStream?.getVideoTracks()[0]?.getSettings?.().deviceId); fill($('#spkSel'),'audiooutput',store.get('spk',''));
  $('#spkSel').closest('.field').hidden=!('setSinkId' in HTMLMediaElement.prototype); }
$('#settingsBtn').onclick=()=>{ fillDevices(); $('#turnUrl').value=store.get('turnUrl',''); $('#turnUser').value=store.get('turnUser',''); $('#turnPass').value=store.get('turnPass',''); $('#qualSel').value=store.get('shareq','smooth'); $('#settings').hidden=false; };
$('#micSel').onchange=async e=>{ store.set('mic',e.target.value); try{ const s=await navigator.mediaDevices.getUserMedia({audio:{...AUDIO_C,deviceId:{exact:e.target.value}}}); await swapTrack('audio',s.getAudioTracks()[0]); toast('mic switched'); }catch{ toast("couldn't use that mic"); } };
$('#camSel').onchange=async e=>{ store.set('cam',e.target.value); try{ const s=await navigator.mediaDevices.getUserMedia({video:{...VIDEO_C,deviceId:{exact:e.target.value}}}); camOn=true; await swapTrack('video',s.getVideoTracks()[0]); updateButtons(); send({t:'state',mic:micOn,cam:camOn}); toast('camera switched'); }catch{ toast("couldn't use that camera"); } };
$('#spkSel').onchange=e=>{ store.set('spk',e.target.value); setSinks(); };
function setSinks(){ const id=store.get('spk',''); if(!id) return; document.querySelectorAll('video').forEach(v=>{ v.setSinkId&&v.setSinkId(id).catch(()=>{}); }); }
$('#qualSel').onchange=e=>{ store.set('shareq',e.target.value); others().forEach(p=>p.screenOut&&tuneSender(p.screenOut.peerConnection)); };
$('#settingsDone').onclick=()=>{ const u=$('#turnUrl').value.trim(), changed=u!==store.get('turnUrl','')||$('#turnUser').value!==store.get('turnUser','')||$('#turnPass').value!==store.get('turnPass','');
  store.set('turnUrl',u); store.set('turnUser',$('#turnUser').value.trim()); store.set('turnPass',$('#turnPass').value.trim()); $('#settings').hidden=true;
  if(changed && room){ toast('relay saved — reconnecting…'); try{ peer.destroy(); }catch{} people.clear(); setTimeout(()=>startPeer(),600); } };
$('#settings').addEventListener('pointerdown',e=>{ if(e.target.id==='settings') $('#settingsDone').click(); }); $('#settingsX').onclick=()=>$('#settingsDone').click();
navigator.mediaDevices&&navigator.mediaDevices.addEventListener&&navigator.mediaDevices.addEventListener('devicechange',()=>{ if(!$('#settings').hidden) fillDevices(); });

/* keep the screen awake while a film is on */
let wake=null; async function keepAwake(){ try{ if('wakeLock' in navigator && !document.hidden) wake=await navigator.wakeLock.request('screen'); }catch{} }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && room) keepAwake(); });
const _enter=enterRoom; enterRoom=async c=>{ await _enter(c); keepAwake(); setSinks(); };
