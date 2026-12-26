import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../site/app/logic.js';
const eq = assert.equal, now = '2026-12-27'; // الأحد

test('التواريخ', () => {
  eq(L.weekday(now), 0); eq(L.addDays('2026-12-31', 1), '2027-01-01'); eq(L.addMonths('2027-01-31', 1), '2027-02-28'); eq(L.diff('2027-01-01', now), 5);
  eq(L.rel(now, now), 'اليوم'); eq(L.rel('2026-12-30', now), 'بعد 3 أيام'); eq(L.rel('2026-12-15', now), 'قبل 12 يومًا');
  eq(L.time12('08:30'), '8:30 ص'); eq(L.time12('13:05'), '1:05 م'); eq(L.time12('00:00'), '12:00 ص');
});
test('التكرار', () => {
  const t = {date: now, repeat: 'workdays'};
  assert(L.occurs(t, '2026-12-31')); assert(!L.occurs(t, '2027-01-01')); assert(!L.occurs(t, '2027-01-02')); assert(!L.occurs(t, '2026-12-24'));
  assert(L.occurs({date: '2027-01-31', repeat: 'monthly'}, '2027-02-28')); assert(L.occurs({date: '2027-01-31', repeat: 'monthly'}, '2027-03-31'));
  assert(L.occurs({date: now, repeat: 'weekly'}, '2027-01-03')); assert(!L.occurs({repeat: ''}, now));
});
test('المتأخرات لا تشمل المتكرر ولا المنجز', () => {
  assert(L.isLate({date: '2026-12-26'}, now)); assert(!L.isLate({date: now}, now)); assert(!L.isLate({date: '2026-12-26', done: true}, now)); assert(!L.isLate({date: '2026-12-01', repeat: 'daily'}, now));
});
test('السلسلة: يوم سماح واحد أسبوعيًا', () => {
  const log = (...d) => Object.fromEntries(d.map(x => ['2026-12-' + x, true]));
  eq(L.streak({}, now), 0); eq(L.streak(log('27'), now), 1);
  eq(L.streak(log('24', '25', '26'), now), 3); // لم تسجل اليوم بعد
  eq(L.streak(log('21', '22', '24', '25', '26', '27'), now), 6); // فاتها 23 فقط
  eq(L.streak(log('21', '24', '25', '26', '27'), now), 4); // فاتها 22 و23 في أسبوع واحد
  eq(L.streak(log('10'), now), 0);
});
test('متابعة العميل', () => {
  eq(L.followDate({}), ''); eq(L.followDate({log: [{date: '2026-12-10'}]}), '2027-01-10');
  eq(L.followDate({next: '2026-12-29', log: [{date: '2026-12-10'}]}), '2026-12-29');
  eq(L.followDate({next: '2026-12-01', log: [{date: '2026-12-10'}]}), '2027-01-10');
  eq(L.followDate({log: [{date: '2026-12-10', contact: 'no'}]}), '');
});
test('الانتباه: تجديد خلال 30 يومًا وسؤال حان وقته', () => {
  const d = {clients: [{id: 'a', name: 'أ', renewal: '2027-01-20'}, {id: 'b', name: 'ب', renewal: '2027-05-01'}], people: [{id: 'p', name: 'س', challenges: [{text: 'x', ask: now}, {text: 'y', ask: now, closed: 'yes'}, {text: 'z', ask: '2026-12-30'}]}], projects: [], goals: []};
  assert.deepEqual(L.attention(d, now).map(e => e.type), ['ask', 'renewal']);
  assert(L.events(d).some(e => e.date === '2027-04-01' && e.type === 'renewal-soon'));
});
test('الأهداف', () => {
  eq(L.goalPct({kind: 'number', target: '1000000', current: '350000'}), 35); eq(L.goalPct({kind: 'number', target: ''}), 0); eq(L.goalPct({kind: 'steps', steps: [{done: 'yes'}, {done: 'no'}]}), 50);
  eq(L.goalPace({start: '2026-12-17', due: '2027-01-06'}, now), 50); eq(L.goalPace({}, now), null);
});
test('ترتيب الورقة', () => {
  const r = L.sortNotes('متضايقين من تأخر الدعم\n\n- عندهم 40 موظف جديد\nلازم أرسل العرض قبل الخميس\nلازم أكلمهم بكرة', now);
  assert.deepEqual(r.map(x => x.kind), ['challenge', 'info', 'task', 'task']); eq(r[1].text, 'عندهم 40 موظف جديد'); eq(r[2].date, '2026-12-31'); eq(r[3].date, '2026-12-28');
});
test('التجديد السنوي', () => {
  eq(L.nextAnnual('2026-06-23', now), '2027-06-23'); eq(L.nextAnnual('2025-12-27', now), now); eq(L.nextAnnual('2024-12-26', now), '2027-12-26'); eq(L.nextAnnual('2024-02-29', now), '2027-02-28');
});
test('البحث بالاسم', () => {
  const l = ['شركة المياه الأهلية', 'مؤسسة إبراهيم', 'أهل المكتبة', 'Lines'].map(text => ({text})), f = q => L.search(l, q).map(x => x.text);
  assert.deepEqual(f('مياة'), ['شركة المياه الأهلية']); assert.deepEqual(f('ابراهيم'), ['مؤسسة إبراهيم']); assert.deepEqual(f('المكتبه'), ['أهل المكتبة']);
  assert.deepEqual(f('مياه شركة'), ['شركة المياه الأهلية']); assert.deepEqual(f('line'), ['Lines']); assert.deepEqual(f(' '), []); assert.deepEqual(f('زز'), []);
});
test('حرفا الاسم', () => {
  const z = '\u200c';
  eq(L.initials('شركة المياه الأهلية'), `م${z}أ`); eq(L.initials('مؤسسة نور'), 'نو'); eq(L.initials('سارة'), 'سا'); eq(L.initials('Blue Ocean Co'), `B${z}O`); eq(L.initials('شركة'), 'شر'); eq(L.initials(''), '؟');
});
test('اللون الأقل استخدامًا', () => {
  eq(L.freeColor(3, [], []), 0); eq(L.freeColor(3, [0], []), 1); eq(L.freeColor(3, [0], [1]), 2); eq(L.freeColor(3, [0, 1, 2], [0]), 1); eq(L.freeColor(3, [0, 2], []), 1);
});
