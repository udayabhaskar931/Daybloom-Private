"""End-to-end local test. No personal data, remote account or real cloud is used."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,shutil,tempfile,json,base64,zipfile,io,secrets
ROOT=Path(__file__).resolve().parents[1]
TMP=Path(tempfile.mkdtemp())
url='http://127.0.0.1:47382/'
pw=secrets.token_urlsafe(24)
secret='Fictional sample memory · తెలుగు'
cloud={}
def wire(source,seq,op,data):
    session=source['page']
    f=cloud.setdefault('file',b'')
    if op=='create':
        dest='content://test/'+json.loads(data)['name']
        cloud['file']=b''
        return json.dumps(dict(uri=dest,name='Daybloom.bloom'))
    elif op=='choose':
        return json.dumps(dict(uri='content://test/Daybloom.bloom',name='Daybloom.bloom'))
    elif op=='read':cloud[session]=io.BytesIO(f)
    elif op=='next':return base64.b64encode(cloud[session].read(384*1024)).decode()
    elif op=='write':cloud[session]=io.BytesIO()
    elif op=='push':cloud[session].write(base64.b64decode(data))
    elif op=='finish':cloud['file']=cloud[session].getvalue()
    return ''
def screen(p,n):p.screenshot(path=str(TMP/(n+'.png')))
def B(p,n):return p.get_by_role('button',name=n,exact=True)
def click(p,n): B(p,n).click()
def G(p,n):return p.get_by_label(n,exact=True)
def fill(p,n,s):G(p,n).fill(s)
def password(p,pw):p.locator('input[name=diary]').fill(pw)
def mem(p,title):
    click(p,'Journal');fill(p,'Title',title);fill(p,'Story',secret);fill(p,'Tags','family,work');click(p,'Save memory')
    expect(B(p,'Storage and recovery')).to_be_enabled()
def link(p):
    click(p,'Storage and recovery')
    expect(p.get_by_role('dialog')).to_be_visible()
def synced(p):
    expect(p.get_by_text('File checked at',exact=False)).to_be_visible(timeout=16000)
def download(p):
    with p.expect_download() as dl: click(p,'Save encrypted copy')
    out=TMP/dl.value.suggested_filename
    dl.value.save_as(out)
    return out
def addMedia(p,kind,files,title):
    click(p,kind)
    p.locator('input[type=file]').set_input_files(files)
    fill(p,'Title',title)
    click(p,'Save memory')
    expect(p.get_by_role('dialog')).to_have_count(0,timeout=16000)
    expect(B(p,'Storage and recovery')).to_be_enabled()
def new(mobile=False,mock=False):
    context=browser.new_context(viewport={'width':390,'height':844} if mobile else {'width':1440,'height':920},accept_downloads=True,has_touch=mobile,is_mobile=mobile)
    context.set_default_timeout(5500)
    context.on('request',lambda r:outside.append(r.url) if not r.url.startswith((url,'blob:','data:')) else None)
    if mock:
        context.expose_binding('provider',wire)
        context.add_init_script("window.Bloom={send:(i,a,d)=>window.provider(i,a,d).then(v=>window.bloomResult(i,'',v))}")
    else:
        context.add_init_script("""window.showSaveFilePicker=async({suggestedName})=>(await navigator.storage.getDirectory()).getFileHandle(suggestedName,{create:true});
        window.showOpenFilePicker=async()=>[(await navigator.storage.getDirectory()).getFileHandle('Daybloom.bloom')]""")
    p=context.new_page()
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(url)
    return p
def first(p):
    password(p,pw)
    fill(p,'Confirm password',pw)
    click(p,'Create private diary')
    expect(B(p,'Journal')).to_be_visible()
def lock(p):
    click(p,'Settings');click(p,'Lock diary');expect(B(p,'Unlock diary')).to_be_visible()
def unlock(p):
    password(p,pw);click(p,'Unlock diary');expect(B(p,'Journal')).to_be_visible()
def recovery(p,path):
    click(p,'Restore an encrypted copy');G(p,'Encrypted diary').set_input_files(str(path));password(p,pw);click(p,'Restore diary')
def check(p,label):
    expect(B(p,'Open '+label)).to_have_count(1)
def small(p):
    assert p.evaluate("Array.from(document.querySelectorAll('.gate-card,dialog,.drive-info')).every(x=>x.scrollWidth<=x.clientWidth+1)")
def raw(p):
    return p.evaluate("""async()=>{const db=await new Promise(r=>{const op=indexedDB.open('daybloom-private');op.onsuccess=()=>r(op.result)})
    const values=await new Promise(r=>{const req=db.transaction('vault').objectStore('vault').getAll();req.onsuccess=()=>r(req.result)})
    return JSON.stringify(values)+JSON.stringify(localStorage)}""")
def legacy():
    src=ROOT/'public/icon192.png'
    blob=src.read_bytes()
    m=dict(id='one',space='home',kind='photo',title='Earlier trip',day='2026-12-18',body='Hello',x=1,y=1,z=1,width=300,angle=3,tags=['trip'],mood='',color='pearl',files=['lake'],comments=[dict(id='one',at='2026-12-18',body='I was here')],favorite=False,links=[])
    data=dict(items=[m],settings=dict(theme='sky',dots=True,spaces=[dict(id='home',name='My space')]),paths=dict(lake='media/lake.png'),types=dict(lake='image/png'))
    f=TMP/'old.zip'
    with zipfile.ZipFile(f,'w') as z:
        z.writestr('Daybloom.json',json.dumps(data));z.writestr('media/lake.png',blob);z.writestr('Diary.txt','Old')
    return f
outside=[];errors=[]
print(TMP,flush=True)
with sync_playwright() as driver:
    browser=driver.chromium.launch(executable_path=os.environ.get('CHROMIUM',shutil.which('chromium')),headless=True,args=['--no-sandbox'])
    try:
        p=new();expect(B(p,'Create private diary')).to_be_visible();screen(p,'welcome');first(p);screen(p,'canvas')
        mem(p,'Memory 1');check(p,'Memory 1');lock(p);password(p,'incorrect key');click(p,'Unlock diary')
        expect(p.get_by_role('alert')).to_be_visible();unlock(p);check(p,'Memory 1')
        print('PASS local create, wrong password rejection and unlock',flush=True)
        addMedia(p,'Photo',str(ROOT/'public/icon192.png'),'Small bloom')
        mem(p,'Offline entry')
        if os.getenv('FIXTURES'):
            f=Path(os.environ['FIXTURES'])
            addMedia(p,'Video',str(f/'weekend.mp4'),'Holiday')
            addMedia(p,'Voice',str(f/'waves.mp3'),'Talk')
            large=TMP/'large.png';large.write_bytes((ROOT/'public/icon192.png').read_bytes()+bytes(2450000))
            addMedia(p,'Photo',str(large),'Big photo')
        link(p);out=download(p)
        data=out.read_bytes()
        assert data.startswith(b'DBLOOM1') and secret.encode() not in data and b'Memory 1' not in data and (ROOT/'public/icon192.png').read_bytes()[:40] not in data
        assert secret not in raw(p) and 'Memory 1' not in raw(p)
        print('PASS encrypted text and media round trip, bytes',len(data),flush=True)
        click(p,'Create Drive file');synced(p);click(p,'Close');mem(p,'After link')
        p.wait_for_function("""async()=>{const d=await navigator.storage.getDirectory(),f=await(await d.getFileHandle('Daybloom.bloom')).getFile();return f.size>"""+str(len(data))+"}",timeout=22000)
        lock(p);unlock(p);check(p,'After link')
        print('PASS desktop file picker adapter with a real local filesystem handle and automatic rewrite',flush=True)
        a=new(True);expect(B(a,'Create private diary')).to_be_visible();small(a);screen(a,'phone');recovery(a,out)
        expect(B(a,'Journal')).to_be_visible(timeout=15000);check(a,'Memory 1');check(a,'Small bloom');screen(a,'phonecanvas')
        link(a);small(a);screen(a,'storage');click(a,'Import');small(a)
        G(a,'Backup file').set_input_files(os.getenv('OLDZIP') or str(legacy()))
        click(a,'Import as new spaces');expect(a.get_by_role('dialog')).to_have_count(0,timeout=12000)
        expect(a.get_by_text('Imported · My space',exact=True)).to_be_visible()
        link(a);click(a,'History');expect(B(a,'Restore').first).to_be_enabled()
        a.once('dialog',lambda d:d.accept());B(a,'Restore').first.click();check(a,'Memory 1')
        print('PASS 390px layout, offline recovery, ZIP migration, local history rollback',flush=True)
        d=new()
        bad=TMP/'bad.bloom';bad.write_bytes(data[:-1]+bytes([data[-1]^1]))
        recovery(d,bad);expect(d.get_by_role('alert')).to_contain_text('damaged');d.reload();expect(B(d,'Create private diary')).to_be_visible()
        print('PASS damaged media rejected before installation',flush=True)
        x=new(True,True);first(x);mem(x,'Shared start');link(x);click(x,'Create Drive file');synced(x);click(x,'Close')
        y=new(True,True);click(y,'Open from Google Drive');password(y,pw);click(y,'Choose Drive file');check(y,'Shared start')
        mem(x,'Laptop change');link(x);click(x,'Sync now');synced(x);click(x,'Close')
        link(y);click(y,'Sync now');synced(y);click(y,'Close');check(y,'Laptop change')
        mem(x,'Branch A');link(x)
        mem(y,'Branch B');link(y);click(y,'Sync now');synced(y)
        prior=cloud['file'];click(x,'Sync now');expect(x.get_by_role('alert')).to_contain_text('Both copies')
        assert prior==cloud['file']
        print('PASS two simulated Android storage providers, remote pull and divergent edits protection',flush=True)
        assert not errors,errors
        assert not outside,outside
        print('PASS no external requests or script errors',flush=True)
    except Exception:
        for z in browser.contexts:
            for t in z.pages:
                print(t.locator('body').inner_text()[-475:])
        print(errors)
        raise
    finally: browser.close()
