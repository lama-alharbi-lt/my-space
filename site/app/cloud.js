// الدخول والمزامنة مع Supabase. كل تعديل يُحفظ محليًا أولًا ثم يُرفع، والأحدث يفوز لكل سجل.
import * as store from './store.js';
import {CONFIG} from './config.js';

const SESSION = 'my-space-session', CURSOR = 'my-space-cursor', PAGE = 500;
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const enabled = () => !!(CONFIG.url && CONFIG.key);
export const session = () => read(SESSION);

async function call(path, {token, headers, ...o} = {}) {
  const r = await fetch(CONFIG.url + path, {...o, headers: {apikey: CONFIG.key, 'content-type': 'application/json', ...(token && {authorization: `Bearer ${token}`}), ...headers}});
  const text = await r.text();
  if (!r.ok) { let code; try { code = JSON.parse(text).error; } catch { /* رد غير JSON */ } throw Object.assign(new Error(text.slice(0, 200)), {status: r.status, code}); }
  return text ? JSON.parse(text) : null;
}
const keep = b => { const s = {access: b.access_token, refresh: b.refresh_token, exp: Date.now() + b.expires_in * 1000, uid: b.user.id, email: b.user.email}; localStorage.setItem(SESSION, JSON.stringify(s)); return s; };

export async function signIn(email, password) {
  keep(await call('/auth/v1/token?grant_type=password', {method: 'POST', body: JSON.stringify({email, password})}));
  localStorage.removeItem(CURSOR);
  store.markAll(); // ما كُتب قبل الدخول يُرفع أيضًا
}
async function fresh() {
  const s = session();
  if (!s) throw Object.assign(new Error('signed out'), {status: 401});
  if (s.exp - Date.now() > 60e3) return s;
  try { return keep(await call('/auth/v1/token?grant_type=refresh_token', {method: 'POST', body: JSON.stringify({refresh_token: s.refresh})})); }
  catch (e) {
    const now = session();
    if (now && now.refresh !== s.refresh) return now; // جدّدها تبويب آخر
    if (e.status >= 400 && e.status < 500 && e.status !== 429) { localStorage.removeItem(SESSION); tell({signedOut: true}); }
    throw e;
  }
}
// استدعاء دالة على الخادم باسم المستخدمة
export async function ask(fn, body) { return call(`/functions/v1/${fn}`, {method: 'POST', token: (await fresh()).access, body: JSON.stringify(body), signal: AbortSignal.timeout(85e3)}); }
// لا يُمسح شيء من الجهاز قبل التأكد من رفعه
export async function signOut() {
  await sync();
  if (store.pending().length) return false;
  const s = session();
  try { if (s) await call('/auth/v1/logout?scope=local', {method: 'POST', token: s.access}); } catch { /* الخروج من الجهاز يكفي */ }
  for (const k of [SESSION, CURSOR, 'my-space-draft']) localStorage.removeItem(k);
  store.clearLocal();
  return true;
}

let tell = () => {}, running = null, state = {ok: null, at: 0};
export const statusText = () => state.ok === null ? 'لم تبدأ المزامنة بعد' : state.ok ? `آخر مزامنة ${new Date(state.at).toLocaleTimeString('ar-EG-u-nu-latn', {hour: 'numeric', minute: '2-digit'})}` : `تعذرت المزامنة، ولديك ${store.pending().length} تعديلات محفوظة على هذا الجهاز`;

async function run() {
  const s = await fresh(), list = store.pending();
  for (let i = 0; i < list.length; i += PAGE) {
    const part = list.slice(i, i + PAGE);
    await call('/rest/v1/items?on_conflict=user_id,id', {method: 'POST', token: s.access, headers: {prefer: 'resolution=merge-duplicates,return=minimal'},
      body: JSON.stringify(part.map(x => ({user_id: s.uid, id: x.id, type: x.type, data: x, deleted: !!x.deleted, updated: x.updated})))});
    store.uploaded(part);
  }
  // نعيد قراءة آخر دقيقتين احتياطًا لأي سجل حُفظ في اللحظة نفسها من جهاز آخر
  const cur = read(CURSOR), from = cur ? new Date(Date.parse(cur) - 120e3).toISOString() : '1970-01-01T00:00:00Z';
  let last = cur, changed = 0;
  for (let off = 0; ; off += PAGE) {
    const rows = await call(`/rest/v1/items?select=data,synced_at&synced_at=gte.${encodeURIComponent(from)}&order=synced_at.asc,id.asc&limit=${PAGE}&offset=${off}`, {token: s.access});
    changed += store.applyRemote(rows.map(r => r.data));
    if (rows.length) last = rows.at(-1).synced_at;
    if (rows.length < PAGE) break;
  }
  if (last !== cur) localStorage.setItem(CURSOR, JSON.stringify(last));
  return changed;
}
export function sync() {
  if (!enabled() || !session()) return Promise.resolve();
  return running ??= run().then(changed => { state = {ok: true, at: Date.now()}; tell({changed}); }, e => { state = {ok: false, at: Date.now()}; console.warn('sync', e.status || e.message); }).finally(() => { running = null; });
}
export function start(fn) {
  tell = fn;
  if (!enabled()) return;
  let t; store.onChange(() => { clearTimeout(t); t = setTimeout(sync, 1200); });
  addEventListener('online', sync); addEventListener('focus', sync);
  setInterval(() => { if (!document.hidden) sync(); }, 60e3);
  sync();
}
