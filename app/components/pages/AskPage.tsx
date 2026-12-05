'use client';
/* Trang "Hỏi AI" (docs/2-design/ask-ai.md §7). Hỏi bằng tiếng Việt, AI tra dữ liệu qua /api/ask rồi trả lời.
   Hội thoại giữ ở page.tsx (chuyển tab không mất, tải lại trang là mất). Mỗi câu trả lời có phần "Cách tính"
   liệt kê các lượt tra dữ liệu để người dùng tự kiểm. Không dùng bộ lọc trên header. */
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../Icon';

export type AskMsg = {
  role: 'user' | 'assistant';
  text: string;
  steps?: string[];   // các lượt tra dữ liệu
  error?: string;
  pending?: boolean;
};

type Quota = { remaining: number; limit: number; ready: boolean };

const SAMPLES = (p: string | null) => [
  `Doanh thu ${p ?? ''} tháng trước là bao nhiêu, so với cùng kỳ năm ngoái?`.replace('  ', ' '),
  'Doanh thu của hạng phòng 3BR Sea View trong quý 2 năm 2026 là bao nhiêu?',
  'Kênh nào mang lại nhiều doanh thu nhất trong 30 ngày qua?',
  'So sánh ADR của JM Beach và Jade trong năm 2026.',
];

/* Câu hỏi + trả lời đã xong ⇒ gửi lại làm ngữ cảnh. Bỏ cặp hỏi–đáp bị lỗi để hội thoại luôn xen kẽ người dùng / AI. */
function history(msgs: AskMsg[]): { role: 'user' | 'assistant'; text: string }[] {
  const out: { role: 'user' | 'assistant'; text: string }[] = [];
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i], next = msgs[i + 1];
    if (m.role === 'user' && next?.role === 'assistant' && next.text.trim() && !next.pending) {
      out.push({ role: 'user', text: m.text }, { role: 'assistant', text: next.text });
      i++;
    }
  }
  return out;
}

export function AskPage({ msgs, setMsgs, property }: {
  msgs: AskMsg[];
  setMsgs: (f: (m: AskMsg[]) => AskMsg[]) => void;
  property: string | null;
}) {
  const [draft, setDraft] = useState('');
  const [quota, setQuota] = useState<Quota | null>(null);
  const abort = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const busy = msgs.some((m) => m.pending);

  useEffect(() => {
    void fetch('/api/ask', { cache: 'no-store' }).then(async (r) => {
      if (r.status === 401) { location.href = '/'; return; }
      if (r.ok) setQuota((await r.json()) as Quota);
    }).catch(() => { /* không có số lượt thì thôi */ });
  }, []);

  // cuộn xuống câu mới nhất khi có chữ mới
  const last = msgs[msgs.length - 1];
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [msgs.length, last?.text, last?.steps?.length]);

  const patchLast = (f: (m: AskMsg) => AskMsg) =>
    setMsgs((ms) => ms.map((m, i) => (i === ms.length - 1 && m.role === 'assistant' ? f(m) : m)));

  async function ask(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    const prior = history(msgs);
    setDraft('');
    setMsgs((ms) => [...ms, { role: 'user', text: question }, { role: 'assistant', text: '', steps: [], pending: true }]);
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [...prior, { role: 'user', text: question }], property }),
        signal: ctl.signal,
      });
      if (res.status === 401) { location.href = '/'; return; }
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => null)) as { error?: string } | null;
        if (res.status === 429) setQuota((x) => (x ? { ...x, remaining: 0 } : x));
        patchLast((m) => ({ ...m, pending: false, error: j?.error ?? `Lỗi ${res.status}` }));
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const ev = JSON.parse(line) as { type: string; text?: string; error?: string; remaining?: number };
          if (ev.type === 'text') patchLast((m) => ({ ...m, text: m.text + (ev.text ?? '') }));
          else if (ev.type === 'clear') patchLast((m) => ({ ...m, text: '' }));
          else if (ev.type === 'tool') patchLast((m) => ({ ...m, steps: [...(m.steps ?? []), ev.text ?? ''] }));
          else if (ev.type === 'error') patchLast((m) => ({ ...m, error: ev.error }));
          else if (ev.type === 'done' && typeof ev.remaining === 'number') setQuota((x) => (x ? { ...x, remaining: ev.remaining! } : x));
        }
      }
      patchLast((m) => ({ ...m, pending: false }));
    } catch (e) {
      const stopped = e instanceof DOMException && e.name === 'AbortError';
      patchLast((m) => ({ ...m, pending: false, error: stopped ? 'Đã dừng.' : 'Mất kết nối tới server. Thử lại.' }));
    } finally {
      abort.current = null;
    }
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(draft); }
  };
  const out = quota?.remaining === 0;
  const notReady = quota && !quota.ready;

  return (
    <div id="ask">
      <div className="card askcard">
        <div className="asklist" ref={list}>
          {msgs.length === 0 ? (
            <div className="askempty">
              <div className="askhi"><Icon name="message-circle" /></div>
              <b>Hỏi về số liệu bán phòng</b>
              <span>AI tra dữ liệu của mọi khách sạn rồi trả lời. Mặc định tính theo <b>ngày đặt</b>; muốn theo ngày ở thì nói rõ trong câu hỏi.</span>
              <div className="asksamples">
                {SAMPLES(property).map((s) => (
                  <button key={s} onClick={() => void ask(s)} disabled={busy || out || !!notReady}>{s}</button>
                ))}
              </div>
            </div>
          ) : msgs.map((m, i) => (m.role === 'user' ? (
            <div key={i} className="askq">{m.text}</div>
          ) : (
            <div key={i} className="aska">
              {(m.steps?.length ?? 0) > 0 && (
                <details className="asksteps" open={m.pending}>
                  <summary><Icon name="search" className="lu-sm" />Cách tính · {m.steps!.length} lượt tra dữ liệu</summary>
                  <ol>{m.steps!.map((s, j) => <li key={j}>{s}</li>)}</ol>
                </details>
              )}
              {m.text ? <div className="askmd"><Markdown text={m.text} /></div>
                : m.pending ? <div className="askwait"><span className="spin" />{m.steps?.length ? 'Đang tính…' : 'Đang đọc câu hỏi…'}</div> : null}
              {m.error && <div className="askerr"><Icon name="triangle-alert" className="lu-sm" />{m.error}</div>}
            </div>
          )))}
        </div>

        <div className="askinput">
          {notReady ? (
            <div className="askerr"><Icon name="triangle-alert" className="lu-sm" />Chưa cài khoá Anthropic API trên server (biến ANTHROPIC_API_KEY).</div>
          ) : null}
          <div className="askbox">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} rows={2} maxLength={4000}
                      placeholder={out ? 'Đã hết lượt hỏi hôm nay' : 'Nhập câu hỏi… (Enter để gửi, Shift+Enter để xuống dòng)'}
                      disabled={out || !!notReady} />
            {busy ? (
              <button className="asksend stop" onClick={() => abort.current?.abort()} title="Dừng"><Icon name="x" /></button>
            ) : (
              <button className="asksend" onClick={() => void ask(draft)} disabled={!draft.trim() || out || !!notReady} title="Gửi">
                <Icon name="arrow-up" />
              </button>
            )}
          </div>
          <div className="askfoot">
            <span>{quota ? `Còn ${quota.remaining}/${quota.limit} câu hỏi hôm nay` : ' '} · AI có thể hiểu sai câu hỏi — xem “Cách tính” để kiểm.</span>
            {msgs.length > 0 && <button onClick={() => { abort.current?.abort(); setMsgs(() => []); }} disabled={busy}><Icon name="rotate-ccw" className="lu-sm" />Hội thoại mới</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Markdown tối giản: đoạn, danh sách, bảng, tiêu đề, **đậm**, `mã`. Dựng phần tử React, không chèn HTML. ── */
function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let at = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(s))) {
    if (m.index > at) out.push(s.slice(at, m.index));
    out.push(m[1] !== undefined ? <b key={k++}>{m[1]}</b> : <code key={k++}>{m[2]}</code>);
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
}

const cells = (line: string): string[] => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const isRule = (line: string): boolean => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
const numeric = (s: string): boolean => /^[−\-+]?[\d.,]+\s*(%|₫|đ|tỷ|triệu|tr)?$/.test(s.replace(/\*\*/g, '').trim());

function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0, k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.trim().startsWith('|') && i + 1 < lines.length && isRule(lines[i + 1])) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(cells(lines[i++]));
      blocks.push(
        <div className="asktable" key={k++}>
          <table>
            <thead><tr>{head.map((h, j) => <th key={j}>{inline(h)}</th>)}</tr></thead>
            <tbody>{rows.map((r, a) => (
              <tr key={a}>{r.map((c, j) => <td key={j} style={j > 0 && !numeric(c) ? { textAlign: 'left' } : undefined}>{inline(c)}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { blocks.push(<div className="askh" key={k++}>{inline(h[2])}</div>); i++; continue; }
    if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*•]|\d+[.)])\s+/, ''));
      const L = ordered ? 'ol' : 'ul';
      blocks.push(<L key={k++}>{items.map((t, j) => <li key={j}>{inline(t)}</li>)}</L>);
      continue;
    }
    const para: string[] = [lines[i++]]; // dòng đầu luôn lấy (kể cả "|" lẻ không thành bảng) để vòng lặp luôn tiến
    while (i < lines.length && lines[i].trim() && !lines[i].trim().startsWith('|') && !/^(#{1,4})\s/.test(lines[i]) && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) para.push(lines[i++]);
    blocks.push(<p key={k++}>{para.map((t, j) => <Fragment key={j}>{j > 0 && <br />}{inline(t)}</Fragment>)}</p>);
  }
  return <>{blocks}</>;
}
