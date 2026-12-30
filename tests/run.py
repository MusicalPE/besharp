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

        # 직업과 월급
        g = page(390, 844, '?demo'); J = lambda c: g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.list('terms/1/{c}'))")
        ck('학생 수마다 자리가 딱 맞음', g.evaluate("import('./js/econ.js').then(m=>Array.from({length:40},(_,i)=>m.suggest(i+1).reduce((a,j)=>a+j.seats,0)===i+1).every(Boolean))"))
        ck('월급 계산: 200이면 100, 받은 돈보다 더 떼지 않음', g.evaluate("import('./js/econ.js').then(m=>{const a=m.slip(200,1,m.RULE,{환경세:0}),b=m.slip(150,1/3,m.RULE);return a.net===100&&a.taken===100&&b.gross===50&&b.net===0&&b.lines.reduce((x,l)=>x+l[1],0)===50})"))
        g.click('#g'); g.wait_for_selector('.nums'); g.click('[data-k=all]'); g.click('[data-go=jobs]'); g.wait_for_selector('.job'); ck('직업 화면', wide(g) <= 0 and '모두 맡은 일이 있어요' in T(g)); g.screenshot(path=shots / 'j-jobs.png')
        g.click('.job >> nth=0'); g.click('[data-w="1"]'); g.fill('#jp', '300'); g.screenshot(path=shots / 'j-edit.png'); g.click('dialog .btn:not(.no)'); g.wait_for_selector('dialog', state='detached'); ck('직업 고치기, 일 없는 학생 알림', '일이 없는 학생: 1번' in T(g))
        g.click('.job >> nth=1'); g.click('[data-w="2"]'); g.click('dialog .btn:not(.no)'); g.wait_for_selector('dialog', state='detached')
        before = {w['no']: w['bal'] for w in J('wallets')}; g.click('#topay'); g.wait_for_selector('.pay'); ck('겸직이면 월급이 더해짐', '530' in g.inner_text('.pay >> nth=0'))
        g.click('[data-r="3"][data-v="0"]'); g.fill('[data-e="4"]', '3'); g.press('[data-e="4"]', 'Tab'); g.wait_for_timeout(100); ck('휴대폰 폭 넘치지 않음(월급)', wide(g) <= 0); g.screenshot(path=shots / 'j-pay.png', full_page=True)
        g.click('#give'); g.click('dialog [value=y]'); g.wait_for_selector('#undo'); P = [p for p in J('payrolls') if p['id'] != '2027-02-2'][0]; after = {w['no']: w['bal'] for w in J('wallets')}
        net = {r['no']: r['net'] for r in P['rows']}; ck('월급이 통장에 들어감', len(net) == 19 and net[3] == 0 and all(after[n] == before[n] + net.get(n, 0) for n in before))
        tb = [m for m in J('money') if m['id'] == 'treasury'][0]['bal']; ck('뗀 돈은 국고로', tb == sum(p['taken'] for p in J('payrolls')) and P['taken'] == sum(r['gross'] - r['net'] for r in P['rows']))
        g.evaluate("window.print=()=>{window.__p=document.querySelectorAll('#print-area .ps').length}"); g.click('#pr'); ck('명세서 인쇄', g.evaluate('window.__p') == 19); g.emulate_media(media='print'); g.screenshot(path=shots / 'j-print.png'); g.emulate_media(media='screen')
        g.click('#undo'); g.click('dialog [value=y]'); g.wait_for_selector('#give'); ck('월급 취소하면 원래대로', {w['no']: w['bal'] for w in J('wallets')} == before and len(J('payrolls')) == 1 and len(J('ledger')) == 20)
        g.fill('#ru', '음표'); g.fill('#rt', '10'); g.fill('[data-fn="3"]', ''); g.click('#rf .btn:not(.no)'); g.wait_for_function("document.querySelectorAll('[data-fn]').length===3"); ck('월급 규칙 바꾸기', '음표' in T(g) and '세금 10%' in T(g))
        g = page(390, 844, '?demo#/s/1/5/' + 'demo' + '5'.zfill(16)); g.wait_for_selector('.todo'); g.click('[data-k=shop]'); g.wait_for_selector('.big'); g.wait_for_timeout(100); ck('학생이 내 통장과 직업을 봄', '2월 2차 월급' in T(g) and '내 직업' in T(g) and wide(g) <= 0); g.screenshot(path=shots / 'j-kid.png', full_page=True)
        dn = lambda path: g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.get('{path}')).then(()=>'열림',e=>e.code)")
        ck('남의 통장, 월급 표는 못 봄', {dn('terms/1/wallets/6'), dn('terms/1/ledger/2027-02-2_6'), dn('terms/1/payrolls/2027-02-2'), g.evaluate("import('./js/store-mock.js').then(m=>m.S.list('terms/1/ledger',['no',6])).then(()=>'열림',e=>e.code)")} == {'permission-denied'})
        ck('학생이 돈을 못 고침', {g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.set('terms/1/{x}',{{no:5,bal:999}})).then(()=>'열림',e=>e.code)") for x in ('wallets/5', 'ledger/x', 'jobs/j00', 'money/rule')} == {'permission-denied'})
        g = page(390, 844, '?demo=empty'); g.click('#g'); g.fill('#tcount', '6'); g.click('#f .btn.wide'); g.wait_for_selector('.nums'); g.click('[data-k=all]'); g.click('[data-go=jobs]'); g.wait_for_selector('#put'); ck('6명 반 견본: 월급 6, 돌아가며 4', g.locator('.job').count() == 10 and '아르바이트' in T(g) and wide(g) <= 0); g.screenshot(path=shots / 'j-small.png', full_page=True)
        g.click('[data-p=one]'); a = g.locator('.job').count(); g.click('[data-p=few]'); ck('견본 세 가지', (a, g.locator('.job').count()) == (6, 7)); g.click('[data-p=mix]')
        g.click('#put'); g.wait_for_selector('#rand'); g.click('#rand'); g.wait_for_selector('#rand', state='detached'); ck('무작위로 정하면 한 명씩', sorted(n for j in J('jobs') if not j.get('kind') for n in j['who']) == [1, 2, 3, 4, 5, 6])
        jid = [j for j in J('jobs') if j['name'] == '교실 쓸기'][0]['id']; tn = lambda: [j for j in J('jobs') if j['id'] == jid][0]['turn']
        g.click(f'[data-did="{jid}"]'); g.wait_for_selector(f'[data-did="{jid}"].no'); ck('했어요: 차례 넘어감', tn() == 1 and J('shifts')[0]['who'] == [1]); g.screenshot(path=shots / 'j-part.png', full_page=True)
        g.click(f'[data-did="{jid}"]'); g.wait_for_selector(f'[data-skip="{jid}"]'); ck('되돌리기', tn() == 0 and J('shifts') == []); g.click(f'[data-skip="{jid}"]'); g.wait_for_timeout(100); g.click(f'[data-did="{jid}"]'); g.wait_for_selector(f'[data-did="{jid}"].no'); ck('다음 사람으로 넘기기', J('shifts')[0]['who'] == [2])
        reg2 = [j for j in J('jobs') if not j.get('kind') and 2 in j['who']][0]['pay']; g.click('#topay'); g.wait_for_selector('.pay'); g.click('#give'); g.click('dialog [value=y]'); g.wait_for_selector('#undo'); r2 = [r for r in J('payrolls')[0]['rows'] if r['no'] == 2][0]
        ck('월급날에 아르바이트 돈도 함께', r2['gross'] == reg2 + 30 and '교실 쓸기 1번' in r2['job'] and J('shifts')[0]['paid']); g.click('#undo'); g.click('dialog [value=y]'); g.wait_for_selector('#give'); ck('취소하면 아르바이트도 아직 안 받은 일로', J('shifts')[0]['paid'] == '' and all(w['bal'] == 0 for w in J('wallets')))
        g.click('#tojobs'); g.click('#one'); g.fill('#jn', '화분 물 주기'); g.click('[data-kd=part]'); g.fill('#jp', '15'); g.fill('#js', '2'); g.screenshot(path=shots / 'j-new.png'); g.click('dialog .btn:not(.no)'); g.wait_for_selector('dialog', state='detached'); nj = [j for j in J('jobs') if j['name'] == '화분 물 주기'][0]; ck('돌아가며 하는 일 더하기', nj['seats'] == 2 and len(nj['who']) == 6 and nj['kind'] == 'part')
        g.click('[data-k=all]'); g.click('[data-go=roster]'); g.click('[data-qr="6"]'); g.click('dialog [value=del]'); g.click('dialog [value=y]'); g.wait_for_selector('[data-qr="6"]', state='detached'); ck('명단에서 빼면 차례에서도 빠짐', not any(6 in j['who'] for j in J('jobs')))
        g = page(390, 844, '?demo=6#/s/1/1/' + 'demo' + '1'.zfill(16)); g.wait_for_selector('.todo'); g.click('[data-k=shop]'); g.wait_for_selector('.tag'); ck('학생이 내 차례를 봄', '내 차례' in T(g) and wide(g) <= 0); g.screenshot(path=shots / 'j-kid6.png', full_page=True)

        # 신용 점수, 은행, 승인함
        g = page(390, 844, '?demo'); g.click('#g'); g.wait_for_selector('.nums'); J = lambda c: g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.list('terms/1/{c}'))"); W = lambda n: [w['bal'] for w in J('wallets') if w['no'] == n][0]; C = lambda n: [w['score'] for w in J('credit') if w['no'] == n][0]
        ck('등급과 이자 계산', g.evaluate("import('./js/bank.js').then(m=>[0,9,10,50,89,90,100].map(m.grade).join()==='10,10,9,5,2,1,1'&&m.rateOf(m.BANK,50,28)===8.5&&m.rateOf(m.BANK,95,14)===8&&m.interest(100,8.5)===8&&m.interest(100,17)===17&&m.plusDays('2027-02-20',14)==='2027-03-06')"))
        g.wait_for_selector('[data-k=ok][data-n="2"]'); ck('승인함에 기다리는 수', True); g.click('[data-k=ok]'); g.wait_for_selector('#fin'); g.screenshot(path=shots / 'b-ok.png', full_page=True); ck('휴대폰 폭 넘치지 않음(승인함)', wide(g) <= 0)
        w2, w3 = W(2), W(3); g.click('#fin'); g.wait_for_selector('#fin', state='detached'); ck('만기: 원금과 이자', W(2) == w2 + 52)
        g.click('[data-yes="3"]'); g.wait_for_selector('.ask', state='detached'); D = [d for d in J('deposits') if d['no'] == 3][0]; ck('예금 승인', W(3) == w3 - 60 and D['rate'] == 13 and D['interest'] == 7 and D['status'] == 'on' and J('asks') == []); ck('기다리는 수 사라짐', g.locator('[data-k=ok][data-n]').count() == 0)
        g.click('[data-k=all]'); g.click('[data-go=bank]'); ck('은행 화면', '맡긴 예금 1건' in T(g) and wide(g) <= 0); g.screenshot(path=shots / 'b-bank.png', full_page=True)
        g.click('#cs'); g.fill('[data-rr=g5][data-i="0"]', '5'); g.fill('#ru1', '2'); g.screenshot(path=shots / 'b-rule.png'); g.click('dialog .btn:not(.no)'); g.wait_for_selector('dialog', state='detached'); ck('이자 규칙 고치기', '5%' in T(g))
        g.click('[data-k=all]'); g.click('[data-go=credit]'); g.wait_for_selector('.nums.cr .v1'); g.wait_for_timeout(100); a, m, z = C(1), C(3), C(4); g.click('[data-m="4"]'); g.screenshot(path=shots / 'b-credit.png', full_page=True); ck('휴대폰 폭 넘치지 않음(신용)', wide(g) <= 0)
        g.click('#cg'); g.wait_for_selector('#cu'); ck('숙제로 점수: 했음 +2, 안 함 -1, 그대로 0', (C(1), C(3), C(4)) == (a + 2, m - 1, z)); g.click('#cu'); g.click('dialog [value=y]'); g.wait_for_selector('#cg'); ck('점수 취소', (C(1), C(3), C(4)) == (a, m, z) and len(J('creditlog')) == 20)
        g.click('[data-adj="1"]'); g.fill('#as', '99'); g.fill('#aw', '친구를 도왔어요'); g.click('dialog .btn:not(.no)'); g.wait_for_function("document.querySelector('#main').innerText.includes('99점')"); g.click('#cg'); g.wait_for_selector('#cu'); ck('100점을 넘지 않음', C(1) == 100); g.click('#cu'); g.click('dialog [value=y]'); g.wait_for_selector('#cg'); ck('넘은 만큼은 빼고 되돌림', C(1) == 99)
        d5 = 'demo' + '5'.zfill(16); g = page(390, 844, f'?demo#/s/1/5/{d5}'); g.wait_for_selector('.todo'); g.click('[data-k=shop]'); g.wait_for_selector('#sv'); g.click('#sv'); g.fill('#am', '9999'); g.click('dialog .btn:not(.no)'); g.wait_for_timeout(100); ck('통장보다 많이는 못 맡김', g.locator('dialog').count() == 1)
        g.fill('#am', '50'); g.click('[data-d="28"]'); ck('이자 미리 보기', '이자 6' in g.inner_text('#gain')); g.screenshot(path=shots / 'b-ask.png'); g.click('dialog .btn:not(.no)'); g.wait_for_selector('.note2'); ck('예금 신청', '선생님이 보고 있어요' in T(g) and wide(g) <= 0); g.wait_for_timeout(2800); g.screenshot(path=shots / 'b-kid.png', full_page=True)
        dn = lambda op, path, d='': g.evaluate(f"import('./js/store-mock.js').then(m=>m.S.{op}('terms/1/{path}'{d})).then(()=>'열림',e=>e.code)")
        ck('남의 점수, 예금, 신청은 막힘', {dn('get', 'credit/6'), dn('get', 'asks/3'), dn('get', 'deposits/d1_2'), dn('set', 'credit/5', ',{no:5,score:100}'), dn('set', 'deposits/x', ",{no:5,amount:9}"), dn('set', 'asks/6', ",{no:6,kind:'save',amount:1,days:14,dep:'',status:'ask',at:'$now'}"), dn('set', 'asks/5', ",{no:5,kind:'save',amount:-9,days:14,dep:'',status:'ask',at:'$now'}"), dn('list', 'creditlog'), dn('list', 'asks')} == {'permission-denied'})
        g.click('#ac'); g.wait_for_selector('#sv'); ck('신청 거두기', True)
        # 학생 신청 → 교사 돌려보내기/승인 → 학생 미리 찾기 (한 화면에서 역할을 바꿔서)
        g.evaluate("import('./js/store-mock.js').then(m=>m.S.set('terms/1/asks/5',{no:5,kind:'save',amount:40,days:14,dep:'',status:'ask',at:'$now'}))"); g.click('#out'); g.wait_for_selector('#g'); g.click('#g'); g.wait_for_selector('.nums'); g.click('[data-k=ok]'); g.click('[data-no="5"]'); g.fill('#why', '조금 더 모아 볼까요?'); g.click('dialog .btn:not(.no)'); g.wait_for_selector('[data-no="5"]', state='detached')
        ck('돌려보내기', [x for x in J('asks') if x['no'] == 5][0]['why'].startswith('조금')); w5 = W(5)
        g.evaluate("import('./js/store-mock.js').then(async m=>{await m.S.set('terms/1/deposits/dx',{no:5,amount:30,days:14,rate:4,interest:1,start:'2027-01-01',due:'2099-01-01',status:'on'});await m.S.set('terms/1/asks/5',{no:5,kind:'break',amount:0,days:0,dep:'dx',status:'ask',at:'$now'})})"); g.wait_for_selector('[data-yes="5"]'); g.click('[data-yes="5"]'); g.wait_for_selector('[data-yes="5"]', state='detached'); ck('미리 찾기: 이자 없이 원금만', W(5) == w5 + 30 and [d for d in J('deposits') if d['id'] == 'dx'][0]['status'] == 'broken')

        g = page(1440, 900, '?demo'); g.click('#g'); g.wait_for_selector('.nums'); ck('교사 컴퓨터 화면', '4명' in T(g) and wide(g) <= 0); g.screenshot(path=shots / 't-pc.png')
        g.click('[data-k=all]'); g.click('[data-go=terms]'); g.fill('#tcount', '15'); g.click('#f .btn'); g.click('dialog [value=y]'); g.wait_for_selector('.kid'); ck('2기 만들기', g.locator('.kid').count() == 15 and '2기' in g.inner_text('#who'))
        g.click('[data-k=all]'); g.click('[data-go=terms]'); g.wait_for_selector('[data-s="1"]'); g.click('[data-s="1"]'); g.click('dialog [value=y]'); g.wait_for_function("document.querySelector('#main').innerText.includes('닫힘')"); g.screenshot(path=shots / 't-terms.png')
        ck('닫은 기수에는 학생이 못 들어감', kid(g, 5, d5) == 'permission-denied')
        ck('화면 오류 없음', not errs, str(errs[:3] or ''))
        b.close()
    srv.shutdown()
print('\n모두 통과' if not bad else f'\n{len(bad)}개 실패: {bad}')
sys.exit(bool(bad))
