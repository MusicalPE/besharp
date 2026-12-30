// 반올림! 교사판
import { $, $$, esc, today, dayText, token, newPin, packNames, names, toast, oops, ask, dialog, qrSvg, frame, themeCard, logoCard, soon, setTheme, ITEMS, VERSION } from './util.js';
import { econTeacher } from './econ.js';
import { bankTeacher } from './bank.js';
import { recTeacher } from './record.js';

const TABS = [['ok', '승인함', '아이들 기록을\n기다리고 있어요'], ['chagok', '차곡!', '오늘 수업을\n남겨 볼까요?'], ['today', '오늘', ''], ['msg', '쪽지', '학부모와\n주고받는 쪽지'], ['all', '전체', '우리 반\n모든 메뉴']];
const SUB = { lib: '한 권씩\n높아지는 책탑', olym: '모두 함께\n꾸준히 달려요', credit: '차근차근 쌓는\n신용 점수', bank: '맡기고 기다리면\n자라는 돈', jobs: '함께 꾸리는\n우리 반 직업', pay: '수고한 만큼\n받는 월급날', roster: '우리 반\n명단과 QR', terms: '한 해에\n한 기수씩', set: '우리 반\n색과 정보' };
export const link = (t, s) => `${location.origin}${location.pathname}${location.search}#/s/${t}/${s.no}/${s.key}`;
const newKids = (t, from, to) => { const ops = []; for (let n = from; n <= to; n++) { const key = token(); ops.push([`terms/${t}/students/${n}`, { no: n, key }], [`terms/${t}/keys/${key}`, { no: n }]); } return ops; };
export const doorLink = (t, key, nm) => `${location.origin}${location.pathname}${location.search}#/c/${t}/${key}${nm ? '/' + packNames(nm) : ''}`;
const num = (v, max) => { const n = Math.floor(Number(v)); return n >= 1 && n <= max ? n : 0; };

export async function teacher(S, meta) {
  const main = $('#main'); const out = async () => { clearInterval(timer); offs.forEach((f) => f()); await S.signOut(); };
  let timer = 0; let offs = []; let T = meta?.active; let term = null; let terms = []; let kids = []; let checks = []; let pins = {}; let door = null; let notice; let draft = null; let econ; let bank; let rec;
  let day = today(); let tab = 'today'; let item = 'hw';

  if (!T) return setup();
  start();

  function setup() {
    $('#top').hidden = $('#nav').hidden = true; const y = new Date(); const year = y.getFullYear() + (y.getMonth() === 11 ? 1 : 0);
    main.innerHTML = `<form class="card full narrow" id="f"><h2>첫 기수를 만들어요</h2><p class="mut">학생은 번호로만 만들어요. 이름은 나중에 이 기기에만 적어요.</p>
      <label>기수<input id="tno" type="number" inputmode="numeric" min="1" max="99" value="1" required></label><label>학년도<input id="tyear" type="number" inputmode="numeric" min="2020" max="2100" value="${year}" required></label>
      <label>학생 수<input id="tcount" type="number" inputmode="numeric" min="1" max="40" placeholder="예: 20" required></label><button class="btn wide">만들기</button><button type="button" class="btn line wide" id="bye">나가기</button></form>`;
    $('#bye').onclick = out;
    $('#f').onsubmit = async (e) => { e.preventDefault(); if (await create($('#tno').value, $('#tyear').value, $('#tcount').value)) start(); };
  }
  async function create(a, b, c) {
    const no = num(a, 99); const year = num(b, 2100); const count = num(c, 40);
    if (!no || !year || !count) { toast('기수, 학년도, 학생 수(40명까지)를 확인해 주세요.'); return false; }
    const id = String(no);
    if (terms.some((t) => t.id === id)) { toast(`${no}기는 이미 있어요.`); return false; }
    try {
      await S.batch([['terms/' + id, { no, year, status: 'open', theme: 'b', at: '$now' }], ...newKids(id, 1, count), ['meta/app', { active: id }]]);
      T = id; toast(`${no}기를 만들었어요.`); return true;
    } catch (e) { oops(e); return false; }
  }
  function start() {
    offs.forEach((f) => f()); term = null; kids = []; checks = []; pins = {}; door = null; notice = undefined; draft = null;
    if (!timer) timer = setInterval(() => { if (today() !== day && draft === null) { day = today(); start(); } }, 30000);
    const b = 'terms/' + T; const err = (e) => oops(e);
    rec = recTeacher(S, T, { main, kids: () => kids, draw: (f) => { if (['ok', 'lib', 'olym', 'jobs'].includes(tab)) draw(f); badge(); } });
    econ = econTeacher(S, T, { main, go, rec: () => rec, kids: () => kids, draw: (f) => { if (tab === 'jobs' || tab === 'pay') draw(f); } });
    bank = bankTeacher(S, T, { main, econ, rec: () => rec, kids: () => kids, draw: (f) => { if (['ok', 'credit', 'bank'].includes(tab)) draw(f); badge(); } });
    offs = [...rec.offs, ...econ.offs, ...bank.offs,
      S.watch('terms', null, (r) => { terms = r.sort((x, y) => y.no - x.no); term = r.find((t) => t.id === T); setTheme(term?.theme); draw(); }, err),
      S.watch(b + '/students', null, (r) => { kids = r.sort((x, y) => x.no - y.no); draw(); }, err),
      S.watch(b + '/pins', null, (r) => { pins = Object.fromEntries(r.map((p) => [p.no, p.pin])); draw(); }, err),
      S.watch(b + '/doors', null, (r) => { door = r[0] || null; draw(); }, err),
      S.watch(b + '/checks', ['date', day], (r) => { checks = r; draw(); }, err),
      S.watchDoc(`${b}/notices/${day}`, (d) => { notice = d; draw(); }, err)
    ];
  }

  // 승인함에 기다리는 수
  function badge() { const x = $('#tab [data-k=ok]'); const n = (rec && bank?.count()) || 0; if (!x) return; if (n) { x.dataset.n = n; x.setAttribute('aria-label', `승인함 ${n}건`); } else { delete x.dataset.n; x.removeAttribute('aria-label'); } }
  function go(k) { tab = k; scrollTo(0, 0); draw(true); }
  function draw(force) {
    if (!term) return;
    // 글을 쓰는 중에는 화면을 새로 그리지 않아요
    const a = document.activeElement; if (!force && a && main.contains(a) && /INPUT|TEXTAREA/.test(a.tagName)) return;
    const cur = TABS.find((t) => t[0] === tab);
    frame({ role: 't', who: `${term.no}기 선생님`, tabs: TABS, tab: SUB[tab] ? 'all' : tab, title: SUB[tab] || (tab === 'today' ? dayText(day) : cur[2]), onTab: go, out }); badge();
    ({ today: vToday, all: vAll, roster: vRoster, terms: vTerms, set: vSet, jobs: econ.vJobs, pay: econ.vPay, ok: bank.vOk, credit: bank.vCredit, bank: bank.vBank, lib: rec.vLib, olym: rec.vOlym }[tab] || (() => { main.innerHTML = soon(cur[1]); }))();
  }

  function vToday() {
    const by = Object.fromEntries(checks.map((c) => [c.no, c])); const left = kids.filter((k) => !by[k.no]?.[item]); const nm = names.all(T); const it = ITEMS.find((i) => i[0] === item);
    main.innerHTML = `<div class="card"><h2>오늘 할 일 확인</h2><div class="seg" role="group" aria-label="볼 항목">${ITEMS.map(([k, n]) => `<button data-i="${k}" aria-pressed="${k === item}">${n}</button>`).join('')}</div>
      <div class="row"><p>${left.length ? `${it[1]} 아직 <b>${left.length}명</b>` : `${it[1]}, 모두 했어요!`}</p><p class="mut">${kids.length - left.length} / ${kids.length}</p></div>
      <div class="nums">${kids.map((k) => `<button data-n="${k.no}" aria-pressed="${!!by[k.no]?.[item]}" aria-label="${k.no}번 ${by[k.no]?.[item] ? '했음' : '아직'}">${k.no}</button>`).join('')}</div>
      <p class="mut" style="margin-top:12px">${left.length ? '아직: ' + left.map((k) => esc(nm[k.no] || k.no + '번')).join(', ') : ''}</p></div>
      <div class="card"><label for="memo"><h2>오늘 알림장</h2></label><textarea id="memo" rows="7" maxlength="2000" placeholder="1. 수학 익힘책 42~43쪽">${esc(draft ?? notice?.text ?? '')}</textarea><button class="btn wide" id="post">${notice ? '고쳐서 올리기' : '알림장 올리기'}</button><p class="mut" id="saved">${draft !== null ? '아직 올리지 않은 글이에요.' : notice ? '학생 화면에 보이고 있어요.' : ''}</p></div>`;
    $$('[data-i]', main).forEach((b) => { b.onclick = () => { item = b.dataset.i; draw(true); }; });
    $$('[data-n]', main).forEach((b) => { b.onclick = () => { const n = +b.dataset.n; S.set(`terms/${T}/checks/${day}_${n}`, { no: n, date: day, [item]: !by[n]?.[item] }, true).catch(oops); }; });
    $('#memo').oninput = (e) => { draft = e.target.value; $('#saved').textContent = '아직 올리지 않은 글이에요.'; };
    $('#post').onclick = async () => {
      const text = $('#memo').value.trim(); if (!text) return toast('알림장을 먼저 적어 주세요.');
      try { await S.set(`terms/${T}/notices/${day}`, { text, at: '$now' }); draft = null; toast('알림장을 올렸어요.'); draw(true); } catch (e) { oops(e); }
    };
  }
  function vAll() {
    main.innerHTML = `<div class="card"><h2>우리 반 살림</h2><div class="menu"><button data-go="jobs">직업</button><button data-go="pay">월급</button><button data-go="credit">신용 점수</button><button data-go="bank">은행</button></div></div><div class="card"><h2>우리 반 기록</h2><div class="menu"><button data-go="lib">도서관</button><button data-go="olym">반올림픽</button></div></div><div class="card"><h2>우리 반 준비</h2><div class="menu"><button data-go="roster">명단과 QR</button><button data-go="terms">기수</button><button data-go="set">색상 테마</button><button id="bye">나가기</button></div></div><div class="card"><h2>곧 열리는 메뉴</h2><p class="mut" style="margin-top:8px">장터, 명당!, 7942를 차례로 이어요.</p></div>`;
    $$('[data-go]', main).forEach((b) => { b.onclick = () => go(b.dataset.go); }); $('#bye').onclick = out;
  }
  function vRoster() {
    const nm = names.all(T); const last = kids.length ? kids[kids.length - 1].no : 0;
    main.innerHTML = `<div class="card full"><div class="row wrap"><h2>학생 ${kids.length}명</h2><div class="acts"><button class="btn line" id="paste">이름 붙여 넣기</button><button class="btn" id="print">QR 모두 인쇄</button></div></div>
      <p class="mut">이름은 이 기기에만 남고 서버로 가지 않아요. 다른 기기에서도 보려면 이름 붙여 넣기로 한 번 더 넣어 주세요.</p>
      <div class="kids">${kids.map((k) => `<div class="kid"><b>${k.no}</b><input data-nm="${k.no}" value="${esc(nm[k.no] || '')}" maxlength="20" placeholder="이름" aria-label="${k.no}번 이름" autocomplete="off"><button class="btn no" data-qr="${k.no}">QR</button></div>`).join('')}</div><button class="btn line" id="add" ${last >= 40 ? 'disabled' : ''}>${last + 1}번 더하기</button></div>
      <div class="card full"><h2>우리 반 QR</h2><p class="mut">QR 하나를 다 같이 찍고, 내 이름을 누른 뒤 비밀번호 네 자리로 들어와요. 학생별 QR도 그대로 쓸 수 있어요.</p>${door ? '<div class="menu"><button id="dq">우리 반 QR 보기</button><button id="dn">교실 태블릿에 이름 넣기</button><button id="dr">새 QR로 바꾸기</button><button id="dx">우리 반 QR 끄기</button></div><p class="mut" style="margin-top:12px">비밀번호는 명단의 QR 단추를 누르면 보이고, QR 모두 인쇄에도 함께 나와요.</p>' : '<button class="btn" id="don" style="margin-top:12px">우리 반 QR 켜기</button>'}</div>`;
    $$('[data-nm]', main).forEach((i) => { i.onchange = () => { const o = names.all(T); const v = i.value.trim(); if (v) o[i.dataset.nm] = v; else delete o[i.dataset.nm]; if (!names.save(T, o)) toast('이 기기에는 이름을 남길 수 없어요.'); }; });
    $$('[data-qr]', main).forEach((b) => { b.onclick = () => card(kids.find((k) => k.no === +b.dataset.qr)); });
    $('#add').onclick = () => S.batch([...newKids(T, last + 1, last + 1), ...(door ? [[`terms/${T}/pins/${last + 1}`, { no: last + 1, pin: newPin() }], [`terms/${T}/doors/${door.id}`, { nums: [...kids.map((k) => k.no), last + 1] }]] : [])]).catch(oops);
    const newDoor = () => [`terms/${T}/doors/${token()}`, { nums: kids.map((k) => k.no) }];
    if (!door) $('#don').onclick = () => S.batch([newDoor(), ...kids.filter((k) => !pins[k.no]).map((k) => [`terms/${T}/pins/${k.no}`, { no: k.no, pin: newPin() }])]).then(() => toast('우리 반 QR을 켰어요.')).catch(oops);
    else {
      $('#dq').onclick = async () => { const q = doorLink(T, door.id); if (await dialog(`<h2>${term.no}기 우리 반 QR</h2>${qrSvg(q)}<p class="mut">집이나 휴대폰에서는 이름 대신 번호가 보여요.</p><div class="acts end"><button class="btn no" value="p">인쇄</button><button class="btn" value="">닫기</button></div>`) === 'p') { $('#print-area').innerHTML = `<div class="pc big"><b>반올림! ${term.no}기</b>${qrSvg(q)}<span>찍고, 나를 누르고, 비밀번호!</span></div>`; window.print(); } };
      $('#dn').onclick = () => { const n = Object.fromEntries(kids.filter((k) => nm[k.no]).map((k) => [k.no, nm[k.no]])); if (!Object.keys(n).length) return toast('명단에 이름을 먼저 적어 주세요.'); dialog(`<h2>교실 태블릿에 이름 넣기</h2>${qrSvg(doorLink(T, door.id, n), 'L')}<p>교실 태블릿마다 한 번씩 찍으면 그 기기에서만 번호 옆에 이름이 보여요.</p><p class="mut">이름이 들어 있는 QR이라 인쇄하거나 보내지 말고, 이 화면에서만 써 주세요. 이름은 서버로 가지 않아요.</p><div class="acts end"><button class="btn" value="">닫기</button></div>`); };
      $('#dr').onclick = async () => { if (await ask('우리 반 QR을 새로 바꿀까요?', '지금 QR과 그걸로 들어온 기기는 못 쓰게 돼요. 교실 태블릿에도 새로 찍어 주세요. 비밀번호와 학생별 QR은 그대로예요.', '바꾸기')) S.batch([[`terms/${T}/doors/${door.id}`, null], newDoor()]).then(() => toast('새 우리 반 QR로 바꿨어요.')).catch(oops); };
      $('#dx').onclick = async () => { if (await ask('우리 반 QR을 끌까요?', '학생별 QR로만 들어올 수 있게 돼요. 비밀번호는 남겨 두어서 다시 켜면 그대로 써요.', '끄기')) S.batch([[`terms/${T}/doors/${door.id}`, null]]).catch(oops); };
    }
    $('#print').onclick = printAll;
    $('#paste').onclick = async () => {
      let text = ''; const p = dialog(`<h2>이름 붙여 넣기</h2><p>엑셀에서 번호와 이름 두 칸을 복사해 붙이거나, 이름만 번호 순서대로 한 줄에 하나씩 적어 주세요.</p><textarea id="pt" rows="9" aria-label="번호와 이름">${esc(kids.map((k) => (nm[k.no] ? `${k.no} ${nm[k.no]}` : '')).filter(Boolean).join('\n'))}</textarea><div class="acts end"><button class="btn no" value="">그만두기</button><button class="btn" value="y">넣기</button></div>`);
      $('#pt').oninput = (e) => { text = e.target.value; };
      if ((await p) !== 'y' || !text.trim()) return;
      const o = names.all(T); let n = 0; const skip = [];
      text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l, i) => { const m = l.match(/^(\d{1,2})[\s.,번]+(.+)$/); const no = m ? +m[1] : kids[i]?.no; const v = (m ? m[2] : l).trim().slice(0, 20); if (kids.some((k) => k.no === no)) { o[no] = v; n++; } else skip.push(l); });
      if (!names.save(T, o)) return toast('이 기기에는 이름을 남길 수 없어요.');
      toast(skip.length ? `${n}명을 넣었어요. 번호가 없는 ${skip.length}줄은 넣지 못했어요.` : `${n}명의 이름을 넣었어요.`); draw(true);
    };
  }
  async function card(k) {
    const nm = names.all(T)[k.no] || '';
    const r = await dialog(`<h2>${k.no}번 ${esc(nm)}</h2>${qrSvg(link(T, k))}<p class="mut">이 QR을 찍으면 바로 ${k.no}번 화면이 열려요. 다른 친구가 찍지 않게 해 주세요.</p>${pins[k.no] ? `<p>비밀번호 <b class="num">${esc(pins[k.no])}</b></p>` : ''}<div class="acts end">${pins[k.no] ? '<button class="btn no" value="pin">새 비밀번호</button>' : ''}<button class="btn no" value="new">새 QR로 바꾸기</button><button class="btn no" value="del">명단에서 빼기</button><button class="btn" value="">닫기</button></div>`);
    if (r === 'pin' && await ask('새 비밀번호를 줄까요?', `${k.no}번의 지금 비밀번호는 못 쓰게 되고, 여러 번 틀려 잠긴 것도 풀려요.`, '새로 주기')) {
      const pin = newPin();
      try { await S.batch([[`terms/${T}/pins/${k.no}`, { no: k.no, pin }], [`terms/${T}/tries/${k.no}`, null]]); pins[k.no] = pin; card(k); } catch (e) { oops(e); }
    }
    if (r === 'new' && await ask('새 QR로 바꿀까요?', `${k.no}번의 지금 QR은 바로 못 쓰게 되고, 들어와 있던 기기에서도 나가져요.`, '바꾸기')) {
      const key = token();
      try { await S.batch([[`terms/${T}/keys/${k.key}`, null], [`terms/${T}/keys/${key}`, { no: k.no }], [`terms/${T}/students/${k.no}`, { no: k.no, key }]]); toast('새 QR로 바꿨어요.'); card({ no: k.no, key }); } catch (e) { oops(e); }
    }
    if (r === 'del' && await ask(`${k.no}번을 명단에서 뺄까요?`, '전학 간 번호를 뺄 때 써요. QR을 못 쓰게 되고, 이미 남긴 기록은 지우지 않아요.', '빼기')) {
      try { await S.batch([[`terms/${T}/keys/${k.key}`, null], [`terms/${T}/students/${k.no}`, null], [`terms/${T}/pins/${k.no}`, null], [`terms/${T}/tries/${k.no}`, null], ...econ.drop(k.no), ...(door ? [[`terms/${T}/doors/${door.id}`, { nums: kids.map((x) => x.no).filter((n) => n !== k.no) }]] : [])]); toast(`${k.no}번을 뺐어요.`); } catch (e) { oops(e); }
    }
  }
  function printAll() {
    const nm = names.all(T);
    $('#print-area').innerHTML = kids.map((k) => `<div class="pc"><b>${k.no}번 ${esc(nm[k.no] || '')}</b>${qrSvg(link(T, k))}<span>반올림! ${term.no}기${door && pins[k.no] ? `, 비밀번호 ${esc(pins[k.no])}` : ''}</span></div>`).join('');
    window.print();
  }
  function vTerms() {
    const nextNo = Math.max(0, ...terms.map((t) => t.no)) + 1; const nextYear = Math.max(...terms.map((t) => t.year)) + 1;
    main.innerHTML = `<div class="card"><h2>기수</h2><div class="list">${terms.map((t) => `<div class="row"><div><b>${t.no}기</b> <span class="mut">${t.year}학년도, ${t.status === 'open' ? '열려 있음' : '닫힘'}</span></div><div class="acts">${t.id === T ? '<span class="tag">보는 중</span>' : `<button class="btn line" data-v="${t.id}">보기</button>`}<button class="btn no" data-s="${t.id}">${t.status === 'open' ? '닫기' : '다시 열기'}</button></div></div>`).join('')}</div><p class="mut" style="margin-top:12px">기수를 닫으면 학생은 들어올 수 없고, 기록은 선생님만 볼 수 있어요.</p></div>
      <form class="card" id="f"><h2>새 기수 만들기</h2><label>기수<input id="tno" type="number" inputmode="numeric" min="1" max="99" value="${nextNo}" required></label><label>학년도<input id="tyear" type="number" inputmode="numeric" min="2020" max="2100" value="${nextYear}" required></label><label>학생 수<input id="tcount" type="number" inputmode="numeric" min="1" max="40" placeholder="예: 20" required></label><button class="btn wide">만들기</button></form>`;
    $$('[data-v]', main).forEach((b) => { b.onclick = () => S.set('meta/app', { active: b.dataset.v }).then(() => { T = b.dataset.v; start(); }).catch(oops); });
    $$('[data-s]', main).forEach((b) => { b.onclick = async () => {
      const t = terms.find((x) => x.id === b.dataset.s); const close = t.status === 'open';
      if (close && !await ask(`${t.no}기를 닫을까요?`, '학생들이 바로 나가지고 다시 들어올 수 없어요. 기록은 지워지지 않고, 언제든 다시 열 수 있어요.', '닫기')) return;
      S.set('terms/' + t.id, { status: close ? 'closed' : 'open' }, true).catch(oops);
    }; });
    $('#f').onsubmit = async (e) => { e.preventDefault(); const v = ['#tno', '#tyear', '#tcount'].map((q) => $(q).value); if (!await ask(`${v[0]}기를 만들까요?`, '만들면 새 기수 화면으로 바뀌어요. 지금 기수의 기록은 그대로 남아요.', '만들기')) return; if (await create(...v)) { tab = 'roster'; start(); } };
  }
  function vSet() {
    main.innerHTML = themeCard(term.theme) + `<div>${logoCard}<p class="mut ver">반올림! Be Sharp! ${VERSION}</p></div>`;
    $$('.pick', main).forEach((b) => { b.onclick = () => S.set('terms/' + T, { theme: b.dataset.color }, true).then(() => toast('우리 반 색을 바꿨어요.')).catch(oops); });
  }
}
