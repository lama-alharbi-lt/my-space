// أدوات الواجهة: قوالب آمنة (كل نص يُهرَّب تلقائيًا)، نافذة نموذج واحدة لكل الإضافات والتعديلات.
import {addDays, iso} from './logic.js';

class Raw { constructor(s) { this.s = s; } }
const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const val = v => v == null || v === false || v === true ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : String(v).replace(/[&<>"']/g, c => ESC[c]);
export const html = (st, ...v) => new Raw(st.reduce((a, s, i) => a + val(v[i - 1]) + s));
// أيقونات خطية بمقاس واحد. الأيقونة زخرفية دائمًا، والاسم على الزر نفسه
const ICON = {
  home: 'M3 11l9-8 9 8M5 9.5V20h14V9.5', day: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4', work: 'M3 7h18v13H3zM9 7V4h6v3M3 12h18',
  setup: 'M4 7h9M19 7h1M4 17h1M11 17h9M13 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0', note: 'M6 3h13v18H6zM10 3v18M13 8h3M13 12h3M4 7h4M4 12h4M4 17h4',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5', search: 'M4 11a7 7 0 1 0 14 0 7 7 0 1 0-14 0M20 20l-4-4',
  follow: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z', renewal: 'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5',
  ask: 'M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.6A8 8 0 1 1 21 12z', clock: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l3 2', warn: 'M12 4l9 16H3zM12 10v4M12 17v.01', goal: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  stage: 'M6 21V4h12l-3 4 3 4H6', flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1-3 0-6 2-9.500z', team: 'M5 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M2 20c0-4 3-6 7-6s7 2 7 6M16 4.500a4 4 0 0 1 0 7M18 14.500c2.500.8 4 2.700 4 5.500',
  bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
  back: 'M9 5l7 7-7 7', fwd: 'M15 5l-7 7 7 7', none: 'M5 12h14'
};
export const icon = n => html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
export const $ = id => document.getElementById(id);
export const setHtml = (el, raw) => { el.innerHTML = raw.s; };
export const today = () => iso(new Date());

let timer;
export function toast(msg) {
  $('toast').textContent = msg; $('toast').classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => $('toast').classList.remove('on'), 2600);
}

const field = (f, v) => {
  if (f.type === 'color') return html`<fieldset class="f"><legend>${f.label}</legend><div class="sws">${f.options.map(o => html`<label class="sw" style="--c:${o.hex};--on:${o.on}" title="${o.name}${o.used && '، مستخدم'}"><input type="radio" name="${f.name}" value="${o.v}" aria-label="${o.name}${o.used ? '، مستخدم' : ''}"${o.v === String(v) && html` checked`}><span>${icon('check')}</span>${o.used && html`<i></i>`}</label>`)}</div><p class="small muted">النقطة تعني أن اللون مستخدم لاسم آخر.</p></fieldset>`;
  const req = f.required && html` required`;
  const attrs = html` name="${f.name}" data-f="${f.name}"${req}`;
  const input = f.type === 'select'
    ? html`<select${attrs}>${f.options.map(o => o.group
        ? html`<optgroup label="${o.group}">${o.options.map(([k, l]) => html`<option value="${k}"${k === (v ?? '') && html` selected`}>${l}</option>`)}</optgroup>`
        : html`<option value="${o[0]}"${o[0] === (v ?? '') && html` selected`}>${o[1]}</option>`)}</select>`
    : f.type === 'area' ? html`<textarea${attrs}>${v}</textarea>`
    : html`<input type="${f.type || 'text'}"${attrs} value="${v}"${f.type === 'number' && html` step="any" min="0"`}>`;
  const quick = f.quick && html`<div class="qd">${[['غدًا', 1], ['بعد 3 أيام', 3], ['بعد أسبوع', 7]].map(([l, n]) => html`<button type="button" class="mini" data-qd="${f.name}" data-v="${addDays(today(), n)}">${l}</button>`)}</div>`;
  return html`<label class="f"><span>${f.label}${f.required && html` <b class="req" aria-hidden="true">*</b>`}</span>${input}<span class="err" id="e-${f.name}"></span></label>${quick}`;
};

// يفتح نموذجًا، ويستدعي onSave بالقيم، ثم يعيد رسم الصفحة
let after = () => {};
export const onFormDone = fn => { after = fn; };
export function openForm({title, fields, values = {}, onSave, onDelete, note}) {
  const d = $('dlg');
  setHtml(d, html`<form method="dialog" novalidate><div class="dh"><h2>${title}</h2><button type="button" class="ib" data-close aria-label="إغلاق">${icon('x')}</button></div>${note && html`<p class="small muted" style="margin-bottom:12px">${note}</p>`}
    ${fields.map(f => field(f, values[f.name] ?? f.value))}
    <div class="foot"><button class="btn">حفظ</button><button type="button" class="btn alt" data-close>إلغاء</button><span class="sp"></span>
    ${onDelete && html`<button type="button" class="del" data-del>حذف</button>`}</div></form>`);
  const form = d.querySelector('form');
  // إغلاق نموذج فيه تعديلات يحتاج ضغطة ثانية حتى لا يضيع ما كُتب
  const snap = () => JSON.stringify([...new FormData(form)]), first = snap();
  let asked = false;
  const leave = () => { if (asked || snap() === first) return true; asked = true; toast('لم تُحفظ تعديلاتك. أغلقي مرة أخرى للخروج دون حفظ'); return false; };
  d.oncancel = e => { if (!leave()) e.preventDefault(); };
  form.oninput = e => { asked = false; if (e.target.value?.trim()) fault(e.target, ''); };
  const fault = (el, msg) => { const box = $('e-' + el.name); if (!box) return; box.textContent = msg; if (msg) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', box.id); } else el.removeAttribute('aria-invalid'); };
  form.onsubmit = e => {
    e.preventDefault();
    const out = {};
    for (const f of fields) out[f.name] = form.elements[f.name].value.trim();
    const miss = fields.filter(f => f.required && !out[f.name]);
    for (const f of miss) fault(form.elements[f.name], 'هذه الخانة مطلوبة');
    if (miss.length) { form.elements[miss[0].name].focus(); return; }
    d.close(); onSave(out); after();
  };
  d.onclick = e => {
    const q = e.target.closest('[data-qd]');
    if (q) form.elements[q.dataset.qd].value = q.dataset.v;
    if (e.target.closest('[data-close]') && leave()) d.close();
    const del = e.target.closest('[data-del]');
    if (del) { if (del.dataset.sure) { d.close(); onDelete(); after(); } else { del.dataset.sure = 1; del.textContent = 'اضغطي مرة أخرى لتأكيد الحذف'; } }
  };
  d.showModal();
  form.querySelector('[data-f]')?.focus();
}
