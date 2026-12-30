// 반올림! 학생판
import { $, $$, esc, today, dayText, local, toast, oops, dialog, easyPin, frame, themeCard, logoCard, soon, setTheme, ITEMS, VERSION } from './util.js';
import { econKid } from './econ.js';
import { bankKid } from './bank.js';
import { recKid } from './record.js';

const TABS = [['olym', '반올림픽', '이번 주도\n꾸준히 달리는 중'], ['lib', '도서관', '한 권씩\n높아지는 책탑'], ['today', '오늘', ''], ['shop', '살림', '차곡차곡\n쌓이는 내 통장'], ['chagok', '차곡!', '우리 반 이야기가\n차곡차곡']];
const IDLE = 3 * 60 * 1000;
// 함께 쓰는 기기인지: 화면이 큰 태블릿·웨일북은 처음부터 '함께'로
export const shared = () => local.get('shared', Math.min(screen.width, screen.height) >= 600);

export function student(S, { term: T, no, pin, leave }) {
  const base = 'terms/' + T; const main = $('#main');
  let tab = 'today'; let day = today(); let term = null; let notice; let check = {}; let offs = []; let dead = false; let bye = '';
  let last = Date.now(); const busy = () => { last = Date.now(); };
  const lost = (e) => { if (!dead) { console.warn(e); end(bye || '다시 들어와 주세요.'); } };

  let econ; let bank; let rec;
  function listen() {
    offs.forEach((f) => f()); rec = recKid(S, T, no, { main, lost, draw: () => { if (['olym', 'lib', 'shop'].includes(tab)) draw(); } }); econ = econKid(S, T, no, { main, lost, rec: () => rec, draw: () => { if (tab === 'shop') draw(); } }); bank = bankKid(S, T, no, { main, lost, econ, draw: () => { if (tab === 'shop') draw(); } });
    offs = [...rec.offs, ...econ.offs, ...bank.offs,
      S.watchDoc(base, (d) => { if (!d || d.status !== 'open') return lost('closed'); term = d; draw(); }, lost),
      S.watchDoc(`${base}/notices/${day}`, (d) => { notice = d; draw(); }, lost),
      S.watchDoc(`${base}/checks/${day}_${no}`, (d) => { check = d || {}; draw(); }, lost)
    ];
  }
  function draw() {
    if (dead || !term) return;
    setTheme(local.get('color', '') || term.theme);
    const cur = TABS.find((t) => t[0] === tab);
    frame({ role: 's', who: `${term.no}기 ${no}번`, tabs: TABS, tab, title: tab === 'set' ? '내 화면을\n내 색으로' : tab === 'today' ? `${no}번, 오늘도\n차근차근 하나씩!` : cur[2], onTab: (k) => { tab = k; scrollTo(0, 0); draw(); }, out: () => end() });
    if (tab === 'today') {
      const n = ITEMS.filter(([k]) => check[k]).length;
      main.innerHTML = `<div class="card"><h2>${dayText(day)} 알림장</h2>${notice ? `<p class="memo">${esc(notice.text)}</p>` : '<p class="mut">아직 오늘 알림장이 없어요.</p>'}</div>
      <div class="card do"><div class="row"><h2>오늘 할 일</h2><span class="mut">${n} / ${ITEMS.length}</span></div>${ITEMS.map(([k, a, b]) => `<button class="todo" data-k="${k}" aria-pressed="${!!check[k]}"><span>${a}<small>${b}</small></span><span>${check[k] ? '완료' : '누르기'}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 1v14" stroke="currentColor" stroke-width="1.8"/><path d="M10.500 1v14" stroke="currentColor" stroke-width="4"/></svg></span></button>`).join('')}</div>`;
      $$('.todo', main).forEach((b) => { b.onclick = () => S.set(`${base}/checks/${day}_${no}`, { no, date: day, [b.dataset.k]: !check[b.dataset.k] }, true).catch(oops); });
    } else if (tab === 'shop') { econ.view(); bank.view(); econ.bind(); } else if (tab === 'olym') rec.vOlym(); else if (tab === 'lib') rec.vLib();
    else if (tab === 'set') {
      main.innerHTML = themeCard(local.get('color', ''), term.theme) + `<div><div class="card"><h2>이 기기</h2><button class="todo" id="sh" aria-pressed="${shared()}"><span>친구들과 함께 쓰는 기기</span><span>${shared() ? '켜짐' : '꺼짐'}</span></button><p class="mut" style="margin-top:10px">켜 두면 3분 동안 쓰지 않을 때 저절로 나가요. 내 휴대폰에서는 꺼도 돼요.</p></div>${pin ? '<div class="card"><h2>내 비밀번호</h2><p class="mut">친구에게 알려 주지 않아요. 휴대폰 잠금 번호와 다르게 정해요.</p><button class="btn line" id="np" style="margin-top:12px">비밀번호 바꾸기</button></div>' : ''}${logoCard}<p class="mut ver">반올림! ${VERSION}</p></div>`;
      $$('.pick', main).forEach((b) => { b.onclick = () => { local.set('color', b.dataset.color); draw(); }; });
      if (pin) $('#np').onclick = changePin;
      $('#sh').onclick = () => { local.set('shared', !shared()); draw(); };
    } else main.innerHTML = soon(cur[1]);
  }
  async function changePin() {
    let a = ''; let b = '';
    const p = dialog('<h2>새 비밀번호</h2><label>숫자 네 자리<input id="p1" class="pin" inputmode="numeric" maxlength="4" autocomplete="off"></label><label>한 번 더<input id="p2" class="pin" inputmode="numeric" maxlength="4" autocomplete="off"></label><div class="acts end"><button class="btn no" value="">그만두기</button><button class="btn" value="y">바꾸기</button></div>');
    $('#p1').oninput = (e) => { a = e.target.value; }; $('#p2').oninput = (e) => { b = e.target.value; };
    if ((await p) !== 'y') return;
    if (!/^\d{4}$/.test(a)) return toast('숫자 네 자리로 정해 주세요.');
    if (a !== b) return toast('두 번호가 서로 달라요. 다시 해 주세요.');
    if (easyPin(a)) return toast('1234, 0000처럼 쉬운 번호는 쓸 수 없어요.');
    bye = '비밀번호를 바꿨어요. 새 비밀번호로 들어와 주세요.'; // 바꾸는 순간 지금 들어온 자격이 끝나요
    try { await S.set(`${base}/pins/${no}`, { no, pin: a }); end(bye); } catch (e) { bye = ''; oops(e); }
  }
  const timer = setInterval(() => {
    if (rec?.busy()) busy(); // 카메라로 뛰는 동안에는 나가지 않아요
    if (shared() && Date.now() - last > IDLE) return end('오래 쓰지 않아서 나왔어요.');
    local.set('last', last);
    if (today() !== day) { day = today(); notice = undefined; check = {}; listen(); }
  }, 5000);
  const evs = ['pointerdown', 'keydown', 'scroll']; evs.forEach((e) => addEventListener(e, busy, { passive: true }));
  async function end(msg) {
    if (dead) return; dead = true;
    clearInterval(timer); offs.forEach((f) => f()); evs.forEach((e) => removeEventListener(e, busy));
    if (shared()) local.del('color');
    await leave(msg);
  }
  local.set('last', last); listen();
  toast(`${no}번, 어서 와요!`);
}
