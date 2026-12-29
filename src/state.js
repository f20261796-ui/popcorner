"use strict";
/* utils */
const $ = s => document.querySelector(s);
const store = { get(k,d){ try{ const v=localStorage.getItem('pc_'+k); return v==null?d:JSON.parse(v);}catch{ return d; } }, set(k,v){ try{ localStorage.setItem('pc_'+k,JSON.stringify(v)); }catch{} } };
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const tidy=s=>{ s=String(s).replace(/\s*\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*/gu,'').replace(/\s+/g,' ').trim(); return s.charAt(0).toUpperCase()+s.slice(1); };
function toast(text,ms=2600,raw){ const t=document.createElement('div'); t.className='toast'; t.textContent=raw?text:tidy(text); $('#stage').appendChild(t); setTimeout(()=>t.remove(),ms); }
function randCode(){ const a='abcdefghjkmnpqrstuvwxyz23456789'; let s=''; const r=crypto.getRandomValues(new Uint8Array(10)); for(const x of r) s+=a[x%a.length]; return s.slice(0,5)+'-'+s.slice(5); }
let actx=null; function audioCtx(){ if(!actx){ try{ actx=new (window.AudioContext||window.webkitAudioContext)(); }catch{} } if(actx&&actx.state==='suspended') actx.resume(); return actx; }
function blip(f=660){ const c=audioCtx(); if(!c) return; const o=c.createOscillator(), g=c.createGain(); o.type='sine'; o.frequency.setValueAtTime(f,c.currentTime); o.frequency.exponentialRampToValueAtTime(f*1.6,c.currentTime+.08);
  g.gain.setValueAtTime(.08,c.currentTime); g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.18); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime+.2); }

/* state */
const params=new URLSearchParams(location.search);
const PH=params.get('ph'); // local test server "host:port"
let myName=store.get('name','');
let room=null, role=null, peer=null; // role is my seat
let localStream=null, screenStream=null, remoteScreenStream=null, screenFrom=null;
let micOn=true, camOn=true, peerName='Guest', destroyed=false;
const SHAPES=['circle','squircle','star','flower','blob','burst','tv'];
const COLORS=['#ffc857','#f4f0eb','#f2c46d','#7cc8ff','#a98bff','#5fd4a6','#ff7d6b'];
const DEF={ a:{x:.025,y:.04,w:.16,shape:'circle',color:'#ffc857',mirror:true,hidden:false}, b:{x:.975,y:.04,w:.16,shape:'circle',color:'#f4f0eb',mirror:true,hidden:false}, c:{x:.025,y:.94,w:.16,shape:'circle',color:'#7cc8ff',mirror:true,hidden:false}, d:{x:.975,y:.94,w:.16,shape:'circle',color:'#5fd4a6',mirror:true,hidden:false}, e:{x:.025,y:.49,w:.13,shape:'circle',color:'#a98bff',mirror:true,hidden:false}, f:{x:.975,y:.49,w:.13,shape:'circle',color:'#ff7d6b',mirror:true,hidden:false} };
let cams=JSON.parse(JSON.stringify(DEF));
// burst polygon
(function(){ const pts=[]; const n=14; for(let i=0;i<n*2;i++){ const a=Math.PI*i/n - Math.PI/2, r=i%2?42:50; pts.push(`${(50+Math.cos(a)*r).toFixed(1)}% ${(50+Math.sin(a)*r).toFixed(1)}%`); } document.documentElement.style.setProperty('--burst',`polygon(${pts.join(',')})`); })();
