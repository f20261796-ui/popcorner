"use strict";
/* room / peers
   Every browser holds one direct link to every other browser. The PeerJS server only introduces them.
   A room has six seats. You take the first free one, then call everybody already sitting. */
const SEATS = ['a', 'b', 'c', 'd', 'e', 'f'];
const people = new Map(); // seat -> { seat, conn, name, mic, cam, file, camCall, stream, screenIn, screenOut, rtt, rtts, tries }
const ID = `popcorner-v2-`;
function peerId(seat) { return `${ID}${room}-${seat}`; }
function seatOf(id) { const seat = String(id).slice(-1); return SEATS.includes(seat) && id === peerId(seat) ? seat : null; }
function others() { return [...people.values()].filter((p) => p.conn && p.conn.open); }
function anyone() { return others().length > 0; }
function person(seat) {
  if (!people.has(seat)) people.set(seat, { seat, conn: null, name: 'Guest', mic: true, cam: true, file: null, camCall: null, stream: null, screenIn: null, screenOut: null, rtt: 0.12, rtts: [], met: false, tries: 0 });
  return people.get(seat);
}
/** The first seated person speaks for the room: sends the layout to newcomers and keeps playback time. */
function leads(except, wants = () => true) { return !others().some((p) => p.seat !== except && p.seat < role && wants(p)); }

function iceServers(){ const l=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'}];
  const u=store.get('turnUrl',''); if(u) l.push({urls:u.split(',').map(s=>s.trim()),username:store.get('turnUser',''),credential:store.get('turnPass','')}); return l; }
function peerOpts(){ const o={debug:0,config:{iceServers:iceServers(),iceCandidatePoolSize:4}}; if(PH){ const [h,p]=PH.split(':'); Object.assign(o,{host:h,port:+p||9000,path:'/',secure:location.protocol==='https:'}); } return o; }
function setConn(state,text){ const p=$('#connPill'); p.className='pill '+state; $('#connText').textContent=text; }

async function enterRoom(code){
  room=code; store.set('room',code); history.replaceState(null,'',location.pathname+location.search+'#r='+code);
  audioCtx();
  $('#lobby').hidden=true; $('#room').hidden=false;
  const link=location.origin+location.pathname+location.search+'#r='+code; $('#linkText').textContent=link;
  setConn('wait','Starting camera…');
  await getLocal(); updateButtons(); renderCams(); watchLevels();
  destroyed=false; startPeer();
  if(!navigator.mediaDevices.getDisplayMedia){ $('#shareBtn').hidden=true; $('#shareBig').hidden=true; }
}

function startPeer(n = 0) {
  if (destroyed) return;
  if (n >= SEATS.length) { setConn('bad', `Room is full (${SEATS.length} people)`); setTimeout(() => startPeer(), 5000); return; }
  setConn('wait', n ? 'Finding a seat…' : 'Connecting…');
  const p = new Peer(peerId(SEATS[n]), peerOpts()); peer = p;
  const slow = setTimeout(() => { if (p !== peer || p.open || destroyed) return; setConn('bad', 'The meeting server is slow, trying again…'); p.destroy(); startPeer(n); }, 9000);
  p.on('open', () => {
    clearTimeout(slow);
    if (p !== peer) return;
    role = SEATS[n]; showCount(); renderCams();
    callEveryone(p);
  });
  p.on('connection', (c) => { const seat = seatOf(c.peer); if (seat && seat !== role) link(c, seat); else c.close(); });
  p.on('call', onCall);
  p.on('disconnected', () => { if (p === peer && !destroyed && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch {} }, 1000); });
  p.on('error', (err) => {
    if (p !== peer) return;
    if (err.type === 'unavailable-id') { p.destroy(); startPeer(n + 1); }
    else if (err.type === 'peer-unavailable') { /* that seat is empty */ }
    else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) { if (!anyone()) setConn('bad', 'Reconnecting…'); if (p.destroyed || !anyone()) { p.destroy(); setTimeout(() => startPeer(), 2500); } }
    else console.warn('peer error', err.type, err);
  });
}
const calling = new Map(); // seat -> the call we are waiting on, so we never dial twice at once
function dial(seat) {
  if (destroyed || !peer || peer.destroyed || !peer.open || calling.has(seat) || people.get(seat)?.conn?.open) return;
  const c = peer.connect(peerId(seat), { reliable: true, serialization: 'json' }), done = () => { if (calling.get(seat) === c) calling.delete(seat); };
  calling.set(seat, c); link(c, seat); c.on('open', done); c.on('close', done);
  setTimeout(() => { if (!c.open) c.close(); done(); }, 6000);
}
/** Two people who arrive in the same second can miss each other, so ask again a few times, and keep asking while alone. */
function callEveryone(p, n = 0) {
  if (p !== peer || destroyed) return;
  if (n < 4 || !anyone()) SEATS.forEach((seat) => { if (seat !== role) dial(seat); });
  setTimeout(() => callEveryone(p, n + 1), [2500, 4000, 7000][n] || 10000);
}

function link(c, seat) {
  c.on('open', () => {
    const p = person(seat), was = p.conn;
    // both sides can dial at once; both keep the link with the smaller id
    if (was && was !== c && was.open) { if (was.connectionId < c.connectionId) { c.close(); return; } p.conn = c; was.close(); } else p.conn = c;
    p.tries = 0;
    sendTo(p, { t: 'hello', name: myName, mic: micOn, cam: camOn, file: fileMeta && fileMeta.name });
    if (leads(seat)) sendTo(p, { t: 'cams', cams });
    if (role > seat) startCamCall(p);
    if (screenStream) startScreenCall(p);
  });
  c.on('data', (m) => { const p = people.get(seat); if (p && p.conn === c) onMsg(m, p); });
  c.on('close', () => { const p = people.get(seat); if (p && p.conn === c) onGone(p); });
  c.on('error', () => {});
}
function sendTo(p, m) { if (p.conn && p.conn.open) { try { p.conn.send(m); } catch {} } }
function send(m) { others().forEach((p) => sendTo(p, m)); }
function onGone(p) {
  [p.camCall, p.screenIn, p.screenOut].forEach((x) => { try { x && x.close(); } catch {} });
  people.delete(p.seat);
  if (screenFrom === p.seat) { screenFrom = null; remoteScreenStream = null; }
  if (destroyed) return;
  if (p.met) { toast(p.name + ' left'); addSys(p.name + ' left'); }
  showStage(); renderCams(); showCount(); tuneCam(true);
  if (role > p.seat) redial(p.seat, 0); // a dropped link, not a goodbye: try for a while
}
function redial(seat, n) { if (n < 8) setTimeout(() => { if (!people.get(seat)?.conn?.open) { dial(seat); redial(seat, n + 1); } }, 2500); }
function showCount() {
  const o = others().filter((p) => p.met);
  if (!o.length) setConn('wait', 'Waiting for guests…');
  else setConn('ok', o.length === 1 ? 'With ' + o[0].name : `${o.length + 1} people here`);
}

function watchIce(call, p) {
  const pc = call.peerConnection; if (!pc) return;
  pc.addEventListener('iceconnectionstatechange', () => {
    const s = pc.iceConnectionState;
    if (s === 'failed') { setConn('bad', `Can't connect to ${p.name} · see settings`); toast(`Couldn't connect to ${p.name} directly. Try a relay server in Settings.`, 6000); try { pc.restartIce && pc.restartIce(); } catch {} }
    if (s === 'disconnected') setConn('wait', 'Weak connection…');
    if (s === 'connected' || s === 'completed') showCount();
  });
}
/** Calls travel through the meeting server and can get lost. If one hasn't connected in 8 seconds, make it again. */
function retryCall(call, current, again) { setTimeout(() => { if (!destroyed && current() === call && !['connected', 'completed'].includes(call.peerConnection?.iceConnectionState)) again(); }, 8000); }
function startCamCall(p, n = 0) { try { p.camCall && p.camCall.close(); } catch {} const call = peer.call(p.conn.peer, localStream, { metadata: { kind: 'cam' } }); p.camCall = call; wireCam(call, p); if (n < 3) retryCall(call, () => people.get(p.seat) === p && p.camCall, () => startCamCall(p, n + 1)); }
function wireCam(call, p) {
  watchIce(call, p);
  call.on('stream', (s) => { if (call !== p.camCall) return; p.stream = s; renderCams(); watchLevels(); tuneCam(true); });
  call.on('close', () => { if (call === p.camCall) { p.stream = null; renderCams(); } });
}
function onCall(call) {
  const seat = seatOf(call.peer), kind = call.metadata && call.metadata.kind; if (!seat || seat === role) { call.close(); return; }
  const p = person(seat);
  if (kind === 'cam') { try { p.camCall && p.camCall.close(); } catch {} p.camCall = call; call.answer(localStream); wireCam(call, p); }
  else if (kind === 'screen') {
    try { p.screenIn && p.screenIn.close(); } catch {} p.screenIn = call; const start = +call.metadata.start || 1200;
    call.answer(undefined, { sdpTransform: (sdp) => startBitrateSdp(sdp, start) }); watchIce(call, p);
    call.on('stream', (s) => { if (call !== p.screenIn) return; if (screenStream) stopShare(); screenFrom = seat; remoteScreenStream = s; smoothPlayback(call.peerConnection); showStage(); });
    call.on('close', () => { if (call === p.screenIn) { p.screenIn = null; if (screenFrom === seat) { screenFrom = null; remoteScreenStream = null; showStage(); } } });
  }
}

/* messages: p is the person who sent it */
function onMsg(m, p) {
  if (!m || typeof m !== 'object') return;
  peerName = p.name;
  switch (m.t) {
    case 'hello': {
      const fresh = !p.met; p.met = true; p.name = peerName = String(m.name || 'Guest').slice(0, 20); p.mic = !!m.mic; p.cam = !!m.cam; p.file = m.file || null;
      if (fresh) { blip(880); addSys(p.name + ' joined'); toast(p.name + ' joined'); startPings(); funOnConnect(p); }
      showCount(); renderCams(); showStage(); tuneCam(true); break; }
    case 'cams': for (const s of SEATS) if (m.cams && m.cams[s]) cams[s] = m.cams[s]; renderCams(); break;
    case 'cam': if (SEATS.includes(m.who) && m.cam) { cams[m.who] = m.cam; applyCam(m.who, true); } break;
    case 'state': p.mic = !!m.mic; p.cam = !!m.cam; renderCams(); break;
    case 'chat': addMsg(m.text, p.name, false); break;
    case 'react': floaty(m.e); break;
    case 'screen': if (m.on) { if (screenStream) stopShare(); addSys(p.name + ' is sharing a tab'); } else if (screenFrom === p.seat) { screenFrom = null; remoteScreenStream = null; showStage(); } break;
    case 'file': p.file = m.name; addSys(p.name + ' picked “' + m.name + '”'); if (!fileMeta) toast(p.name + ' loaded a film. Choose Play a file and pick the same one.', 5000); showStage(); break;
    case 'fileoff': p.file = null; break;
    case 'sync': applySync(m, p); break;
    case 'ping': sendTo(p, { t: 'pong', ts: m.ts }); break;
    case 'pong': gotPong(m.ts, p); break;
    default: funMsg(m);
  }
}
