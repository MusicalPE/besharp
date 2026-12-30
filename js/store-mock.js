// 둘러보기·시험용 저장소 (?demo) — 서버에 아무것도 보내지 않아요. 새로고침하면 처음으로 돌아가요.
// 파이어스토어 규칙과 같은 순서로 막아서, 화면이 허락받지 않은 자료를 부르면 여기서도 오류가 나요.
import { today } from './util.js';
import { BADGE, monday } from './record.js';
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
  const txt = (v, n) => typeof v === 'string' && v.length <= n; const only = (l) => Object.keys(data).every((k) => l.includes(k)); const num = (v, a, z) => Number.isInteger(v) && v >= a && v <= z;
  if (p[2] === 'books' || p[2] === 'jumps') {
    const cur = DB.get(path); if (!me) return false; if (op === 'get') return cur?.no === me.no;
    if (cur && (cur.no !== me.no || !['wait', 'no'].includes(cur.st))) return false;
    if (op === 'del') return !!cur;
    if (data.no !== me.no || !/^\d{4}-\d\d-\d\d$/.test(data.day)) return false;
    if (p[2] === 'books') return only(['no', 'title', 'author', 'pub', 'cover', 'feel', 'st', 'day', 'at']) && data.st === 'wait' && txt(data.title, 100) && data.title.length > 0 && txt(data.author, 60) && txt(data.pub, 40) && txt(data.cover, 300) && txt(data.feel, 1500);
    return !cur && only(['no', 'day', 'wk', 'count', 'sec', 'best', 'by', 'st', 'at']) && num(data.count, 1, 5000) && num(data.sec, 0, 36000) && num(data.best, 0, 5000) && ((data.by === 'cam' && data.st === 'new') || (data.by === 'hand' && data.st === 'wait'));
  }
  if (p[2] === 'tally') return !!me && op === 'get' && String(me.no) === p[3];
  if (p[2] === 'stats') return !!me && op === 'get';
  if (p[2] === 'apply') return !!me && String(me.no) === p[3] && (op !== 'write' || (DB.get(`terms/${p[1]}/money/hire`)?.open === true && only(['no', 'picks', 'why', 'at']) && data.no === me.no && Array.isArray(data.picks) && data.picks.length >= 1 && data.picks.length <= 3 && txt(data.why, 200)));
  if (p[2] === 'credit') return !!me && op === 'get' && String(me.no) === p[3];
  if (p[2] === 'creditlog' || p[2] === 'deposits') return !!me && op === 'get' && DB.get(path)?.no === me.no;
  if (p[2] === 'wallets') return !!me && op === 'get' && String(me.no) === p[3];
  if (p[2] === 'ledger') return !!me && op === 'get' && DB.get(path)?.no === me.no;
  if (p[2] === 'notices') return !!me && op === 'get';
  if (p[2] === 'checks') return !!me && op !== 'del' && p[3].endsWith('_' + me.no) && (!data || data.no === me.no);
  return false;
}
const canList = (col, eq) => { if (teacher()) return true; const p = col.split('/'); const me = sess(p[1]); return !!me && (p[2] === 'jobs' || (['ledger', 'creditlog', 'deposits', 'books', 'jumps'].includes(p[2]) && pairs(eq).some(([k, v]) => k === 'no' && v === me.no))); };
const guard = (...a) => { if (!can(...a)) throw deny(); };
const out = (path) => (DB.has(path) ? { id: path.split('/').pop(), ...DB.get(path) } : null);
const rows = (col, eq) => [...DB.keys()].filter((k) => k.startsWith(col + '/') && !k.slice(col.length + 1).includes('/')).map(out).filter((d) => (eq ? (Array.isArray(eq[0]) ? eq : [eq]) : []).every(([k, v]) => d[k] === v));
const pairs = (eq) => (eq ? (Array.isArray(eq[0]) ? eq : [eq]) : []);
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
  async tx(fn) { await tick(); if (!teacher()) throw deny(); const w = []; const r = await fn({ get: async (p) => out(p), set: (p, d, m) => { w.push([p, d, m]); } }); w.forEach(([p, d, m]) => put(p, d, m)); fire(); return r; },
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
  let tb = 0; let tj = 0; const d = today();
  for (let n = 1; n <= count; n++) { const bk = [7, 12, 24, 3][n % 4]; const dy = [8, 21, 4, 13][n % 4]; tb += bk; tj += dy * 180; put('terms/1/tally/' + n, { no: n, books: bk, days: dy, jumps: dy * 180 }); }
  put('terms/1/stats/class', { books: tb, jumps: tj });
  put('terms/1/books/b1', { no: 1, title: '햇살 마을 이야기', author: '김하늘', pub: '햇살출판사', cover: '', feel: '마을 사람들이 서로 돕는 장면이 기억에 남았다. 나도 해 보고 싶다.', st: 'wait', day: d, at: Date.now() });
  put('terms/1/jumps/h1', { no: 1, day: d, wk: monday(d), count: 150, sec: 0, best: 0, by: 'hand', st: 'wait', at: Date.now() });
  put('terms/1/jumps/c1', { no: 1, day: d, wk: monday(d), count: 240, sec: 120, best: 61, by: 'cam', st: 'ok', at: Date.now() }); put(`terms/1/jumpdays/${d}_1`, { no: 1, day: d, sum: 240 });
  put('terms/1/money/badge', BADGE);
  put('terms/1/notices/' + today(), { text: '1. 수학 익힘책 42~43쪽\n2. 내일 체육 있음, 줄넘기 가져오기\n3. 현장체험학습 안내장 드리기', at: Date.now() });
}
