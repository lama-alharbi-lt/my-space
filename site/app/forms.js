// تعريف حقول كل قسم. أي قسم جديد يحتاج سطرًا هنا ليحصل على إضافة وتعديل وحذف.
import * as store from './store.js';
import {openForm, today, toast} from './ui.js';
import {nextAnnual, fmt} from './logic.js';
import {colorOptions, nextColor} from './identity.js';

export const STATUS = {good: 'مستقر', warn: 'يحتاج انتباهًا', bad: 'في خطر'};
export const KIND = {current: 'عميل حالي', lead: 'عميل محتمل', partner: 'شريك'};
export const SOURCE = {external: 'عميل خارجي', mawarid: 'عميل الموارد'};
export const PERIOD = {year: 'سنوي', quarter: 'ربع سنوي', month: 'شهري'};
export const REPEAT = {'': 'لا يتكرر', daily: 'كل يوم', workdays: 'أيام العمل (الأحد إلى الخميس)', weekly: 'كل أسبوع', monthly: 'كل شهر'};
export const STAGE = {next: 'قادمة', now: 'قيد التنفيذ', done: 'منتهية'};
export const TOPICS = ['رأيه عن المنتج', 'شخصية العميل', 'ملاحظات من مديري'];
const opts = (o, none) => [...(none ? [['', none]] : []), ...Object.entries(o)];
const yesNo = [['yes', 'نعم'], ['no', 'لا']];

export function linkOptions() {
  const d = store.data(), g = (group, list, k, n) => list.length ? [{group, options: list.map(x => [`${k}:${x.id}`, x[n]])}] : [];
  return [['', 'عام'], ...g('العملاء والشركاء', d.clients, 'client', 'name'), ...g('الفريق', d.people, 'person', 'name'), ...g('المشاريع', d.projects, 'project', 'title')];
}
export function linkInfo(link) {
  if (!link) return null;
  const [k, id] = link.split(':'), x = store.get(id);
  return x && {x, text: x.name || x.title, href: k === 'project' ? '#/work/projects' : `#/${k}/${id}`};
}
const peopleOptions = () => [['', 'الجميع'], ...store.all('person').map(p => [p.id, p.name])];

const status = [{name: 'status', label: 'الحالة', type: 'select', options: opts(STATUS, 'غير محددة')}, {name: 'why', label: 'السبب', type: 'area'}];
const brief = [{name: 'promised', label: 'وعدتُهم بـ', type: 'area'}, {name: 'waiting', label: 'ينتظرون مني', type: 'area'}];
const renew = [{name: 'renewal', label: 'تاريخ التجديد القادم', type: 'date'}, {name: 'next', label: 'المتابعة القادمة (اتركيها فارغة للتنبيه بعد شهر من آخر تواصل)', type: 'date', quick: true}];
const info = [{name: 'name', label: 'الاسم', required: true}, {name: 'kind', label: 'التصنيف', type: 'select', options: opts(KIND), value: 'current'},
  {name: 'source', label: 'نوع العميل', type: 'select', options: opts(SOURCE, 'غير محدد')}, {name: 'employees', label: 'عدد الموظفين', type: 'number'}, {name: 'since', label: 'معنا منذ', type: 'date'}];

const color = (type, id) => ({name: 'color', label: 'اللون المميز', type: 'color', options: colorOptions(type, id), value: nextColor(type)});
// الأقسام الرئيسية
export const ENTITY = {
  task: {title: 'مهمة أو تذكير', fields: () => [{name: 'title', label: 'المهمة', required: true}, {name: 'date', label: 'التاريخ (اتركيه فارغًا إن لم يكن لها موعد)', type: 'date', quick: true}, {name: 'time', label: 'الوقت', type: 'time'},
    {name: 'link', label: 'مرتبطة بـ', type: 'select', options: linkOptions()}, {name: 'repeat', label: 'التكرار', type: 'select', options: opts(REPEAT)}]},
  habit: {title: 'عادة', fields: () => [{name: 'title', label: 'العادة', required: true}, {name: 'track', label: 'المسار', type: 'select', options: ['النمو المهني', 'العمل', 'جودة الحياة'].map(x => [x, x]), value: 'النمو المهني'}]},
  quick: {title: 'ملاحظة سريعة', fields: () => [{name: 'text', label: 'الملاحظة', type: 'area', required: true}]},
  client: {title: 'عميل أو شريك', fields: id => [info[0], color('client', id), ...info.slice(1), ...renew, ...status], go: 'client'},
  person: {title: 'عضو في الفريق', fields: id => [{name: 'name', label: 'الاسم', required: true}, color('person', id), {name: 'role', label: 'الدور'}, ...status, {name: 'view', label: 'انطباعي', type: 'area'}], go: 'person'},
  agenda: {title: 'موضوع للاجتماع', fields: () => [{name: 'text', label: 'الموضوع', type: 'area', required: true}, {name: 'who', label: 'يخص', type: 'select', options: peopleOptions()}]},
  goal: {title: 'هدف', fields: () => [{name: 'title', label: 'الهدف', required: true}, {name: 'period', label: 'المدة', type: 'select', options: opts(PERIOD), value: 'year'},
    {name: 'kind', label: 'طريقة القياس', type: 'select', options: [['number', 'رقم أصل إليه'], ['steps', 'خطوات أنجزها']], value: 'number'},
    {name: 'target', label: 'الرقم المستهدف', type: 'number'}, {name: 'current', label: 'وصلت الآن إلى', type: 'number'}, {name: 'unit', label: 'الوحدة (ريال، عميل...)'},
    {name: 'start', label: 'البداية', type: 'date'}, {name: 'due', label: 'النهاية', type: 'date'}]},
  project: {title: 'مشروع', fields: () => [{name: 'title', label: 'المشروع', required: true}, {name: 'note', label: 'الهدف منه', type: 'area'}]}
};
// تعديل جزء واحد من صفحة
const PART = {
  status: ['الحالة', status], brief: ['قبل الاجتماع', brief], renew: ['التجديد والمتابعة', renew], info: ['البيانات الأساسية', info],
  view: ['انطباعي', [{name: 'view', label: 'انطباعي', type: 'area'}]], progress: ['تحديث التقدم', [{name: 'current', label: 'وصلت الآن إلى', type: 'number'}]]
};
// القوائم داخل كل صفحة
const text = label => [{name: 'text', label, type: 'area', required: true}];
const SUB = {
  people: ['جهة اتصال', () => [{name: 'name', label: 'الاسم', required: true}, {name: 'role', label: 'الدور'}, {name: 'phone', label: 'الجوال', type: 'tel'}, {name: 'note', label: 'ملاحظة عن أسلوب التعامل', type: 'area'}]],
  log: ['حدث في السجل', () => [{name: 'date', label: 'التاريخ', type: 'date', required: true, value: today()}, {name: 'text', label: 'ماذا حدث؟', type: 'area', required: true}, {name: 'contact', label: 'هل كان تواصلًا معهم؟', type: 'select', options: yesNo, value: 'yes'}]],
  topics: ['عنوان', () => [{name: 'title', label: 'العنوان', required: true}]],
  challenges: ['تحدٍّ للمتابعة', () => [{name: 'text', label: 'التحدي', type: 'area', required: true}, {name: 'ask', label: 'متى أذكّرك بالسؤال عنه؟', type: 'date', required: true, quick: true}, {name: 'since', label: 'ذُكر بتاريخ', type: 'date', value: today()}, {name: 'closed', label: 'هل انتهى؟', type: 'select', options: yesNo, value: 'no'}]],
  meet: ['موضوع للقاء القادم', () => text('الموضوع')], grow: ['خطوة تطوير', () => text('الخطوة')], plus: ['نقطة قوة', () => text('نقطة القوة')],
  steps: ['خطوة', () => [...text('الخطوة'), {name: 'done', label: 'أُنجزت؟', type: 'select', options: yesNo, value: 'no'}]],
  stages: ['مرحلة', () => [{name: 'text', label: 'المرحلة', required: true}, {name: 'start', label: 'البداية', type: 'date', required: true, value: today()}, {name: 'end', label: 'النهاية', type: 'date', required: true}, {name: 'state', label: 'الحالة', type: 'select', options: opts(STAGE), value: 'next'}]]
};

export const needsRenewal = c => c.kind === 'current' && !!c.since && !c.renewal;
const pickList = (item, list) => [...(item[list] || [])];
export const actions = {
  edit({type, id, ...preset}) {
    const e = ENTITY[type], old = id && store.get(id);
    delete preset.act;
    openForm({title: `${old ? 'تعديل' : 'إضافة'} ${e.title}`, fields: e.fields(id), values: old || preset,
      onSave: v => {
        const base = old ? store.get(id) : type === 'client' ? {type, topics: TOPICS.map(title => ({title, notes: []}))} : {type};
        if (type === 'client' && v.kind === 'current' && v.since && !v.renewal) v.renewal = nextAnnual(v.since, today()); // العقود سنوية
        const x = store.put({...base, ...v});
        if (!old && e.go) location.hash = `#/${e.go}/${x.id}`;
      },
      onDelete: old && (() => { store.remove(id); if (e.go) location.hash = type === 'client' ? '#/work/clients' : '#/work/team'; })});
    return false;
  },
  part({id, part}) {
    const x = store.get(id), [title, fields] = PART[part];
    let note = '';
    if (part === 'renew' && x.since && !x.renewal) {
      note = `حسب تاريخ البداية، التجديد السنوي يوافق ${fmt(nextAnnual(x.since, today()))}.`;
    }
    openForm({title, fields, values: x, note, onSave: v => store.put({...store.get(id), ...v})});
    return false;
  },
  sub({id, list, i}) {
    const x = store.get(id), [title, fields] = SUB[list], old = i !== undefined && x[list][i];
    openForm({title: `${old ? 'تعديل' : 'إضافة'} ${title}`, fields: fields(), values: old || {},
      onSave: v => { const y = store.get(id), a = pickList(y, list); if (old) a[i] = {...a[i], ...v}; else a.push(list === 'topics' ? {...v, notes: []} : v); store.put({...y, [list]: a}); },
      onDelete: old && (() => { const y = store.get(id), a = pickList(y, list); a.splice(i, 1); store.put({...y, [list]: a}); })});
    return false;
  },
  note({id, t, i}) {
    const old = i !== undefined && store.get(id).topics[t].notes[i];
    const change = fn => { const y = structuredClone(store.get(id)); fn(y.topics[t].notes); store.put(y); };
    openForm({title: old ? 'تعديل ملاحظة' : `ملاحظة تحت: ${store.get(id).topics[t].title}`, fields: text('الملاحظة'), values: old || {},
      onSave: v => change(n => old ? n[i] = {...n[i], ...v} : n.push({...v, date: today()})), onDelete: old && (() => change(n => n.splice(i, 1)))});
    return false;
  },
  annual() {
    const list = store.all('client').filter(needsRenewal);
    for (const c of list) store.put({...c, renewal: nextAnnual(c.since, today())});
    toast(`حُسب تاريخ التجديد لـ ${list.length} عميلًا`);
  },
  // بعد السؤال عن التحدي: ماذا قال، ومتى نسأل مرة أخرى
  asked({id, i}) {
    const ch = store.get(id).challenges[i];
    openForm({title: ch.text, fields: [{name: 'reply', label: 'ماذا حدث؟', type: 'area', required: true}, {name: 'closed', label: 'هل انتهى التحدي؟', type: 'select', options: yesNo, value: 'no'}, {name: 'ask', label: 'إن لم ينتهِ، متى أذكّرك مرة أخرى؟', type: 'date', quick: true}],
      onSave: v => {
        const y = structuredClone(store.get(id)), c = y.challenges[i];
        c.updates = [...(c.updates || []), {date: today(), text: v.reply}]; c.closed = v.closed; c.ask = v.closed === 'yes' ? '' : v.ask;
        store.put(y); toast(v.closed === 'yes' ? 'أُغلق التحدي' : v.ask ? `سيظهر لك التذكير ${fmt(v.ask)}` : 'حُفظ دون تذكير قادم');
      }});
    return false;
  }
};
