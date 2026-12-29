"""Four people use PopCorner in real Chrome, each with separate storage.
python3 tests/group.py [screenshot folder] [a video file, to test film sync]
Needs Chrome and an internet connection (PeerJS introduces the browsers)."""
import functools,http.server,json,os,sys,tempfile,threading,time
from cdp import Chrome,person
here=os.path.dirname(os.path.abspath(__file__)); pics=sys.argv[1] if len(sys.argv)>1 else None; film=sys.argv[2] if len(sys.argv)>2 else None
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=os.path.dirname(here))); threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://localhost:{srv.server_port}/'; R=[]; T0=time.time()
def ok(n,c,note=''): R.append(bool(c)); print(f'{time.time()-T0:5.1f}s','PASS' if c else 'FAIL',n,note,flush=True)
def until(f,t=20):
    s=time.time()
    while time.time()-s<t:
        if f(): return round(time.time()-s,1)
        time.sleep(.1)
    return None
got=lambda x:x is not None
fl=['--use-fake-device-for-media-stream=fps=5','--use-fake-ui-for-media-stream','--window-size=1440,900','--autoplay-policy=no-user-gesture-required','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']
c1=Chrome(9471,tempfile.mkdtemp(),*fl); c2=Chrome(9472,tempfile.mkdtemp(),*fl)
def new(c):
    T=person(c,U); T.cmd('Runtime.enable'); until(lambda:T.js("typeof funMsg==='function'&&document.readyState==='complete'")); T.js("VIDEO_C.width.ideal=VIDEO_C.height.ideal=160;VIDEO_C.frameRate.ideal=5"); return T  # tiny cameras: one computer plays everybody
def join(T,n,code): T.js(f"nameIn.value='{n}';document.querySelector('#codeIn').value='{code}';document.querySelector('#joinBtn').click()")
met=lambda T:T.js("others().filter(p=>p.met).length"); sees=lambda T:T.js("[...document.querySelectorAll('.cam video')].filter(v=>v.videoWidth).length")
films=lambda T:sorted(x['text'] for x in json.loads(T.js("localStorage.getItem('pc_wheel')||'[]'")))
add=lambda T,x:T.js(f"document.querySelector('#ideaIn').value='{x}';document.querySelector('#ideaForm').requestSubmit()")
errors=lambda T:[e['params']['exceptionDetails'].get('exception',{}).get('description','')[:200] for e in T.events if e['method']=='Runtime.exceptionThrown']
chat=lambda T:T.js("msgs.textContent")
try:
    X=c1.tab(U+'tests/index.html'); time.sleep(.5); r=X.js('window.result'); ok(f"Logic tests: {r['ok']} of {r['n']}",r['ok']==r['n'],str(r['fails'] or ''))
    A,B,C,D=new(c1),new(c2),new(c1),new(c2); all4=[A,B,C,D]
    if pics: A.shot(pics+'/pc-lobby.png')
    A.js("nameIn.value='';document.querySelector('#newRoomBtn').click()"); ok('Asks for a name first',A.js("!lobbyErr.toString().includes('zzz')&&!document.querySelector('#lobbyErr').hidden"))
    P,Q=new(c1),new(c2); rush='rush-'+str(int(time.time()*10))[-9:]; join(P,'One',rush); join(Q,'Two',rush); ok('Two people arriving at the same moment still meet',got(until(lambda:met(P)==1==met(Q),25)),str([T.js('role+" "+connText.textContent') for T in(P,Q)])); [T.cmd('Page.navigate',url='about:blank') for T in(P,Q)]
    code='test-'+str(int(time.time()*10))[-9:]; join(A,'Alex',code); until(lambda:A.js('role')=='a')
    t=time.time(); join(B,'Sam',code); ok('Two people connect',got(until(lambda:met(A)==1==met(B))),f'{time.time()-t:.1f} s')
    join(C,'Priya',code); join(D,'Leo',code); ok('Four people, everyone linked to everyone',got(until(lambda:all(met(T)==3 for T in all4),30)),str([met(T) for T in all4]))
    ok('Everyone sees all four cameras',got(until(lambda:all(sees(T)==4 for T in all4))),str([sees(T) for T in all4]))
    D.js("document.querySelector('#chatIn').value='Ready when you are';document.querySelector('#chatForm').requestSubmit()"); ok('One message reaches all, once',got(until(lambda:all(chat(T).count('Ready when you are')==1 for T in all4),5)))
    ok('Messages carry the right name',all('LeoReady when you are' in chat(T) for T in all4))
    A.js('cams.b.x=.5;pushCam("b",true)'); ok('Moving a camera moves it for all',got(until(lambda:all(T.js('cams.b.x')==.5 for T in all4),5))); A.js('cams.b.x=.975;pushCam("b",true)')
    A.js('openWheel()'); [add(T,f'Film {n}') for n,T in enumerate(all4,1)]; ok('Four people add films at once, none lost',got(until(lambda:all(len(films(T))==4 for T in all4),6)),str([len(films(T)) for T in all4]))
    if pics: A.js("document.querySelector('#wheelM').hidden=true;closePops();document.querySelector('#chatBtn').click()"); time.sleep(3.5); A.shot(pics+'/pc-room.png')
    # sharing
    stub="navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement('canvas');c.width=1280;c.height=720;const g=c.getContext('2d');setInterval(()=>{const h=g.createLinearGradient(0,0,0,720);h.addColorStop(0,'#1d2b53');h.addColorStop(1,'#e8894a');g.fillStyle=h;g.fillRect(0,0,1280,720);g.fillStyle='#ffd37a';g.beginPath();g.arc(640+20*Math.sin(Date.now()/900),430,90,0,7);g.fill();g.fillStyle='#0b1022';g.beginPath();g.moveTo(0,720);g.lineTo(0,560);g.lineTo(340,430);g.lineTo(620,600);g.lineTo(900,470);g.lineTo(1280,610);g.lineTo(1280,720);g.fill()},100);return c.captureStream(10)}"
    B.js(stub); B.js('toggleShare()'); ok('One shares, three watch',got(until(lambda:all(T.js('screenVid.videoWidth')>0 and T.js("screenFrom")==B.js('role') for T in(A,C,D)),15)),str([T.js('[screenVid.videoWidth,screenFrom,!!remoteScreenStream,others().filter(p=>p.screenIn).length].join()') for T in(A,C,D)])+B.js('others().map(p=>p.screenOut?.peerConnection?.iceConnectionState).join()'))
    if pics: time.sleep(4); A.shot(pics+'/pc-share.png')
    C.js(stub); C.js('toggleShare()'); ok('A second share replaces the first',got(until(lambda:B.js('!screenStream&&screenFrom')==C.js('role')==A.js('screenFrom'),40))); C.js('stopShare()'); ok('Stopping clears it for all',got(until(lambda:not any(T.js('!!remoteScreenStream') for T in(A,B,D)),8)))
    if film:
        for T in(A,B,C):
            T.cmd('DOM.enable'); n=T.cmd('DOM.querySelector',nodeId=T.cmd('DOM.getDocument')['root']['nodeId'],selector='#fileIn')['nodeId']; T.cmd('DOM.setFileInputFiles',nodeId=n,files=[film])
        until(lambda:all(T.js('fileVid.readyState')>2 for T in(A,B,C)))
        def gap():
            v=[T.js('[Date.now()/1000,fileVid.currentTime]') for T in(A,B,C)]; z=[x-t for t,x in v]; return round(max(z)-min(z),2)
        B.js('fileVid.play()'); time.sleep(4); ok('Film plays for three, close together',all(not T.js('fileVid.paused') for T in(A,B,C)) and gap()<.3,f'{gap()} s apart')
        C.js('fileVid.currentTime=90'); t=until(lambda:all(T.js('fileVid.currentTime')>88 for T in(A,B,C)) and gap()<.25,40); ok('A third person jumps, all follow',got(t),f'back within 0.25 s after {t} s' if t else str([T.js('[role,fileVid.currentTime.toFixed(2),fileVid.playbackRate.toFixed(3),baseRate,fileVid.paused,fileVid.seeking,fileVid.readyState,others().map(p=>p.seat+(p.file?1:0)+p.rtt.toFixed(2))].join()') for T in(A,B,C)])); A.js('fileVid.pause()'); time.sleep(1); ok('Pause stops everyone',all(T.js('fileVid.paused') for T in(A,B,C))); [T.js('closeFile()') for T in(A,B,C)]
    # the first person leaves: the room must carry on
    A.cmd('Page.reload'); ok('First person leaves, three stay linked',got(until(lambda:all(met(T)==2 for T in(B,C,D)),12)))
    B.js("openWheel();[...document.querySelectorAll('.idea button')][0].click()"); C.js("openWheel()"); add(C,'Film 5'); time.sleep(.6); until(lambda:A.js("typeof funMsg==='function'"))
    t=time.time(); join(A,'Alex',code); ok('They come back to everyone',got(until(lambda:all(met(T)==3 for T in all4),30)),f'{time.time()-t:.1f} s')
    ok('Their list catches up, removal kept',got(until(lambda:all(films(T)==films(B) and len(films(T))==4 for T in all4),6)),str(films(A)))
    # fill the last seats, then knock
    X.js(f"(async()=>{{const s=document.createElement('script');s.src='../vendor/peerjs.min.js';document.head.append(s);await new Promise(r=>s.onload=r);window.fill=['a','b','c','d','e','f'].map(x=>new Peer('popcorner-v2-{code}-'+x))}})()"); time.sleep(2.5)
    E=new(c1); join(E,'Late',code); ok('A full room says so',got(until(lambda:'full' in E.js('connText.textContent'),45)),E.js('connText.textContent')); ok('and the group is not disturbed',all(met(T)==3 for T in all4))
    ok('No errors for anyone',not any(errors(T) for T in all4+[E]),str([errors(T) for T in all4+[E] if errors(T)][:2]))
    M=c2.tab(U); M.cmd('Emulation.setDeviceMetricsOverride',width=390,height=844,deviceScaleFactor=2,mobile=True); time.sleep(1); ok('Fits a 390 px phone',M.js('document.documentElement.scrollWidth')<=390)
    if pics: M.shot(pics+'/pc-phone.png')
finally:
    c1.close(); c2.close(); srv.shutdown(); print(f'{sum(R)} of {len(R)} passed, {time.time()-T0:.0f} s')
