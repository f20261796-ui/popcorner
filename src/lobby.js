"use strict";
/* lobby */
const nameIn=$('#nameIn'); nameIn.value=myName;
const lastRoom=store.get('room',null);
if(lastRoom){ $('#ourRoomBtn').hidden=false; }
function hashRoom(){ const m=location.hash.match(/r=([a-z0-9-]{4,40})/i); return m?m[1].toLowerCase():null; }
if(hashRoom()){ $('#codeIn').value=hashRoom(); $('#newRoomBtn').hidden=true; $('#ourRoomBtn').hidden=true; $('#joinBtn').textContent='Join room'; $('#joinBtn').classList.add('primary'); $('.card-title').textContent='You’re invited'; $('.card-sub').textContent='Add your name, then join the room.'; document.querySelector('.or').hidden=true; }
function lobbyErr(t){ const e=$('#lobbyErr'); e.textContent=t; e.hidden=!t; }
function go(code){ const n=nameIn.value.trim(); if(!n){ lobbyErr('Type your name first.'); nameIn.focus(); return; } myName=n; store.set('name',n); enterRoom(code); }
$('#newRoomBtn').onclick=()=>go(randCode());
$('#ourRoomBtn').onclick=()=>go(lastRoom);
$('#joinBtn').onclick=()=>{ const c=$('#codeIn').value.trim().toLowerCase().replace(/.*r=/,''); if(!/^[a-z0-9-]{4,40}$/.test(c)){ lobbyErr('That code doesn’t look right.'); return; } go(c); };
$('#codeIn').addEventListener('keydown',e=>{ if(e.key==='Enter') $('#joinBtn').click(); });
