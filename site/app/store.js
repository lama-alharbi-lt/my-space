// التخزين: كل عنصر سجل مستقل {id, type, updated, deleted, ...} حتى تسهل مزامنته لاحقًا مع قاعدة البيانات.
export const KEY = 'my-space-v1';
let items = {};
try { items = JSON.parse(localStorage.getItem(KEY)) || {}; }
catch { localStorage.setItem(KEY + '-damaged', localStorage.getItem(KEY) || ''); }

const DIRTY = 'my-space-dirty';
let dirty = new Set();
try { dirty = new Set(JSON.parse(localStorage.getItem(DIRTY)) || []); } catch { dirty = new Set(Object.keys(items)); }
let changed = () => {};
export const onChange = fn => { changed = fn; };

function save(ids = []) {
  localStorage.setItem(KEY, JSON.stringify(items));
  if (!ids.length) return;
  for (const id of ids) dirty.add(id);
  localStorage.setItem(DIRTY, JSON.stringify([...dirty]));
  changed();
}
// ---------- للمزامنة ----------
export const pending = () => [...dirty].map(id => items[id]).filter(Boolean);
export const markAll = () => save(Object.keys(items));
// بعد الرفع: يبقى في الانتظار ما عُدّل أثناء الرفع
export function uploaded(list) {
  for (const x of list) if (items[x.id]?.updated === x.updated) dirty.delete(x.id);
  localStorage.setItem(DIRTY, JSON.stringify([...dirty]));
}
export function applyRemote(list) {
  let n = 0;
  for (const x of list) if (!items[x.id] || x.updated > items[x.id].updated) { items[x.id] = x; dirty.delete(x.id); n++; }
  if (n) { save(); localStorage.setItem(DIRTY, JSON.stringify([...dirty])); }
  return n;
}
export function clearLocal() { items = {}; dirty = new Set(); localStorage.removeItem(KEY); localStorage.removeItem(DIRTY); }

export const all = type => Object.values(items).filter(x => x.type === type && !x.deleted).sort((a, b) => (a.created || '').localeCompare(b.created || ''));
export const get = id => { const x = items[id]; return x && !x.deleted ? x : null; };
export function put(item) {
  const now = new Date().toISOString();
  const x = {...item, id: item.id || crypto.randomUUID(), created: item.created || now, updated: now};
  items[x.id] = x; save([x.id]);
  return x;
}
export function remove(id) { if (items[id]) { items[id] = {id, type: items[id].type, deleted: true, updated: new Date().toISOString()}; save([id]); } }

export const settings = () => ({name: 'مساحتي', tagline: '', ...get('settings')});
export const data = () => ({tasks: all('task'), habits: all('habit'), quick: all('quick'), clients: all('client'), people: all('person'),
  agenda: all('agenda'), goals: all('goal'), projects: all('project'), sheets: all('sheet')});

export const exportAll = () => JSON.stringify({format: 1, items: Object.values(items)}, null, 1);
// يدمج الملف مع الموجود: يبقى الأحدث من كل سجل ولا يُحذف شيء
export function importAll(text) {
  const f = JSON.parse(text);
  if (f.format !== 1 || !Array.isArray(f.items) || f.items.some(x => typeof x.id !== 'string' || typeof x.type !== 'string')) throw new Error('format');
  const ids = [];
  for (const x of f.items) if (!items[x.id] || (x.updated || '') > (items[x.id].updated || '')) { items[x.id] = {...x, updated: x.updated || new Date().toISOString()}; ids.push(x.id); }
  save(ids);
  return ids.length;
}
