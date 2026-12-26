// ورقة الدفتر: كتابة حرة بجانب كل صفحة، ثم اقتراح توزيع لا يُحفظ إلا بعد الاعتماد.
import * as store from './store.js';
import {html, setHtml, $, today, toast, icon} from './ui.js';
import {avatar, tint, owner} from './identity.js';
import {linkOptions, TOPICS} from './forms.js';
import {sortNotes, fmt, search} from './logic.js';
import * as cloud from './cloud.js';

const DRAFT = 'my-space-draft';
let st = {open: false, topic: '', text: '', sug: null, contact: true};
try { st = {...st, ...JSON.parse(localStorage.getItem(DRAFT))}; } catch { /* مسودة تالفة: نبدأ بورقة فارغة */ }
const keep = () => localStorage.setItem(DRAFT, JSON.stringify(st));
let busy = false;
const WHY = {no_key: 'لم يُضف مفتاح الذكاء الاصطناعي بعد', bad_key: 'مفتاح الذكاء الاصطناعي غير صحيح', no_credit: 'انتهى رصيد الذكاء الاصطناعي', too_long: 'الورقة أطول من حد الذكاء الاصطناعي', busy: 'خدمة الذكاء الاصطناعي مشغولة الآن'};
const target = () => { const [k, id] = st.topic.split(':'); return {k, x: id && store.get(id)}; };

const KINDS = [['task', 'مهمة'], ['info', 'معلومة'], ['challenge', 'تحدٍّ'], ['skip', 'تجاهل']];
function headings(x) { return [...new Set([...(x.topics || []).map(t => t.title), ...TOPICS, 'تحديات ذكرها', 'معلومات عامة'])]; }
const pick = (i, f, list, v) => html`<select data-sug="${i}" data-f="${f}" aria-label="${f === 'kind' ? 'النوع' : 'العنوان'}">${list.map(([k, l]) => html`<option value="${k}"${k === v && html` selected`}>${l}</option>`)}</select>`;

const allTopics = () => [['', 'ملاحظات عامة'], ['meeting', 'الاجتماع اليومي'], ...linkOptions().slice(1)];
const flat = () => allTopics().flatMap(o => o.group ? o.options.map(([v, text]) => ({v, text, group: o.group})) : [{v: o[0], text: o[1], group: ''}]);
let found = [];
function showMatches(q) {
  found = search(flat(), q).slice(0, 7);
  setHtml($('matches'), html`${q.trim() && (found.length ? found.map(x => html`<button type="button" class="match" data-act="topic" data-v="${x.v}">${owner(x.v) && avatar(owner(x.v), 'sm')}<span>${x.text}<br><span class="small muted">${x.group}</span></span></button>`) : html`<p class="empty small">لا يوجد اسم مطابق</p>`)}`);
}

export function renderPaper() {
  const {k, x} = target(), isClient = k === 'client' && x, isPerson = k === 'person' && x;
  const topics = allTopics();
  const old = store.all('sheet').filter(s => s.topic === st.topic).reverse().slice(0, 10);
  $('app').classList.toggle('open', st.open);
  setHtml($('paper'), html`<div class="ch"><h2>ورقة الدفتر</h2><button class="ib" data-act="paper" aria-label="إغلاق ورقة الدفتر">${icon('x')}</button></div>
  <input id="find" type="search" autocomplete="off" placeholder="اكتبي اسم العميل أو الموظف" aria-label="البحث عن موضوع الورقة بالاسم"><div id="matches"></div>
  <select id="topic" aria-label="أو اختاري موضوع الورقة من القائمة">${topics.map(o => o.group ? html`<optgroup label="${o.group}">${o.options.map(([v, l]) => html`<option value="${v}"${v === st.topic && html` selected`}>${l}</option>`)}</optgroup>` : html`<option value="${o[0]}"${o[0] === st.topic && html` selected`}>${o[1]}</option>`)}</select>
  ${x && (isClient || isPerson) && html`<div class="ptopic"${tint(x)}>${avatar(x, 'sm')}<b>${x.name}</b></div>`}
  <textarea id="draft" placeholder="اكتبي بحرية، كل فكرة في سطر" aria-label="نص الورقة"${busy && html` readonly`}>${st.text}</textarea>
  <div class="acts" style="margin-top:12px"><button class="btn" data-act="sort"${busy && html` disabled`}>${busy ? 'جارٍ الترتيب...' : 'رتّبي'}</button></div><p id="sortmsg" class="small muted" role="status">${st.sug && st.by}</p>
  ${st.sug && html`<h2 id="review" tabindex="-1" style="margin-top:18px">راجعي ثم احفظي</h2>${st.sug.map((s, i) => html`<div class="sug"><textarea rows="2" data-sug="${i}" data-f="text" aria-label="نص الاقتراح">${s.text}</textarea><div class="acts">${pick(i, 'kind', KINDS, s.kind)}
      ${isClient && ['info', 'challenge'].includes(s.kind) && pick(i, 'heading', headings(x).map(t => [t, t]), s.heading || (s.kind === 'challenge' ? 'تحديات ذكرها' : 'معلومات عامة'))}
      ${(s.kind === 'task' || (s.kind === 'challenge' && isPerson)) && html`<input type="date" data-sug="${i}" data-f="date" value="${s.date}" aria-label="${s.kind === 'task' ? 'موعد المهمة' : 'متى أذكّرك بالسؤال'}">`}</div></div>`)}
    ${isClient && html`<label class="ckl"><input type="checkbox" id="contact"${st.contact && html` checked`}> كان هذا تواصلًا مع العميل</label>`}
    <button class="btn" style="margin-top:12px" data-act="approve">اعتماد وحفظ</button>`}
  <p class="small muted" style="margin-top:14px">${cloud.enabled() ? 'عند الضغط على "رتّبي" يُرسل نص الورقة إلى Claude ليقترح توزيعها. لا يُحفظ شيء قبل اعتمادك.' : 'يعتمد الترتيب على كلمات مثل "لازم" و"الخميس".'}</p>
  ${old.length > 0 && html`<h2 style="margin-top:18px">أوراق سابقة</h2>${old.map(s => html`<div class="sheet"><span class="small muted">${fmt(s.date)}</span><br>${s.text}</div>`)}`}`);
}

// عند فتح صفحة عميل أو عضو تنتقل الورقة الفارغة إلى موضوعه
export function suggestTopic(topic) { if (!st.text.trim() && !st.sug) { st.topic = topic; keep(); } }

// الذكاء الاصطناعي يقترح، وإن تعذر رتبنا بالكلمات حتى لا يتوقف العمل
async function arrange() {
  const {text, topic} = st, {k, x} = target(), now = today();
  let sug, by = '';
  if (cloud.enabled()) {
    busy = true; st.sug = null; renderPaper();
    try { sug = (await cloud.ask('sort-notes', {text, today: now, topic: ['client', 'person', 'meeting'].includes(k) ? k : 'general', headings: k === 'client' && x ? headings(x) : []})).items; }
    catch (e) { console.warn('sort', e.status || e.name, e.code || ''); by = `${WHY[e.code] || (navigator.onLine ? 'تعذر الوصول إلى الذكاء الاصطناعي' : 'لا يوجد اتصال بالإنترنت')}، فرتبتُها حسب الكلمات.`; }
    busy = false;
    if (!cloud.session()) return; // انتهت الجلسة: المسودة محفوظة وتظهر بعد الدخول
    if (st.text !== text || st.topic !== topic) { renderPaper(); toast('تغيّرت الورقة أثناء الترتيب. اضغطي "رتّبي" مرة أخرى'); return; }
  }
  st.sug = sug || sortNotes(text, now); st.by = by; keep(); renderPaper();
  $('review').focus({preventScroll: true}); $('review').scrollIntoView({block: 'start'});
}

function choose(v) { st.topic = v; keep(); renderPaper(); $('draft').focus(); }
// في خانة البحث: Enter يختار أول نتيجة، وEscape يغلق النتائج
export function onKey(e) {
  if (e.key === 'Escape' && e.target.id !== 'find' && e.target.closest('#paper')) { actions.paper({}); return; }
  if (e.target.id !== 'find') return;
  if (e.key === 'Enter' && found.length && e.target.value.trim()) { e.preventDefault(); choose(found[0].v); }
  if (e.key === 'Escape') { e.target.value = ''; showMatches(''); }
}

export const actions = {
  topic({v}) { choose(v); return false; },
  paper({open}) { st.open = open ? true : !st.open; keep(); renderPaper(); if (st.open) $('draft').focus(); return false; },
  sort() {
    if (!st.text.trim()) { toast('اكتبي سطرًا واحدًا على الأقل'); $('draft').focus(); return false; }
    if (!busy) arrange();
    return false;
  },
  approve() {
    const {k, x} = target(), now = today(), list = st.sug.filter(s => s.kind !== 'skip' && s.text.trim()), item = x && structuredClone(x);
    for (const s of list) {
      const text = s.text.trim();
      if (s.kind === 'task') store.put({type: 'task', title: text, date: s.date, time: '', link: x ? st.topic : '', repeat: ''});
      else if (k === 'client' && x) {
        const title = s.heading || (s.kind === 'challenge' ? 'تحديات ذكرها' : 'معلومات عامة');
        item.topics ??= [];
        let t = item.topics.find(t => t.title === title);
        if (!t) item.topics.push(t = {title, notes: []});
        t.notes.push({text, date: now});
      } else if (k === 'person' && x) {
        if (s.kind === 'challenge') (item.challenges ??= []).push({text, ask: s.date, since: now, closed: 'no'});
        else (item.log ??= []).push({text, date: now, contact: 'yes'});
      } else if (k === 'meeting') store.put({type: 'agenda', text, who: ''});
      else store.put({type: 'quick', text});
    }
    if (k === 'client' && x) (item.log ??= []).push({date: now, contact: st.contact ? 'yes' : 'no', text: st.text.trim()});
    if (item) store.put(item);
    store.put({type: 'sheet', topic: st.topic, date: now, text: st.text.trim()}); // النص الأصلي يبقى دائمًا
    st.text = ''; st.sug = null; st.contact = true; keep();
    toast(list.length ? 'حُفظت الورقة ووُزعت ملاحظاتها' : 'حُفظت الورقة');
  }
};
export function onInput(el) {
  if (el.id === 'find') return showMatches(el.value);
  if (el.id === 'draft') st.text = el.value;
  else if (el.dataset.sug !== undefined && el.dataset.f === 'text') st.sug[el.dataset.sug].text = el.value;
  else return;
  keep();
}
export function onChange(el) {
  if (el.id === 'topic') st.topic = el.value;
  else if (el.id === 'contact') st.contact = el.checked;
  else if (el.dataset.sug !== undefined && el.dataset.f !== 'text') st.sug[el.dataset.sug][el.dataset.f] = el.value;
  else return;
  keep(); renderPaper();
}
