// 반올림! 살림 — 직업과 월급
import { $, $$, esc, today, names, toast, oops, ask, modal } from './util.js';
import { needText, lackText } from './record.js';

export const RULE = { unit: '루피', tax: 15, fees: [{ name: '자리 임대료', amount: 50 }, { name: '전기요금', amount: 10 }, { name: '건강보험료', amount: 10 }, { name: '환경세', amount: 10, each: true }] };
// 학생이 많은 반: 앞에 있을수록 먼저 필요한 일. 마지막 숫자는 두 명 넘게 두기 좋은 자리 수
const BIG = [
  ['교실 쓱싹이', '교실 앞, 뒤, 분단 쓸기', 230, 3], ['칠판 관리자', '칠판 닦기\n칠판지우개 세탁하기', 230, 2], ['분리수거', '분리수거하기\n쓰레기통 주위 깨끗하게', 200, 2], ['나눔이', '가정통신문, 과제, 학습지 나눠주기', 150, 1],
  ['공기 지킴이', '아침, 2교시 뒤, 점심시간에 창문 열기\n하교할 때 창문 닫기', 200, 1], ['이동 도우미', '줄 세우고 조용히, 안전하게 이동하도록 돕기\n이동 전 교실 불 끄기', 200, 1], ['점검이', '가정통신문, 과제를 번호대로 정리하기\n안 낸 사람을 선생님께 알리기', 150, 1], ['교실 반짝이', '밀대로 교실 바닥 닦기', 250, 1],
  ['시간 지킴이', '수업 1분 전 미리 안내하기\n과목 안내하고 교과서 준비 돕기', 170, 1], ['급식 알리미', '급식 순서, 손 씻는 순서 안내하기', 170, 1], ['시간표 도우미', '오늘의 시간표 붙이기\n날짜와 요일 바꾸기', 150, 1], ['의장', '학급 회의 진행하기', 190, 1], ['줄 지킴이', '마칠 때 책상 줄 맞추기\n이동 수업 때 의자 넣었는지 보기', 200, 1],
  ['창틀 닦기', '교실 창틀 닦기', 180, 2], ['도서함 닦기', '사물함 위, 복도함 닦기', 180, 1], ['국세청장', '국고가 어디에 쓰였는지 정리해 알리기', 230, 1], ['은행원', '월급날 알리기\n예금 상품 안내하기', 210, 1], ['부의장', '회의 내용 기록하기', 190, 1]];
// 학생이 적은 반: 비슷한 일을 묶어서 한 사람이 하나씩
const SMALL = [
  ['교실 청소부', '교실 쓸고 바닥 닦기\n책상 줄 맞추기', 230], ['칠판과 창문 지킴이', '칠판과 지우개 관리하기\n창문 열고 닫기, 창틀 닦기', 210], ['나눔 점검이', '가정통신문과 과제 나눠주고 모으기\n안 낸 사람을 선생님께 알리기', 190], ['분리수거 정리왕', '분리수거하기\n사물함 위와 도서함 정리하기', 210],
  ['시간 알리미', '시간표와 날짜 바꾸기\n수업 1분 전 안내하기', 180], ['이동 급식 도우미', '줄 세우고 안전하게 이동하도록 돕기\n급식 순서 안내하기, 불 끄기', 190], ['회의 대표', '학급 회의 진행하고 기록하기', 190], ['살림 알리미', '월급날과 예금 상품 알리기\n국고 쓰임을 정리해 알리기', 210], ['교실 꾸밈이', '환경판과 우리 반 소식 꾸미기', 190]];
// 정기 월급을 받는 중요한 일 (청소 빼고)
const MAIN = [['나눔 점검이', '가정통신문과 과제 나눠주고 모으기\n안 낸 사람을 선생님께 알리기', 190], ['이동 급식 도우미', '줄 세우고 안전하게 이동하도록 돕기\n급식 순서 안내하기, 불 끄기', 190], ['회의 대표', '학급 회의 진행하고 기록하기', 190], ['시간 알리미', '시간표와 날짜 바꾸기\n수업 1분 전 안내하기', 180], ['살림 알리미', '월급날과 예금 상품 알리기\n국고 쓰임을 정리해 알리기', 210], ['공기 지킴이', '창문 열고 닫기\n하교할 때 창문 확인하기', 180], ['체육 도우미', '체육 준비물 챙기고 정리하기', 180], ['도서 도우미', '우리 반 책 정리하기\n빌려 간 책 확인하기', 180], ['교실 꾸밈이', '환경판과 우리 반 소식 꾸미기', 180], ['음악 도우미', '악기 나눠주고 정리하기', 180]];
// 돌아가며 하는 일. 한 번 할 때마다 받는 돈
const PART = [['교실 쓸기', '교실 앞, 뒤, 분단 쓸기', 30], ['바닥 닦기', '밀대로 교실 바닥 닦기', 30], ['칠판 닦기', '칠판 닦고 지우개 정리하기', 20], ['분리수거', '분리수거하고 쓰레기통 주위 치우기', 40]];
const spread = (l, n) => { const r = l.slice(0, n).map(([name, duty, pay]) => ({ name, duty, pay, seats: 1, who: [] })); for (let i = 0, left = n - r.length; left > 0; left--, i = (i + 1) % r.length) r[i].seats++; return r; };
const parts = (nos) => PART.map(([name, duty, pay], i) => ({ kind: 'part', name, duty, pay, seats: nos.length >= 12 ? 2 : 1, who: nos, turn: i * (nos.length >= 12 ? 2 : 1) }));
// 고를 수 있는 견본 세 가지
export const plans = (nos) => [
  ['mix', '월급과 아르바이트', '중요한 일은 한 사람이 맡아 정기 월급을 받고, 청소는 모두 돌아가며 할 때마다 받아요.', [...spread(MAIN, nos.length), ...parts(nos)]],
  ['one', '한 사람 한 직업', nos.length <= SMALL.length ? '비슷한 일을 묶어서 한 사람이 하나씩 맡아요. 모두 정기 월급이에요.' : '한 사람이 하나씩 맡고, 일손이 필요한 일은 여러 명이 해요. 모두 정기 월급이에요.', suggest(nos.length)],
  ['few', '꼭 필요한 일만 월급', '정기 월급은 세 가지만 두고 달마다 바꿔요. 나머지는 모두 돌아가며 해요.', [...spread(MAIN, Math.min(3, nos.length)), ...parts(nos)]]];
// 돌아가며 하는 일의 이번 차례
export const turnOf = (j) => { const n = j.who.length; return n ? Array.from({ length: Math.min(j.seats, n) }, (_, i) => j.who[(((j.turn || 0) + i) % n + n) % n]) : []; };
// 학생 수에 맞는 직업 표
export function suggest(n) {
  if (n <= SMALL.length) return SMALL.slice(0, n).map(([name, duty, pay]) => ({ name, duty, pay, seats: 1, who: [] }));
  const l = BIG.slice(0, n).map(([name, duty, pay, max]) => ({ name, duty, pay, seats: 1, who: [], max }));
  let left = n - l.length;
  for (const j of l) while (left && j.seats < j.max) { j.seats++; left--; }
  for (let i = 0; left; i = (i + 1) % l.length) { l[i].seats++; left--; }
  return l.map(({ max, ...j }) => j);
}
// 월급 한 사람 몫. 받은 돈보다 많이 떼지 않아요
export function slip(gross, rate, rule, each = {}) {
  const g = Math.round(gross * rate); let left = g; const cut = (v) => { const c = Math.min(left, Math.max(0, Math.floor(v))); left -= c; return c; };
  const lines = [[`세금 ${rule.tax}%`, cut(g * rule.tax / 100)], ...rule.fees.map((f) => [f.name, cut(f.each ? each[f.name] ?? f.amount : f.amount)])];
  return { gross: g, lines, net: left, taken: g - left };
}
export const jobsOf = (jobs, no) => jobs.filter((j) => j.kind !== 'part' && (j.who || []).includes(no));
const won = (n) => Number(n || 0).toLocaleString('ko-KR');
const lineRows = (s, unit) => `<dl class="slip"><div><dt>월급</dt><dd>${won(s.gross)}</dd></div>${s.lines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>-${won(v)}</dd></div>`).join('')}<div class="sum"><dt>받는 돈</dt><dd>${won(s.net)} ${esc(unit)}</dd></div></dl>`;
// 월급 주기: 통장, 잔액, 국고를 한꺼번에 적어요
export function payOps(T, id, title, rows, unit, shifts = []) {
  const b = 'terms/' + T; const taken = rows.reduce((a, r) => a + r.taken, 0);
  return [[`${b}/payrolls/${id}`, { title, unit, rows, taken, at: '$now' }], [`${b}/money/treasury`, { bal: { $inc: taken } }, true], ...shifts.map((s) => [`${b}/shifts/${s.id}`, { paid: id }, true]),
    ...rows.flatMap((r) => [[`${b}/ledger/${id}_${r.no}`, { no: r.no, kind: 'pay', title: title + ' 월급', job: r.job, amount: r.net, slip: { gross: r.gross, lines: r.lines.map(([name, v]) => ({ name, v })), net: r.net }, at: '$now' }], [`${b}/wallets/${r.no}`, { no: r.no, bal: { $inc: r.net } }, true]])];
}
const undoOps = (T, p, shifts) => {
  const b = 'terms/' + T;
  return [[`${b}/payrolls/${p.id}`, null], [`${b}/money/treasury`, { bal: { $inc: -p.taken } }, true], ...shifts.map((s) => [`${b}/shifts/${s.id}`, { paid: '' }, true]), ...p.rows.flatMap((r) => [[`${b}/ledger/${p.id}_${r.no}`, null], [`${b}/wallets/${r.no}`, { no: r.no, bal: { $inc: -r.net } }, true]])];
};
// 서버는 줄 안의 줄을 못 담아서 이름표를 붙여 담아요
const pack = (r) => ({ ...r, lines: r.lines.map(([name, v]) => ({ name, v })) });
const open = (r) => ({ ...r, lines: r.lines.map((l) => (Array.isArray(l) ? l : [l.name, l.v])) });

export function econTeacher(S, T, { main, kids, draw, go, rec }) {
  const b = 'terms/' + T; let jobs = null; let shifts = []; let plan = ''; let hire = false; let apps = []; let rule = RULE; let pays = []; let wallets = {}; let bank = 0; let set = {}; let half = +today().slice(8) <= 15 ? 1 : 2; let busy = false;
  const offs = [
    S.watch(b + '/jobs', null, (r) => { jobs = r.sort((x, y) => (x.order ?? 0) - (y.order ?? 0)); draw(); }, oops),
    S.watchDoc(b + '/money/hire', (d) => { hire = !!d?.open; draw(); }, oops), S.watch(b + '/apply', null, (r) => { apps = r.sort((x, y) => x.no - y.no); draw(); }, oops),
    S.watch(b + '/shifts', null, (r) => { shifts = r; draw(); }, oops),
    S.watch(b + '/payrolls', null, (r) => { pays = r.map((p) => ({ ...p, rows: p.rows.map(open) })).sort((x, y) => (x.id < y.id ? 1 : -1)); draw(); }, oops),
    S.watch(b + '/wallets', null, (r) => { wallets = Object.fromEntries(r.map((w) => [w.no, w.bal])); draw(); }, oops),
    S.watchDoc(b + '/money/rule', (d) => { rule = d ? { unit: d.unit, tax: d.tax, fees: d.fees } : RULE; draw(); }, oops),
    S.watchDoc(b + '/money/treasury', (d) => { bank = d?.bal || 0; draw(); }, oops)
  ];
  const nmOf = (n) => names.all(T)[n] || ''; const full = (n) => `${n}번${nmOf(n) ? ' ' + nmOf(n) : ''}`;
  const main_ = () => jobs.filter((j) => j.kind !== 'part'); const part = () => jobs.filter((j) => j.kind === 'part');
  const wish = (id) => [0, 1, 2].map((i) => [i + 1, apps.filter((a) => a.picks[i] === id)]).filter((x) => x[1].length);
  const idle = () => kids().filter((k) => !jobs.some((j) => j.who.includes(k.no)));
  const todo = () => shifts.filter((s) => !s.paid); const perTime = (j) => (j.kind === 'part' ? '한 번 ' : '') + won(j.pay) + ' ' + esc(rule.unit);
  async function did(j) { // 이번 차례가 했어요 / 되돌리기
    const id = `${today()}_${j.id}`; const s = shifts.find((x) => x.id === id); const n = Math.max(1, j.who.length);
    try {
      if (!s) { const who = turnOf(j); await S.batch([[`${b}/shifts/${id}`, { date: today(), job: j.id, name: j.name, pay: j.pay, who, paid: '' }], [`${b}/jobs/${j.id}`, { turn: ((j.turn || 0) + who.length) % n }, true]]); } else if (s.paid) toast('이미 월급으로 준 일이에요.');
      else await S.batch([[`${b}/shifts/${id}`, null], [`${b}/jobs/${j.id}`, { turn: ((j.turn || 0) - s.who.length + n) % n }, true]]);
    } catch (e) { oops(e); }
  }

  function vJobs() {
    if (!jobs) return; const n = kids().length;
    if (!jobs.length) {
      const ps = plans(kids().map((k) => k.no)); const cur = ps.find((p) => p[0] === plan) || ps[n <= 12 ? 0 : 1]; const l = cur[3];
      main.innerHTML = `<div class="card full"><h2>학생 ${n}명에 맞춘 견본</h2><div class="seg three plan" role="group" aria-label="견본">${ps.map((p) => `<button data-p="${p[0]}" aria-pressed="${p === cur}">${p[1]}</button>`).join('')}</div><p>${cur[2]}</p><p class="mut">넣은 뒤에 이름, 하는 일, 돈을 모두 고치고 지울 수 있어요.</p>
        <div class="jobs">${l.map((j) => `<div class="job"><div class="row"><b>${esc(j.name)}</b><span>${perTime(j)}</span></div><p class="mut memo2">${esc(j.duty)}</p>${j.kind === 'part' ? `<p class="mut">돌아가며 ${j.seats}명씩</p>` : j.seats > 1 ? `<p class="mut">${j.seats}명</p>` : ''}</div>`).join('')}</div><div class="acts end"><button class="btn no" id="one">빈 직업부터 만들기</button><button class="btn" id="put">이대로 넣기</button></div></div>`;
      $$('[data-p]', main).forEach((x) => { x.onclick = () => { plan = x.dataset.p; draw(true); }; });
      $('#put').onclick = () => S.batch(l.map((j, i) => [`${b}/jobs/j${Date.now()}${String(i).padStart(2, '0')}`, { ...j, order: i }])).then(() => toast('직업을 넣었어요. 이제 맡을 사람을 정해요.')).catch(oops);
      $('#one').onclick = () => edit(null); return;
    }
    const no = idle(); const reg = main_(); const free = kids().filter((k) => !jobsOf(jobs, k.no).length); const seats = reg.reduce((a, j) => a + Math.max(0, j.seats - j.who.length), 0); const pt = part();
    main.innerHTML = `<div class="card full"><div class="row wrap"><h2>월급 받는 직업 ${reg.length}가지</h2><div class="acts"><button class="btn line" id="one">직업 더하기</button><button class="btn" id="topay">월급 주기</button></div></div>
      <p class="mut">${no.length ? '아직 맡은 일이 없는 학생: ' + no.map((k) => esc(nmOf(k.no) || k.no + '번')).join(', ') : seats ? `아직 ${seats}자리가 비어 있어요.` : '모두 맡은 일이 있어요.'}</p>
      <div class="jobs">${reg.map((j) => `<button class="job" data-j="${j.id}"><span class="row"><b>${esc(j.name)}</b><span>${won(j.pay)} ${esc(rule.unit)}</span></span><span class="mut memo2">${esc(j.duty)}</span><span class="who2">${j.who.length ? j.who.map((n) => esc(full(n))).join(', ') : '맡을 사람을 정해 주세요'}${j.who.length && j.who.length < j.seats ? ` (${j.seats - j.who.length}명 더)` : ''}</span>${needText(j.need) ? `<span class="mut">조건: ${needText(j.need)} 이상</span>` : ''}${wish(j.id).map(([i, l]) => `<span class="mut">${i}지망: ${l.map((a) => esc(full(a.no))).join(', ')}</span>`).join('')}</button>`).join('')}</div>
      <div class="note2"><b>${hire ? `직업 신청을 받고 있어요 (${apps.length}명)` : '직업 신청'}</b><p>${hire ? '학생이 살림에서 3지망까지 골라요. 신청한 번호가 직업마다 보여요.' : '열면 학생이 조건에 맞는 직업을 3지망까지 골라 신청해요.'}</p><button class="btn sm ${hire ? 'no' : ''}" id="hire">${hire ? '신청 마감' : '신청 받기'}</button></div>
      <div class="acts end">${free.length && seats ? '<button class="btn no" id="rand">남은 자리 무작위로 정하기</button>' : ''}<button class="btn no" id="clear">맡은 사람 모두 비우기</button></div></div>
      ${pt.length ? `<div class="card full"><h2>돌아가며 하는 일</h2><p class="mut">다 하면 눌러요. 차례가 저절로 넘어가고, 월급날에 함께 받아요.</p><div class="jobs">${pt.map((j) => { const s = shifts.find((x) => x.id === `${today()}_${j.id}`); const w = s ? s.who : turnOf(j); return `<div class="job"><div class="row"><b>${esc(j.name)}</b><span>${perTime(j)}</span></div><p class="mut memo2">${esc(j.duty)}</p><p class="who2">${s ? '오늘' : '이번 차례'} ${w.map((n) => esc(full(n))).join(', ') || '없음'}</p><div class="acts"><button class="btn ${s ? 'no' : ''}" data-did="${j.id}" ${w.length ? '' : 'disabled'}>${s ? '했어요, 되돌리기' : '했어요'}</button>${s || j.who.length < 2 ? '' : `<button class="btn no" data-skip="${j.id}">다음 사람</button>`}<button class="btn no" data-j="${j.id}">고치기</button></div></div>`; }).join('')}</div></div>` : ''}`;
    $$('[data-j]', main).forEach((x) => { x.onclick = () => edit(jobs.find((j) => j.id === x.dataset.j)); });
    $$('[data-did]', main).forEach((x) => { x.onclick = () => { x.disabled = true; did(jobs.find((j) => j.id === x.dataset.did)); }; });
    $$('[data-skip]', main).forEach((x) => { x.onclick = () => { const j = jobs.find((y) => y.id === x.dataset.skip); S.set(`${b}/jobs/${j.id}`, { turn: ((j.turn || 0) + 1) % j.who.length }, true).catch(oops); }; });
    $('#one').onclick = () => edit(null); $('#topay').onclick = () => go('pay');
    if ($('#rand')) $('#rand').onclick = () => {
      const pool = free.map((k) => k.no); for (let i = pool.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1)); [pool[i], pool[r]] = [pool[r], pool[i]]; }
      const ops = reg.map((j) => { const add = []; for (let n = Math.max(0, j.seats - j.who.length), i = 0; n && i < pool.length;) { if (rec().lacks(pool[i], j.need).length) i++; else { add.push(...pool.splice(i, 1)); n--; } } return add.length && [`${b}/jobs/${j.id}`, { who: [...j.who, ...add].sort((x, y) => x - y) }, true]; }).filter(Boolean);
      if (!ops.length) return toast('조건에 맞는 학생이 없어요.');
      S.batch(ops).then(() => toast(pool.length ? `조건이 맞지 않는 ${pool.length}명은 남겨 두었어요.` : '남은 자리를 정했어요.')).catch(oops);
    };
    $('#hire').onclick = async () => {
      if (hire) return S.set(b + '/money/hire', { open: false }).then(() => toast('신청을 마감했어요.')).catch(oops);
      if (apps.length && !await ask('새로 신청을 받을까요?', `지난 신청 ${apps.length}건은 지워지고 처음부터 받아요.`, '새로 받기')) return;
      S.batch([...apps.map((a) => [`${b}/apply/${a.no}`, null]), [b + '/money/hire', { open: true }]]).then(() => toast('이제 학생이 신청할 수 있어요.')).catch(oops);
    };
    $('#clear').onclick = async () => { if (await ask('맡은 사람을 모두 비울까요?', '새 달에 직업을 다시 정할 때 써요. 돌아가며 하는 일과 지난 월급은 그대로예요.', '비우기')) S.batch(reg.map((j) => [`${b}/jobs/${j.id}`, { who: [] }, true])).catch(oops); };
  }
  function edit(j) {
    const who = new Set(j?.who || []); let kind = j?.kind === 'part' ? 'part' : ''; const w = document.createElement('dialog');
    w.innerHTML = `<form><h2>${j ? '직업 고치기' : '직업 더하기'}</h2><label>이름<input id="jn" maxlength="20" required value="${esc(j?.name || '')}"></label><label>하는 일<textarea id="jd" rows="3" maxlength="300">${esc(j?.duty || '')}</textarea></label><p style="margin-top:12px"><b>돈 받는 방법</b></p><div class="seg two wide2" role="group" aria-label="돈 받는 방법"><button type="button" data-kd="" aria-pressed="${!kind}">정기 월급</button><button type="button" data-kd="part" aria-pressed="${!!kind}">돌아가며, 할 때마다</button></div><label><span id="jl"></span> (${esc(rule.unit)})<input id="jp" type="number" inputmode="numeric" min="0" max="9999" required value="${j?.pay ?? 200}"></label><label id="js1">한 번에 몇 명<input id="js" type="number" inputmode="numeric" min="1" max="40" value="${j?.seats || 1}"></label>
      <div class="fee half">${[['book', '책'], ['jump', '줄넘기']].map(([k, n]) => `<label>${n} 급수 조건<select id="n${k}"><option value="0">없음</option>${Array.from({ length: 10 }, (_, i) => `<option value="${10 - i}" ${j?.need?.[k] === 10 - i ? 'selected' : ''}>${10 - i}급 이상</option>`).join('')}</select></label>`).join('')}</div>
      <p style="margin-top:12px"><b>맡은 사람</b></p><p class="mut" id="jh"></p><p class="mut" id="jq" role="status"></p><div class="nums six">${kids().map((k) => `<button type="button" data-w="${k.no}" aria-pressed="${who.has(k.no)}" aria-label="${esc(full(k.no))}">${k.no}${nmOf(k.no) ? `<small>${esc(nmOf(k.no))}</small>` : ''}</button>`).join('')}</div>
      <div class="acts end">${j ? '<button type="button" class="btn no" id="jx">지우기</button>' : ''}<button type="button" class="btn no" id="jc">그만두기</button><button class="btn">저장</button></div></form>`;
    document.body.append(w); w.addEventListener('close', () => w.remove()); w.showModal();
    const need = () => ({ book: +$('#nbook', w).value, jump: +$('#njump', w).value });
    const fit = () => { const bad = kids().filter((k) => rec().lacks(k.no, need()).length).map((k) => k.no); $$('[data-w]', w).forEach((x) => x.classList.toggle('dim', bad.includes(+x.dataset.w))); const p = bad.filter((n) => who.has(n)); $('#jq', w).textContent = p.length ? `조건이 아직 안 되는 학생: ${p.map(full).join(', ')}. 그래도 맡길 수 있어요.` : bad.length ? '흐린 번호는 아직 조건이 안 돼요.' : ''; };
    $$('[data-w]', w).forEach((x) => { x.onclick = () => { const n = +x.dataset.w; if (who.has(n)) who.delete(n); else who.add(n); x.setAttribute('aria-pressed', who.has(n)); fit(); }; });
    $('#nbook', w).onchange = $('#njump', w).onchange = fit; fit();
    const show = () => { $('#jl', w).textContent = kind ? '한 번에 받는 돈' : '한 번 월급'; $('#js1', w).hidden = !kind; $('#jh', w).textContent = kind ? '번호 순서로 돌아가요. 고른 사람이 없으면 모두 돌아가요.' : '한 사람이 여러 직업을 맡으면 월급이 더해져요.'; $$('[data-kd]', w).forEach((x) => x.setAttribute('aria-pressed', x.dataset.kd === kind)); };
    $$('[data-kd]', w).forEach((x) => { x.onclick = () => { kind = x.dataset.kd; show(); }; }); show();
    $('#jc', w).onclick = () => w.close();
    if (j) $('#jx', w).onclick = async () => { w.close(); if (await ask(`${j.name}, 지울까요?`, '이미 준 월급은 그대로 남아요.', '지우기')) S.del(`${b}/jobs/${j.id}`).catch(oops); };
    $('form', w).onsubmit = (e) => {
      e.preventDefault(); const name = $('#jn', w).value.trim(); const pay = Math.floor(Number($('#jp', w).value)); if (!name || !(pay >= 0 && pay <= 9999)) return toast('이름과 월급을 확인해 주세요.');
      const ids = [...(kind && !who.size ? kids().map((k) => k.no) : who)].sort((x, y) => x - y); const more = kind ? { kind, turn: (j?.turn || 0) % Math.max(1, ids.length) } : {};
      S.set(`${b}/jobs/${j?.id || 'j' + Date.now()}`, { name, pay, duty: $('#jd', w).value.trim(), need: need(), who: ids, seats: kind ? Math.max(1, Math.floor(Number($('#js', w).value) || 1)) : j?.kind === 'part' ? Math.max(1, ids.length) : Math.max(j?.seats || 1, ids.length), ...more, order: j?.order ?? (jobs.at(-1)?.order ?? 0) + 1 }).then(() => w.close()).catch(oops);
    };
  }

  const ym = () => today().slice(0, 7); const payId = () => `${ym()}-${half}`; const payTitle = () => `${+ym().slice(5)}월 ${half}차`;
  const rowsNow = () => { const td = todo(); return kids().map((k) => {
    const l = jobsOf(jobs, k.no); const mine = td.filter((x) => x.who.includes(k.no)); if (!l.length && !mine.length) return null;
    const s = set[k.no] || {}; const cnt = {}; mine.forEach((x) => { cnt[x.name] = (cnt[x.name] || 0) + 1; });
    const gross = Math.round(l.reduce((a, j) => a + j.pay, 0) * (s.rate ?? 1)) + mine.reduce((a, x) => a + x.pay, 0);
    return { no: k.no, reg: !!l.length, job: [...l.map((j) => j.name), ...Object.entries(cnt).map(([n, c]) => `${n} ${c}번`)].join(', '), ...slip(gross, 1, rule, s.each) };
  }).filter(Boolean); };
  function vPay() {
    if (!jobs) return; const done = pays.find((p) => p.id === payId()); const rows = done ? done.rows : rowsNow(); const unit = done ? done.unit : rule.unit; const each = rule.fees.filter((f) => f.each); const miss = kids().length - rows.length;
    main.innerHTML = `<div class="card full"><div class="row wrap"><h2>${payTitle()} 월급</h2><div class="seg two" role="group" aria-label="차수">${[1, 2].map((h) => `<button data-h="${h}" aria-pressed="${h === half}">${h}차</button>`).join('')}</div></div>
      <p class="mut">${done ? '이미 준 월급이에요. 학생 통장에 들어가 있어요.' : rows.length ? `${rows.length}명에게 모두 ${won(rows.reduce((a, r) => a + r.net, 0))} ${esc(unit)}, 국고로 ${won(rows.reduce((a, r) => a + r.taken, 0))} ${esc(unit)}이 들어가요.${miss ? ` 이번에 받을 일이 없는 ${miss}명은 빠져요.` : ''}` : '먼저 직업에서 맡을 사람을 정해 주세요.'}</p>
      <div class="pays">${rows.map((r) => { const s = set[r.no] || {}; return `<div class="pay"><div class="row"><div><b>${esc(full(r.no))}</b> <span class="mut">${esc(r.job)}</span></div><b class="net">${won(r.net)}</b></div>${lineRows(r, unit)}${done ? '' : `<div class="tune">${r.reg ? `<div class="seg three" role="group" aria-label="${r.no}번 월급 비율">${[[1, '모두'], [1 / 3, '1/3만'], [0, '안 줌']].map(([v, t]) => `<button data-r="${r.no}" data-v="${v}" aria-pressed="${(s.rate ?? 1) === v}">${t}</button>`).join('')}</div>` : ''}${each.map((f) => `<label>${esc(f.name)}<input data-e="${r.no}" data-f="${esc(f.name)}" type="number" inputmode="numeric" min="0" max="9999" value="${s.each?.[f.name] ?? f.amount}"></label>`).join('')}</div>`}</div>`; }).join('')}</div>
      <div class="acts end">${done ? '<button class="btn no" id="undo">월급 취소</button><button class="btn" id="pr">명세서 인쇄</button>' : `<button class="btn no" id="tojobs">직업 보기</button><button class="btn" id="give" ${rows.length ? '' : 'disabled'}>${payTitle()} 월급 주기</button>`}</div></div>
      <div class="card"><h2>국고</h2><p class="big num">${won(bank)} <small>${esc(rule.unit)}</small></p><p class="mut">세금, 임대료처럼 월급에서 뗀 돈이 모여요.</p><h2 style="margin-top:18px">학생 통장</h2><div class="list">${kids().map((k) => `<div class="row"><span>${esc(full(k.no))}</span><b>${won(wallets[k.no])}</b></div>`).join('')}</div></div>
      <form class="card" id="rf"><h2>월급 규칙</h2><p class="mut">다음 월급부터 이대로 계산해요.</p><label>돈 이름<input id="ru" maxlength="8" required value="${esc(rule.unit)}"></label><label>세금 (%)<input id="rt" type="number" inputmode="numeric" min="0" max="100" required value="${rule.tax}"></label>
        ${rule.fees.map((f, i) => `<div class="fee"><label>${f.each ? '학생마다 다르게' : '모두 똑같이'}<input data-fn="${i}" maxlength="12" value="${esc(f.name)}" aria-label="항목 이름"></label><label>금액<input data-fa="${i}" type="number" inputmode="numeric" min="0" max="9999" value="${f.amount}"></label></div>`).join('')}<p class="mut" style="margin-top:8px">항목 이름을 비우면 그 항목이 없어져요.</p><div class="acts end"><button type="button" class="btn no" id="fadd">항목 더하기</button><button class="btn">규칙 저장</button></div></form>`;
    $$('[data-h]', main).forEach((x) => { x.onclick = () => { half = +x.dataset.h; draw(true); }; });
    $$('[data-r]', main).forEach((x) => { x.onclick = () => { (set[x.dataset.r] ||= {}).rate = Number(x.dataset.v); draw(true); }; });
    $$('[data-e]', main).forEach((x) => { x.onchange = () => { ((set[x.dataset.e] ||= {}).each ||= {})[x.dataset.f] = Math.min(9999, Math.max(0, Math.floor(Number(x.value) || 0))); setTimeout(() => draw(), 0); }; });
    const read = () => ({ unit: $('#ru').value.trim() || '루피', tax: Math.min(100, Math.max(0, Math.floor(Number($('#rt').value) || 0))), fees: rule.fees.map((f, i) => ({ ...f, name: $(`[data-fn="${i}"]`).value.trim(), amount: Math.min(9999, Math.max(0, Math.floor(Number($(`[data-fa="${i}"]`).value) || 0))) })).filter((f) => f.name) });
    $('#rf').onsubmit = (e) => { e.preventDefault(); const r = read(); if (new Set(r.fees.map((f) => f.name)).size < r.fees.length) return toast('이름이 같은 항목이 있어요.'); document.activeElement?.blur(); S.set(b + '/money/rule', r).then(() => toast('월급 규칙을 저장했어요.')).catch(oops); };
    $('#fadd').onclick = () => { const r = read(); rule = { ...r, fees: [...r.fees, { name: '새 항목 ' + (r.fees.length + 1), amount: 0 }] }; draw(true); };
    if (done) {
      $('#pr').onclick = () => print(done);
      $('#undo').onclick = async () => { if (await ask(`${done.title} 월급을 취소할까요?`, '학생 통장과 국고에서 이 월급만큼 다시 빠져요. 그다음 고쳐서 다시 줄 수 있어요.', '취소하기')) S.batch(undoOps(T, done, shifts.filter((s) => s.paid === done.id))).then(() => toast('월급을 취소했어요.')).catch(oops); };
    } else {
      $('#tojobs').onclick = () => go('jobs');
      $('#give').onclick = async () => {
        if (busy) return; const id = payId(); const title = payTitle(); const l = rowsNow(); const td = todo();
        if (!await ask(`${title} 월급을 줄까요?`, `${l.length}명의 통장에 바로 들어가요. 잘못 주면 취소할 수 있어요.`, '주기') || busy) return;
        busy = true;
        try { if (await S.get(`${b}/payrolls/${id}`)) toast('이미 준 월급이에요.'); else { const ops = payOps(T, id, title, l.map(({ reg, ...r }) => r), rule.unit, td); ops[0][1].rows = l.map(({ reg, ...r }) => pack(r)); await S.batch(ops); set = {}; toast('월급을 주었어요.'); } } catch (e) { oops(e); }
        busy = false; draw(true);
      };
    }
  }
  function print(p) {
    $('#print-area').innerHTML = p.rows.map((r) => `<div class="pc ps"><b>${esc(p.title)} 월급 명세서</b><p>${esc(full(r.no))}<br>${esc(r.job)}</p>${lineRows(r, p.unit)}<span>통장에 적고 확인받아요</span></div>`).join('');
    window.print();
  }
  // 명단에서 뺀 번호는 직업과 차례에서도 빼요
  const drop = (no) => (jobs || []).filter((j) => j.who.includes(no)).map((j) => [`${b}/jobs/${j.id}`, { who: j.who.filter((n) => n !== no) }, true]);
  return { offs, vJobs, vPay, drop, state: () => ({ rule, wallets }) };
}

// 학생: 내 통장
export function econKid(S, T, no, { main, draw, lost, rec }) {
  const b = 'terms/' + T; let jobs = []; let led = []; let bal = 0; let rule = RULE; let hire = false; let app = null;
  const offs = [
    S.watchDoc(b + '/money/hire', (d) => { hire = !!d?.open; draw(); }, lost), S.watchDoc(`${b}/apply/${no}`, (d) => { app = d; draw(); }, lost),
    S.watch(b + '/jobs', null, (r) => { jobs = r.sort((x, y) => (x.order ?? 0) - (y.order ?? 0)); draw(); }, lost), S.watch(b + '/ledger', ['no', no], (r) => { led = r.sort((x, y) => (y.at || Date.now()) - (x.at || Date.now())); draw(); }, lost),
    S.watchDoc(`${b}/wallets/${no}`, (d) => { bal = d?.bal || 0; draw(); }, lost), S.watchDoc(b + '/money/rule', (d) => { if (d) rule = d; draw(); }, lost)];
  function view() {
    const mine = jobsOf(jobs, no); const pt = jobs.filter((j) => j.kind === 'part' && j.who.includes(no)); const l = led.find((x) => x.slip);
    main.innerHTML = `<div><div class="card"><h2>내 통장</h2><p class="big num">${won(bal)} <small>${esc(rule.unit)}</small></p><p class="mut">나와 선생님만 볼 수 있어요.</p></div>
      <div class="card"><h2>내 직업</h2>${mine.length ? mine.map((j) => `<div class="myjob"><div class="row"><b>${esc(j.name)}</b><span>${won(j.pay)} ${esc(rule.unit)}</span></div><p class="memo2">${esc(j.duty)}</p></div>`).join('') : '<p class="mut">아직 맡은 직업이 없어요.</p>'}${hire ? `<div class="note2"><b>직업 신청을 받고 있어요</b><p>${app ? app.picks.map((id, i) => `${i + 1}지망 ${esc(jobs.find((j) => j.id === id)?.name || '')}`).join(', ') : '하고 싶은 일을 3지망까지 골라요.'}</p><button class="btn sm" id="ap">${app ? '고쳐서 신청하기' : '신청하기'}</button></div>` : ''}<button class="btn no sm" id="alljob" style="margin-top:12px">직업 모두 보기</button></div>${pt.length ? `<div class="card"><h2>돌아가며 하는 일</h2><div class="list">${pt.map((j) => `<div class="row"><span><b>${esc(j.name)}</b><br><span class="mut">한 번 ${won(j.pay)} ${esc(rule.unit)}</span></span><span class="${turnOf(j).includes(no) ? 'tag' : 'mut'}">${turnOf(j).includes(no) ? '내 차례' : `이번 차례 ${turnOf(j).join(', ')}번`}</span></div>`).join('')}</div></div>` : ''}</div>
      <div>${l ? `<div class="card"><h2>${esc(l.title)} 명세서</h2><p class="mut">${esc(l.job)}</p>${lineRows(open(l.slip), rule.unit)}</div>` : ''}<div class="card"><h2>들어오고 나간 돈</h2>${led.length ? `<div class="list">${led.slice(0, 50).map((x) => `<div class="row"><span>${esc(x.title)}</span><b>${x.amount < 0 ? '' : '+'}${won(x.amount)}</b></div>`).join('')}</div>` : '<p class="mut">첫 월급을 기다리고 있어요.</p>'}</div></div>`;
  }
  const reg = () => jobs.filter((j) => j.kind !== 'part');
  function bind() {
    $('#alljob').onclick = () => modal(`<h2>우리 반 직업</h2><div class="list">${reg().map((j) => { const l = rec().lacks(j.need); return `<div class="ask"><div class="row"><b>${esc(j.name)}</b><span>${won(j.pay)} ${esc(rule.unit)}</span></div><p class="mut memo2">${esc(j.duty)}</p>${needText(j.need) ? `<p class="${l.length ? 'mut' : 'who2'}">${needText(j.need)} 이상${l.length ? `, ${lackText(l)}!` : ', 신청할 수 있어요!'}</p>` : ''}</div>`; }).join('')}</div><div class="acts end"><button class="btn">닫기</button></div>`, (w) => w.close());
    if ($('#ap')) $('#ap').onclick = () => {
      const can = reg().filter((j) => !rec().lacks(j.need).length); const opt = (v, first) => `<option value="">${first ? '골라 주세요' : '없음'}</option>${can.map((j) => `<option value="${j.id}" ${v === j.id ? 'selected' : ''}>${esc(j.name)}</option>`).join('')}`;
      modal(`<h2>직업 신청</h2><p class="mut">조건에 맞는 직업만 나와요. 책과 줄넘기 급수를 올리면 더 많아져요.</p>${[0, 1, 2].map((i) => `<label>${i + 1}지망<select id="p${i}" ${i ? '' : 'required'}>${opt(app?.picks[i], !i)}</select></label>`).join('')}<label>하고 싶은 까닭<textarea id="pw" rows="3" maxlength="200" required>${esc(app?.why || '')}</textarea></label><div class="acts end"><button type="button" class="btn no shut">그만두기</button><button class="btn">신청하기</button></div>`, (w) => {
        const picks = [0, 1, 2].map((i) => $('#p' + i, w).value).filter(Boolean); if (new Set(picks).size < picks.length) return toast('서로 다른 직업을 골라 주세요.');
        S.set(`${b}/apply/${no}`, { no, picks, why: $('#pw', w).value.trim(), at: '$now' }).then(() => { w.close(); toast('직업을 신청했어요.'); }).catch(oops);
      });
    };
  }
  return { offs, view, bind, state: () => ({ rule, bal }) };
}
