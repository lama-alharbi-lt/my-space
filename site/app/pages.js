// صفحات العرض: لوحة التحكم، يومي، العمل، العميل، عضو الفريق، الإعدادات
import * as store from './store.js';
import {html, today, icon} from './ui.js';
import {avatar, chip, tint, owner} from './identity.js';
import {STATUS, KIND, SOURCE, PERIOD, REPEAT, STAGE, linkInfo, needsRenewal} from './forms.js';
import * as L from './logic.js';
import * as cloud from './cloud.js';

export const view = {client: 'current', source: '', q: '', sort: 'due'}; // فلاتر العرض

// ---------- أجزاء مشتركة ----------
const head = (title, sub, extra) => html`<div class="head"><div><h1 tabindex="-1">${title}</h1><p class="muted">${sub}</p></div><div class="acts">${extra}</div></div>`;
const empty = (t, btn) => html`<div class="empty"><p>${t}</p>${btn}</div>`;
const add = (type, label = 'إضافة', attrs) => html`<button class="mini" data-act="edit" data-type="${type}"${attrs}>${icon('plus')}${label}</button>`;
const pen = (label, attrs) => html`<button class="ib" title="تعديل" aria-label="تعديل: ${label}"${attrs}>${icon('edit')}</button>`;
const more = (href, label) => html`<a class="mini" href="${href}">${label}${icon('fwd')}</a>`;
const card = (title, body, btn, cls = '', id) => html`<section class="card ${cls}"${id && html` id="${id}"`}><div class="ch"><h2>${title}</h2><div class="acts">${btn}</div></div>${body}</section>`;
const TONE = {good: 'check', warn: 'warn', bad: 'warn'};
const tag = st => html`<span class="tag ${st || 'mute'}">${icon(TONE[st] || 'none')}${STATUS[st] || 'الحالة غير محددة'}</span>`;
const editEntity = (type, x) => pen(x.name || x.title || x.text, html` data-act="edit" data-type="${type}" data-id="${x.id}"`);
const editSub = (id, list, i, label = 'هذا السطر') => pen(label, html` data-act="sub" data-id="${id}" data-list="${list}" data-i="${i}"`);
const addSub = (id, list, label = 'إضافة') => html`<button class="mini" data-act="sub" data-id="${id}" data-list="${list}">${icon('plus')}${label}</button>`;
const editPart = (id, part, label) => label ? html`<button class="mini" data-act="part" data-id="${id}" data-part="${part}">${label}</button>` : pen({status: 'الحالة', brief: 'قبل الاجتماع', renew: 'التجديد والمتابعة', view: 'انطباعي'}[part], html` data-act="part" data-id="${id}" data-part="${part}"`);
const textList = (x, list, none) => (x[list] || []).length ? x[list].map((n, i) => html`<div class="li"><span class="grow">${n.text}</span>${editSub(x.id, list, i, n.text)}</div>`) : empty(none);
const when = (date, now) => html`<span class="tag ${date < now ? 'bad' : date === now ? 'warn' : 'mute'}">${icon('clock')}${L.rel(date, now)}</span>`;
const box = (on, label, attrs) => html`<button class="check ${on ? 'on' : ''}" aria-pressed="${String(!!on)}" aria-label="${label}"${attrs}><i>${on && icon('check')}</i></button>`;

const taskRow = (t, date, now) => {
  const done = L.isDone(t, date), late = L.isLate(t, now), link = linkInfo(t.link), who = owner(t.link);
  const sub = [link && !who && html`<a href="${link.href}">${link.text}</a>`, t.repeat && html`<span>${REPEAT[t.repeat]}</span>`].filter(Boolean);
  return html`<div class="row ${done ? 'done' : ''}">
    ${box(done, `إنجاز: ${t.title}`, html` data-act="task" data-id="${t.id}" data-date="${date}"`)}
    <div class="grow"><div class="t">${t.title}</div>${(who || sub.length > 0) && html`<div class="sub">${who && chip(who)}${sub}</div>`}</div>
    ${late && html`<span class="tag bad">${icon('warn')}متأخرة ${L.daysWord(L.diff(now, t.date))}</span>`}${t.time && html`<span class="tag mute">${icon('clock')}${L.time12(t.time)}</span>`}
    ${editEntity('task', t)}</div>`;
};
// تذكير له صاحب: الضغط يفتح الصفحة، والزر ينجز الخطوة التالية مباشرة
const EVENT = {renewal: 'renewal', 'renewal-soon': 'renewal', follow: 'follow', ask: 'ask', stage: 'stage', goal: 'goal'};
const eventRow = (e, now) => {
  const x = owner(e.href);
  return html`<div class="row ev">${x ? avatar(x, 'sm') : html`<span class="av sm plain">${icon(EVENT[e.type])}</span>`}
    <a class="grow" href="${e.href}"><div class="t">${e.text}</div><div class="sub">${x && icon(EVENT[e.type])}<span>${L.fmtShort(e.date)}</span></div></a>${when(e.date, now)}
    ${e.type === 'follow' && x && e.date <= now && html`<button class="mini" data-act="sub" data-id="${x.id}" data-list="log">تواصلت معه</button>`}
    ${e.type === 'ask' && x && e.date <= now && html`<button class="mini" data-act="asked" data-id="${x.id}" data-i="${e.i}">سألت عنه</button>`}</div>`;
};

const goalRow = (g, now, full) => {
  const pct = L.goalPct(g), pace = L.goalPace(g, now), n = x => Number(x || 0).toLocaleString('en');
  const detail = g.kind === 'steps' ? `${(g.steps || []).filter(s => s.done === 'yes').length} من ${(g.steps || []).length} خطوات` : `${n(g.current)} من ${n(g.target)} ${g.unit || ''}`;
  const state = pct >= 100 ? html`<span class="tag good">${icon('check')}تحقق</span>` : pace == null ? '' : pct >= pace ? html`<span class="tag good">${icon('check')}على المسار</span>` : html`<span class="tag warn">${icon('warn')}المتوقع الآن ${pace}%</span>`;
  return html`<div class="goal"><div class="gt"><span>${g.title}</span><b>${pct}%</b></div><div class="bar" role="img" aria-label="${g.title}: ${pct}%"><i style="width:${pct}%"></i>${pace != null && pct < 100 && html`<s style="inset-inline-start:${pace}%"></s>`}</div>
    <div class="acts"><span class="small muted">${detail}</span>${state}${full && html`<span class="sp"></span>${g.kind === 'steps' ? addSub(g.id, 'steps', 'خطوة') : editPart(g.id, 'progress', 'تحديث')}${editEntity('goal', g)}`}</div>
    ${full && g.kind === 'steps' && (g.steps || []).map((s, i) => html`<div class="li ${s.done === 'yes' ? 'done' : ''}">${box(s.done === 'yes', `إنجاز: ${s.text}`, html` data-act="step" data-id="${g.id}" data-i="${i}"`)}<span class="grow t">${s.text}</span>${editSub(g.id, 'steps', i, s.text)}</div>`)}</div>`;
};

// ---------- لوحة التحكم ----------
export function dash() {
  const d = store.data(), now = today(), hour = new Date().getHours();
  const todays = d.tasks.filter(t => L.occurs(t, now)), late = d.tasks.filter(t => L.isLate(t, now)), att = L.attention(d, now);
  const best = d.habits.map(h => ({t: h.title, n: L.streak(h.log, now)})).sort((a, b) => b.n - a.n)[0];
  const week = Array.from({length: 7}, (_, i) => L.addDays(now, i - 6)).map(x => ({d: L.fmt(x, {weekday: 'long'}), n: L.doneOn(d.tasks, x)}));
  const max = Math.max(1, ...week.map(w => w.n)), next = todays.filter(t => !L.isDone(t, now)).sort(L.byTime);
  const done = todays.length - next.length, pct = todays.length ? Math.round(done / todays.length * 100) : 0;
  const kpi = (ic, l, n, s, attrs, cls = '') => html`<a class="card kpi ${cls}"${attrs}><span class="ki">${ic}</span><span><span class="small muted">${l}</span><b class="num">${n}</b><span class="small muted">${s}</span></span></a>`;
  const ring = html`<svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="${pct} 100" class="v"/></svg>`;
  const cl = d.clients.filter(c => c.kind === 'current');
  return html`${head(hour < 12 ? 'صباح الخير' : 'مساء الخير', L.fmtLong(now), html`<button class="btn" data-act="edit" data-type="task" data-date="${now}">${icon('plus')}مهمة جديدة</button>`)}
  <div class="grid g4 kpis">
    ${kpi(ring, 'مهام اليوم', `${done} من ${todays.length}`, 'منجزة', html` href="#/day"`)}
    ${kpi(icon('warn'), 'المتأخرات', late.length, late.length ? 'تحتاج قرارك' : 'لا شيء متأخر', html` href="#/day"`, late.length ? 'k-bad' : '')}
    ${kpi(icon('bell'), 'متابعات حان وقتها', att.length, 'عملاء وفريق', html` href="#/dash" data-act="jump" data-to="att"`, att.length ? 'k-warn' : '')}
    ${kpi(icon('flame'), 'أطول سلسلة', best ? (best.n ? L.daysWord(best.n) : '0') : '0', best ? best.t : 'أضيفي عادة من صفحة يومي', html` href="#/day"`)}
  </div>
  <div class="grid side"><div class="grid">
    ${card('يحتاج انتباهك الآن', att.length || late.length ? html`${late.slice(0, 4).map(t => taskRow(t, now, now))}${att.slice(0, 6).map(e => eventRow(e, now))}${late.length > 4 || att.length > 6 ? html`<p class="small muted end">يظهر هنا الأهم فقط، والباقي في صفحة يومي.</p>` : ''}` : empty('لا متأخرات ولا متابعات مستحقة.'), more('#/day', 'الكل'), '', 'att')}
    ${card('القادم اليوم', next.length ? next.slice(0, 5).map(t => taskRow(t, now, now)) : empty('لا مهام متبقية لليوم.'), add('task', 'مهمة', html` data-date="${now}"`))}
    ${card('المهام المنجزة في آخر 7 أيام', html`<div class="chart">${week.map((w, i) => html`<div class="col ${i === 6 ? 'now' : ''}" title="${w.d}: ${w.n}"><span class="small">${w.n}</span><i style="height:${Math.round(w.n / max * 110)}px"></i></div>`)}</div><div class="xl">${week.map(w => html`<span>${w.d}</span>`)}</div>`)}
  </div><div class="grid">
    ${card('أين أنا من أهدافي', d.goals.length ? d.goals.map(g => goalRow(g, now)) : empty('أضيفي أول هدف لتري تقدمك هنا.', add('goal', 'هدف جديد')), more('#/work/goals', 'الأهداف'))}
    ${card('فريقي', d.people.length ? html`<div class="wall">${d.people.map(chip)}</div>` : empty('أضيفي أول عضو في فريقك.', add('person', 'عضو جديد')), more('#/work/team', 'الفريق'))}
    ${card('خطوات المشاريع', d.projects.length ? d.projects.map(p => { const s = p.stages || [], k = s.filter(x => x.state === 'done').length; return html`<div class="row"><span class="grow">${p.title}</span><span class="tag mute">${k} من ${s.length} مراحل</span></div>`; }) : empty('لم تضيفي مشاريع بعد.', add('project', 'مشروع جديد')), more('#/work/projects', 'المشاريع'))}
  </div></div>
  ${card('عملائي حسب الحالة', cl.length ? ['bad', 'warn', 'good', ''].map(s => { const g = cl.filter(c => (c.status || '') === s); return g.length > 0 && html`<div class="group"><div class="gh2">${tag(s)}<b>${g.length}</b></div><div class="wall">${g.map(chip)}</div></div>`; }) : empty('لم تضيفي عملاء بعد.', add('client', 'عميل جديد')), more('#/work/clients', 'العملاء'), 'mt')}`;
}

// ---------- يومي ----------
export function day(date = today()) {
  const d = store.data(), now = today(), isToday = date === now;
  const todays = d.tasks.filter(t => L.occurs(t, date) && !(isToday && L.isLate(t, now)));
  const late = isToday ? d.tasks.filter(t => L.isLate(t, now)) : [], timed = todays.filter(t => t.time).sort(L.byTime), flex = todays.filter(t => !t.time), free = d.tasks.filter(t => !t.date && !t.done);
  const ev = L.events(d), here = isToday ? L.attention(d, now) : ev.filter(e => e.date === date);
  const undone = todays.filter(t => !t.repeat && !t.done), preset = html` data-date="${date}"`;
  return html`${head('يومي', L.fmtLong(date), html`<a class="btn alt" href="#/day/${L.addDays(date, -1)}">${icon('back')}السابق</a>${!isToday && html`<a class="btn alt" href="#/day">اليوم</a>`}<a class="btn alt" href="#/day/${L.addDays(date, 1)}">التالي${icon('fwd')}</a>`)}
  ${weekStrip(date, now, d, ev)}
  <div class="grid side"><div class="grid">
    ${late.length > 0 && card('متأخرات', late.map(t => taskRow(t, now, now)), '', 'c-bad')}
    ${card('مهام بوقت محدد', timed.length ? timed.map(t => taskRow(t, date, now)) : empty('لا مواعيد في هذا اليوم.'), add('task', 'مهمة', preset))}
    ${card('مهام مرنة', html`${flex.length ? flex.map(t => taskRow(t, date, now)) : empty('أضيفي ما تريدين إنجازه في أي وقت من اليوم.')}
      <form class="add" data-form="task" data-date="${date}"><input name="v" placeholder="مهمة جديدة" aria-label="مهمة جديدة"><button class="btn">إضافة</button></form>`)}
    ${here.length > 0 && card('متابعات وتذكيرات', here.map(e => eventRow(e, now)))}
    ${card('العادات', d.habits.length ? html`<div class="chips">${d.habits.map(h => { const on = !!(h.log || {})[date]; return html`<div class="habit ${on ? 'on' : ''}">${box(on, h.title, html` data-act="habit" data-id="${h.id}" data-date="${date}"`)}<span class="grow">${h.title}<br><span class="small muted">${icon('flame')} ${L.streak(h.log, now) ? L.daysWord(L.streak(h.log, now)) : 'تبدأ اليوم'}، ${h.track}</span></span>${editEntity('habit', h)}</div>`; })}</div><p class="small muted" >لك يوم سماح واحد كل أسبوع دون أن تنقطع السلسلة.</p>` : empty('مثال: القراءة اليومية ضمن مسار النمو المهني.'), add('habit', 'عادة'))}
    ${card('أتذكرها', html`${d.quick.map(q => html`<div class="li"><span class="grow">${q.text}</span>${editEntity('quick', q)}</div>`)}
      <form class="add" data-form="quick"><input name="v" placeholder="ملاحظة سريعة" aria-label="ملاحظة سريعة"><button class="btn alt">إضافة</button></form>`)}
    ${free.length > 0 && card('مهام بلا موعد', free.map(t => taskRow(t, date, now)))}
    ${isToday && card('مراجعة نهاية اليوم', html`<p>أنجزتِ ${L.doneOn(d.tasks, now)}، وبقي ${undone.length}.</p>${undone.length > 0 && html`<button class="btn alt"  data-act="tomorrow">نقل المتبقي إلى الغد</button>`}
      <form class="add" data-form="task" data-date="${L.addDays(now, 1)}"><input name="v" placeholder="أهم شيء لغد" aria-label="أهم شيء لغد"><button class="btn alt">إضافة للغد</button></form>`)}
  </div><div class="grid">${calendar(date, now, d, ev)}${schedule(date, timed)}</div></div>`;
}
// نقاط اليوم: كل نقطة بلون العميل أو العضو، والرمادية لما ليس له صاحب
function marks(x, d, ev) {
  const list = [...ev.filter(e => e.date === x).map(e => owner(e.href)), ...d.tasks.filter(t => !t.repeat && t.date === x && !t.done).map(t => owner(t.link))];
  const seen = [...new Map(list.map(o => [o?.id, o])).values()].slice(0, 3);
  return html`<span class="dots">${seen.map(o => html`<i${o && tint(o)}></i>`)}</span>`;
}
const dayLink = (x, date, now, d, ev, label) => html`<a href="#/day/${x}" class="${x === now ? 'now' : ''} ${x === date ? 'sel' : ''}" aria-label="${L.fmtLong(x)}"${x === date && html` aria-current="date"`}>${label && html`<small>${label}</small>`}${+x.slice(8)}${marks(x, d, ev)}</a>`;
const weekStrip = (date, now, d, ev) => { const a = L.addDays(date, -L.weekday(date)); return html`<div class="wk">${[0, 1, 2, 3, 4, 5, 6].map(i => { const x = L.addDays(a, i); return dayLink(x, date, now, d, ev, L.fmt(x, {weekday: 'short'})); })}</div>`; };
function calendar(date, now, d, ev) {
  const first = date.slice(0, 8) + '01', count = L.diff(L.addMonths(first, 1), first);
  return card(L.fmt(date, {month: 'long', year: 'numeric'}), html`<div class="cal">${['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'].map(x => html`<b>${x}</b>`)}${Array.from({length: L.weekday(first)}, () => html`<span></span>`)}
    ${Array.from({length: count}, (_, i) => dayLink(L.addDays(first, i), date, now, d, ev))}</div><p class="small muted mt8">لون النقطة هو لون العميل أو عضو الفريق.</p>`,
    html`<a class="ib" href="#/day/${L.addMonths(first, -1)}" aria-label="الشهر السابق">${icon('back')}</a><a class="ib" href="#/day/${L.addMonths(first, 1)}" aria-label="الشهر التالي">${icon('fwd')}</a>`);
}
function schedule(date, timed) {
  const hours = [...new Set([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, ...timed.map(t => +t.time.slice(0, 2))])].sort((a, b) => a - b);
  return card(`جدول ${L.fmt(date, {weekday: 'long', day: 'numeric'})}`, hours.map(h => html`<div class="hour"><span class="muted">${L.time12(h + ':00')}</span><div>${timed.filter(t => +t.time.slice(0, 2) === h).map(t => html`<div class="slot"${tint(owner(t.link))}>${t.title}${owner(t.link) && html`<br><span class="small">${owner(t.link).name}</span>`}</div>`)}</div></div>`));
}

// ---------- العمل ----------
const TABS = {goals: 'الأهداف والخطة', clients: 'العملاء والشركاء', team: 'فريقي', meeting: 'الاجتماع اليومي', projects: 'المشاريع'};
export function work(tab = 'goals') {
  if (!TABS[tab]) tab = 'goals';
  const btn = {goals: add('goal', 'هدف جديد'), clients: html`${add('client', 'عميل جديد', html` data-kind="current"`)}${add('client', 'شريك جديد', html` data-kind="partner"`)}`, team: add('person', 'عضو جديد'), meeting: add('agenda', 'موضوع'), projects: add('project', 'مشروع جديد')}[tab];
  return html`${head('العمل', TABS[tab], html`<div class="acts main-add">${btn}</div>`)}<div class="tabs seg">${Object.entries(TABS).map(([k, v]) => html`<a class="tab ${k === tab ? 'on' : ''}" href="#/work/${k}"${k === tab && html` aria-current="page"`}>${v}</a>`)}</div>${{goals, clients, team, meeting, projects}[tab](store.data(), today())}`;
}
function goals(d, now) {
  return html`<div class="grid g3">${Object.entries({year: 'أهداف السنة', quarter: 'أهداف الربع', month: 'أهداف الشهر'}).map(([k, v]) => { const g = d.goals.filter(x => x.period === k); return card(v, g.length ? g.map(x => goalRow(x, now, true)) : empty('لا أهداف هنا بعد.'), add('goal', 'إضافة', html` data-period="${k}"`)); })}</div>
  <div style="margin-top:16px">${card('خطتي على التايم لاين', gantt(d.goals.filter(g => g.start && g.due && g.due >= g.start).map(g => ({label: g.title, start: g.start, end: g.due, text: `${L.goalPct(g)}%`})), now, 'حددي بداية الهدف ونهايته ليظهر هنا.'))}</div>`;
}
// شريط زمني: يحسب المدى من البيانات ويقسمه إلى 6 أجزاء
function gantt(rows, now, none) {
  if (!rows.length) return empty(none);
  const a = rows.map(r => r.start).sort()[0], b = rows.map(r => r.end).sort().pop(), span = Math.max(6, L.diff(b, a) + 1), pos = x => L.diff(x, a) / span * 100;
  return html`<div class="scroll"><div class="gantt"><div class="gh"><span></span><div class="weeks">${[0, 1, 2, 3, 4, 5].map(i => html`<span>${L.fmtShort(L.addDays(a, Math.round(span * i / 6)))}</span>`)}</div></div>
    ${rows.map(r => html`<div class="gl"><span>${r.label}</span><div class="track"><i class="${r.cls}" title="${r.label}: ${L.fmtShort(r.start)} إلى ${L.fmtShort(r.end)}" style="inset-inline-start:${pos(r.start)}%;width:${(L.diff(r.end, r.start) + 1) / span * 100}%">${r.text}</i></div></div>`)}</div></div>
    ${now >= a && now <= b && html`<p class="small muted" style="margin-top:8px">مضى ${Math.round(pos(now))}% من المدة.</p>`}`;
}
function clients(d) {
  const chip = (key, k, v, n) => html`<button class="tab ${view[key] === k ? 'on' : ''}" aria-pressed="${String(view[key] === k)}" data-act="filter" data-key="${key}" data-v="${k}">${v} (${n})</button>`;
  const cur = d.clients.filter(c => c.kind === 'current');
  return html`<div class="tools"><label class="find">${icon('search')}<input id="cq" type="search" value="${view.q}" placeholder="ابحثي باسم العميل" aria-label="البحث باسم العميل" autocomplete="off"></label>
    <select id="csort" aria-label="ترتيب العملاء">${[['due', 'الأقرب موعدًا'], ['name', 'حسب الاسم'], ['added', 'حسب الإضافة']].map(([k, v]) => html`<option value="${k}"${view.sort === k && html` selected`}>${v}</option>`)}</select></div>
  <div class="tabs">${Object.entries({current: 'عملاء حاليون', lead: 'عملاء محتملون', partner: 'شركاء'}).map(([k, v]) => chip('client', k, v, d.clients.filter(c => c.kind === k).length))}
  ${view.client === 'current' && html`<span class="vr"></span>${chip('source', '', 'كل الأنواع', cur.length)}${Object.entries(SOURCE).map(([k, v]) => chip('source', k, v, cur.filter(c => c.source === k).length))}`}</div>
  ${cur.some(needsRenewal) && html`<p class="mb"><button class="btn alt" data-act="annual">حساب التجديد السنوي (${cur.filter(needsRenewal).length})</button> <span class="small muted">من تاريخ بداية كل عميل</span></p>`}
  <div id="clist">${clientList()}</div>`;
}
// البحث يشمل كل التصنيفات، والفلاتر تعمل حين تكون خانة البحث فارغة
export function clientList() {
  const all = store.all('client'), now = today(), q = view.q.trim();
  const due = c => [L.followDate(c), c.renewal].filter(Boolean).sort()[0] || '9999';
  let list = q ? L.search(all.map(c => ({text: c.name, c})), q).map(x => x.c) : all.filter(c => c.kind === view.client && (view.client !== 'current' || !view.source || c.source === view.source));
  if (!q && view.sort !== 'added') list = list.sort(view.sort === 'name' ? (a, b) => a.name.localeCompare(b.name, 'ar') : (a, b) => due(a).localeCompare(due(b)));
  if (!list.length) return q ? empty(`لا يوجد عميل باسم "${q}".`, add('client', 'إضافته كعميل', html` data-kind="current" data-name="${q}"`)) : empty('لا أحد هنا بعد. ابدئي من زر الإضافة في الأعلى.');
  const line = (ic, k, v, cls = '') => html`<div class="fact ${cls}">${icon(ic)}<span class="muted">${k}</span><span>${v}</span></div>`;
  return html`<div class="grid cards">${list.map(c => { const last = L.lastContact(c), f = L.followDate(c); return html`<a class="card ent" href="#/client/${c.id}"${tint(c)}>
    <div class="eh">${avatar(c)}<div class="grow"><h2>${c.name}</h2><span class="small">${[KIND[c.kind], SOURCE[c.source]].filter(Boolean).join('، ')}</span></div></div>
    <div class="eb">${line('ask', 'آخر تواصل', last ? L.rel(last, now) : 'لم يُسجّل')}${line('follow', 'المتابعة', f ? L.rel(f, now) : 'لا موعد', f && f <= now ? 'hot' : '')}${line('renewal', 'التجديد', c.renewal ? L.fmt(c.renewal) : 'غير مسجل', c.renewal && c.renewal <= L.addDays(now, L.RENEW_BEFORE) ? 'hot' : '')}
    <div class="chips">${c.status && tag(c.status)}${L.noPhone(c) && html`<span class="tag mute">رقم التواصل ناقص</span>`}</div></div></a>`; })}</div>`;
}
const team = (d, now) => d.people.length ? html`<div class="grid cards">${d.people.map(p => { const open = (p.challenges || []).filter(c => c.closed !== 'yes'), ask = open.map(c => c.ask).filter(Boolean).sort()[0], n = d.tasks.filter(t => t.link === `person:${p.id}` && !t.done && !t.repeat).length;
  return html`<a class="card ent" href="#/person/${p.id}"${tint(p)}><div class="eh">${avatar(p)}<div class="grow"><h2>${p.name}</h2><span class="small">${p.role || 'الدور غير محدد'}</span></div></div>
    <div class="eb"><div class="fact">${icon('flame')}<span class="muted">تحديات مفتوحة</span><span>${open.length}</span></div><div class="fact ${ask && ask <= now ? 'hot' : ''}">${icon('ask')}<span class="muted">السؤال القادم</span><span>${ask ? L.rel(ask, now) : 'لا موعد'}</span></div><div class="fact">${icon('check')}<span class="muted">مهام مرتبطة</span><span>${n}</span></div>
    ${p.status && html`<div class="chips">${tag(p.status)}</div>`}</div></a>`; })}</div>` : empty('أضيفي أول عضو في فريقك.', add('person', 'عضو جديد'));
function meeting(d, now) {
  const row = a => html`<div class="row ${a.done ? 'done' : ''}">${box(a.done, `نوقش: ${a.text}`, html` data-act="agenda" data-id="${a.id}"`)}<span class="grow t">${a.text}</span>${store.get(a.who) ? chip(store.get(a.who)) : html`<span class="tag mute">الجميع</span>`}${editEntity('agenda', a)}</div>`;
  const open = d.agenda.filter(a => !a.done || a.done === now), old = d.agenda.filter(a => a.done && a.done !== now).reverse().slice(0, 15);
  const ch = d.people.flatMap(p => (p.challenges || []).filter(c => c.closed !== 'yes').map(c => ({p, c})));
  return html`<div class="grid g2">
    ${card('مواضيع الاجتماع القادم', html`${open.length ? open.map(row) : empty('اكتبي ما تريدين مناقشته مع الفريق.')}<form class="add" data-form="agenda"><input name="v" placeholder="موضوع للنقاش" aria-label="موضوع للنقاش"><button class="btn">إضافة</button></form><p class="small muted" >ما لا يُناقش يبقى هنا للاجتماع التالي.</p>`)}
    ${card('تحديات الفريق المفتوحة', ch.length ? ch.map(({p, c}) => html`<div class="row">${avatar(p, 'sm')}<a class="grow" href="#/person/${p.id}"><div class="t">${c.text}</div><div class="sub"><span>${p.name}</span></div></a>${c.ask && when(c.ask, now)}</div>`) : empty('لا تحديات مفتوحة.'))}
    ${old.length > 0 && card('نوقش سابقًا', old.map(a => html`<div class="li"><span class="grow">${a.text}</span><span class="small muted">${L.fmtShort(a.done)}</span></div>`))}</div>`;
}
const projects = (d, now) => d.projects.length ? html`<div class="grid">${d.projects.map(p => card(p.title, html`${p.note && html`<p class="muted" style="margin-bottom:12px">${p.note}</p>`}
    ${gantt((p.stages || []).filter(s => s.end >= s.start).map(s => ({label: s.text, start: s.start, end: s.end, text: STAGE[s.state], cls: {done: 'g', next: 'f'}[s.state] || ''})), now, 'أضيفي مراحل المشروع وتواريخها ليظهر التايم لاين.')}
    ${(p.stages || []).map((s, i) => html`<div class="li"><span class="grow">${s.text} <span class="small muted">${L.fmtShort(s.start)} إلى ${L.fmtShort(s.end)}</span></span><span class="tag ${s.state === 'done' ? 'good' : s.end < now ? 'bad' : ''}">${s.state !== 'done' && s.end < now ? 'متأخرة' : STAGE[s.state]}</span>${editSub(p.id, 'stages', i, s.text)}</div>`)}
    ${linked(`project:${p.id}`, now)}`, html`${addSub(p.id, 'stages', 'مرحلة')}${add('task', 'مهمة', html` data-link="project:${p.id}"`)}${editEntity('project', p)}`))}</div>` : empty('ابدئي بحملة التسويق: أضيفي المشروع ثم مراحله.', add('project', 'مشروع جديد'));
const linked = (link, now) => store.all('task').filter(t => t.link === link && (t.repeat || !t.done || t.doneAt === now)).map(t => taskRow(t, now, now));

// رأس ملوّن بلون صاحب الصفحة، فيه أهم الحقائق والأزرار الأكثر استخدامًا
const hero = (x, sub, back, facts, btns) => html`<a class="crumb" href="${back[0]}">${icon('back')}${back[1]}</a>
  <header class="hero"${tint(x)}><div class="hh">${avatar(x, 'lg')}<div class="grow"><h1 tabindex="-1">${x.name}</h1><p>${sub}</p></div>${tag(x.status)}${pen(x.name, html` data-act="edit" data-type="${x.type}" data-id="${x.id}"`)}</div>
  <dl class="facts">${facts.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl><div class="acts">${btns}<button class="btn alt" data-act="paper" data-open="1">${icon('note')}اكتبي في الدفتر</button></div></header>`;

// ---------- صفحة العميل ----------
export function client(id) {
  const c = store.get(id), now = today();
  if (!c) return missing();
  const last = L.lastContact(c), log = (c.log || []).map((l, i) => ({...l, i})).sort((a, b) => b.date.localeCompare(a.date)), f = L.followDate(c), tasks = linked(`client:${id}`, now);
  const line = (k, v) => html`<div class="li"><span class="muted">${k}</span><span>${v || 'غير مسجل'}</span></div>`;
  return html`${hero(c, [KIND[c.kind], SOURCE[c.source]].filter(Boolean).join('، '), ['#/work/clients', 'العملاء والشركاء'], [['آخر تواصل', last ? L.rel(last, now) : 'لم يُسجّل'], ['المتابعة القادمة', f ? L.rel(f, now) : 'لا موعد'], ['التجديد', c.renewal ? L.fmtShort(c.renewal) + ' ' + c.renewal.slice(0, 4) : 'غير مسجل'], ['عدد الموظفين', c.employees ? Number(c.employees).toLocaleString('en') : 'غير مسجل']],
    html`<button class="btn" data-act="sub" data-id="${id}" data-list="log">${icon('follow')}سجّلي تواصلًا</button><button class="btn alt" data-act="edit" data-type="task" data-link="client:${id}">${icon('bell')}تذكير</button>`)}
  <div class="mb">${card('قبل الاجتماع', html`<div class="grid g3 b3"><div><b>آخر ما دار بيننا</b><p>${last ? html`${log.find(l => l.date === last && l.contact !== 'no').text} <span class="small muted">${L.fmtShort(last)}</span>` : 'لم يُسجّل بعد'}</p></div><div><b>وعدتُهم بـ</b><p>${c.promised || 'لا شيء مسجل'}</p></div><div><b>ينتظرون مني</b><p>${c.waiting || 'لا شيء مسجل'}</p></div></div>`, editPart(id, 'brief'), 'brief')}</div>
  <div class="grid side"><div class="grid">
    ${card('ما أعرفه عن العميل', (c.topics || []).length ? c.topics.map((t, k) => html`<div class="topic"><div class="ch" style="margin-bottom:4px"><b>${t.title}</b><div class="acts"><button class="mini" data-act="note" data-id="${id}" data-t="${k}">${icon('plus')}ملاحظة</button>${editSub(id, 'topics', k, t.title)}</div></div>
      ${t.notes.length ? t.notes.map((n, i) => html`<div class="li"><span class="grow">${n.text} <span class="small muted">${n.date && L.fmtShort(n.date)}</span></span>${pen(n.text, html` data-act="note" data-id="${id}" data-t="${k}" data-i="${i}"`)}</div>`) : empty('لا ملاحظات بعد.')}</div>`) : empty('أضيفي عنوانًا، ثم اجمعي تحته ملاحظاتك.'), addSub(id, 'topics', 'عنوان جديد'))}
    ${card('السجل التاريخي', log.length ? html`<div class="log"${tint(c)}>${log.map(l => html`<div class="li"><span class="grow"><span class="small muted">${L.fmt(l.date)}</span><br>${l.text}</span>${editSub(id, 'log', l.i, l.text)}</div>`)}</div>` : empty('سجلي أول اجتماع أو مكالمة، وسنذكّرك بعد شهر من آخر تواصل.'), addSub(id, 'log', 'حدث'))}
  </div><div class="grid">
    ${card('الحالة', html`${tag(c.status)}${c.why && html`<p style="margin-top:8px">${c.why}</p>`}`, editPart(id, 'status'))}
    ${card('التجديد والمتابعة', html`${line('التجديد القادم', c.renewal && `${L.fmt(c.renewal)} (${L.rel(c.renewal, now)})`)}${line('المتابعة القادمة', f && `${L.fmtShort(f)} (${L.rel(f, now)})`)}`, editPart(id, 'renew'))}
    ${card('التذكيرات والمهام', tasks.length ? tasks : empty('اجتماع أو فاتورة أو أي شيء له موعد.'), add('task', 'تذكير', html` data-link="client:${id}"`))}
    ${card('الأشخاص', (c.people || []).length ? c.people.map((p, i) => html`<div class="row"><div class="grow">${p.name}<br><span class="small muted">${[p.role, p.note].filter(Boolean).join('، ')}</span>${p.phone && html`<div class="small"><a class="tel" href="tel:${p.phone}">${icon('follow')}<span dir="ltr">${p.phone}</span></a></div>`}</div>${editSub(id, 'people', i, p.name)}</div>`) : empty('لا جهة تواصل مسجلة.'), addSub(id, 'people', 'شخص'))}
    ${card('البيانات الأساسية', html`${line('عدد الموظفين', c.employees && Number(c.employees).toLocaleString('en'))}${line('معنا منذ', L.fmt(c.since))}`, editEntity('client', c))}
  </div></div>`;
}

// ---------- صفحة عضو الفريق ----------
export function person(id) {
  const p = store.get(id), now = today();
  if (!p) return missing();
  const ch = (p.challenges || []).map((c, i) => ({...c, i})), open = ch.filter(c => c.closed !== 'yes'), closed = ch.filter(c => c.closed === 'yes'), tasks = linked(`person:${id}`, now);
  const nextAsk = open.map(c => c.ask).filter(Boolean).sort()[0];
  const upd = c => (c.updates || []).map(u => html`<br><span class="small muted">${L.fmtShort(u.date)}: ${u.text}</span>`);
  return html`${hero(p, p.role || 'الدور غير محدد', ['#/work/team', 'فريقي'], [['تحديات مفتوحة', open.length], ['السؤال القادم', nextAsk ? L.rel(nextAsk, now) : 'لا موعد'], ['مهام مرتبطة', tasks.length], ['مواضيع اللقاء', (p.meet || []).length]],
    html`<button class="btn" data-act="sub" data-id="${id}" data-list="challenges">${icon('plus')}تحدٍّ جديد</button><button class="btn alt" data-act="edit" data-type="task" data-link="person:${id}">${icon('bell')}تذكير</button>`)}
  <div class="grid side"><div class="grid">
    ${card('تحديات للمتابعة', open.length ? open.map(c => html`<div class="row"><div class="grow">${c.text}<br><span class="small ${c.ask && c.ask <= now ? '' : 'muted'}">${c.ask ? `أذكّرك بالسؤال: ${L.fmtShort(c.ask)} (${L.rel(c.ask, now)})` : 'لا تذكير قادم'}</span>${upd(c)}</div><div class="acts"><button class="btn alt" data-act="asked" data-id="${id}" data-i="${c.i}">سألت عنه</button>${editSub(id, 'challenges', c.i, c.text)}</div></div>`) : empty('عند ذكر أي تحدٍّ سجّليه هنا، واختاري متى أذكّرك بالسؤال عنه.'), addSub(id, 'challenges', 'تحدٍّ'))}
    ${card('مواضيع لقائنا القادم', textList(p, 'meet', 'لا مواضيع بعد.'), addSub(id, 'meet'))}
    ${card('المهام', tasks.length ? tasks : empty('لا مهام مرتبطة.'), add('task', 'مهمة', html` data-link="person:${id}"`))}
    ${card('خطة التطوير', textList(p, 'grow', 'ما المهارة التي نعمل عليها معًا؟'), addSub(id, 'grow'))}
    ${closed.length > 0 && card('تحديات انتهت', closed.map(c => html`<div class="li"><span class="grow">${c.text}${upd(c)}</span>${editSub(id, 'challenges', c.i, c.text)}</div>`))}
  </div><div class="grid">
    ${card('الحالة', html`${tag(p.status)}${p.why && html`<p style="margin-top:8px">${p.why}</p>`}`, editPart(id, 'status'))}
    ${card('انطباعي', p.view ? html`<p>${p.view}</p>` : empty('كيف ترين العمل معًا؟'), editPart(id, 'view'))}
    ${card('نقاط القوة', textList(p, 'plus', 'لم تُسجّل بعد.'), addSub(id, 'plus'))}
    ${card('السجل', (p.log || []).length ? p.log.map((l, i) => html`<div class="li"><span class="grow"><span class="small muted">${L.fmtShort(l.date)}</span> ${l.text}</span>${editSub(id, 'log', i, l.text)}</div>`) : empty('لقاءات ومواقف وإجازات.'), addSub(id, 'log'))}
  </div></div>`;
}
const missing = () => html`${head('غير موجود', 'ربما حُذف هذا السجل.')}<a class="btn" href="#/dash">لوحة التحكم</a>`;

// ---------- الإعدادات ----------
export function setup() {
  const s = store.settings();
  return html`${head('الإعدادات', 'الاسم والنسخ الاحتياطي')}<div class="grid g2">
    ${card('اسم المنصة', html`<p><b>${s.name}</b><br><span class="muted">${s.tagline || 'لا عبارة بعد'}</span></p>`, html`${pen('اسم المنصة', html` data-act="brand"`)}`)}
    ${card('بياناتي', html`<p class="muted">${cloud.enabled() ? 'البيانات محفوظة في حسابك وتظهر على كل أجهزتك.' : 'البيانات محفوظة في هذا المتصفح فقط إلى أن نربط قاعدة البيانات.'} نزّلي نسخة احتياطية بانتظام.</p><div class="acts" style="margin-top:12px"><button class="btn" data-act="export">تنزيل نسخة</button><label class="btn alt" style="cursor:pointer">استيراد ملف<input type="file" id="import" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px;padding:0"></label></div>`)}
    ${cloud.enabled() && card('الحساب والمزامنة', html`<p>${cloud.session()?.email}</p><p class="small muted">${cloud.statusText()}</p><div class="acts" style="margin-top:12px"><button class="btn alt" data-act="syncNow">مزامنة الآن</button><button class="btn alt" data-act="signOut">تسجيل الخروج</button></div>`)}</div>`;
}
