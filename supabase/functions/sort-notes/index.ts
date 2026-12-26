// تستقبل نص الورقة من المنصة وتعيد اقتراح توزيعه. مفتاح Claude محفوظ في أسرار Supabase ولا يصل إلى المتصفح.
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import {check, sort} from './core.js';

const ORIGINS = ['https://lama-alharbi-lt.github.io', 'http://localhost:4173', 'http://127.0.0.1:4173'];

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') ?? '';
  const headers = {vary: 'Origin', 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST'};
  const reply = (status: number, body: unknown) => Response.json(body, {status, headers});
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers});
  if (req.method !== 'POST') return reply(405, {error: 'method'});
  try {
    // فحص المنصة يقبل المفتاح العام أيضًا، لذلك نتأكد هنا من مستخدم مسجل فعلًا
    const user = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {headers: {authorization: req.headers.get('authorization') ?? '', apikey: req.headers.get('apikey') ?? ''}});
    if (!user.ok || !(await user.json()).id) return reply(401, {error: 'signed_out'});
    const input = check(await req.json().catch(() => null));
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY')?.trim();
    if (!apiKey) return reply(503, {error: 'no_key'});
    const client = new Anthropic({apiKey, maxRetries: 0});
    // deno-lint-ignore no-explicit-any
    return reply(200, await sort(input, (r: any, o: any) => client.messages.create(r, o)));
  } catch (e) {
    const code = (e as {code?: string}).code ?? 'failed';
    return reply(['bad_input', 'too_long'].includes(code) ? 400 : 502, {error: code});
  }
});
