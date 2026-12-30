"""반올림! 시험 — code: 코드 검사만 / all: 화면을 띄워 전체 시험"""
import re, subprocess, sys, glob, pathlib, threading, functools, http.server
R = pathlib.Path(__file__).resolve().parent.parent
bad = []
def ck(name, ok, more=''):
    print(('통과  ' if ok else '실패  ') + name + (f'  {more}' if more or not ok else ''))
    if not ok: bad.append(name)

for f in sorted(R.glob('js/*.js')):
    p = subprocess.run(['node', '--input-type=module', '--check'], input=f.read_text('utf8'), text=True, capture_output=True)
    ck(f'문법 {f.name}', p.returncode == 0, p.stderr[:200])
v = re.search(r"VERSION = '([\d.]+)'", (R / 'js/util.js').read_text('utf8'))[1]
sw = (R / 'sw.js').read_text('utf8')
ck('판 번호가 같음', f"besharp-{v}'" in sw, v)
ck('담아 둘 파일이 모두 있음', all((R / x).exists() for x in re.findall(r"'([\w./-]+\.\w+)'", sw.split('SHELL')[1].split(']')[0])))
for f in R.glob('js/*.js'):
    s = f.read_text('utf8')
    for names, src in re.findall(r"import \{([^}]+)\} from '\./([\w-]+\.js)'", s):
        t = (R / 'js' / src).read_text('utf8')
        miss = [n.strip() for n in names.split(',') if not re.search(rf'export (?:async )?(?:const|function|let) {re.escape(n.strip())}(?![\w$])', t)]
        ck(f'{f.name} ← {src}', not miss, str(miss or ''))
pub = ''.join(p.read_text('utf8') for p in R.rglob('*') if p.is_file() and '.git' not in p.parts and p.suffix in ('.js', '.html', '.md', '.rules', '.webmanifest'))
ck('저장소에 선생님 이메일이 없음', not [m for m in re.findall(r'[\w.]+@gmail\.com', pub) if not m.startswith('선생님')])

if 'all' in sys.argv:
    from playwright.sync_api import sync_playwright
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(R)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    U = f'http://127.0.0.1:{srv.server_port}/'
    shots = pathlib.Path('/tmp/besharp-shots'); shots.mkdir(exist_ok=True)
    with sync_playwright() as p:
        ex = glob.glob('/opt/pw-browsers/chromium-*/chrome-linux*/chrome')
        b = p.chromium.launch(executable_path=ex[0]) if ex else p.chromium.launch()
        errs = []
        def page(w, h, q):
            c = b.new_context(viewport={'width': w, 'height': h}, screen={'width': w, 'height': h}, locale='ko-KR', timezone_id='Asia/Seoul')
            c.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
            g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.set_default_timeout(8000)
            g.goto(U + q, wait_until='domcontentloaded'); g.wait_for_selector('#main > *'); g.click('#splash'); return g
        wide = lambda g: g.evaluate('document.documentElement.scrollWidth - innerWidth')
        T = lambda g: g.inner_text('#main')

        g = page(390, 844, '?demo=empty')
        g.click('#g'); g.fill('#tcount', '0'); g.fill('#tcount', '20'); g.click('#f .btn.wide'); g.wait_for_selector('.nums')
        ck('첫 기수 만들기: 번호 20개', g.locator('.nums button').count() == 20)
        g.fill('#memo', '1. 줄넘기 <b>가져오기</b>'); g.click('#post'); g.wait_for_function("document.querySelector('#saved').textContent.includes('보이고')")
        ck('알림장 올리기', True)
        g.click('[data-n="3"]'); g.wait_for_selector('[data-n="3"][aria-pressed=true]'); ck('숙제 확인 누르기', '19명' in T(g))
        g.screenshot(path=shots / 't-today.png', full_page=True); ck('휴대폰 폭 넘치지 않음(오늘)', wide(g) <= 0)
        g.click('[data-k=all]'); g.click('[data-go=roster]'); g.click('#paste'); g.fill('#pt', '1\t김하늘\n2 이도윤\n박서아\n30 없는번호'); g.click('dialog .btn:not(.no)')
        g.wait_for_function("document.querySelector('[data-nm=\"1\"]').value==='김하늘'")
        ck('이름 붙여 넣기', g.input_value('[data-nm="2"]') == '이도윤' and g.input_value('[data-nm="3"]') == '박서아')
        ck('이름이 서버 자료에 없음', not g.evaluate("import('./js/store-mock.js').then(async m=>JSON.stringify([await m.S.list('terms/1/students'),await m.S.list('terms/1/checks'),await m.S.list('terms')]).includes('김하늘'))"))
        ck('휴대폰 폭 넘치지 않음(명단)', wide(g) <= 0); g.screenshot(path=shots / 't-roster.png')
        g.click('#add'); g.wait_for_selector('[data-qr="21"]'); g.click('[data-qr="21"]'); g.screenshot(path=shots / 't-qr.png'); g.click('dialog [value=del]'); g.click('dialog [value=y]'); g.wait_for_selector('[data-qr="21"]', state='detached')
        ck('번호 더하고 빼기', g.locator('.kid').count() == 20)
        key = lambda n: g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.get('terms/1/students/{n}')).then(d=>d&&d.key)")
        k5 = key(5); qr = g.evaluate("import('./js/teacher.js').then(m=>m.link('1',{no:5,key:'%s'}))" % k5)
        dec = g.evaluate("""async (t)=>{const m=await import('./js/util.js');const s=m.qrSvg(t);const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(s.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" '));await i.decode();const c=document.createElement('canvas');c.width=c.height=400;const x=c.getContext('2d');x.drawImage(i,0,0);return jsQR(x.getImageData(0,0,400,400).data,400,400)?.data}""", qr)
        ck('QR을 그려서 다시 읽기', dec == qr, dec or '')
        g.click('[data-k=all]'); g.click('[data-go=set]'); g.click('.pick[data-color=c]'); g.wait_for_function("document.documentElement.dataset.color==='c'"); ck('반 색 바꾸기', True)

        # 학생: 같은 자료를 두고 역할만 바꿔 보기
        inp = lambda n, k: g.evaluate("([n,k])=>{location.hash=`#/s/1/${n}/${k}`}", [n, k])
        def kid(g, n, k):
            g.evaluate("""async ([n,k])=>{const {S}=await import('./js/store-mock.js');const {student}=await import('./js/student.js');await S.signOut();await new Promise(r=>setTimeout(r,40));await S.anon();await new Promise(r=>setTimeout(r,40));
              window.__r='';try{await S.set('terms/1/sessions/kid',{no:n,key:k,at:'$now'});student(S,{term:'1',no:n,leave:async(m)=>{window.__r='나감:'+(m||'');}});window.__r='들어감'}catch(e){window.__r=e.code}}""", [n, k])
            return g.evaluate('window.__r')
        ck('틀린 열쇠는 막힘', kid(g, 5, 'x' * 20) == 'permission-denied')
        ck('다른 번호로는 막힘', kid(g, 6, k5) == 'permission-denied')
        ck('학생 5번 들어가기', kid(g, 5, k5) == '들어감'); g.wait_for_selector('.todo')
        ck('학생이 알림장을 봄(태그는 글자로)', '<b>가져오기</b>' in T(g)); ck('학생 화면이 반 색을 따름', g.evaluate('document.documentElement.dataset.color') == 'c')
        g.click('.todo[data-k=hw]'); g.wait_for_selector('.todo[data-k=hw][aria-pressed=true]'); ck('학생이 할 일 누르기', '1 / 4' in T(g)); g.screenshot(path=shots / 's-today.png', full_page=True)
        deny = lambda path, op='get', d='{}': g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.{op}('{path}'{','+d if op=='set' else ''})).then(()=>'열림',e=>e.code)")
        ck('학생은 명단·열쇠·남의 기록을 못 봄', {deny('terms/1/students/1'), deny('terms/1/keys/' + k5), deny('meta/app'), deny('terms/1/checks/2027-03-02_6')} == {'permission-denied'})
        ck('학생은 알림장을 못 고침', deny('terms/1/notices/2027-03-02', 'set', "{text:'x'}") == 'permission-denied')
        g.click('[data-k=lib]'); ck('아직 없는 메뉴는 안내', '곧 열려요' in T(g)); g.click('#gear'); g.click('.pick[data-color=a]'); ck('학생만 다른 색', g.evaluate('document.documentElement.dataset.color') == 'a')
        ck('휴대폰 폭 넘치지 않음(학생)', wide(g) <= 0); g.click('#out'); g.wait_for_function("window.__r.startsWith('나감')"); ck('학생 나가기', True)

        # 주소로 들어오기부터 나가기까지 (둘러보기 자료)
        d5 = 'demo' + '5'.zfill(16)
        g = page(1024, 768, f'?demo#/s/1/5/{d5}'); g.wait_for_selector('.todo')
        ck('QR 주소로 바로 들어가기', '5번' in g.inner_text('#who')); ck('주소창에 열쇠가 남지 않음', d5 not in g.url); g.screenshot(path=shots / 's-tablet.png')
        ck('태블릿은 함께 쓰는 기기로 시작', g.evaluate("import('./js/student.js').then(m=>m.shared())"))
        g.evaluate("(()=>{const n=Date.now;Date.now=()=>n()+200000})()"); g.wait_for_selector('#scan', timeout=9000); ck('3분 지나면 저절로 나감', '오래 쓰지 않아서' in T(g))
        # 우리 반 QR: 번호(이름) 고르고 비밀번호
        dk = 'democlass00000000000'
        g = page(390, 844, f'?demo#/c/1/{dk}'); g.wait_for_selector('.who-list')
        ck('우리 반 QR: 번호 20개, 주소에 열쇠 없음', g.locator('.who-list button').count() == 20 and dk not in g.url and wide(g) <= 0)
        g.screenshot(path=shots / 'c-phone.png')
        g.click('[data-no="7"]'); g.type('#pin', '1111'); g.wait_for_function("document.querySelector('#why').textContent.includes('달라요')"); ck('틀린 비밀번호는 막힘', True); g.screenshot(path=shots / 'c-pin.png')
        g.type('#pin', '2707'); g.wait_for_selector('.todo'); ck('맞는 비밀번호로 들어감', '7번' in g.inner_text('#who'))
        g.click('.todo[data-k=hw]'); g.wait_for_timeout(200); ck('비밀번호로 들어온 학생도 할 일 누르기', '/ 4' in T(g))
        deny2 = lambda path, op='get', d='{}': g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.{op}('{path}'{','+d if op=='set' else ''})).then(()=>'열림',e=>e.code)")
        ck('학생은 비밀번호·시도 기록을 못 봄', {deny2('terms/1/pins/7'), deny2('terms/1/pins/8'), deny2('terms/1/tries/8'), deny2('terms/1/pins/8', 'set', "{no:8,pin:'5555'}")} == {'permission-denied'})
        ck('번호를 바꿔 들어가기는 막힘', deny2('terms/1/sessions/kid', 'set', f"{{no:8,door:'{dk}',pin:'2708',at:'$now'}}") == 'permission-denied')
        g.click('#gear'); g.click('#np'); g.fill('#p1', '1234'); g.fill('#p2', '1234'); g.click('dialog .btn:not(.no)'); g.wait_for_function("document.querySelector('#toast').textContent.includes('쉬운')"); ck('쉬운 비밀번호는 안 됨', True)
        g.click('#np'); g.fill('#p1', '8052'); g.fill('#p2', '8052'); g.click('dialog .btn:not(.no)'); g.wait_for_selector('.who-list'); ck('비밀번호 바꾸면 나가짐', '바꿨어요' in T(g))
        g.click('[data-no="7"]'); g.type('#pin', '8052'); g.wait_for_selector('.todo'); ck('새 비밀번호로 들어감', True); g.click('#out'); g.wait_for_selector('.who-list'); ck('나가면 우리 반 고르기로', True)
        g.click('[data-no="9"]')
        for i in range(5): g.type('#pin', '1111'); g.wait_for_function("document.querySelector('#why').textContent.includes('달라요')&&!document.querySelector('#pin').value"); g.evaluate("document.querySelector('#why').textContent=''")
        g.type('#pin', '2709'); g.wait_for_function("document.querySelector('#why').textContent.includes('잠겼어요')"); ck('다섯 번 틀리면 맞는 번호도 잠김', True)
        g.evaluate("(()=>{const n=Date.now;Date.now=()=>n()+601000})()"); g.type('#pin', '2709'); g.wait_for_selector('.todo'); ck('10분 뒤에는 풀림', True)
        # 이름이 든 QR로 교실 태블릿 준비
        g = page(1024, 768, '?demo'); pk = g.evaluate("import('./js/util.js').then(m=>m.packNames({1:'김하늘',2:'이도윤',20:'남궁가나다'}))")
        g.evaluate("(h)=>{location.hash=h}", f'#/c/1/{dk}/{pk}'); g.wait_for_selector('.who-list'); ck('교실 태블릿에 이름 보임', '남궁가나다' in T(g) and pk not in g.url); g.wait_for_timeout(4200); g.screenshot(path=shots / 'c-tablet.png')
        g = page(390, 844, f'?demo#/c/1/{"z"*20}'); g.wait_for_selector('.note'); ck('못 쓰는 우리 반 QR 안내', '쓸 수 없어요' in T(g) and g.evaluate("localStorage.getItem('besharp-door')") is None)
        # 교사: 켜기, 더하기, 새 비밀번호, 이름 QR 읽기, 바꾸기, 끄기
        g = page(390, 844, '?demo=empty'); g.click('#g'); g.fill('#tcount', '25'); g.click('#f .btn.wide'); g.wait_for_selector('.nums'); g.click('[data-k=all]'); g.click('[data-go=roster]')
        L = lambda c: g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.list('terms/1/{c}'))")
        g.click('#don'); g.wait_for_selector('#dq'); ck('우리 반 QR 켜기: 비밀번호 25개', len(L('pins')) == 25 and len(L('doors')[0]['nums']) == 25)
        g.screenshot(path=shots / 't-door.png', full_page=True); ck('휴대폰 폭 넘치지 않음(우리 반 QR)', wide(g) <= 0)
        g.click('#add'); g.wait_for_selector('[data-qr="26"]'); g.wait_for_timeout(100); ck('번호 더하면 비밀번호도', len(L('pins')) == 26 and 26 in L('doors')[0]['nums'])
        g.click('[data-qr="26"]'); g.click('dialog [value=del]'); g.click('dialog [value=y]'); g.wait_for_selector('[data-qr="26"]', state='detached'); ck('번호 빼면 비밀번호도', len(L('pins')) == 25 and 26 not in L('doors')[0]['nums'])
        old = {p['id']: p['pin'] for p in L('pins')}; g.click('[data-qr="3"]'); g.screenshot(path=shots / 't-card.png'); g.click('dialog [value=pin]'); g.click('dialog [value=y]'); g.wait_for_selector('dialog .num'); ck('새 비밀번호 주기', g.inner_text('dialog .num') == {p['id']: p['pin'] for p in L('pins')}['3'] != old['3']); g.click('dialog [value=""]')
        g.click('#paste'); g.fill('#pt', '\n'.join(f'{n} 남궁가나{n}' for n in range(1, 26))); g.click('dialog .btn:not(.no)'); g.wait_for_function("document.querySelector('[data-nm=\"25\"]').value"); g.click('#dn'); g.wait_for_selector('dialog .qr'); g.wait_for_timeout(300)
        rd = g.evaluate("""async()=>{const s=document.querySelector('dialog .qr').outerHTML;const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(s.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" '));await i.decode();const c=document.createElement('canvas');c.width=c.height=900;const x=c.getContext('2d');x.drawImage(i,0,0,900,900);const t=jsQR(x.getImageData(0,0,900,900).data,900,900)?.data;const m=await import('./js/util.js');return t&&m.openNames(t.split('/').pop())}""")
        ck('이름 25명 든 QR 다시 읽기', bool(rd) and rd.get('25') == '남궁가나25'); g.screenshot(path=shots / 't-names.png'); g.click('dialog .btn')
        od = L('doors')[0]['id']; g.click('#dr'); g.click('dialog [value=y]'); g.wait_for_timeout(200); ck('우리 반 QR 바꾸기', len(L('doors')) == 1 and L('doors')[0]['id'] != od)
        ck('이름이 서버 자료에 없음(우리 반 QR)', '남궁' not in str([L(c) for c in ('doors', 'pins', 'students', 'keys')]))
        g.click('#dx'); g.click('dialog [value=y]'); g.wait_for_selector('#don'); ck('우리 반 QR 끄기', L('doors') == [] and len(L('pins')) == 25)

        g = page(390, 844, f'?demo#/s/1/5/{"z"*20}'); g.wait_for_selector('.note'); ck('못 쓰는 QR 안내', '새 QR' in T(g))

        g = page(1440, 900, '?demo'); g.click('#g'); g.wait_for_selector('.nums'); ck('교사 컴퓨터 화면', '4명' in T(g) and wide(g) <= 0); g.screenshot(path=shots / 't-pc.png')
        g.click('[data-k=all]'); g.click('[data-go=terms]'); g.fill('#tcount', '15'); g.click('#f .btn'); g.click('dialog [value=y]'); g.wait_for_selector('.kid'); ck('2기 만들기', g.locator('.kid').count() == 15 and '2기' in g.inner_text('#who'))
        g.click('[data-k=all]'); g.click('[data-go=terms]'); g.wait_for_selector('[data-s="1"]'); g.click('[data-s="1"]'); g.click('dialog [value=y]'); g.wait_for_function("document.querySelector('#main').innerText.includes('닫힘')"); g.screenshot(path=shots / 't-terms.png')
        ck('닫은 기수에는 학생이 못 들어감', kid(g, 5, d5) == 'permission-denied')
        ck('화면 오류 없음', not errs, str(errs[:3] or ''))
        b.close()
    srv.shutdown()
print('\n모두 통과' if not bad else f'\n{len(bad)}개 실패: {bad}')
sys.exit(bool(bad))
