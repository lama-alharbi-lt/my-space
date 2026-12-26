// قواعد المنصة: تواريخ، تكرار، متابعات، سلاسل العادات. دوال بلا واجهة حتى يسهل اختبارها.

// ---------- التواريخ (نصوص YYYY-MM-DD بالتوقيت المحلي) ----------
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s, n) => {
  const d = parse(s), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
};
export const diff = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
export const weekday = s => parse(s).getDay();
const loc = 'ar-EG-u-nu-latn-ca-gregory';
export const fmt = (s, o = {day: 'numeric', month: 'long', year: 'numeric'}) => s ? new Intl.DateTimeFormat(loc, o).format(parse(s)) : '';
export const fmtLong = s => fmt(s, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
export const fmtShort = s => fmt(s, {day: 'numeric', month: 'long'});

export function daysWord(n) {
  if (n === 1) return 'يوم'; if (n === 2) return 'يومين';
  const r = n % 100;
  return `${n} ${r >= 3 && r <= 10 ? 'أيام' : r >= 11 ? 'يومًا' : 'يوم'}`;
}
export function rel(s, today) {
  const n = diff(s, today);
  return n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === -1 ? 'أمس' : n > 0 ? `بعد ${daysWord(n)}` : `قبل ${daysWord(-n)}`;
}
export function time12(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'ص' : 'م'}`;
}

// ---------- المهام ----------
export function occurs(t, date) {
  if (!t.date) return false;
  if (!t.repeat) return t.date === date;
  if (date < t.date) return false;
  if (t.repeat === 'daily') return true;
  if (t.repeat === 'workdays') return weekday(date) <= 4; // الأحد إلى الخميس
  if (t.repeat === 'weekly') return weekday(date) === weekday(t.date);
  if (t.repeat === 'monthly') { const a = parse(t.date), b = parse(date); return addMonths(t.date, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()) === date; }
  return false;
}
export const isDone = (t, date) => t.repeat ? (t.doneDates || []).includes(date) : !!t.done;
export const isLate = (t, today) => !t.repeat && !t.done && !!t.date && t.date < today;
export const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99');
export function doneOn(tasks, date) {
  return tasks.filter(t => t.repeat ? isDone(t, date) : t.done && t.doneAt === date).length;
}

// ---------- العادات: يوم سماح واحد في كل أسبوع (يبدأ الأحد) ----------
export function streak(log, today) {
  const days = Object.keys(log || {}).filter(d => log[d]).sort();
  if (!days.length) return 0;
  const used = new Set();
  let d = log[today] ? today : addDays(today, -1), n = 0;
  while (d >= days[0]) {
    if (log[d]) n++;
    else {
      const week = addDays(d, -weekday(d));
      if (used.has(week)) break;
      used.add(week);
    }
    d = addDays(d, -1);
  }
  return n;
}

// ---------- العملاء ----------
export const lastContact = c => (c.log || []).filter(l => l.contact !== 'no').map(l => l.date).sort().pop() || '';
// الموعد الذي تحدده المستخدمة أولًا، وإلا فبعد شهر من آخر تواصل
export function followDate(c) {
  const last = lastContact(c);
  if (c.next && c.next > last) return c.next;
  return last ? addMonths(last, 1) : '';
}
export const noPhone = c => !(c.people || []).some(p => p.phone);
export const RENEW_BEFORE = 30;

// العقود سنوية: أقرب ذكرى سنوية لتاريخ البداية لم تمضِ بعد
export function nextAnnual(since, today) {
  let n = 1;
  while (addMonths(since, 12 * n) < today) n++;
  return addMonths(since, 12 * n);
}

// ---------- البحث بالاسم: يتجاهل الهمزات والتشكيل والتاء المربوطة ----------
export const norm = s => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
export function search(list, q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const starts = x => norm(x.text).split(/\s+/).some(w => w.replace(/^ال/, '').startsWith(words[0].replace(/^ال(?=.)/, ''))) ? 0 : 1;
  return list.filter(x => words.every(w => norm(x.text).includes(w))).sort((a, b) => starts(a) - starts(b));
}

// ---------- الهوية ----------
const GENERIC = /^(شركة|شركات|مؤسسة|مجموعة|مصنع|مكتب|جمعية|مركز|the|company|co)$/i;
// حرفان يمثلان الاسم، مع تجاهل كلمات مثل "شركة" و"ال" التعريف
export function initials(name) {
  const all = String(name || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean), own = all.filter(w => !GENERIC.test(w));
  const w = (own.length ? own : all).map(x => x.length > 4 ? x.replace(/^ال/, '') : x);
  if (!w.length) return '؟';
  return (w.length > 1 ? [...w[0]][0] + '\u200c' + [...w[1]][0] : [...w[0]].slice(0, 2).join('')).toUpperCase();
}
// أقل الألوان استخدامًا بين النوع نفسه، ثم بين الجميع
export function freeColor(n, own, others) {
  const count = (list, i) => list.filter(x => x === i).length;
  return Array.from({length: n}, (_, i) => i).sort((a, b) => count(own, a) - count(own, b) || count(others, a) - count(others, b) || a - b)[0];
}

// ---------- الأهداف ----------
export function goalPct(g) {
  if (g.kind === 'steps') { const s = g.steps || []; return s.length ? Math.round(s.filter(x => x.done === 'yes').length / s.length * 100) : 0; }
  return +g.target > 0 ? Math.max(0, Math.min(100, Math.round((+g.current || 0) / +g.target * 100))) : 0;
}
// كم مضى من مدة الهدف، لنعرف هل التقدم على الخطة
export function goalPace(g, today) {
  if (!g.start || !g.due || g.due <= g.start) return null;
  return Math.max(0, Math.min(100, Math.round(diff(today, g.start) / diff(g.due, g.start) * 100)));
}

// ---------- التقويم: كل ما له تاريخ من بقية الصفحات ----------
export function events(data) {
  const out = [];
  const add = (date, text, href, type) => date && out.push({date, text, href, type});
  for (const c of data.clients) {
    const href = `#/client/${c.id}`;
    add(c.renewal, `تجديد عقد ${c.name}`, href, 'renewal');
    if (c.renewal) add(addDays(c.renewal, -RENEW_BEFORE), `بقي ${daysWord(RENEW_BEFORE)} على تجديد ${c.name}`, href, 'renewal-soon');
    add(followDate(c), `متابعة ${c.name}`, href, 'follow');
  }
  for (const p of data.people) (p.challenges || []).forEach((ch, i) => { if (ch.closed !== 'yes' && ch.ask) out.push({date: ch.ask, text: `اسألي ${p.name}: ${ch.text}`, href: `#/person/${p.id}`, type: 'ask', i}); });
  for (const p of data.projects) for (const s of p.stages || []) if (s.state !== 'done') add(s.end, `نهاية مرحلة ${s.text} (${p.title})`, '#/work/projects', 'stage');
  for (const g of data.goals) if (goalPct(g) < 100) add(g.due, `موعد هدف: ${g.title}`, '#/work/goals', 'goal');
  return out;
}
// ما يحتاج انتباهًا اليوم: متابعة أو سؤال حان وقته، وتجديد خلال 30 يومًا
export function attention(data, today) {
  const soon = addDays(today, RENEW_BEFORE);
  return events(data).filter(e => e.type === 'renewal' ? e.date <= soon : e.type !== 'renewal-soon' && e.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- ترتيب الورقة بالكلمات (البديل عندما يتعذر الذكاء الاصطناعي) ----------
const DAYS = [['الأحد', 'الاحد'], ['الاثنين', 'الإثنين', 'الأثنين'], ['الثلاثاء'], ['الأربعاء', 'الاربعاء'], ['الخميس'], ['الجمعة'], ['السبت']];
export function guessDate(text, today) {
  if (/بعد (بكرة|بكره|غد)/.test(text)) return addDays(today, 2);
  if (/بكرة|بكره|غدًا|غداً|غدا(?!ء)/.test(text)) return addDays(today, 1);
  const i = DAYS.findIndex(names => names.some(n => text.includes(n)));
  return i < 0 ? '' : addDays(today, (i - weekday(today) + 7) % 7 || 7);
}
export function sortNotes(text, today) {
  return text.split('\n').map(s => s.replace(/^[\s\-•*]+/, '').trim()).filter(Boolean).map(t => {
    const kind = /لازم|أرسل|ارسل|احتاج|أحتاج|موعد|أتواصل|اتواصل|أجهز|اجهز|أسوي|اسوي|تذكير|أراجع|اراجع/.test(t) ? 'task'
      : /متضايق|مشكلة|مشكله|تأخر|تاخر|صعوبة|صعوبه|تحدي|شكوى/.test(t) ? 'challenge' : 'info';
    return {text: t, kind, date: guessDate(t, today)};
  });
}
