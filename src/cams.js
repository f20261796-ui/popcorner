"use strict";
/* cams */
const camLayer=$('#camLayer'); const camEls={};
function camLabel(who){ return who===role?(myName||'Me'):(people.get(who)?.name||'Guest'); }
function streamFor(who){ return who===role?localStream:(people.get(who)?.stream||null); }
function renderCams(){
  SEATS.forEach(who=>{
    const p=people.get(who), present = who===role || (p && p.met);
    let el=camEls[who];
    if(!role || !present){ if(el){ el.remove(); delete camEls[who]; } return; }
    if(!el){ el=document.createElement('div'); el.className='cam'; el.dataset.who=who; el.innerHTML=
      `<div class="tools"><button data-a="style" aria-label="Change shape and colour" title="Style"><svg class="ic"><use href="#i-palette"/></svg></button><button data-a="corn" aria-label="Throw popcorn" title="Throw popcorn"><svg class="ic"><use href="#i-popcorn"/></svg></button><button data-a="hide" aria-label="Hide or show" title="Hide or show"><svg class="ic"><use href="#i-eye"/></svg></button></div>
       <div class="cam-ring"><div class="cam-shape"><video playsinline autoplay></video><div class="avatar" hidden></div></div></div>
       <div class="nametag"><span class="nm"></span><span class="mu"></span></div><div class="resize" aria-hidden="true"></div>`;
      camLayer.appendChild(el); camEls[who]=el; wireCamEl(el,who); }
    const v=el.querySelector('video'); const s=streamFor(who);
    if(v.srcObject!==s){ v.srcObject=s||null; }
    v.muted = who===role; if(s) playSafe(v);
    const isMe=who===role; const on=isMe?camOn:p.cam, mic=isMe?micOn:p.mic;
    const av=el.querySelector('.avatar'); av.hidden=on && !!s; av.textContent=(camLabel(who)[0]||'?').toUpperCase();
    el.querySelector('.nm').textContent=camLabel(who)+(isMe?' (you)':''); el.querySelector('.mu').innerHTML=mic?'':'<svg class="ic"><use href="#i-mic-off"/></svg>';
    el.querySelector('[data-a="corn"]').hidden=isMe;
    applyCam(who,false);
  });
  applyVolumes();
}
function applyCam(who,remote){
  const el=camEls[who]; if(!el) return; const c=cams[who];
  const R=rectOf(who), w=R.w, h=R.h;
  el.style.width=w+'px'; el.style.height=h+'px'; el.style.left=R.l+'px'; el.style.top=R.t+'px';
  
  el.style.setProperty('--c',c.color); el.style.fontSize=Math.max(10,w/9)+'px';
  el.classList.toggle('remote-move',!!remote); el.classList.toggle('mirror',!!c.mirror && who===role); el.classList.toggle('hiddencam',!!c.hidden); setIc(el.querySelector('[data-a="hide"]'),c.hidden?'eye-off':'eye');
  const shape=el.querySelector('.cam-shape'); shape.className='cam-shape shape-'+c.shape;
  el.querySelector('.nametag').style.fontSize=clamp(w/12,10,14)+'px';
}
function rectOf(who){ const c=cams[who]; const st=$('#stage'); const W=st.clientWidth, H=st.clientHeight;
  const w=clamp(c.w,.06,.65)*W, h=c.shape==='tv'?w*.75:w; return {l:clamp(c.x,0,1)*Math.max(0,W-w), t:clamp(c.y,0,1)*Math.max(0,H-h), w, h}; }
// x,y stored as fraction of free space (0..1) so cams never leave the stage at any size
let sendT=0; function pushCam(who,final){ const n=performance.now(); if(final||n-sendT>45){ sendT=n; send({t:'cam',who,cam:cams[who]}); } }
function wireCamEl(el,who){
  let mode=null,sx,sy,start;
  el.addEventListener('pointerdown',e=>{
    if(e.target.closest('.tools')) return;
    const st=$('#stage').getBoundingClientRect(); mode=e.target.classList.contains('resize')?'resize':'move';
    sx=e.clientX; sy=e.clientY; start={...cams[who], W:st.width, H:st.height, w0:el.offsetWidth, l0:el.offsetLeft, t0:el.offsetTop};
    el.setPointerCapture(e.pointerId); el.classList.add('dragging'); el.classList.remove('remote-move'); e.preventDefault();
    el.classList.add('show-tools'); clearTimeout(el._tt); el._tt=setTimeout(()=>el.classList.remove('show-tools'),3000);
  });
  el.addEventListener('pointermove',e=>{ if(!mode) return; const dx=e.clientX-sx, dy=e.clientY-sy; const c=cams[who];
    if(mode==='move'){ const w=start.w0, h=el.offsetHeight; const l=clamp(start.l0+dx,0,start.W-w), t=clamp(start.t0+dy,0,start.H-h);
      c.x=start.W-w>0?l/(start.W-w):0; c.y=start.H-h>0?t/(start.H-h):0; }
    else { const nw=clamp(start.w0+Math.max(dx,dy*(c.shape==='tv'?1.33:1)),start.W*.06,start.W*.65); c.w=nw/start.W; }
    applyCam(who,false); pushCam(who,false); });
  const end=()=>{ if(!mode) return; mode=null; el.classList.remove('dragging'); pushCam(who,true); };
  el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  el.addEventListener('wheel',e=>{ e.preventDefault(); const c=cams[who]; c.w=clamp(c.w*(e.deltaY<0?1.06:.94),.06,.65); applyCam(who,false); pushCam(who,true); },{passive:false});
  el.querySelector('[data-a="style"]').onclick=e=>{ e.stopPropagation(); openCamPop(who,el); };
  el.querySelector('[data-a="corn"]').onclick=e=>{ e.stopPropagation(); throwCorn(role,who); };
  el.querySelector('[data-a="hide"]').onclick=e=>{ e.stopPropagation(); cams[who].hidden=!cams[who].hidden; applyCam(who,false); pushCam(who,true); };
}
addEventListener('resize',()=>SEATS.forEach(w=>applyCam(w,false)));
document.addEventListener('fullscreenchange',()=>{ setTimeout(()=>SEATS.forEach(w=>applyCam(w,false)),60); });

/* cam style popover */
let popWho=null;
SHAPES.forEach(s=>{ const b=document.createElement('button'); b.dataset.s=s; b.title=s; b.setAttribute('aria-label',s+' shape'); b.innerHTML=`<i class="shape-${s}" style="${s==='tv'?'height:75%':''}"></i>`; $('#shapeGrid').appendChild(b);
  b.onclick=()=>{ cams[popWho].shape=s; applyCam(popWho,false); pushCam(popWho,true); syncPop(); blip(720); }; });
COLORS.forEach(c=>{ const b=document.createElement('button'); b.style.background=c; b.dataset.c=c; b.setAttribute('aria-label','ring color '+c); $('#swatchRow').appendChild(b);
  b.onclick=()=>{ cams[popWho].color=c; applyCam(popWho,false); pushCam(popWho,true); syncPop(); }; });
$('#sizeRange').oninput=e=>{ cams[popWho].w=e.target.value/100; applyCam(popWho,false); pushCam(popWho,false); };
$('#sizeRange').onchange=()=>pushCam(popWho,true);
$('#mirrorBtn').onclick=()=>{ cams[popWho].mirror=!cams[popWho].mirror; applyCam(popWho,false); pushCam(popWho,true); };
$('#resetCamBtn').onclick=()=>{ cams[popWho]={...DEF[popWho]}; applyCam(popWho,false); pushCam(popWho,true); syncPop(); };
function syncPop(){ const c=cams[popWho]; document.querySelectorAll('#shapeGrid button').forEach(b=>b.classList.toggle('on',b.dataset.s===c.shape));
  document.querySelectorAll('#swatchRow button').forEach(b=>b.classList.toggle('on',b.dataset.c===c.color)); $('#sizeRange').value=Math.round(c.w*100);
  $('#camPopTitle').textContent=(popWho===role?'Your':camLabel(popWho)+"'s")+' bubble'; $('#mirrorBtn').hidden=popWho!==role; }
function placePop(pop,anchor){ pop.hidden=false; const r=anchor.getBoundingClientRect(), pw=pop.offsetWidth, ph=pop.offsetHeight;
  let x=r.left+r.width/2-pw/2, y=r.bottom+12; if(y+ph>innerHeight-10) y=r.top-ph-12; pop.style.left=clamp(x,10,innerWidth-pw-10)+'px'; pop.style.top=clamp(y,10,innerHeight-ph-10)+'px'; }
function openCamPop(who,el){ closePops(); popWho=who; syncPop(); placePop($('#camPop'),el); }
function closePops(except){ ['#camPop','#tray','#volPop','#funPop'].forEach(s=>{ if(s!==except) $(s).hidden=true; }); }
document.addEventListener('pointerdown',e=>{ if(!e.target.closest('.pop,.tray,.cam .tools,#reactBtn,#volBtn,#funBtn,[data-act="react"],[data-act="fun"]')) closePops(); });
// popovers inside fullscreen: move them into the stage while fullscreen
document.addEventListener('fullscreenchange',()=>{ const host=document.fullscreenElement||document.body; ['#camPop','#tray','#volPop','#funPop','#settings','#wheelM','#logM','#wallM'].forEach(s=>host.appendChild($(s))); });

/* levels (talking glow) */
const meters={};
function watchLevels(){ const c=audioCtx(); if(!c) return;
  SEATS.forEach(who=>{ const s=streamFor(who); const m=meters[who];
    if(!s||!s.getAudioTracks().length){ return; }
    const tid=s.getAudioTracks()[0].id; if(m&&m.tid===tid) return;
    try{ const src=c.createMediaStreamSource(new MediaStream([s.getAudioTracks()[0]])); const an=c.createAnalyser(); an.fftSize=512; src.connect(an); meters[who]={an,tid,buf:new Uint8Array(an.fftSize)}; }catch{} }); }
setInterval(()=>{ SEATS.forEach(who=>{ const m=meters[who], el=camEls[who]; if(!m||!el) return; m.an.getByteTimeDomainData(m.buf); let s=0; for(const v of m.buf){ const d=(v-128)/128; s+=d*d; }
  const rms=Math.sqrt(s/m.buf.length); const on=(who===role?micOn:people.get(who)?.mic)&&rms>.04; el.classList.toggle('talking',on); }); },120);
