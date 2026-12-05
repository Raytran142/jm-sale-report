/* POST /api/ask — trang "Hỏi AI" (docs/2-design/ask-ai.md).
   Vào: { messages: [{ role: 'user' | 'assistant', text }], property } — hội thoại chỉ gồm chữ, câu cuối là câu hỏi mới.
   Ra: luồng NDJSON, mỗi dòng một sự kiện:
     { type: 'tool', text }        một lượt tra dữ liệu (cho phần "Cách tính")
     { type: 'text', text }        một đoạn câu trả lời
     { type: 'clear' }             bỏ phần chữ đã gửi của lượt này (đó là câu dẫn trước khi tra dữ liệu, không phải câu trả lời)
     { type: 'done', remaining }   xong, còn bao nhiêu câu hỏi hôm nay
     { type: 'error', error }      lỗi
   Claude (Sonnet 5.5) chỉ hiểu câu hỏi và gọi công cụ; công cụ tính số trên server (lib/ask/tools.ts).
   Các lượt trước chỉ gửi lại phần chữ (không gửi thinking / lượt gọi công cụ cũ) — lịch sử luôn gọn và hợp lệ. */
import Anthropic from '@anthropic-ai/sdk';
import { NextResponse, type NextRequest } from 'next/server';
import { AskData, TOOLS, describeCall, runTool } from '@/lib/ask/tools';
import { SYSTEM_PROMPT } from '@/lib/ask/prompt';
import { DAILY_LIMIT, giveBack, remaining, take } from '@/lib/ask/quota';
import { COOKIE, validSession } from '@/lib/auth';
import { nowVN, todayVN } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MODEL = 'claude-sonnet-5-5'; // người dùng chọn Sonnet 5.5 cho rẻ (2026-12-05); trước đó Opus 5.5
const MAX_ROUNDS = 8;       // số lượt gọi công cụ tối đa cho một câu hỏi
const MAX_TURNS = 20;       // số tin nhắn cũ gửi lại tối đa
const MAX_CHARS = 4000;     // độ dài tối đa mỗi tin nhắn

type Turn = { role: 'user' | 'assistant'; text: string };

function parseBody(b: unknown): { turns: Turn[]; property: string | null } | string {
  if (!b || typeof b !== 'object') return 'Yêu cầu không hợp lệ';
  const { messages, property } = b as { messages?: unknown; property?: unknown };
  if (!Array.isArray(messages) || !messages.length) return 'Chưa có câu hỏi';
  const turns: Turn[] = [];
  for (const m of messages.slice(-MAX_TURNS)) {
    const role = (m as Turn)?.role, text = (m as Turn)?.text;
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string' || !text.trim()) return 'Tin nhắn không hợp lệ';
    if (text.length > MAX_CHARS) return `Mỗi tin nhắn tối đa ${MAX_CHARS} ký tự`;
    turns.push({ role, text: text.trim() });
  }
  while (turns.length && turns[0].role !== 'user') turns.shift(); // hội thoại phải bắt đầu bằng người dùng
  if (!turns.length || turns[turns.length - 1].role !== 'user') return 'Câu cuối phải là câu hỏi';
  return { turns, property: typeof property === 'string' && property.trim() ? property.trim() : null };
}

export async function GET(req: NextRequest) {
  if (!validSession(req.cookies.get(COOKIE)?.value)) return NextResponse.json({ error: 'Phiên đăng nhập đã hết hạn' }, { status: 401 });
  return NextResponse.json({ remaining: remaining(), limit: DAILY_LIMIT, ready: Boolean(process.env.ANTHROPIC_API_KEY?.trim()) });
}

export async function POST(req: NextRequest) {
  if (!validSession(req.cookies.get(COOKIE)?.value)) return NextResponse.json({ error: 'Phiên đăng nhập đã hết hạn' }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY?.trim()) {
    return NextResponse.json({ error: 'Chưa cài khoá Anthropic API (biến ANTHROPIC_API_KEY) trên server.' }, { status: 503 });
  }
  const parsed = parseBody(await req.json().catch(() => null));
  if (typeof parsed === 'string') return NextResponse.json({ error: parsed }, { status: 400 });
  if (!take()) {
    return NextResponse.json({ error: `Đã dùng hết ${DAILY_LIMIT} câu hỏi hôm nay. Mai hỏi tiếp nhé.` }, { status: 429 });
  }

  const { turns, property } = parsed;
  const data = new AskData(property);
  const today = nowVN().toISOString().slice(0, 10);
  const context = `[Hôm nay: ${todayVN()} (${today}). Khách sạn đang xem: ${property ?? 'chưa chọn'}.]\n\n`;
  const messages: Anthropic.Beta.BetaMessageParam[] = turns.map((t, i) => ({
    role: t.role,
    content: i === turns.length - 1 ? context + t.text : t.text,
  }));

  const client = new Anthropic();
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: object) => controller.enqueue(enc.encode(JSON.stringify(o) + '\n'));
      let answered = false;
      const usage = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
      try {
        for (let round = 0; round < MAX_ROUNDS; round++) {
          const stream = client.beta.messages.stream({
            model: MODEL,
            max_tokens: 64000,
            system: SYSTEM_PROMPT,
            tools: TOOLS,
            messages,
            thinking: { type: 'adaptive' },
            output_config: { effort: 'medium' },
            cache_control: { type: 'ephemeral' },
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default',
          }, { signal: req.signal });
          let wrote = false;
          stream.on('text', (delta) => { answered = wrote = true; send({ type: 'text', text: delta }); });
          const msg = await stream.finalMessage();
          usage.input += msg.usage.input_tokens;
          usage.cacheRead += msg.usage.cache_read_input_tokens ?? 0;
          usage.cacheWrite += msg.usage.cache_creation_input_tokens ?? 0;
          usage.output += msg.usage.output_tokens;

          if (msg.stop_reason === 'refusal') {
            send({ type: 'error', error: 'AI từ chối trả lời câu hỏi này. Thử hỏi lại theo cách khác.' });
            break;
          }
          if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }
          const uses = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
          if (msg.stop_reason !== 'tool_use' || !uses.length) {
            if (msg.stop_reason === 'max_tokens') send({ type: 'error', error: 'Câu trả lời quá dài nên bị cắt.' });
            break;
          }
          if (round === MAX_ROUNDS - 1) {
            send({ type: 'error', error: 'Câu hỏi cần tra quá nhiều lần. Thử hỏi gọn hơn hoặc tách thành nhiều câu.' });
            break;
          }
          messages.push({ role: 'assistant', content: msg.content });
          if (wrote) send({ type: 'clear' }); // chữ viết trước khi gọi công cụ là câu dẫn, không giữ trong câu trả lời
          for (const u of uses) send({ type: 'tool', text: describeCall(u.name, (u.input ?? {}) as Record<string, unknown>) });
          const results = await Promise.all(uses.map(async (u): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
            const r = await runTool(data, u.name, u.input);
            return { type: 'tool_result', tool_use_id: u.id, content: r.content, ...(r.isError ? { is_error: true } : {}) };
          }));
          messages.push({ role: 'user', content: results });
        }
        if (!answered) giveBack();
        send({ type: 'done', remaining: remaining() });
      } catch (e) {
        if (!answered) giveBack();
        send({ type: 'error', error: errorText(e) });
      } finally {
        // đo chi phí thật (docs/2-design/ask-ai.md §8) — chỉ số token, không ghi câu hỏi
        console.log(`[ask] tokens in=${usage.input} cacheRead=${usage.cacheRead} cacheWrite=${usage.cacheWrite} out=${usage.output}`);
        controller.close();
      }
    },
  });
  return new Response(body, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' } });
}

function errorText(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'Khoá Anthropic API không hợp lệ hoặc đã bị thu hồi.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Khoá Anthropic API không có quyền dùng model này.';
  if (e instanceof Anthropic.RateLimitError) return 'Anthropic đang giới hạn tốc độ. Đợi một phút rồi hỏi lại.';
  if (e instanceof Anthropic.APIUserAbortError) return 'Đã dừng.';
  if (e instanceof Anthropic.APIError) return `Lỗi từ Anthropic API${e.status ? ` (${e.status})` : ''}. Thử lại sau.`;
  return e instanceof Error ? `Lỗi: ${e.message}` : 'Lỗi không xác định';
}
