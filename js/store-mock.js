// 둘러보기·시험용 저장소 (?demo) — 서버에 아무것도 보내지 않아요. 새로고침하면 처음으로 돌아가요.
// 파이어스토어 규칙과 같은 순서로 막아서, 화면이 허락받지 않은 자료를 부르면 여기서도 오류가 나요.
import { today } from './util.js';
import { RULE, plans, slip, payOps } from './econ.js';

const DB = new Map(); const subs = new Set();
let user = null; let authCb = null;
const deny = () => { const e = new Error('permission-denied'); e.code = 'permission-denied'; return e; };
const teacher = () => user && !user.anon;
const good = (t, s) => { // 개인 QR의 열쇠가 맞거나, 우리 반 QR과 비밀번호가 맞거나
  if (!s || DB.get('terms/' + t)?.status !== 'open') return false;
  if (s.key) return DB.get(`terms/${t}/keys/${s.key}`)?.no === s.no;
  return !!DB.get(`terms/${t}/doors/${s.door}`)?.nums.includes(s.no) && DB.get(`terms/${t}/pins/${s.no}`)?.pin === s.pin;
};
const sess = (t) => { const s = user && DB.get(`terms/${t}/sessions/${user.uid}`); return good(t, s) ? s : null; };
function can(op, path, data) {
  if (teacher()) return true;
  if (!user) return false;
  const p = path.split('/');
  if (p[0] !== 'terms') return false;
  const me = sess(p[1]);
  if (p.length === 2) return op === 'get' && !!me;
  if (p[2] === 'sessions' && p[3] === user.uid) {
    if (op !== 'write') return true;
    if (!good(p[1], data)) return false;
    const y = DB.get(`terms/${p[1]}/tries/${data.no}`);
    return !!data.key || (!!y && y.uid === user.uid && y.pin === data.pin && y.door === data.door);
  }
  if (p[2] === 'doors') return op === 'get' && DB.get('terms/' + p[1])?.status === 'open';
  if (p[2] === 'tries') {
    if (op === 'del') return !!me && String(me.no) === p[3];
    if (op !== 'write' || data.uid !== user.uid || !/^\d{4}$/.test(data.pin) || !DB.get(`terms/${p[1]}/doors/${data.door}`)?.nums.includes(+p[3])) return false;
    const y = DB.get(path); const n = data.n === '$inc' ? (y?.n || 0) + 1 : data.n;
    return y ? (y.n < 5 && n === y.n + 1) || (Date.now() - y.at > 600000 && n === 1) : n === 1;
  }
  if (p[2] === 'pins') return op === 'write' && !!me?.door && String(me.no) === p[3] && data.no === me.no && /^\d{4}$/.test(data.pin);
  if (p[2] === 'money' || p[2] === 'jobs') return !!me && op === 'get';
  if (p[2] === 'asks') {
    if (!me || String(me.no) !== p[3]) return false;
    if (op !== 'write') return true;
    return Object.keys(data).every((k) => ['no', 'kind', 'amount', 'days', 'dep', 'status', 'at'].includes(k)) && data.no === me.no && data.status === 'ask' && ['save', 'break'].includes(data.kind) && Number.isInteger(data.amount) && data.amount >= 0 && data.amount <= 99999 && Number.isInteger(data.days) && data.days >= 0 && data.days <= 200 && typeof data.dep === 'string' && data.dep.length <= 40;
  }
  if (p[2] === 'credit') return !!me && op === 'get' && String(me.no) === p[3];
  if (p[2] === 'creditlog' || p[2] === 'deposits') return !!me && op === 'get' && DB.get(path)?.no === me.no;
  if (p[2] === 'wallets') return !!me && op === 'get' && String(me.no) === p[3];
  if (p[2] === 'ledger') return !!me && op === 'get' && DB.get(path)?.no === me.no;
  if (p[2] === 'notices') return !!me && op === 'get';
  if (p[2] === 'checks') return !!me && op !== 'del' && p[3].endsWith('_' + me.no) && (!data || data.no === me.no);
  return false;
}
const canList = (col, eq) => { if (teacher()) return true; const p = col.split('/'); const me = sess(p[1]); return !!me && (p[2] === 'jobs' || (['ledger', 'creditlog', 'deposits'].includes(p[2]) && eq?.[0] === 'no' && eq[1] === me.no)); };
const guard = (...a) => { if (!can(...a)) throw deny(); };
const out = (path) => (DB.has(path) ? { id: path.split('/').pop(), ...DB.get(path) } : null);
const rows = (col, eq) => [...DB.keys()].filter((k) => k.startsWith(col + '/') && !k.slice(col.length + 1).includes('/')).map(out).filter((d) => !eq || d[eq[0]] === eq[1]);
const fire = () => subs.forEach((f) => f());
const put = (path, data, merge) => DB.set(path, { ...(merge ? DB.get(path) : {}), ...Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === '$now' ? Date.now() : v === '$inc' || typeof v?.$inc === 'number' ? ((merge && DB.get(path)?.[k]) || 0) + (v.$inc ?? 1) : v])) });
const tick = () => new Promise((r) => setTimeout(r, 5));
const go = (u) => { user = u; setTimeout(() => authCb && authCb(u), 5); };
const sub = (f) => { subs.add(f); setTimeout(f, 5); return () => subs.delete(f); };

export const S = {
  demo: true,
  onAuth(cb) { authCb = cb; setTimeout(() => cb(user), 5); },
  async google() { go({ uid: 'teacher', anon: false }); },
  async anon() { go({ uid: 'kid', anon: true }); },
  async signOut() { go(null); },
  async get(path) { await tick(); guard('get', path); return out(path); },
  async list(col, eq) { await tick(); if (!canList(col, eq)) throw deny(); return rows(col, eq); },
  async set(path, data, merge) { await tick(); guard('write', path, data); put(path, data, merge); fire(); },
  async del(path) { await tick(); guard('del', path); DB.delete(path); fire(); },
  watch(col, eq, cb, err) { return sub(() => (canList(col, eq) ? cb(rows(col, eq)) : err && err(deny()))); },
  watchDoc(path, cb, err) { return sub(() => (can('get', path) ? cb(out(path)) : err && err(deny()))); },
  async batch(ops) { await tick(); if (!teacher()) throw deny(); ops.forEach(([p, d, m]) => (d ? put(p, d, m) : DB.delete(p))); fire(); }
};

export function seed(count = 20) {
  put('meta/app', { active: '1' });
  put('terms/1', { no: 1, year: 2027, status: 'open', theme: 'b' });
  put('terms/1/doors/democlass00000000000', { nums: Array.from({ length: count }, (_, i) => i + 1) });
  for (let n = 1; n <= count; n++) {
    put('terms/1/pins/' + n, { no: n, pin: String(2700 + n) });
    const key = 'demo' + String(n).padStart(16, '0');
    put('terms/1/students/' + n, { no: n, key }); put('terms/1/keys/' + key, { no: n });
    if (![3, 8, 14, 19].includes(n)) put(`terms/1/checks/${today()}_${n}`, { no: n, date: today(), hw: true, memo: n % 2 === 0 });
  }
  let next = 1; const jobs = plans(Array.from({ length: count }, (_, i) => i + 1))[count <= 12 ? 0 : 1][3].map((j) => (j.kind ? j : { ...j, who: Array.from({ length: j.seats }, () => next++) }));
  jobs.forEach((j, i) => put('terms/1/jobs/j' + String(i).padStart(2, '0'), { ...j, order: i }));
  const pay = jobs.filter((j) => !j.kind).flatMap((j) => j.who.map((no) => ({ no, job: j.name, ...slip(j.pay, 1, RULE, { 환경세: no % 4 ? 10 : 6 }) }))).sort((a, b) => a.no - b.no);
  payOps('1', '2027-02-2', '2월 2차', pay, RULE.unit).forEach(([p, d, m]) => put(p, d, m));
  for (let n = 1; n <= count; n++) { const s = [56, 63, 48, 71][n % 4]; put('terms/1/credit/' + n, { no: n, score: s }); put('terms/1/creditlog/a_' + n, { no: n, d: s - 50, why: '2월에 모은 점수', at: Date.now() }); }
  if (count > 2) { put('terms/1/deposits/d1_2', { no: 2, amount: 50, days: 14, rate: 4, interest: 2, start: '2027-02-15', due: today(), status: 'on' }); put('terms/1/asks/3', { no: 3, kind: 'save', amount: 60, days: 28, dep: '', status: 'ask', at: Date.now() }); }
  put('terms/1/notices/' + today(), { text: '1. 수학 익힘책 42~43쪽\n2. 내일 체육 있음, 줄넘기 가져오기\n3. 현장체험학습 안내장 드리기', at: Date.now() });
}
