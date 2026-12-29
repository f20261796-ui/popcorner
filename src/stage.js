"use strict";
/* stage */
const screenVid=$('#screenVid'), fileVid=$('#fileVid');
let fileMeta=null;
function showStage(){
  let mode='idle';
  if(screenStream) mode='myscreen'; else if(remoteScreenStream) mode='screen'; else if(fileMeta) mode='file';
  screenVid.hidden=!(mode==='screen'||mode==='myscreen'); fileVid.hidden=mode!=='file'; $('#idle').hidden=mode!=='idle';
  if(mode==='screen'){ if(screenVid.srcObject!==remoteScreenStream){ screenVid.srcObject=remoteScreenStream; } screenVid.muted=false; playSafe(screenVid); }
  else if(mode==='myscreen'){ if(screenVid.srcObject!==screenStream) screenVid.srcObject=screenStream; screenVid.muted=true; playSafe(screenVid); }
  else { screenVid.srcObject=null; }
  if(mode!=='file' && !fileVid.paused) fileVid.pause();
  $('#waitBox').hidden=anyone(); $('#pickBox').hidden=!anyone();
  $('#shareBtn').classList.toggle('on',!!screenStream); $('#fileBtn').classList.toggle('on',!!fileMeta);
  applyVolumes(); tuneCam();
}
function playSafe(v){ const p=v.play(); if(p) p.catch(()=>{ $('#unmuteBtn').hidden=false; }); }
$('#unmuteBtn').onclick=()=>{ audioCtx(); document.querySelectorAll('video').forEach(v=>{ if(v.srcObject||v.src) v.play().catch(()=>{}); }); $('#unmuteBtn').hidden=true; };

/* ---- tab share */
async function toggleShare(){
  if(screenStream){ stopShare(); return; }
  try{
    screenStream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30,max:30},width:{ideal:1920},height:{ideal:1080}},
      audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,suppressLocalAudioPlayback:false},
      systemAudio:'include',selfBrowserSurface:'exclude',surfaceSwitching:'include',preferCurrentTab:false});
  }catch(e){ return; }
  const vt=screenStream.getVideoTracks()[0]; if(vt&&'contentHint' in vt) vt.contentHint='motion';
  vt.addEventListener('ended',stopShare);
  if(!screenStream.getAudioTracks().length) toast('no sound shared — pick a Chrome TAB and tick “share tab audio”',6000);
  if(remoteScreenStream){ const p=people.get(screenFrom); try{ p&&p.screenIn&&p.screenIn.close(); }catch{} screenFrom=null; remoteScreenStream=null; }
  if(fileMeta) closeFile();
  showStage(); send({t:'screen',on:true}); others().forEach(p=>startScreenCall(p));
}
/* Lag fixes for tab sharing (measured: the share started at 480x270 and took ~20s to reach 720p,
   while the 640px cam took ~1 Mbps of the same upload, and the viewer kept only a ~10ms buffer):
   - quality tiers: encode at 720p by default instead of full 1080p @ 4.5 Mbps
   - start the share's bitrate high instead of ramping up from scratch (x-google-start-bitrate)
   - shrink both cams while a movie is shared so the movie gets the upload
   - viewer keeps a ~0.6s buffer: smooth movie > instant movie */
const SHAREQ={ saver:{br:1200000,h:540,start:700}, smooth:{br:2500000,h:720,start:1200}, hd:{br:5000000,h:1080,start:1500} };
function shareTier(){ const q=store.get('shareq','smooth'); return people.size>=3?SHAREQ[q==='hd'?'smooth':'saver']:SHAREQ[q]||SHAREQ.smooth; } // each guest gets their own copy, so step down for a crowd
const MOVIE_BUFFER_MS=600;
function startBitrateSdp(sdp,kbps){ try{
  const lines=sdp.split('\r\n'), hasFmtp=new Set(lines.filter(l=>l.startsWith('a=fmtp:')).map(l=>l.slice(7).split(' ')[0])); let video=false; const out=[];
  for(const l of lines){
    if(l.startsWith('m=')) video=l.startsWith('m=video');
    if(video && l.startsWith('a=fmtp:') && !/apt=|x-google-start-bitrate/.test(l)){ out.push(l+';x-google-start-bitrate='+kbps); continue; }
    out.push(l);
    const m=video && l.match(/^a=rtpmap:(\d+) (VP8|VP9|H264|AV1)\//i); if(m && !hasFmtp.has(m[1])) out.push(`a=fmtp:${m[1]} x-google-start-bitrate=${kbps}`);
  }
  return out.join('\r\n'); }catch{ return sdp; } }
function smoothPlayback(pc){ try{ pc.getReceivers().forEach(r=>{ if('jitterBufferTarget' in r) r.jitterBufferTarget=MOVIE_BUFFER_MS; else if('playoutDelayHint' in r) r.playoutDelayHint=MOVIE_BUFFER_MS/1000; }); }catch{} }
function startScreenCall(p,n=0){ if(!peer||!screenStream) return; try{ p.screenOut&&p.screenOut.close(); }catch{}
  const start=shareTier().start;
  const call=peer.call(p.conn.peer,screenStream,{metadata:{kind:'screen',start},sdpTransform:sdp=>startBitrateSdp(sdp,start)}); p.screenOut=call; watchIce(call,p); if(n<3) retryCall(call,()=>people.get(p.seat)===p&&screenStream&&p.screenOut,()=>startScreenCall(p,n+1));
  const pc=call.peerConnection; const tune=()=>{ if(pc.iceConnectionState==='connected'||pc.iceConnectionState==='completed') tuneSender(pc); };
  pc.addEventListener('iceconnectionstatechange',tune); setTimeout(()=>tuneSender(pc),1500); tuneCam(); }
async function tuneSender(pc){ const T=shareTier(); for(const s of pc.getSenders()){ if(!s.track) continue; try{ const p=s.getParameters(); if(!p.encodings||!p.encodings.length) p.encodings=[{}];
  if(s.track.kind==='video'){ const h=(s.track.getSettings&&s.track.getSettings().height)||T.h;
    Object.assign(p.encodings[0],{maxBitrate:T.br,maxFramerate:30,scaleResolutionDownBy:Math.max(1,h/T.h)}); p.degradationPreference='maintain-framerate'; }
  else { p.encodings[0].maxBitrate=192000; }
  await s.setParameters(p); }catch(e){} } }
// Cameras go out once per guest. They shrink while a film is shared, and in a full room.
function tuneCam() {
  const film = !!(screenStream || remoteScreenStream), size = film ? { maxBitrate: 300000, maxFramerate: 15, scaleResolutionDownBy: 2 } : people.size >= 3 ? { maxBitrate: 450000, maxFramerate: 20, scaleResolutionDownBy: 1.5 } : null;
  for (const p of others()) p.camCall && p.camCall.peerConnection && p.camCall.peerConnection.getSenders().forEach(async (s) => {
    if (!s.track || s.track.kind !== 'video') return;
    try { const q = s.getParameters(), e = q.encodings && q.encodings[0]; if (!e) return; if (size) Object.assign(e, size); else { delete e.maxBitrate; delete e.maxFramerate; e.scaleResolutionDownBy = 1; } await s.setParameters(q); } catch {}
  });
}
function stopShare(){ if(!screenStream) return; screenStream.getTracks().forEach(t=>t.stop()); screenStream=null; others().forEach(p=>{ try{ p.screenOut&&p.screenOut.close(); }catch{} p.screenOut=null; }); send({t:'screen',on:false}); showStage(); }
