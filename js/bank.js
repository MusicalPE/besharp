// 반올림! 신용 점수, 은행, 승인함
import { $, $$, esc, today, dayText, names, toast, oops, ask } from './util.js';

// 등급 두 칸마다 이자 [짧은 예금, 긴 예금] %
export const BANK = { days: [14, 28], rates: { g1: [8, 17], g3: [6, 13], g5: [4, 8.5], g7: [2, 4], g9: [1, 1] }, up: 1, down: 1 };
const BANDS = [['g1', '1~2등급'], ['g3', '3~4등급'], ['g5', '5~6등급'], ['g7', '7~8등급'], ['g9', '9~10등급']];
export const START = 50;
export const grade = (s) => 10 - Math.floor(Math.min(99, Math.max(0, s)) / 10);
export const rateOf = (bank, score, days) => { const i = bank.days.indexOf(days); return i < 0 ? null : bank.rates[BANDS[Math.floor((grade(score) - 1) / 2)][0]][i]; };
export const interest = (amount, rate) => Math.floor(amount * rate / 100 + 1e-9);
export const plusDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const won = (n) => Number(n || 0).toLocaleString('ko-KR'); const short = (d) => dayText(d).replace(/ .요일$/, ''); const sign = (n) => (n > 0 ? '+' : '') + n;
const int = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
function modal(html, submit) {
  const w = document.createElement('dialog'); w.innerHTML = `<form>${html}</form>`; document.body.append(w);
  w.addEventListener('close', () => w.remove()); $$('.shut', w).forEach((x) => { x.onclick = () => w.close(); });
  $('form', w).onsubmit = (e) => { e.preventDefault(); submit(w); }; w.showModal(); return w;
}

export function bankTeacher(S, T, { main, kids, draw, econ }) {
  const b = 'terms/' + T; let bank = BANK; let score = {}; let deps = []; let asks = []; let settles = {}; let day = today(); let checks = []; let mark = {}; let items = ['hw']; let busy = false; let offDay = () => {};
  const err = oops; const cur = (no) => score[no] ?? START; const full = (n) => { const m = names.all(T)[n]; return `${n}번${m ? ' ' + m : ''}`; };
  const look = (d) => { offDay(); day = d; checks = []; mark = {}; offDay = S.watch(b + '/checks', ['date', d], (r) => { checks = r; draw(); }, err); };
  const offs = [() => offDay(),
    S.watch(b + '/credit', null, (r) => { score = Object.fromEntries(r.map((x) => [x.no, x.score])); draw(); }, err),
    S.watch(b + '/deposits', null, (r) => { deps = r.sort((x, y) => (x.due < y.due ? -1 : 1)); draw(); }, err),
    S.watch(b + '/asks', null, (r) => { asks = r.filter((a) => a.status === 'ask').sort((x, y) => (x.at || 0) - (y.at || 0)); draw(); }, err),
    S.watch(b + '/settles', null, (r) => { settles = Object.fromEntries(r.map((x) => [x.id, x])); draw(); }, err),
    S.watchDoc(b + '/money/bank', (d) => { bank = d ? { days: d.days, rates: d.rates, up: d.up, down: d.down } : BANK; draw(); }, err)];
  look(today());
  const due = () => deps.filter((d) => d.status === 'on' && d.due <= today()); const count = () => asks.length + due().length;
  const led = (id, no, title, amount) => [[`${b}/ledger/${id}`, { no, kind: 'save', title, amount, at: '$now' }], [`${b}/wallets/${no}`, { no, bal: { $inc: amount } }, true]];
  // 두 번 처리하지 않게, 서버에 지금도 그대로인지 보고 해요
  async function safe(fn, ok) { if (busy) return; busy = true; try { if (await fn() !== false) toast(ok); } catch (e) { oops(e); } busy = false; draw(true); }
  const gone = () => { toast('이미 처리했거나 바뀐 신청이에요.'); return false; };
  const same = async (a) => { const n = await S.get(`${b}/asks/${a.no}`); return n && n.status === 'ask' && n.kind === a.kind && n.amount === a.amount && n.days === a.days && n.dep === a.dep; };

  const accept = (a) => safe(async () => {
    if (!await same(a)) return gone();
    if (a.kind === 'save') {
      const w = await S.get(`${b}/wallets/${a.no}`); const rate = rateOf(bank, cur(a.no), a.days);
      if (rate === null) { toast('지금은 없는 예금 상품이에요. 돌려보내 주세요.'); return false; }
      if (!(a.amount > 0) || (w?.bal || 0) < a.amount) { toast('통장에 돈이 모자라요. 돌려보내 주세요.'); return false; }
      const id = `d${Date.now()}_${a.no}`;
      return S.batch([[`${b}/deposits/${id}`, { no: a.no, amount: a.amount, days: a.days, rate, interest: interest(a.amount, rate), start: today(), due: plusDays(today(), a.days), status: 'on' }], ...led(id + '_in', a.no, `예금 넣기 (${a.days}일)`, -a.amount), [`${b}/asks/${a.no}`, null]]);
    }
    const d = await S.get(`${b}/deposits/${a.dep}`); if (!d || d.status !== 'on' || d.no !== a.no) return gone();
    return S.batch([[`${b}/deposits/${a.dep}`, { status: 'broken' }, true], ...led(a.dep + '_out', d.no, '예금 미리 찾기', d.amount), [`${b}/asks/${a.no}`, null]]);
  }, '승인했어요.');
  const finish = () => safe(async () => {
    const l = []; for (const d of due()) { const n = await S.get(`${b}/deposits/${d.id}`); if (n?.status === 'on') l.push(n); }
    if (!l.length) return gone();
    await S.batch(l.flatMap((d) => [[`${b}/deposits/${d.id}`, { status: 'done' }, true], ...led(d.id + '_out', d.no, `예금 만기 (이자 ${won(d.interest)})`, d.amount + d.interest), ...asks.filter((a) => a.dep === d.id).map((a) => [`${b}/asks/${a.no}`, null])]));
  }, '원금과 이자를 통장에 넣었어요.');

  function vOk() {
    const u = econ.state().rule.unit; const w = econ.state().wallets; const m = due();
    main.innerHTML = `<div class="card"><h2>아이들 신청 ${asks.length}건</h2>${asks.length ? `<div class="list">${asks.map((a) => { const d = deps.find((x) => x.id === a.dep); const r = rateOf(bank, cur(a.no), a.days); return `<div class="ask"><b>${esc(full(a.no))}</b><p>${a.kind === 'save' ? `${won(a.amount)} ${esc(u)}, ${a.days}일 예금` : `예금 ${won(d?.amount)} ${esc(u)} 미리 찾기`}</p><p class="mut">${a.kind === 'save' ? `통장 ${won(w[a.no])}, ${grade(cur(a.no))}등급${r === null ? ', 없는 상품' : `, 이자 ${r}% (${won(interest(a.amount, r))})`}` : '이자 없이 넣은 돈만 돌려받아요.'}</p><div class="acts end"><button class="btn no" data-no="${a.no}">돌려보내기</button><button class="btn" data-yes="${a.no}">승인</button></div></div>`; }).join('')}</div>` : '<p class="mut">기다리는 신청이 없어요.</p>'}</div>
      <div class="card"><h2>만기가 된 예금 ${m.length}건</h2>${m.length ? `<div class="list">${m.map((d) => `<div class="row"><span>${esc(full(d.no))}</span><span>${won(d.amount)} + 이자 ${won(d.interest)}</span></div>`).join('')}</div><button class="btn wide" id="fin" style="margin-top:12px">모두 통장에 넣어 주기</button>` : '<p class="mut">날짜가 되면 여기에 모여요.</p>'}</div>`;
    $$('[data-yes]', main).forEach((x) => { x.onclick = () => accept(asks.find((a) => a.no === +x.dataset.yes)); });
    $$('[data-no]', main).forEach((x) => { x.onclick = () => { const a = asks.find((y) => y.no === +x.dataset.no); modal(`<h2>${esc(full(a.no))}에게 돌려보내기</h2><label>까닭 (학생에게 보여요)<input id="why" maxlength="60" placeholder="예: 이번 달 쓸 돈을 남겨 볼까요?"></label><div class="acts end"><button type="button" class="btn no shut">그만두기</button><button class="btn">돌려보내기</button></div>`, (d) => { const why = $('#why', d).value.trim(); d.close(); safe(async () => (await same(a) ? S.set(`${b}/asks/${a.no}`, { status: 'no', why }, true) : gone()), '돌려보냈어요.'); }); }; });
    if ($('#fin')) $('#fin').onclick = finish;
  }

  const marks = () => kids().map((k) => { const c = checks.find((x) => x.no === k.no); return { no: k.no, v: mark[k.no] ?? (items.every((i) => c?.[i]) ? 1 : -1) }; });
  const move = (no, d) => Math.min(100, Math.max(0, cur(no) + d)) - cur(no); // 0~100을 넘지 않게
  function vCredit() {
    const done = settles[day]; const l = done ? done.rows.map((r) => ({ no: r.no, v: Math.sign(r.v), d: r.d })) : marks();
    main.innerHTML = `<div class="card"><h2>${short(day)} 점수 주기</h2><label>날짜<input type="date" id="cd" value="${day}" max="${today()}"></label>
      ${done ? '<p class="mut" style="margin-top:12px">이 날은 점수를 주었어요.</p>' : `<div class="seg two wide2" role="group" aria-label="볼 항목" style="margin:12px 0">${[['hw', '숙제'], ['paper', '안내장']].map(([k, n]) => `<button data-it="${k}" aria-pressed="${items.includes(k)}">${n}</button>`).join('')}</div><p class="mut">고른 것을 모두 했으면 +${bank.up}, 아니면 -${bank.down}이에요. 결석처럼 사정이 있으면 번호를 눌러 '그대로'로 바꿔요.</p>`}
      <div class="nums cr">${l.map((r) => `<button data-m="${r.no}" class="v${r.v}" ${done ? 'disabled' : ''}>${r.no}<small>${done ? sign(r.d) : r.v > 0 ? '+' + bank.up : r.v < 0 ? '-' + bank.down : '그대로'}</small></button>`).join('')}</div>
      ${done ? '<button class="btn line wide" id="cu" style="margin-top:14px">이 날 점수 취소</button>' : `<button class="btn wide" id="cg" style="margin-top:14px" ${items.length && l.length ? '' : 'disabled'}>점수 주기</button>`}</div>
      <div class="card"><div class="row wrap"><h2>신용 점수</h2><button class="btn line" id="cs">규칙</button></div><p class="mut">모두 ${START}점(5등급)에서 시작해요. 학생은 자기 점수만 봐요.</p><div class="list">${kids().map((k) => `<div class="row"><span>${esc(full(k.no))}</span><div class="row"><b>${cur(k.no)}점</b><span class="mut">${grade(cur(k.no))}등급</span><button class="btn no sm" data-adj="${k.no}">고치기</button></div></div>`).join('')}</div></div>`;
    $('#cd').onchange = (e) => { if (e.target.value && e.target.value <= today()) { look(e.target.value); e.target.blur(); draw(true); } };
    $$('[data-it]', main).forEach((x) => { x.onclick = () => { const k = x.dataset.it; items = items.includes(k) ? items.filter((i) => i !== k) : [...items, k]; mark = {}; draw(true); }; });
    if (!done) $$('[data-m]', main).forEach((x) => { x.onclick = () => { const n = +x.dataset.m; const v = l.find((r) => r.no === n).v; mark[n] = v > 0 ? 0 : v === 0 ? -1 : 1; draw(true); }; });
    if ($('#cg')) $('#cg').onclick = () => { const d = day; const rows = l.map((r) => ({ no: r.no, v: r.v, d: move(r.no, r.v > 0 ? bank.up : r.v < 0 ? -bank.down : 0) })); const what = items.map((i) => (i === 'hw' ? '숙제' : '안내장')).join(', '); safe(async () => { if (await S.get(`${b}/settles/${d}`)) return gone(); return S.batch([[`${b}/settles/${d}`, { rows, at: '$now' }], ...rows.filter((r) => r.d).flatMap((r) => [[`${b}/credit/${r.no}`, { no: r.no, score: cur(r.no) + r.d }], [`${b}/creditlog/${d}_${r.no}`, { no: r.no, d: r.d, why: `${short(d)} ${what}`, at: '$now' }]])]); }, '점수를 주었어요.'); };
    if ($('#cu')) $('#cu').onclick = async () => { const d = day; if (await ask('이 날 점수를 취소할까요?', '그날 오르고 내린 만큼 되돌려요. 고쳐서 다시 줄 수 있어요.', '취소하기')) safe(async () => { const s = await S.get(`${b}/settles/${d}`); if (!s) return gone(); return S.batch([[`${b}/settles/${d}`, null], ...s.rows.filter((r) => r.d).flatMap((r) => [[`${b}/credit/${r.no}`, { no: r.no, score: cur(r.no) + move(r.no, -r.d) }], [`${b}/creditlog/${d}_${r.no}`, null]])]); }, '취소했어요.'); };
    $('#cs').onclick = rules;
    $$('[data-adj]', main).forEach((x) => { x.onclick = () => { const no = +x.dataset.adj; modal(`<h2>${esc(full(no))} ${cur(no)}점</h2><label>바꿀 점수<input id="as" type="number" inputmode="numeric" min="0" max="100" required value="${cur(no)}"></label><label>까닭 (학생에게 보여요)<input id="aw" maxlength="40" required placeholder="예: 늦게라도 숙제를 냈어요"></label><div class="acts end"><button type="button" class="btn no shut">그만두기</button><button class="btn">바꾸기</button></div>`, (w) => { const v = int($('#as', w).value, 100); const why = $('#aw', w).value.trim(); const d = v - cur(no); w.close(); if (d) safe(() => S.batch([[`${b}/credit/${no}`, { no, score: v }], [`${b}/creditlog/a${Date.now()}_${no}`, { no, d, why, at: '$now' }]]), '점수를 바꿨어요.'); }); }; });
  }
  function rules() {
    modal(`<h2>신용 점수와 예금 규칙</h2><p class="mut">이미 넣은 예금은 넣을 때 이자를 그대로 받아요.</p><div class="fee half"><label>했을 때 +<input id="ru1" type="number" min="0" max="20" value="${bank.up}"></label><label>안 했을 때 -<input id="rd1" type="number" min="0" max="20" value="${bank.down}"></label></div>
      <div class="rate"><b>이자 (%)</b>${bank.days.map((d, i) => `<label><input data-dd="${i}" type="number" min="1" max="200" value="${d}" aria-label="예금 날수 ${i + 1}">일</label>`).join('')}${BANDS.map(([k, n]) => `<span>${n}</span>${bank.rates[k].map((r, i) => `<input data-rr="${k}" data-i="${i}" type="number" step="0.5" min="0" max="100" value="${r}" aria-label="${n} ${bank.days[i]}일 이자">`).join('')}`).join('')}</div><div class="acts end"><button type="button" class="btn no shut">그만두기</button><button class="btn">저장</button></div>`, (w) => {
      const days = $$('[data-dd]', w).map((x) => Math.max(1, int(x.value, 200))); if (days[0] === days[1]) return toast('예금 날수를 서로 다르게 적어 주세요.');
      const rates = {}; $$('[data-rr]', w).forEach((x) => { (rates[x.dataset.rr] ||= [])[+x.dataset.i] = Math.min(100, Math.max(0, Number(x.value) || 0)); });
      S.set(b + '/money/bank', { days, rates, up: int($('#ru1', w).value, 20), down: int($('#rd1', w).value, 20) }).then(() => { w.close(); toast('규칙을 저장했어요.'); }).catch(oops);
    });
  }
  function vBank() {
    const u = econ.state().rule.unit; const on = deps.filter((d) => d.status === 'on');
    main.innerHTML = `<div class="card"><div class="row wrap"><h2>예금 이자</h2><button class="btn line" id="cs">규칙 고치기</button></div><div class="rate see"><b>신용 등급</b>${bank.days.map((d) => `<b>${d}일</b>`).join('')}${BANDS.map(([k, n]) => `<span>${n}</span>${bank.rates[k].map((r) => `<span>${r}%</span>`).join('')}`).join('')}</div><p class="mut" style="margin-top:10px">학생이 살림에서 신청하면 승인함으로 들어와요.</p></div>
      <div class="card"><h2>맡긴 예금 ${on.length}건</h2><p class="mut">모두 ${won(on.reduce((a, d) => a + d.amount, 0))} ${esc(u)}, 줄 이자 ${won(on.reduce((a, d) => a + d.interest, 0))} ${esc(u)}</p><div class="list">${on.map((d) => `<div class="row"><span>${esc(full(d.no))}<br><span class="mut">${short(d.due)} 만기, ${d.rate}%</span></span><b>${won(d.amount)}</b></div>`).join('')}</div></div>`;
    $('#cs').onclick = rules;
  }
  return { offs, vOk, vCredit, vBank, count };
}

// 학생: 신용 점수와 예금
export function bankKid(S, T, no, { main, draw, lost, econ }) {
  const b = 'terms/' + T; let bank = BANK; let score = START; let log = []; let deps = []; let mine = null;
  const time = (r) => r.sort((x, y) => (y.at || Date.now()) - (x.at || Date.now()));
  const offs = [
    S.watchDoc(`${b}/credit/${no}`, (d) => { score = d?.score ?? START; draw(); }, lost), S.watch(b + '/creditlog', ['no', no], (r) => { log = time(r); draw(); }, lost),
    S.watch(b + '/deposits', ['no', no], (r) => { deps = r.filter((d) => d.status === 'on').sort((x, y) => (x.due < y.due ? -1 : 1)); draw(); }, lost),
    S.watchDoc(`${b}/asks/${no}`, (d) => { mine = d; draw(); }, lost), S.watchDoc(b + '/money/bank', (d) => { if (d) bank = d; draw(); }, lost)];
  const send = (o) => S.set(`${b}/asks/${no}`, { no, kind: 'save', amount: 0, days: 0, dep: '', status: 'ask', at: '$now', ...o }).then(() => toast('선생님께 보냈어요.')).catch(oops);
  function view() {
    const { bal, rule } = econ.state(); const u = esc(rule.unit); const wait = mine?.status === 'ask'; const g = grade(score);
    main.insertAdjacentHTML('beforeend', `<div><div class="card"><h2>신용 점수</h2><p class="big num">${score}점 <small>${g}등급</small></p><div class="meter" role="img" aria-label="100점 가운데 ${score}점"><i style="width:${score}%"></i></div><p class="mut">${g > 1 ? `${(10 - g + 1) * 10 - score}점 더 모으면 ${g - 1}등급이에요.` : '가장 높은 등급이에요!'}</p>${log.length ? `<div class="list">${log.slice(0, 5).map((x) => `<div class="row"><span>${esc(x.why)}</span><b>${sign(x.d)}</b></div>`).join('')}</div>` : ''}</div></div>
      <div><div class="card"><h2>예금</h2><p class="mut">돈을 맡기고 기다리면 이자를 받아요. 지금 내 등급은 ${bank.days.map((d) => `${d}일에 ${rateOf(bank, score, d)}%`).join(', ')}예요.</p>
      ${mine ? `<div class="note2">${wait ? `<b>선생님이 보고 있어요</b><p>${mine.kind === 'save' ? `${won(mine.amount)} ${u}, ${mine.days}일 예금` : '예금 미리 찾기'}</p><button class="btn no sm" id="ac">신청 거두기</button>` : `<b>선생님이 돌려보냈어요</b><p>${esc(mine.why || '선생님께 여쭤보세요.')}</p><button class="btn no sm" id="ac">알겠어요</button>`}</div>` : ''}
      ${deps.length ? `<div class="list">${deps.map((d) => `<div class="row"><span><b>${won(d.amount)} ${u}</b><br><span class="mut">${d.due <= today() ? '만기예요. 곧 통장에 들어와요.' : `${short(d.due)}에 이자 ${won(d.interest)}`}</span></span>${d.due <= today() || wait ? '' : `<button class="btn no sm" data-bk="${d.id}">미리 찾기</button>`}</div>`).join('')}</div>` : ''}
      ${wait ? '' : `<button class="btn wide" id="sv" style="margin-top:12px" ${bal > 0 ? '' : 'disabled'}>예금 신청하기</button>`}</div></div>`);
    if ($('#ac')) $('#ac').onclick = () => S.del(`${b}/asks/${no}`).catch(oops);
    $$('[data-bk]', main).forEach((x) => { x.onclick = async () => { if (await ask('예금을 미리 찾을까요?', '이자는 받지 못하고, 넣은 돈만 돌려받아요. 선생님이 승인하면 통장에 들어와요.', '신청하기')) send({ kind: 'break', dep: x.dataset.bk }); }; });
    if ($('#sv')) $('#sv').onclick = () => {
      let days = bank.days[0];
      const w = modal(`<h2>얼마를 맡길까요?</h2><p class="mut">내 통장에 ${won(bal)} ${u} 있어요.</p><label>맡길 돈<input id="am" type="number" inputmode="numeric" min="1" max="${bal}" required></label><div class="seg two wide2" role="group" aria-label="기간" style="margin-top:12px">${bank.days.map((d) => `<button type="button" data-d="${d}" aria-pressed="${d === days}">${d}일</button>`).join('')}</div><p id="gain" role="status"></p><div class="acts end"><button type="button" class="btn no shut">그만두기</button><button class="btn">신청하기</button></div>`, (d) => { const amount = int($('#am', d).value, 99999); if (!amount || amount > bal) return toast('통장에 있는 만큼만 맡길 수 있어요.'); d.close(); send({ amount, days }); });
      const calc = () => { const a = int($('#am', w).value, 99999); const i = interest(a, rateOf(bank, score, days)); $('#gain', w).textContent = a ? `${short(plusDays(today(), days))}에 ${won(a + i)} ${rule.unit}를 받아요. (이자 ${won(i)})` : '맡길 돈을 적으면 이자를 알려 줘요.'; };
      $('#am', w).oninput = calc; $$('[data-d]', w).forEach((x) => { x.onclick = () => { days = +x.dataset.d; $$('[data-d]', w).forEach((y) => y.setAttribute('aria-pressed', y === x)); calc(); }; }); calc();
    };
  }
  return { offs, view };
}
