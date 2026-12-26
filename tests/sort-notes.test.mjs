// دالة ترتيب الورقة أمام ردود مصطنعة. لا يقيس جودة تصنيف Claude نفسه.
import test from 'node:test';
import assert from 'node:assert/strict';
import {check, request, read, sort, MAX} from '../supabase/functions/sort-notes/core.js';
const today = '2026-12-27', body = {text: 'متضايق من البطء ولازم أرسل العرض الخميس\n\n- عندهم 40 موظف', today, topic: 'client', headings: ['رأيه عن المنتج', 'معلومات عامة']};
const res = (items, stop_reason = 'end_turn') => ({stop_reason, content: [{type: 'thinking', thinking: ''}, {type: 'text', text: JSON.stringify({items})}]});
const good = [{kind: 'challenge', heading: 'رأيه عن المنتج', date: null, text: 'متضايق من البطء', line: 1}, {kind: 'task', heading: null, date: '2026-12-31', text: 'لازم أرسل العرض الخميس', line: 1}, {kind: 'info', heading: 'معلومات عامة', date: null, text: 'عندهم 40 موظف', line: 2}];
const api = (status, message = '') => Object.assign(new Error(message), {status});
const quiet = async fn => { const w = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = w; } };

test('المدخلات: تُرفض الفارغة والطويلة والتاريخ الخاطئ', () => {
  for (const b of [null, {}, {...body, text: ' \n '}, {...body, today: '2026-02-30'}, {...body, today: 5}]) assert.throws(() => check(b), {code: 'bad_input'});
  assert.throws(() => check({...body, text: 'ا'.repeat(MAX + 1)}), {code: 'too_long'});
  assert.equal(check(body).lines.length, 2); assert.equal(check({...body, topic: 'constructor'}).topic, 'general'); assert.deepEqual(check({...body, topic: 'person'}).headings, []);
});
test('الطلب: التقويم والأسطر المرقمة، بلا إعدادات ترفضها النماذج', () => {
  const r = request(check(body), 'm'), c = r.messages[0].content;
  assert.match(c, /2026-12-27 الأحد \(اليوم\)/); assert.match(c, /2026-12-28 الاثنين \(غدًا، بكرة\)\n2026-12-29 الثلاثاء \(بعد غد، بعد بكرة\)\n/); assert.match(c, /2026-12-31 الخميس\n/); assert.match(c, /2\. عندهم 40 موظف/);
  for (const k of ['temperature', 'top_p', 'thinking']) assert.ok(!(k in r));
});
test('الرد: يُقبل الصحيح ويُصحح المخالف', () => {
  const input = check(body);
  assert.deepEqual(read(res(good), input).map(x => [x.kind, x.heading, x.date]), [['challenge', 'رأيه عن المنتج', ''], ['task', '', '2026-12-31'], ['info', 'معلومات عامة', '']]);
  const [x] = read(res([{kind: 'zzz', heading: 'مخترع', date: '2020-01-01', text: ' نص ', line: 1}]), input);
  assert.deepEqual(x, {text: 'نص', kind: 'info', heading: '', date: ''});
});
test('لا يضيع سطر أسقطه الرد', () => {
  const input = check(body);
  assert.deepEqual(read(res([good[2]]), input).map(x => x.text), [input.lines[0], 'عندهم 40 موظف']);
  assert.equal(read(res([{...good[0], line: 9}]), input).length, 2);
});
test('النموذج الأقوى عند تعذر الأول، ولا يُعاد مع مفتاح خاطئ أو رصيد منتهٍ', async () => {
  const run = async (...replies) => { const used = []; try { const r = await quiet(() => sort(check(body), async q => { used.push(q.model); const x = replies[used.length - 1]; if (x instanceof Error) throw x; return x; })); return [r.model, used.length]; } catch (e) { return [e.code, used.length]; } };
  assert.deepEqual(await run(res(good)), ['claude-haiku-5-5', 1]);
  for (const bad of [res([], 'refusal'), res([], 'max_tokens'), {stop_reason: 'end_turn', content: []}, api(529), new Error('timeout')]) assert.deepEqual(await run(bad, res(good)), ['claude-sonnet-5-6', 2]);
  assert.deepEqual(await run(res([], 'max_tokens'), res([], 'schema_enforcement_failed')), ['schema_enforcement_failed', 2]);
  assert.deepEqual(await run(api(401)), ['bad_key', 1]); assert.deepEqual(await run(api(400, 'Your credit balance is too low')), ['no_credit', 1]); assert.deepEqual(await run(api(429), api(429)), ['busy', 2]);
});
