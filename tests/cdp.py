import urllib.parse,json,os,socket,base64,struct,subprocess,time,urllib.request,itertools
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
class Tab:
    def __init__(s,url):
        hp,path=url[5:].split('/',1); h,p=hp.split(':'); s.k=socket.create_connection((h,int(p)),timeout=60)
        key=base64.b64encode(os.urandom(16)).decode()
        s.k.sendall(f"GET /{path} HTTP/1.1\r\nHost: {hp}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
        b=b''
        while b'\r\n\r\n' not in b: b+=s.k.recv(1)
        s.i=itertools.count(1); s.events=[]
    def _r(s,n):
        b=bytearray()
        while len(b)<n:
            c=s.k.recv(min(1<<20,n-len(b)))
            if not c: raise EOFError
            b+=c
        return bytes(b)
    def _msg(s):
        out=b''
        while True:
            a,l=s._r(2); l&=127
            if l==126:l=struct.unpack('>H',s._r(2))[0]
            elif l==127:l=struct.unpack('>Q',s._r(8))[0]
            d=s._r(l)
            if a&15 in(0,1,2): out+=d
            if a&128 and a&15 in(0,1,2): return json.loads(out)
    def cmd(s,m,**p):
        i=next(s.i); d=json.dumps({'id':i,'method':m,'params':p}).encode(); mask=os.urandom(4); n=len(d)
        h=b'\x81'+(bytes([128|n]) if n<126 else bytes([254])+struct.pack('>H',n) if n<65536 else bytes([255])+struct.pack('>Q',n))
        s.k.sendall(h+mask+bytes(c^mask[j%4] for j,c in enumerate(d)))
        while True:
            r=s._msg()
            if r.get('id')==i:
                if 'error' in r: raise RuntimeError(r['error'])
                return r['result']
            s.events.append(r)
    def js(s,e):
        r=s.cmd('Runtime.evaluate',expression=e,awaitPromise=True,returnByValue=True,userGesture=True)
        if 'exceptionDetails' in r: raise RuntimeError(json.dumps(r['exceptionDetails'])[:600])
        return r['result'].get('value')
    def shot(s,f,clip=None,scale=1):
        p={'format':'png'}
        if clip: p['clip']=dict(zip(('x','y','width','height'),clip),scale=scale); p['captureBeyondViewport']=True
        open(f,'wb').write(base64.b64decode(s.cmd('Page.captureScreenshot',**p)['data']))
class Chrome:
    def __init__(s,port,prof,*flags):
        s.port=port
        s.p=subprocess.Popen([CH,'--headless=new','--mute-audio',f'--remote-debugging-port={port}',f'--user-data-dir={prof}','--no-first-run','--hide-scrollbars','--remote-allow-origins=*',*flags,'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for _ in range(60):
            try: urllib.request.urlopen(f'http://127.0.0.1:{port}/json/version',timeout=2); break
            except Exception: time.sleep(.25)
    def tab(s,url):
        r=urllib.request.Request(f'http://127.0.0.1:{s.port}/json/new?{urllib.parse.quote(url,safe='')}',method='PUT'); return Tab(json.load(urllib.request.urlopen(r))['webSocketDebuggerUrl'])
    def close(s): s.p.terminate(); s.p.wait(10)
def person(chrome,url):
    """A tab with its own cookies and storage, like a different person's browser."""
    if not hasattr(chrome,'root'):
        chrome.root=Tab(json.load(urllib.request.urlopen(f'http://127.0.0.1:{chrome.port}/json/version'))['webSocketDebuggerUrl'])
    ctx=chrome.root.cmd('Target.createBrowserContext')['browserContextId']; tid=chrome.root.cmd('Target.createTarget',url=url,browserContextId=ctx,width=1440,height=900)['targetId']
    return Tab(f'ws://127.0.0.1:{chrome.port}/devtools/page/{tid}')
