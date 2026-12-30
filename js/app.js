// 반올림! 시작 — 누가 들어왔는지 보고 알맞은 판을 열어요
import { $, $$, esc, local, names, openNames, toast, setTheme } from './util.js';
import { student, shared } from './student.js';
import { teacher } from './teacher.js';

const demo = new URLSearchParams(location.search).get('demo');
const { S, seed } = await import(demo !== null ? './store-mock.js' : './store-firebase.js');
if (demo !== null && demo !== 'empty') seed(Math.min(40, Math.max(1, Number(demo) || 20)));

const main = $('#main'); let user = null; let open = false;
const KEY = /#\/s\/(\w{1,4})\/(\d{1,2})\/(\w{16,40})$/; // 내 QR
const DOOR = /#\/c\/(\w{1,4})\/(\w{16,40})(?:\/([\w-]+))?$/; // 우리 반 QR (뒤에 이름이 붙으면 교실 태블릿 준비용)
let want = null; // QR로 들어오려는 학생 { term, no, key } 또는 우리 반 { term, door }
function readLink(text) {
  let m = String(text).match(KEY);
  if (m) { want = { term: m[1], no: +m[2], key: m[3] }; return true; }
  m = String(text).match(DOOR); if (!m) return false;
  want = { term: m[1], door: m[2] };
  if (m[3]) { try { if (local.set('labels-' + m[1], openNames(m[3]))) setTimeout(() => toast('이 기기에 우리 반 이름을 넣었어요.'), 300); } catch (e) { console.warn(e); } }
  return true;
}
// 주소창에 열쇠가 남지 않게 바로 지워요
if (readLink(location.hash)) history.replaceState(null, '', location.pathname + location.search);
addEventListener('hashchange', () => { if (KEY.test(location.hash) || DOOR.test(location.hash)) location.reload(); });

let seq = 0; let say = '';
function landing(msg = '') {
  const d = local.get('door'); say = msg || say;
  if (d && (!user || user.anon)) return pick(d);
  plain(say);
}
const hello = (h) => { open = false; setTheme('b'); $('#top').hidden = $('#nav').hidden = true; document.body.dataset.r = ''; main.innerHTML = h; };
const google = () => S.google().catch((e) => { console.error(e); toast(e.code === 'auth/unauthorized-domain' ? '파이어베이스의 승인된 도메인에 이 주소를 넣어 주세요.' : '로그인하지 못했어요. 다시 해 주세요.'); });

// 우리 반 QR로 들어온 기기: 내 이름(없으면 번호)을 고르고 비밀번호
async function pick(d) {
  const my = ++seq; open = false;
  if (!user) return S.anon().catch((e) => { console.error(e); plain('연결하지 못했어요. 인터넷을 확인해 주세요.'); });
  let door;
  try { door = await S.get(`terms/${d.term}/doors/${d.key}`); } catch (e) { if (e.code !== 'permission-denied') { console.error(e); if (my === seq) plain('연결하지 못했어요. 인터넷을 확인해 주세요.'); return; } }
  if (my !== seq || open) return;
  if (!door) { local.del('door'); local.del('labels-' + d.term); say = ''; return plain('이 우리 반 QR은 이제 쓸 수 없어요. 선생님께 새 QR을 받아 주세요.'); }
  const nm = { ...names.all(d.term), ...local.get('labels-' + d.term, {}) }; const msg = say; say = '';
  hello(`<div class="card full pickme"><div class="row"><h1>나를 찾아 눌러요</h1><img src="img/logo.svg" alt="" width="52" height="52"></div>${msg ? `<p class="mut" role="status">${esc(msg)}</p>` : ''}
    <div class="who-list">${door.nums.map((n) => `<button data-no="${n}"><b>${n}</b>${nm[n] ? `<span>${esc(nm[n])}</span>` : ''}</button>`).join('')}</div>
    <div class="acts end"><button class="btn no" id="scan">내 QR 찍기</button><button class="btn no" id="g">선생님</button></div></div>`);
  $$('[data-no]', main).forEach((b) => { b.onclick = () => askPin(d, +b.dataset.no, nm[b.dataset.no] || ''); });
  $('#scan').onclick = scan; $('#g').onclick = google;
}
function askPin(d, no, name) {
  const w = document.createElement('dialog');
  w.innerHTML = `<form><h2>${no}번 ${esc(name)}</h2><label for="pin">비밀번호 네 자리</label><input id="pin" class="pin" inputmode="numeric" maxlength="4" autocomplete="off"><p class="mut" id="why" role="alert"></p><div class="acts end"><button type="button" class="btn no">내가 아니에요</button><button class="btn">들어가기</button></div></form>`;
  document.body.append(w); w.addEventListener('close', () => w.remove()); w.showModal();
  const i = $('#pin', w); const why = $('#why', w); let wait = false; i.focus(); $('.no', w).onclick = () => w.close();
  const send = async () => {
    if (wait) return; if (!/^\d{4}$/.test(i.value)) { why.textContent = '숫자 네 자리를 적어 주세요.'; return; }
    wait = true; why.textContent = '확인하고 있어요.';
    const r = await tryPin(d, no, i.value); wait = false; if (!w.open) { if (r === '') S.del(`terms/${d.term}/sessions/${user.uid}`).catch(() => {}); return; }
    if (r) { why.textContent = r; i.value = ''; i.focus(); return; }
    w.close(); local.set('kid', { term: d.term, no, pin: true }); openKid(d.term, no, true);
  };
  i.oninput = () => { i.value = i.value.replace(/\D/g, ''); if (i.value.length === 4) send(); };
  $('form', w).onsubmit = (e) => { e.preventDefault(); send(); };
}
// 누를 때마다 서버에 먼저 '몇 번째 시도'를 남겨야 해서, 마구 넣어 볼 수 없어요
async function tryPin(d, no, pin) {
  const t = `terms/${d.term}/tries/${no}`; const o = { uid: user.uid, pin, door: d.key, at: '$now' }; const no_ = (e) => { if (e.code !== 'permission-denied') throw e; };
  try {
    let ok = await S.set(t, { ...o, n: '$inc' }, true).then(() => true, no_);
    if (!ok) ok = await S.set(t, { ...o, n: 1 }).then(() => true, no_);
    if (!ok) return '여러 번 틀려서 잠시 잠겼어요. 10분 뒤에 하거나 내 QR로 들어와 주세요.';
    ok = await S.set(`terms/${d.term}/sessions/${user.uid}`, { no, door: d.key, pin, at: '$now' }).then(() => true, no_);
    if (!ok) return '비밀번호가 달라요. 다시 적어 주세요.';
    S.del(t).catch(() => {}); return '';
  } catch (e) { console.error(e); return '연결하지 못했어요. 인터넷을 확인해 주세요.'; }
}

function plain(msg = '') {
  say = ''; seq++; open = false; setTheme('b'); $('#top').hidden = $('#nav').hidden = true; document.body.dataset.r = '';
  main.innerHTML = `<div class="full gate"><img src="img/logo.svg" alt="" width="150" height="150"><h1>반올림!</h1><p>차근차근 하나씩,<br>목표를 향해 오르는 우리 반</p><p class="sharp">Be Sharp!</p>
    ${msg ? `<p class="note" role="alert">${esc(msg)}</p>` : ''}<button class="btn wide" id="scan">학생, QR 찍기</button><button class="btn line wide" id="g">선생님으로 들어가기</button>${demo !== null ? '<p class="mut">둘러보기 화면이에요. 아무것도 저장되지 않아요.</p>' : ''}</div>`;
  $('#scan').onclick = scan;
  $('#g').onclick = google;
}

// 카메라로 QR 찍기
async function scan() {
  let stream; const wrap = document.createElement('dialog');
  wrap.innerHTML = '<h2>QR을 네모 안에 비춰 주세요</h2><video playsinline muted></video><div class="acts end"><button class="btn no">그만두기</button></div>';
  document.body.append(wrap); wrap.showModal();
  let live = true; const stop = () => { live = false; stream?.getTracks().forEach((t) => t.stop()); wrap.remove(); };
  wrap.addEventListener('close', stop); $('button', wrap).onclick = () => wrap.close();
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { wrap.close(); return toast('카메라를 쓸 수 없어요. 기기의 카메라 앱으로 QR을 찍어 주세요.'); }
  if (!live) return stream.getTracks().forEach((t) => t.stop());
  const v = $('video', wrap); v.srcObject = stream; await v.play().catch(() => {});
  const c = document.createElement('canvas'); const x = c.getContext('2d', { willReadFrequently: true });
  (function look() {
    if (!live) return;
    if (v.videoWidth) {
      const k = Math.min(1, 640 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height);
      const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (r && readLink(r.data)) { wrap.close(); return enter(); }
    }
    setTimeout(look, 150);
  })();
}

async function enter() {
  if (want.door) { local.set('door', { term: want.term, key: want.door }); local.del('kid'); want = null; return landing(); }
  if (!user) return S.anon().catch((e) => { want = null; console.error(e); landing('들어가지 못했어요. 인터넷을 확인하고 다시 찍어 주세요.'); });
  const w = want; want = null;
  try {
    await S.set(`terms/${w.term}/sessions/${user.uid}`, { no: w.no, key: w.key, at: '$now' });
    local.set('kid', { term: w.term, no: w.no }); openKid(w.term, w.no);
  } catch (e) { console.warn(e); landing(e.code === 'permission-denied' ? '쓸 수 없는 QR이에요. 선생님께 새 QR을 받아 주세요.' : '들어가지 못했어요. 인터넷을 확인하고 다시 찍어 주세요.'); }
}
function openKid(term, no, pin = false) {
  open = true; seq++; say = ''; main.innerHTML = '';
  student(S, { term, no, pin, leave: async (msg) => { local.del('kid'); await S.del(`terms/${term}/sessions/${user.uid}`).catch(() => {}); landing(msg); } });
}

S.onAuth(async (u) => {
  user = u;
  if (!u) { if (want) return enter(); return landing(); }
  if (u.anon) {
    if (want) return enter();
    if (open) return;
    const k = local.get('kid');
    if (!k) return landing();
    const s = await S.get(`terms/${k.term}/sessions/${u.uid}`).catch(() => null);
    if (s && s.no === k.no && !(shared() && Date.now() - local.get('last', 0) > 180000)) return openKid(k.term, k.no, !!k.pin);
    local.del('kid'); if (s) S.del(`terms/${k.term}/sessions/${u.uid}`).catch(() => {});
    return landing();
  }
  if (want) {
    plain(); const w = want; const as = w.no ? w.no + '번' : '학생으로';
    main.innerHTML = `<div class="card full narrow"><h2>${w.no ? w.no + '번 ' : ''}학생으로 들어갈까요?</h2><p>이 기기에는 지금 선생님으로 들어와 있어요. 학생으로 들어가면 선생님은 로그아웃돼요.</p><button class="btn wide" id="y">${w.no ? as + '으로' : as} 들어가기</button><button class="btn line wide" id="n">선생님 화면 그대로</button></div>`;
    $('#y').onclick = () => S.signOut(); $('#n').onclick = () => { want = null; location.reload(); };
    return;
  }
  try { const meta = await S.get('meta/app'); open = true; main.innerHTML = ''; await teacher(S, meta); } catch (e) {
    console.error(e);
    if (e.code !== 'permission-denied') { landing('연결하지 못했어요. 인터넷을 확인해 주세요.'); return; }
    main.innerHTML = '<div class="card full narrow"><h2>우리 반 전용 앱이에요</h2><p>이 구글 계정으로는 들어올 수 없어요. 다른 계정이라면 나간 뒤 다시 골라 주세요.</p><button class="btn wide" id="bye">나가기</button></div>';
    $('#bye').onclick = () => S.signOut();
  }
});

$('#splash').onclick = (e) => { e.currentTarget.style.display = 'none'; };
if (demo === null && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
