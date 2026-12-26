// هوية كل عميل وعضو: لون ثابت محفوظ في السجل + حرفان من الاسم + شكل (مربع للعميل، دائرة للفريق).
// الألوان محسوبة: متباعدة قدر الإمكان، والنص فوقها مقروء (4.5:1 فأكثر). العنصر الثالث: 1 = الحروف بيضاء.
import * as store from './store.js';
import {html} from './ui.js';
import {initials, freeColor} from './logic.js';

export const COLORS = [['#FDB171', 'خوخي', 0], ['#1E2B81', 'كحلي', 1], ['#337C20', 'أخضر', 1], ['#B04B80', 'وردي غامق', 1], ['#3BACDA', 'سماوي', 0], ['#67160E', 'عنابي', 1],
  ['#79EEC8', 'نعناعي', 0], ['#DCAEFE', 'ليلكي', 0], ['#066BB8', 'أزرق', 1], ['#85AD5A', 'أخضر فاتح', 0], ['#114320', 'أخضر داكن', 1], ['#985611', 'بني', 1],
  ['#B7939D', 'وردي رمادي', 0], ['#70206C', 'أرجواني', 1], ['#415E60', 'رمادي مخضر', 1], ['#7751AF', 'بنفسجي', 1], ['#94CCF3', 'أزرق فاتح', 0], ['#7E6E82', 'رمادي بنفسجي', 1],
  ['#3D3346', 'باذنجاني', 1], ['#BAD074', 'ليموني', 0], ['#9E91E4', 'لافندر', 0], ['#CE9042', 'خردلي', 0], ['#42CAB4', 'فيروزي', 0], ['#972945', 'توتي', 1]];

const used = (type, but) => store.all(type).filter(x => x.id !== but && x.color !== undefined).map(x => +x.color);
export const nextColor = type => String(freeColor(COLORS.length, used(type), used(type === 'client' ? 'person' : 'client')));
// كل سجل بلا لون يأخذ أول لون غير مستخدم، ثم يبقى له دائمًا
export function ensureColors() {
  for (const type of ['client', 'person']) for (const x of store.all(type)) if (!COLORS[x.color]) store.put({...x, color: nextColor(type)});
}
export const colorOptions = (type, but) => { const u = new Set(used(type, but)); return COLORS.map(([hex, name, w], i) => ({v: String(i), hex, name, on: w ? '#fff' : 'var(--ink)', used: u.has(i)})); };

export const tint = x => { const c = COLORS[x?.color]; return c ? html` style="--c:${c[0]};--on:${c[2] ? '#fff' : 'var(--ink)'}"` : ''; };
export const avatar = (x, size = '') => html`<span class="av ${x.type === 'person' ? 'round' : ''} ${size}"${tint(x)} aria-hidden="true">${initials(x.name)}</span>`;
export const chip = x => html`<a class="who" href="#/${x.type}/${x.id}">${avatar(x, 'xs')}<span>${x.name}</span></a>`;
// صاحب الرابط: عميل أو عضو فقط
export const owner = ref => { const m = /(client|person)[:/](.+)$/.exec(ref || ''), x = m && store.get(m[2]); return x || null; };
