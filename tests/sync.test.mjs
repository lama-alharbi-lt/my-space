// مزامنة أمام خادم وهمي يقلد قواعد schema.sql (الأحدث يفوز). لا يغني عن التجربة على Supabase الفعلي.
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = {getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k)};
const store = await import('../site/app/store.js'), cloud = await import('../site/app/cloud.js'), {CONFIG} = await import('../site/app/config.js');
CONFIG.url = 'https://x.test'; CONFIG.key = 'pk';
const rows = new Map(); let online = true, clock = Date.now(), refreshOk = true, refreshes = 0;
const write = r => { const o = rows.get(r.id); if (o && r.updated <= o.updated) return; rows.set(r.id, {...r, synced_at: new Date(++clock).toISOString()}); };
const reply = (status, b) => new Response(b === null ? null : JSON.stringify(b), {status});
globalThis.fetch = async (u, o = {}) => {
  if (!online) throw new TypeError('offline');
  const url = new URL(u), ok = {access_token: 't', refresh_token: 'r' + refreshes, expires_in: 3600, user: {id: 'u', email: 'a@b.c'}};
  if (url.pathname.endsWith('/token')) {
    if (url.searchParams.get('grant_type') === 'password') return JSON.parse(o.body).password === 'good' ? reply(200, ok) : reply(400, {});
    refreshes++; return refreshOk ? reply(200, ok) : reply(400, {});
  }
  if (url.pathname.endsWith('/logout')) return reply(204, null);
  assert.equal(o.headers.authorization, 'Bearer t');
  if (o.method === 'POST') { JSON.parse(o.body).forEach(write); return reply(201, null); }
  const from = url.searchParams.get('synced_at').slice(4), off = +url.searchParams.get('offset'), lim = +url.searchParams.get('limit');
  return reply(200, [...rows.values()].filter(r => r.synced_at >= from).sort((a, b) => a.synced_at.localeCompare(b.synced_at)).slice(off, off + lim).map(({data, synced_at}) => ({data, synced_at})));
};
const later = ms => new Date(Date.now() + ms).toISOString();

test('كلمة مرور خاطئة لا تفتح جلسة', async () => { await assert.rejects(cloud.signIn('a', 'bad'), e => e.status === 400); assert.equal(cloud.session(), null); });
test('ما كُتب قبل الدخول يُرفع', async () => {
  const a = store.put({type: 'quick', text: 'أولى'}); await cloud.signIn('a', 'good'); await cloud.sync();
  assert.equal(rows.get(a.id).data.text, 'أولى'); assert.equal(store.pending().length, 0); assert.ok(!mem.get('my-space-session').includes('good'));
});
test('تعديل من جهاز آخر يصل، والأقدم لا يستبدل الأحدث', async () => {
  const a = store.all('quick')[0], up = later(1000);
  write({id: a.id, type: 'quick', updated: up, data: {...a, text: 'من الجوال', updated: up}}); await cloud.sync();
  assert.equal(store.get(a.id).text, 'من الجوال');
  write({id: a.id, type: 'quick', updated: '2020-01-01', data: {...a, text: 'قديم', updated: '2020-01-01'}}); await cloud.sync();
  assert.equal(store.get(a.id).text, 'من الجوال');
});
test('دون إنترنت: يبقى التعديل ولا يُسمح بالخروج، ثم يُرفع', async () => {
  online = false; const b = store.put({type: 'quick', text: 'بلا شبكة'}); await cloud.sync();
  assert.equal(store.pending().length, 1); assert.equal(await cloud.signOut(), false); assert.ok(store.get(b.id));
  online = true; await cloud.sync(); assert.equal(rows.get(b.id).data.text, 'بلا شبكة');
});
test('الحذف ينتقل', async () => { const x = store.all('quick').at(-1); store.remove(x.id); await cloud.sync(); assert.equal(rows.get(x.id).deleted, true); });
test('أكثر من صفحة، وجهاز جديد يستلم كل شيء', async () => {
  for (let i = 0; i < 1100; i++) { const updated = later(0); write({id: 'n' + i, type: 'task', updated, data: {id: 'n' + i, type: 'task', title: 't', updated}}); }
  assert.equal(await cloud.signOut(), true); assert.equal(store.all('task').length, 0); assert.equal(cloud.session(), null);
  await cloud.signIn('a', 'good'); await cloud.sync(); assert.equal(store.all('task').length, 1100);
});
test('جلسة منتهية: تُجدد، وإن رُفضت يلزم الدخول مع بقاء البيانات', async () => {
  const expire = () => mem.set('my-space-session', JSON.stringify({...cloud.session(), exp: 0}));
  expire(); await cloud.sync(); assert.equal(refreshes, 1); assert.ok(cloud.session());
  refreshOk = false; expire(); await cloud.sync(); assert.equal(cloud.session(), null); assert.equal(store.all('task').length, 1100);
});
