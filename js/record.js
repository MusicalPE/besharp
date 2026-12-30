// 반올림! 기록 — 도서관(책)과 반올림픽(줄넘기), 급수
import { $, $$, esc, today, dayText, names, toast, oops, ask, modal } from './util.js';

const RELAY = 'https://script.google.com/macros/s/AKfycbzDxwGSKspuFbDa6NJg4gDiU6O02VdmyAWsY3hHuAyZug3DOQYj-Db0gaVhQZLe1ps8/exec'; // 리더스 책 찾기
const JUDGE = 'https://musicalpe.github.io/jump-rope-checker/'; // 점퍼스 줄넘기 판정기
// 10급부터 1급까지 필요한 책 수, 하루 daily회 넘게 뛴 날 수
export const BADGE = { book: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], jump: [5, 10, 20, 30, 40, 50, 60, 70, 80, 100], daily: 100, goalJump: 50000, goalBook: 200 };
export const level = (list, v) => list.filter((n) => v >= n).length; // 0(아직) ~ 10(1급)
export const gradeName = (l) => (l ? `${11 - l}급` : '아직 없음');
const val = (t, k) => (k === 'book' ? t?.books : t?.days) || 0;
// 직업 조건 need: { book: 8, jump: 0 } — 책 8급 이상, 줄넘기 조건 없음
export const lacks = (rule, tally, need) => ['book', 'jump'].filter((k) => need?.[k] && level(rule[k], val(tally, k)) < 11 - need[k]).map((k) => ({ k, more: rule[k][10 - need[k]] - val(tally, k) }));
export const needText = (need) => [need?.book && `책 ${need.book}급`, need?.jump && `줄넘기 ${need.jump}급`].filter(Boolean).join(', ');
export const lackText = (l) => l.map((x) => (x.k === 'book' ? `책 ${x.more}권 더` : `뛴 날 ${x.more}일 더`)).join(', ');
export const monday = (d) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return x.toISOString().slice(0, 10); };
const won = (n) => Number(n || 0).toLocaleString('ko-KR'); const short = (d) => dayText(d).replace(/ .요일$/, '');
const cover = (u) => (/^https:\/\/[\w.-]+\.(kakaocdn|daumcdn)\.net\//.test(u || '') ? `<img class="cv" src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '');
const stairs = (now, goal) => { const n = Math.min(12, Math.floor(now / Math.max(1, goal) * 12)); return `<div class="stairs" role="img" aria-label="열두 칸 가운데 ${n}칸">${Array.from({ length: 12 }, (_, i) => `<i class="${i < n ? 'on' : ''}" style="height:${16 + i * 6}px"></i>`).join('')}</div>`; };
const tower = (n) => `<div class="tower" role="img" aria-label="책 ${n}권이 쌓인 탑">${Array.from({ length: Math.min(n, 24) }, (_, i) => { const k = Math.min(n, 24) - 1 - i; return `<img src="img/books/b${String(k * 5 % 12 + 1).padStart(2, '0')}.webp" alt="" style="margin-left:${[0, 14, -10, 6, -16, 10][k % 6]}px">`; }).join('')}</div>`;
const badge = (rule, k, v) => { const l = level(rule[k], v); return `<div class="bdg"><b class="num">${l ? 11 - l : '?'}<small>${l ? '급' : ''}</small></b><div><b>${k === 'book' ? '책' : '줄넘기'} ${gradeName(l)}</b><p class="mut">${l < 10 ? `${k === 'book' ? `${rule[k][l] - v}권` : `${rule[k][l] - v}일`} 더 하면 ${10 - l}급이에요.` : '가장 높은 급수예요!'}</p></div></div>`; };

export function recTeacher(S, T, { main, kids, draw }) {
  const b = 'terms/' + T; let rule = BADGE; let tally = {}; let books = []; let hand = []; let todays = []; let cls = {}; let busy = false; let queue = Promise.resolve(); const doing = new Set();
  const full = (n) => { const m = names.all(T)[n]; return `${n}번${m ? ' ' + m : ''}`; }; const old = (r) => r.sort((x, y) => (x.at || 0) - (y.at || 0));
  const offs = [
    S.watchDoc(b + '/money/badge', (d) => { rule = d ? { ...BADGE, ...d } : BADGE; draw(); }, oops),
    S.watch(b + '/tally', null, (r) => { tally = Object.fromEntries(r.map((t) => [t.no, t])); draw(); }, oops), S.watchDoc(b + '/stats/class', (d) => { cls = d || {}; draw(); }, oops),
    S.watch(b + '/books', ['st', 'wait'], (r) => { books = old(r); draw(); }, oops), S.watch(b + '/jumps', ['st', 'wait'], (r) => { hand = old(r); draw(); }, oops),
    S.watch(b + '/jumps', ['day', today()], (r) => { todays = old(r).reverse(); draw(); }, oops),
    // 카메라가 센 기록은 승인 없이 합계에 더해요 (선생님 화면이 열려 있을 때)
    S.watch(b + '/jumps', ['st', 'new'], (r) => r.forEach((j) => { if (doing.has(j.id)) return; doing.add(j.id); queue = queue.then(() => jump(j.id, 'new', 'ok', 1)).catch((e) => { console.error(e); doing.delete(j.id); }); }), oops)];
  // 한 기록을 한 번만 세도록, 읽고 쓰기를 한 묶음으로
  const jump = (id, from, to, sign, why) => S.tx(async (t) => {
    const j = await t.get(`${b}/jumps/${id}`); if (!j || j.st !== from) return false;
    const p = `${b}/jumpdays/${j.day}_${j.no}`; const was = (await t.get(p))?.sum || 0; const now = was + sign * j.count;
    t.set(`${b}/jumps/${id}`, { st: to, ...(why !== undefined ? { why } : {}) }, true); if (!sign) return true;
    t.set(p, { no: j.no, day: j.day, sum: now }); t.set(`${b}/tally/${j.no}`, { no: j.no, jumps: { $inc: sign * j.count }, days: { $inc: (now >= rule.daily) - (was >= rule.daily) } }, true); t.set(b + '/stats/class', { jumps: { $inc: sign * j.count } }, true); return true;
  });
  const book = (id, from, to, sign, why) => S.tx(async (t) => {
    const k = await t.get(`${b}/books/${id}`); if (!k || k.st !== from) return false;
    t.set(`${b}/books/${id}`, { st: to, ...(why !== undefined ? { why } : {}) }, true); if (!sign) return true;
    t.set(`${b}/tally/${k.no}`, { no: k.no, books: { $inc: sign } }, true); t.set(b + '/stats/class', { books: { $inc: sign } }, true); return true;
  });
  async function run(list, ok) { if (busy) return; busy = true; let n = 0; try { for (const f of list) if (await f()) n++; toast(n ? ok : '이미 처리한 기록이에요.'); } catch (e) { oops(e); } busy = false; draw(true); }
  const back = (kind, r) => modal(`<h2>${esc(full(r.no))}에게 돌려보내기</h2><label>까닭 (학생에게 보여요)<input id="why" maxlength="60" placeholder="예: 기억에 남는 장면을 한 줄 더 적어 볼까요?"></label><div class="acts end"><button type="button" class="btn no shut">그만두기</button><button class="btn">돌려보내기</button></div>`, (w) => { const why = $('#why', w).value.trim(); w.close(); run([() => (kind === 'book' ? book : jump)(r.id, 'wait', 'no', 0, why)], '돌려보냈어요.'); });

  function addOk() {
    main.insertAdjacentHTML('beforeend', `<div class="card"><div class="row wrap"><h2>책 기록 ${books.length}건</h2>${books.length > 1 ? '<button class="btn line" id="ba">모두 승인</button>' : ''}</div>${books.length ? `<div class="list">${books.map((k) => `<div class="ask"><div class="bk">${cover(k.cover)}<div><b>${esc(full(k.no))}</b><p>${esc(k.title)}</p><p class="mut">${esc([k.author, k.pub].filter(Boolean).join(', '))}</p></div></div><p class="feel">${esc(k.feel) || '<span class="mut">느낌을 적지 않았어요.</span>'}</p><div class="acts end"><button class="btn no" data-bn="${k.id}">돌려보내기</button><button class="btn" data-by="${k.id}">승인</button></div></div>`).join('')}</div>` : '<p class="mut">기다리는 책 기록이 없어요.</p>'}</div>
      <div class="card"><div class="row wrap"><h2>직접 적은 줄넘기 ${hand.length}건</h2>${hand.length > 1 ? '<button class="btn line" id="ja">모두 승인</button>' : ''}</div>${hand.length ? `<div class="list">${hand.map((j) => `<div class="ask"><b>${esc(full(j.no))}</b><p>${short(j.day)} ${won(j.count)}회</p><div class="acts end"><button class="btn no" data-jn="${j.id}">돌려보내기</button><button class="btn" data-jy="${j.id}">승인</button></div></div>`).join('')}</div>` : '<p class="mut">카메라가 센 기록은 승인 없이 바로 들어가요.</p>'}</div>`);
    $$('[data-by]', main).forEach((x) => { x.onclick = () => run([() => book(x.dataset.by, 'wait', 'ok', 1)], '책탑에 한 권 올렸어요.'); }); $$('[data-bn]', main).forEach((x) => { x.onclick = () => back('book', books.find((k) => k.id === x.dataset.bn)); });
    $$('[data-jy]', main).forEach((x) => { x.onclick = () => run([() => jump(x.dataset.jy, 'wait', 'ok', 1)], '줄넘기를 더했어요.'); }); $$('[data-jn]', main).forEach((x) => { x.onclick = () => back('jump', hand.find((k) => k.id === x.dataset.jn)); });
    if ($('#ba')) $('#ba').onclick = () => run(books.map((k) => () => book(k.id, 'wait', 'ok', 1)), '모두 승인했어요.');
    if ($('#ja')) $('#ja').onclick = () => run(hand.map((k) => () => jump(k.id, 'wait', 'ok', 1)), '모두 승인했어요.');
  }
  function vLib() {
    main.innerHTML = `<div class="card"><div class="row wrap"><h2>우리 반 책탑</h2><button class="btn line" id="br">급수 규칙</button></div><p class="big num">${won(cls.books)}권 <small>/ ${won(rule.goalBook)}권</small></p>${stairs(cls.books || 0, rule.goalBook)}</div>
      <div class="card"><h2>읽은 책</h2><p class="mut">누르면 그 학생이 적은 글을 볼 수 있어요.</p><div class="list">${kids().map((k) => `<button class="row lineb" data-k1="${k.no}"><span>${esc(full(k.no))}</span><span><b>${val(tally[k.no], 'book')}권</b> <span class="mut">${gradeName(level(rule.book, val(tally[k.no], 'book')))}</span></span></button>`).join('')}</div></div>`;
    $('#br').onclick = rules;
    $$('[data-k1]', main).forEach((x) => { x.onclick = async () => { const no = +x.dataset.k1; try { const l = old(await S.list(b + '/books', ['no', no])).filter((k) => k.st === 'ok').reverse(); const w = modal(`<h2>${esc(full(no))}의 책 ${l.length}권</h2>${l.map((k) => `<div class="ask"><div class="bk">${cover(k.cover)}<div><b>${esc(k.title)}</b><p class="mut">${short(k.day)}</p></div></div><p class="feel">${esc(k.feel)}</p><button type="button" class="btn no sm" data-un="${k.id}">승인 취소</button></div>`).join('') || '<p class="mut">아직 승인한 책이 없어요.</p>'}<div class="acts end"><button class="btn">닫기</button></div>`, (d) => d.close()); $$('[data-un]', w).forEach((y) => { y.onclick = () => { w.close(); run([() => book(y.dataset.un, 'ok', 'no', -1, '선생님이 다시 보기로 했어요.')], '승인을 취소했어요.'); }; }); } catch (e) { oops(e); } }; });
  }
  function vOlym() {
    const l = todays.filter((j) => j.st === 'ok');
    main.innerHTML = `<div class="card"><div class="row wrap"><h2>우리 반 줄넘기</h2><button class="btn line" id="br">급수 규칙</button></div><p class="big num">${won(cls.jumps)}회 <small>/ ${won(rule.goalJump)}회</small></p>${stairs(cls.jumps || 0, rule.goalJump)}</div>
      <div class="card"><h2>오늘 들어온 기록</h2>${l.length ? `<div class="list">${l.map((j) => `<div class="row"><span>${esc(full(j.no))}<br><span class="mut">${j.by === 'cam' ? '카메라' : '직접 적음'}</span></span><div class="row"><b>${won(j.count)}회</b><button class="btn no sm" data-un="${j.id}">취소</button></div></div>`).join('')}</div>` : '<p class="mut">아직 오늘 기록이 없어요.</p>'}</div>
      <div class="card"><h2>꾸준히 뛴 날</h2><p class="mut">하루 ${rule.daily}회 넘게 뛴 날을 세요. 번호 순서이고, 순위는 매기지 않아요.</p><div class="list">${kids().map((k) => `<div class="row"><span>${esc(full(k.no))}</span><span><b>${val(tally[k.no], 'jump')}일</b> <span class="mut">${gradeName(level(rule.jump, val(tally[k.no], 'jump')))}, ${won(tally[k.no]?.jumps)}회</span></span></div>`).join('')}</div></div>`;
    $('#br').onclick = rules;
    $$('[data-un]', main).forEach((x) => { x.onclick = async () => { if (await ask('이 기록을 취소할까요?', '반 합계와 뛴 날에서도 빠져요.', '취소하기')) run([() => jump(x.dataset.un, 'ok', 'no', -1, '선생님이 취소했어요.')], '기록을 취소했어요.'); }; });
  }
  function rules() {
    modal(`<h2>급수 규칙</h2><p class="mut">급수는 직업 조건으로도 쓸 수 있어요. 바꾸면 지금까지 기록에도 바로 적용돼요.</p><div class="rate"><b>급수</b><b>책 (권)</b><b>뛴 날 (일)</b>${rule.book.map((_, i) => `<span>${10 - i}급</span><input data-q="book" data-i="${i}" type="number" min="1" max="999" required value="${rule.book[i]}" aria-label="책 ${10 - i}급"><input data-q="jump" data-i="${i}" type="number" min="1" max="365" required value="${rule.jump[i]}" aria-label="줄넘기 ${10 - i}급">`).join('')}</div>
      <label>하루에 이만큼 뛰면 '뛴 날' (회)<input id="q1" type="number" min="1" max="5000" required value="${rule.daily}"></label><p class="mut">이 숫자는 바꾼 뒤에 들어온 기록부터 써요.</p><label>우리 반 줄넘기 목표 (회)<input id="q2" type="number" min="100" max="9999999" required value="${rule.goalJump}"></label><label>우리 반 책 목표 (권)<input id="q3" type="number" min="1" max="99999" required value="${rule.goalBook}"></label><div class="acts end"><button type="button" class="btn no shut">그만두기</button><button class="btn">저장</button></div>`, (w) => {
      const o = { book: [], jump: [], daily: +$('#q1', w).value, goalJump: +$('#q2', w).value, goalBook: +$('#q3', w).value }; $$('[data-q]', w).forEach((x) => { o[x.dataset.q][+x.dataset.i] = Math.floor(+x.value); });
      if (['book', 'jump'].some((k) => o[k].some((n, i) => i && n <= o[k][i - 1]))) return toast('급수가 오를수록 숫자가 커지게 적어 주세요.');
      S.set(b + '/money/badge', o).then(() => { w.close(); toast('급수 규칙을 저장했어요.'); }).catch(oops);
    });
  }
  return { offs, addOk, vLib, vOlym, count: () => books.length + hand.length, lacks: (no, need) => lacks(rule, tally[no], need) };
}

export function recKid(S, T, no, { main, draw, lost }) {
  const b = 'terms/' + T; let rule = BADGE; let tally = {}; let cls = {}; let books = []; let week = []; let win = null; let since = 0; const day = today(); const wk = monday(day); const seen = new Map();
  const offs = [
    S.watchDoc(b + '/money/badge', (d) => { if (d) rule = { ...BADGE, ...d }; draw(); }, lost), S.watchDoc(`${b}/tally/${no}`, (d) => { tally = d || {}; draw(); }, lost), S.watchDoc(b + '/stats/class', (d) => { cls = d || {}; draw(); }, lost),
    S.watch(b + '/books', ['no', no], (r) => { books = r.sort((x, y) => (y.at || Date.now()) - (x.at || Date.now())); draw(); }, lost),
    S.watch(b + '/jumps', [['no', no], ['wk', wk]], (r) => { week = r.sort((x, y) => (y.at || Date.now()) - (x.at || Date.now())); draw(); }, lost)];
  const sum = (d) => week.filter((j) => j.day === d && ['ok', 'new'].includes(j.st)).reduce((a, j) => a + j.count, 0);
  const save = (id, count, by, o = {}) => S.set(`${b}/jumps/${id}`, { no, day, wk, count, sec: o.sec || 0, best: o.best || 0, by, st: by === 'cam' ? 'new' : 'wait', at: '$now' });
  // 판정기 창이 보내는 결과만 받아요
  async function got(e) {
    const d = e.data; if (!d || d.type !== 'jumprope-result' || !win || e.source !== win || ![new URL(JUDGE).origin, location.origin].includes(e.origin)) return;
    const say = (o) => e.source.postMessage({ type: 'jumprope-ack', id: d.id, ...o }, e.origin); const n = Math.floor(Number(d.count));
    if (!/^\w{8,40}$/.test(d.id || '') || !(n >= 1 && n <= 5000)) return say({ ok: false, error: '횟수를 읽지 못했어요' });
    try { if (!seen.has(d.id)) { const t = sum(day) + n; await save('c' + d.id, n, 'cam', { sec: Math.min(36000, Math.max(0, Math.round(Number(d.sec) || 0))), best: Math.min(n, Math.max(0, Math.round(Number(d.best) || 0))) }); seen.set(d.id, t); } const t = seen.get(d.id); say({ ok: true, data: { 오늘: t, 하루목표: rule.daily, 달성: t >= rule.daily } }); } catch (x) { console.error(x); say({ ok: false, error: '반올림!에 저장하지 못했어요' }); }
  }
  addEventListener('message', got); offs.push(() => removeEventListener('message', got));
  const busy = () => { if (win && win.closed) win = null; return !!win && Date.now() - since < 20 * 60000; };

  function vOlym() {
    const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(wk + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + i); return x.toISOString().slice(0, 10); }); const all = days.map(sum); const top = Math.max(rule.daily * 1.5, ...all); const tot = all.reduce((a, n) => a + n, 0);
    const note = week.filter((j) => ['wait', 'no'].includes(j.st));
    main.innerHTML = `<div><div class="card"><h2>이번 주 내 줄넘기</h2><p class="big num">${won(tot)}회</p><div class="bars" style="--line-at:${rule.daily / top * 100}%">${days.map((d, i) => `<div class="${d === day ? 'now' : ''}"><small>${all[i] ? won(all[i]) : ''}</small><i class="${all[i] >= rule.daily ? 'on' : ''}" style="height:${all[i] / top * 100}px"></i><span>${'월화수목금토일'[i]}</span></div>`).join('')}</div><p class="mut">하루 ${rule.daily}회를 넘기면 '뛴 날'이 하루 늘어요.</p></div>
      <div class="card">${badge(rule, 'jump', val(tally, 'jump'))}<p class="mut" style="margin-top:8px">지금까지 ${val(tally, 'jump')}일, ${won(tally.jumps)}회 뛰었어요.${week.some((j) => j.st === 'new') ? ' 방금 뛴 기록은 곧 더해져요.' : ''}</p></div></div>
      <div><div class="card"><button class="btn wide" id="cam">카메라로 뛰기</button><button class="btn line wide" id="hand" style="margin-top:10px">직접 적기</button><p class="mut" style="margin-top:10px">카메라가 센 횟수는 바로 들어가고, 직접 적은 횟수는 선생님이 승인하면 들어가요. 영상은 저장하지 않아요.</p>
      ${note.length ? `<div class="list">${note.map((j) => `<div class="row"><span>${short(j.day)} ${won(j.count)}회<br><span class="mut">${j.st === 'wait' ? '선생님이 보고 있어요' : '돌아왔어요: ' + esc(j.why || '선생님께 여쭤보세요.')}</span></span>${j.by === 'hand' ? `<button class="btn no sm" data-jx="${j.id}">지우기</button>` : ''}</div>`).join('')}</div>` : ''}</div>
      <div class="card"><h2>우리 반 줄넘기</h2><p><b>${won(cls.jumps)}회</b> <span class="mut">/ ${won(rule.goalJump)}회</span></p>${stairs(cls.jumps || 0, rule.goalJump)}</div></div>`;
    $('#cam').onclick = () => { win = window.open(`${JUDGE}?${new URLSearchParams({ mode: 'post', kind: '줄넘기', label: no + '번', today: sum(day), goal: rule.daily })}`, 'besharp-jump'); since = Date.now(); if (!win) toast('새 창이 막혔어요. 이 주소의 팝업을 허용해 주세요.'); };
    $('#hand').onclick = () => modal(`<h2>오늘 몇 번 뛰었나요?</h2><label>횟수<input id="jc" type="number" inputmode="numeric" min="1" max="5000" required></label><div class="acts end"><button type="button" class="btn no shut">그만두기</button><button class="btn">보내기</button></div>`, (w) => { const n = Math.floor(+$('#jc', w).value); w.close(); save('h' + Date.now() + '_' + no, n, 'hand').then(() => toast('선생님께 보냈어요.')).catch(oops); });
    $$('[data-jx]', main).forEach((x) => { x.onclick = () => S.del(`${b}/jumps/${x.dataset.jx}`).catch(oops); });
  }
  function vLib() {
    const n = val(tally, 'book');
    main.innerHTML = `<div><div class="card"><div class="row"><h2>내 책탑</h2><b class="num big">${n}<small>권</small></b></div>${n ? tower(n) : '<p class="mut">첫 책을 올려 볼까요?</p>'}<button class="btn wide" id="nb" style="margin-top:14px">책 적기</button></div></div>
      <div><div class="card">${badge(rule, 'book', n)}</div><div class="card"><h2>내가 적은 책</h2>${books.length ? `<div class="list">${books.map((k) => `<button class="row lineb" data-bk="${k.id}"><span class="bk">${cover(k.cover)}<span><b>${esc(k.title)}</b><br><span class="mut">${k.st === 'ok' ? short(k.day) : k.st === 'wait' ? '선생님이 보고 있어요' : '돌아왔어요: ' + esc(k.why || '다시 적어 볼까요?')}</span></span></span></button>`).join('')}</div>` : '<p class="mut">아직 적은 책이 없어요.</p>'}</div><div class="card"><h2>우리 반 책탑</h2><p><b>${won(cls.books)}권</b> <span class="mut">/ ${won(rule.goalBook)}권</span></p>${stairs(cls.books || 0, rule.goalBook)}</div></div>`;
    $('#nb').onclick = () => write(null); $$('[data-bk]', main).forEach((x) => { x.onclick = () => { const k = books.find((y) => y.id === x.dataset.bk); if (k.st === 'ok') modal(`<div class="bk">${cover(k.cover)}<div><h2>${esc(k.title)}</h2><p class="mut">${esc([k.author, k.pub].filter(Boolean).join(', '))}</p></div></div><p class="feel">${esc(k.feel)}</p><div class="acts end"><button class="btn">닫기</button></div>`, (w) => w.close()); else write(k); }; });
  }
  function write(k) {
    let pic = k?.cover || '';
    const w = modal(`<h2>${k ? '고쳐 적기' : '책 적기'}</h2><label for="bt">책 제목</label><div class="find"><input id="bt" maxlength="100" required value="${esc(k?.title || '')}" autocomplete="off"><button type="button" class="btn line" id="bf">찾기</button></div><div id="hits" role="status"></div><label>지은이<input id="bw" maxlength="60" value="${esc(k?.author || '')}"></label><label>출판사<input id="bp" maxlength="40" value="${esc(k?.pub || '')}"></label><label>읽고 든 생각<textarea id="be" rows="5" maxlength="1500" placeholder="기억에 남는 장면이나, 나라면 어떻게 했을지 적어 봐요.">${esc(k?.feel || '')}</textarea></label><div class="acts end">${k ? '<button type="button" class="btn no" id="bx">지우기</button>' : ''}<button type="button" class="btn no shut">그만두기</button><button class="btn">보내기</button></div>`, async (d) => {
      const o = { no, title: $('#bt', d).value.trim(), author: $('#bw', d).value.trim(), pub: $('#bp', d).value.trim(), cover: pic, feel: $('#be', d).value.trim(), st: 'wait', day, at: '$now' }; if (!o.title) return toast('책 제목을 적어 주세요.');
      if (o.feel.length < 10 && !d.dataset.once) { d.dataset.once = 1; return toast('한 줄만 더 적어 볼까요? 그대로 보내려면 한 번 더 눌러요.'); }
      try { await S.set(`${b}/books/${k?.id || 'b' + Date.now() + '_' + no}`, o); d.close(); toast('선생님께 보냈어요.'); } catch (e) { oops(e); }
    });
    $('#bt', w).oninput = () => { pic = ''; };
    if (k) $('#bx', w).onclick = () => { w.close(); S.del(`${b}/books/${k.id}`).catch(oops); };
    $('#bf', w).onclick = async () => {
      const q = $('#bt', w).value.trim(); const h = $('#hits', w); if (!q) return toast('제목을 조금 적고 눌러 주세요.'); h.textContent = '찾고 있어요.';
      try {
        const r = S.demo ? { ok: true, books: [{ title: q + ' (보기)', author: '지은이', publisher: '햇살출판사', cover: '' }] } : await (await fetch(`${RELAY}?q=${encodeURIComponent(q)}`)).json();
        if (!r.ok || !r.books.length) { h.textContent = '찾지 못했어요. 직접 적어도 돼요.'; return; }
        h.innerHTML = r.books.slice(0, 6).map((x, i) => `<button type="button" class="row lineb" data-h="${i}"><span class="bk">${cover(x.cover)}<span><b>${esc(x.title)}</b><br><span class="mut">${esc([x.author, x.publisher].filter(Boolean).join(', '))}</span></span></span></button>`).join('');
        $$('[data-h]', h).forEach((y) => { y.onclick = () => { const x = r.books[+y.dataset.h]; $('#bt', w).value = x.title.slice(0, 100); $('#bw', w).value = x.author.slice(0, 60); $('#bp', w).value = x.publisher.slice(0, 40); pic = cover(x.cover) && x.cover.length <= 300 ? x.cover : ''; h.textContent = ''; $('#be', w).focus(); }; });
      } catch (e) { console.warn(e); h.textContent = '지금은 찾을 수 없어요. 직접 적어 주세요.'; }
    };
  }
  return { offs, vOlym, vLib, busy, lacks: (need) => lacks(rule, tally, need) };
}
