"use strict";
/* media */
function fakeVideoTrack(){ const c=document.createElement('canvas'); c.width=c.height=160; const g=c.getContext('2d'); g.fillStyle='#140B2B'; g.fillRect(0,0,160,160);
  const s=c.captureStream(2); const t=s.getVideoTracks()[0]; t._fake=true; setInterval(()=>{ g.fillRect(0,0,1,1); },500); return t; }
function fakeAudioTrack(){ const c=audioCtx(); const d=c.createMediaStreamDestination(); const t=d.stream.getAudioTracks()[0]; t._fake=true; return t; }
const AUDIO_C={echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1};
const VIDEO_C={width:{ideal:640},height:{ideal:640},frameRate:{ideal:24,max:30},facingMode:'user'};
async function getLocal(){
  let a=null,v=null; const micId=store.get('mic',null), camId=store.get('cam',null);
  try{ const s=await navigator.mediaDevices.getUserMedia({audio:{...AUDIO_C,...(micId?{deviceId:{ideal:micId}}:{})},video:{...VIDEO_C,...(camId?{deviceId:{ideal:camId}}:{})}}); a=s.getAudioTracks()[0]; v=s.getVideoTracks()[0]; }
  catch(e){ try{ const s=await navigator.mediaDevices.getUserMedia({audio:AUDIO_C}); a=s.getAudioTracks()[0]; toast('camera not available — using mic only'); }catch(e2){ toast('No mic or camera access. Allow it from the lock icon in the address bar.',5000); } }
  if(!a){ a=fakeAudioTrack(); micOn=false; } if(!v){ v=fakeVideoTrack(); camOn=false; }
  if('contentHint' in v) v.contentHint='motion';
  localStream=new MediaStream([a,v]);
}
function senderOf(call,kind){ try{ return call.peerConnection.getSenders().find(s=>s.track?s.track.kind===kind:false) || call.peerConnection.getSenders().find(s=>s.transceiver?.receiver?.track?.kind===kind); }catch{ return null; } }
async function swapTrack(kind,track){
  const old=kind==='audio'?localStream.getAudioTracks()[0]:localStream.getVideoTracks()[0];
  if(old){ localStream.removeTrack(old); old.stop(); } localStream.addTrack(track);
  if(kind==='audio') track.enabled=micOn; else track.enabled=camOn;
  for(const {camCall:c} of others()){ if(!c) continue; const s=c.peerConnection.getSenders().find(s=>(s.track&&s.track.kind===kind)) || c.peerConnection.getSenders()[kind==='audio'?0:1]; if(s) await s.replaceTrack(track).catch(()=>{}); }
  renderCams(); watchLevels();
}
