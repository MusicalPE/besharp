// 반올림! 함께 쓰는 도구
export const VERSION = '0.5.0';
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 한국 시각 기준 오늘 날짜 (2027-03-02)
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
export const dayText = (d) => { const [y, m, n] = d.split('-').map(Number); return `${m}월 ${n}일 ${'일월화수목금토'[new Date(Date.UTC(y, m - 1, n)).getUTCDay()]}요일`; };

export const token = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; let s = ''; while (s.length < 20) { const [n] = crypto.getRandomValues(new Uint8Array(1)); if (n < a.length * 4) s += a[n % a.length]; } return s; };

// 비밀번호 네 자리. 쉬운 번호는 쓰지 않아요
export const easyPin = (p) => /^(\d)\1{3}$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);
export const newPin = () => { for (;;) { const [n] = crypto.getRandomValues(new Uint16Array(1)); const p = String(n % 10000).padStart(4, '0'); if (n < 60000 && !easyPin(p)) return p; } };
// 이름을 교실 태블릿에 옮기는 글자: 주소의 # 뒤에 들어가서 서버로 가지 않아요
export const packNames = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(Object.entries(o).map(([n, v]) => n + ' ' + v).join('\n')))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const openNames = (t) => Object.fromEntries(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))).split('\n').map((l) => l.match(/^(\d{1,2}) (.{1,20})$/)).filter(Boolean).map((m) => [m[1], m[2]]));

// 이 기기에만 남는 값
export const local = {
  get(k, d = null) { try { const v = localStorage.getItem('besharp-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('besharp-' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('besharp-' + k); } catch (e) { /* 저장을 못 쓰는 기기 */ } }
};
// 이름은 서버에 보내지 않고 선생님 기기에만
export const names = { all: (t) => local.get('names-' + t, {}), save: (t, o) => local.set('names-' + t, o) };

let tm;
export function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tm); tm = setTimeout(() => t.classList.remove('on'), 2600); }
export function oops(e) {
  console.error(e);
  toast(e.code === 'permission-denied' ? '허락되지 않은 일이에요. 다시 들어와 주세요.' : e.code === 'unavailable' ? '인터넷 연결을 확인해 주세요.' : '잘 되지 않았어요. 다시 해 주세요.');
}

// 창 띄우기: 답을 고르면 그 값을, 닫으면 '' 를 돌려줘요
export function dialog(html) {
  return new Promise((res) => {
    const d = document.createElement('dialog'); d.innerHTML = `<form method="dialog">${html}</form>`;
    document.body.append(d); d.addEventListener('close', () => { res(d.returnValue); d.remove(); }); d.showModal();
  });
}
export const ask = async (title, text, yes) => (await dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="acts end"><button class="btn no" value="">그만두기</button><button class="btn" value="y">${esc(yes)}</button></div>`)) === 'y';

// 적어 넣는 창: 보내기를 누르면 submit(창)
export function modal(html, submit) {
  const w = document.createElement('dialog'); w.innerHTML = `<form>${html}</form>`; document.body.append(w);
  w.addEventListener('close', () => w.remove()); $$('.shut', w).forEach((x) => { x.onclick = () => w.close(); });
  $('form', w).onsubmit = (e) => { e.preventDefault(); submit(w); }; w.showModal(); return w;
}

export function qrSvg(text, level = 'M') {
  const q = window.qrcode(0, level); q.addData(text); q.make(); const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="들어가기 QR" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#1D2D35"/></svg>`;
}

export const THEMES = { b: ['민트 잔디', '#62BBA2', '#1D2D35', '#F59E82'], a: ['트랙 오렌지', '#F08A66', '#1E2A3A', '#E5A93C'], c: ['코발트 블루', '#7BA3E6', '#22252A', '#E88D2A'] };
export const setTheme = (k) => { document.documentElement.dataset.color = THEMES[k] ? k : 'b'; };
const steps = (t) => [8, 14, 20, 26, 32, 38].map((h, i) => `<i style="height:${h}px;background:${t[i < 3 ? 1 : i < 5 ? 2 : 3]}"></i>`).join('');
export const themeCard = (now, base) => `<div class="card"><h2>색상 테마</h2><p class="mut">${base ? '우리 반 색을 그대로 쓰거나, 이 기기만 다른 색으로 바꿀 수 있어요.' : '여기서 고른 색이 우리 반 기본 색이 돼요.'}</p>${
  (base ? [['', ['우리 반 색 그대로', ...THEMES[base].slice(1)]]] : []).concat(Object.entries(THEMES)).map(([k, t]) => `<button class="pick" data-color="${k}" aria-pressed="${(now || '') === k}"><span class="st">${steps(t)}</span>${t[0]}<span class="on">사용 중</span></button>`).join('')}</div>`;
export const logoCard = `<div class="card"><h2>로고 이야기</h2><div class="story"><img src="img/logo.svg" alt="반올림 로고" width="92" height="92"><p>초록 <b>ㅓ</b>는 너, 파랑 <b>ㅏ</b>는 나.<br>노랑 음악과 주황 체육이<br>너와 나를 이어 주면<br>우리 반의 올림(♯)이 돼요.</p></div></div>`;
export const soon = (what) => `<div class="card full soon"><img src="img/logo.svg" alt="" width="72" height="72"><h2>${what}</h2><p class="mut">차근차근 만들고 있어요. 곧 열려요.</p></div>`;
export const ITEMS = [['hw', '숙제', '숙제를 냈어요'], ['paper', '안내장', '안내장을 냈어요'], ['brush', '양치', '점심 먹고 닦았어요'], ['memo', '알림장', '알림장을 읽었어요']];

const I = { olym: '<circle cx="12" cy="14" r="7"/><path d="M10 3h4M12 3v4M12 14l3-3"/>', lib: '<path d="M12 6c-2-1.600-5-2-8-1.600V19c3-.4 6 0 8 1.600 2-1.600 5-2 8-1.600V4.400c-3-.4-6 0-8 1.600zM12 6v14.500"/>', shop: '<path d="M5 8h14l-1 12H6zM9 8V6.500a3 3 0 0 1 6 0V8"/>', chagok: '<path d="M12 4l9 4.500-9 4.500-9-4.500zM3 13l9 4.500 9-4.500M3 17l9 4.500 9-4.500"/>', ok: '<path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9M9 11l3 3 8.500-9"/>', msg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7.500l9 6 9-6"/>', all: '<path d="M4 7h16M4 12h16M4 17h16"/>', today: '<path d="M9.500 4v17M15 3v17M5 10l14-2.500M5 16.500L19 14"/>' };
// 머리와 아래 메뉴를 그려요. tabs: [[키, 이름, 제목]...]
export function frame({ role, who, tabs, tab, title, onTab, out }) {
  document.body.dataset.r = role; $('#who').textContent = who; $('#title').textContent = title;
  $('#top').hidden = $('#nav').hidden = false; $('#gear').onclick = () => onTab('set');
  $('#out').onclick = out;
  $('#tab').innerHTML = tabs.map(([k, n]) => `<button data-k="${k}" ${k === 'today' ? 'class="mid"' : ''} ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>${n}</button>`).join('');
  $$('#tab button').forEach((b) => { b.onclick = () => onTab(b.dataset.k); });
}
