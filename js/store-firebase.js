// 반올림! 저장소 — 파이어베이스
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInAnonymously, signOut as fbSignOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc, collection, query, where,
  onSnapshot, writeBatch, runTransaction, serverTimestamp, increment, Timestamp, getDocs
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp(window.BESHARP_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);
getRedirectResult(auth).catch(() => {});

// 서버 시각은 '$now', 하나 더하기는 '$inc' 로 적어요. ('$inc'는 merge로 쓸 때만)
const toFs = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '$now' ? serverTimestamp() : v === '$inc' ? increment(1) : v && typeof v.$inc === 'number' ? increment(v.$inc) : v]));
const fromFs = (d) => {
  const o = { id: d.id };
  for (const [k, v] of Object.entries(d.data())) o[k] = v instanceof Timestamp ? v.toMillis() : v;
  return o;
};
// eq: ['칸', 값] 또는 [['칸', 값], ['칸', 값]]
const q = (col, eq) => (eq ? query(collection(db, col), ...(Array.isArray(eq[0]) ? eq : [eq]).map(([k, v]) => where(k, '==', v))) : collection(db, col));

export const S = {
  demo: false,
  onAuth: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, anon: u.isAnonymous } : null)),
  async google() {
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { await signInWithPopup(auth, p); } catch (e) {
      if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) return signInWithRedirect(auth, p);
      if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return;
      throw e;
    }
  },
  anon: () => signInAnonymously(auth),
  signOut: () => fbSignOut(auth),
  async get(path) { const s = await getDoc(doc(db, path)); return s.exists() ? fromFs(s) : null; },
  async list(col, eq) { return (await getDocs(q(col, eq))).docs.map(fromFs); },
  set: (path, data, merge = false) => setDoc(doc(db, path), toFs(data), { merge }),
  del: (path) => deleteDoc(doc(db, path)),
  watch: (col, eq, cb, err) => onSnapshot(q(col, eq), (s) => cb(s.docs.map(fromFs)), err || console.error),
  watchDoc: (path, cb, err) => onSnapshot(doc(db, path), (s) => cb(s.exists() ? fromFs(s) : null), err || console.error),
  // 읽고 쓰기를 한 묶음으로 (읽기 먼저)
  tx: (fn) => runTransaction(db, (t) => fn({
    get: async (p) => { const s = await t.get(doc(db, p)); return s.exists() ? fromFs(s) : null; },
    set: (p, d, merge = false) => { t.set(doc(db, p), toFs(d), { merge }); }
  })),
  async batch(ops) {
    for (let i = 0; i < ops.length; i += 400) {
      const b = writeBatch(db);
      ops.slice(i, i + 400).forEach(([path, data, merge]) => (data ? b.set(doc(db, path), toFs(data), { merge: !!merge }) : b.delete(doc(db, path))));
      await b.commit();
    }
  }
};
