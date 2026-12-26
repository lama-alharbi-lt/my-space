import * as store from './store.js';
import * as pages from './pages.js';
import * as forms from './forms.js';
import * as paper from './paper.js';
import {html, setHtml, $, today, toast, openForm, onFormDone, icon} from './ui.js';
import {ensureColors} from './identity.js';
import {addDays} from './logic.js';
import * as cloud from './cloud.js';

const route = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
const NAV = [['dash', 'لوحة التحكم', 'home'], ['day', 'يومي', 'day'], ['work', 'العمل', 'work'], ['setup', 'الإعدادات', 'setup']];

function render() {
  if (cloud.enabled() && !cloud.session()) return login();
  $('app').classList.remove('locked');
  ensureColors();
  const [page, arg] = route(), act = document.activeElement?.dataset || {};
  const at = act.act && [...Object.entries(act)].map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
  const s = store.settings();
  document.title = s.name;
  const on = {client: 'work', person: 'work'}[page] || (NAV.some(n => n[0] === page) ? page : 'dash');
  setHtml($('nav'), html`<div class="brand">${s.name}${s.tagline && html`<small>${s.tagline}</small>`}</div>${NAV.map(([k, v, ic]) => html`${k === 'work' && html`<button class="nav only-m" data-act="paper">${icon('note')}<span>الدفتر</span></button>`}<a class="nav ${k === on ? 'on' : ''}" href="#/${k}"${k === on && html` aria-current="page"`}>${icon(ic)}<span>${v}</span></a>`)}
    <div class="later"><b>قريبًا</b><br>النمو المهني والتعليم<br>ماليتي<br>جودة الحياة<br>أهدافي</div>`);
  const date = /^\d{4}-\d\d-\d\d$/.test(arg || '') ? arg : undefined;
  setHtml($('main'), page === 'day' ? pages.day(date) : page === 'work' ? pages.work(arg) : page === 'client' ? pages.client(arg) : page === 'person' ? pages.person(arg) : page === 'setup' ? pages.setup() : pages.dash());
  for (const t of document.querySelectorAll('main .tabs')) t.querySelector('.on')?.scrollIntoView({block: 'nearest', inline: 'center'});
  paper.renderPaper();
  if (at) document.querySelector(at)?.focus({preventScroll: true});
}

function login() {
  $('app').classList.add('locked'); $('app').classList.remove('open');
  setHtml($('nav'), html``); setHtml($('paper'), html``);
  document.title = 'تسجيل الدخول';
  setHtml($('main'), html`<form class="card login" id="login"><span class="mark">${icon('check')}</span><h1>تسجيل الدخول</h1><p class="muted">هذه مساحة خاصة.</p>
    <label class="f">البريد الإلكتروني<input name="email" type="email" autocomplete="username" required dir="ltr"></label>
    <label class="f">كلمة المرور<input name="password" type="password" autocomplete="current-password" required dir="ltr"></label><button type="button" class="mini" id="peek" data-act="peek" aria-label="إظهار كلمة المرور أو إخفاؤها">إظهار</button>
    <p id="err" class="small" role="alert"></p><button class="btn">دخول</button></form>`);
}
async function onLogin(f) {
  const btn = f.querySelector('.btn'), err = $('err');
  btn.disabled = true; err.textContent = '';
  try { await cloud.signIn(f.elements.email.value.trim(), f.elements.password.value); go(); await cloud.sync(); }
  catch (e) { btn.disabled = false; err.textContent = e.status === 400 ? 'البريد أو كلمة المرور غير صحيحة.' : e.status === 429 ? 'محاولات كثيرة. انتظري قليلًا ثم حاولي مرة أخرى.' : 'تعذر الاتصال. تأكدي من الإنترنت وحاولي مرة أخرى.'; }
}

const actions = {
  syncNow() { cloud.sync().then(() => { render(); toast(cloud.statusText()); }); return false; },
  signOut() {
    cloud.signOut().then(ok => { if (ok) { location.hash = ''; render(); } else toast('لم تُرفع كل التعديلات بعد. اتصلي بالإنترنت ثم سجّلي الخروج'); });
    return false;
  },
  ...forms.actions, ...paper.actions,
  task({id, date}) {
    const t = store.get(id);
    if (t.repeat) { const s = new Set(t.doneDates || []); s.has(date) ? s.delete(date) : s.add(date); store.put({...t, doneDates: [...s]}); }
    else store.put({...t, done: !t.done, doneAt: t.done ? '' : today()});
  },
  habit({id, date}) {
    if (date > today()) { toast('لا يمكن تسجيل يوم لم يأتِ بعد'); return false; }
    const h = store.get(id), log = {...h.log};
    if (log[date]) delete log[date]; else log[date] = true;
    store.put({...h, log});
  },
  step({id, i}) { const g = structuredClone(store.get(id)); g.steps[i].done = g.steps[i].done === 'yes' ? 'no' : 'yes'; store.put(g); },
  agenda({id}) { const a = store.get(id); store.put({...a, done: a.done ? '' : today()}); },
  tomorrow() {
    const now = today(), list = store.all('task').filter(t => !t.repeat && !t.done && t.date === now);
    for (const t of list) store.put({...t, date: addDays(now, 1)});
    toast('نُقلت المهام المتبقية إلى الغد');
  },
  filter({key, v}) { pages.view[key] = v; pages.view.q = ''; },
  skip() { $('main').focus(); return false; },
  jump({to}) { $(to)?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); return false; },
  peek({}) { const p = document.querySelector('#login [name=password]'), show = p.type === 'password'; p.type = show ? 'text' : 'password'; $('peek').textContent = show ? 'إخفاء' : 'إظهار'; return false; },
  brand() {
    openForm({title: 'اسم المنصة', fields: [{name: 'name', label: 'الاسم', required: true}, {name: 'tagline', label: 'العبارة تحت الاسم'}], values: store.settings(), onSave: v => store.put({...store.settings(), ...v, id: 'settings', type: 'settings'})});
    return false;
  },
  export() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([store.exportAll()], {type: 'application/json'}));
    a.download = `backup-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return false;
  }
};
const quickAdd = {task: (v, d) => ({type: 'task', title: v, date: d.date, time: '', link: '', repeat: ''}), quick: v => ({type: 'quick', text: v}), agenda: v => ({type: 'agenda', text: v, who: ''})};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (['skip', 'jump'].includes(b?.dataset.act)) e.preventDefault();
  if (b && actions[b.dataset.act]({...b.dataset}) !== false) render();
});
document.addEventListener('submit', e => {
  if (e.target.id === 'login') { e.preventDefault(); onLogin(e.target); return; }
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const v = f.elements.v.value.trim(), {form, date} = f.dataset;
  if (!v) return;
  store.put(quickAdd[form](v, {date})); render();
  document.querySelector(`[data-form="${form}"]${date ? `[data-date="${date}"]` : ''} input`)?.focus();
});
document.addEventListener('keydown', paper.onKey);
document.addEventListener('input', e => {
  if (e.target.id === 'cq') { pages.view.q = e.target.value; setHtml($('clist'), pages.clientList()); } else paper.onInput(e.target);
});
document.addEventListener('change', async e => {
  if (e.target.id === 'csort') { pages.view.sort = e.target.value; setHtml($('clist'), pages.clientList()); return; }
  if (e.target.id !== 'import') return paper.onChange(e.target);
  try { const n = store.importAll(await e.target.files[0].text()); render(); toast(n ? `استُورد ${n} سجلًا` : 'كل ما في الملف موجود لديك'); }
  catch { toast('الملف غير صالح. اختاري نسخة نُزّلت من المنصة'); }
});
// الرجوع من صفحة عميل أو عضو يعيدك إلى المكان نفسه في القائمة
let here = location.hash;
const seen = {};
history.scrollRestoration = 'manual';
function go() {
  if (here !== location.hash) seen[here] = scrollY;
  const back = /^#\/(client|person)\//.test(here) && /^#\/work/.test(location.hash) ? seen[location.hash] || 0 : 0, moved = here !== location.hash;
  here = location.hash;
  const [page, id] = route();
  paper.suggestTopic(page === 'client' || page === 'person' ? `${page}:${id}` : page === 'work' && id === 'meeting' ? 'meeting' : '');
  render(); scrollTo(0, back);
  if (moved) document.querySelector('main h1')?.focus({preventScroll: true});
}
addEventListener('hashchange', go);
// تبويب آخر عدّل البيانات، أو بدأ يوم جديد والصفحة مفتوحة
addEventListener('storage', e => { if (e.key === store.KEY) location.reload(); });
let shown = today();
addEventListener('focus', () => { if (shown !== today()) { shown = today(); render(); } });
onFormDone(render);
go();
// لا نعيد الرسم أثناء الكتابة حتى لا يضيع النص
const typing = () => $('dlg').open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
cloud.start(({changed, signedOut}) => { if (signedOut || (changed && !typing())) render(); });
