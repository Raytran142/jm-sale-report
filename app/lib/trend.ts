/* Đường xu hướng cho chart theo thời gian (docs/2-design/trend-line.md).
   Không JSX, không DOM. values[i] = null (kỳ không xác định) bị bỏ qua. */
import { isoAt, pct, vi } from './format';
import type { Grain } from './types';

/* Trung bình trượt k kỳ, tính lùi (kỳ i = TB của i−k+1 … i). Chỉ có giá trị khi đủ k kỳ có số. */
export function movingAvg(values: (number | null)[], k: number): (number | null)[] {
  return values.map((_, i) => {
    if (i < k - 1) return null;
    const w = values.slice(i - k + 1, i + 1);
    if (w.some((v) => v === null)) return null;
    return (w as number[]).reduce((s, v) => s + v, 0) / k;
  });
}

/* Đường thẳng bình phương nhỏ nhất y = a + b·i trên các kỳ có số (cần ≥ 3 kỳ).
   start / end = giá trị của đường ở kỳ đầu / kỳ cuối; change = end ÷ start − 1 — NaN khi một đầu dưới 1/4 mức
   trung bình (đầu kỳ gần 0 cho ra % vô nghĩa, vd. 0,05 → 0,4 = +700%);
   rel = (end − start) ÷ trung bình các kỳ — dùng để xét đi ngang, không phụ thuộc đầu kỳ gần 0. */
export type Fit = { a: number; b: number; start: number; end: number; change: number; rel: number };

export function linearFit(values: (number | null)[]): Fit | null {
  const pts = values.flatMap((v, i) => (v === null ? [] : [[i, v] as const]));
  if (pts.length < 3) return null;
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  if (!sxx) return null;
  const b = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
  const a = my - b * mx;
  const start = a, end = a + b * (values.length - 1);
  return { a, b, start, end, change: my > 0 && Math.min(start, end) >= my / 4 ? end / start - 1 : NaN, rel: my > 0 ? (end - start) / my : NaN };
}

/* Hướng: đường thẳng đổi dưới ±flat so với mức trung bình cả kỳ ⇒ đi ngang. */
export type Dir = 'up' | 'down' | 'flat';
export function dirOf(f: Fit, flat = 0.05): Dir {
  const c = Number.isFinite(f.rel) ? f.rel : 0;
  return Math.abs(c) < flat ? 'flat' : c > 0 ? 'up' : 'down';
}

/* Kỳ đủ ngày trong khoảng đang lọc: tuần đủ 7 ngày, tháng đủ số ngày của tháng (khoá kỳ như byGrain:
   ngày = t, tuần = ⌊t/7⌋, tháng = 'YYYY-MM'). Kỳ bị cắt ở hai đầu thấp giả ⇒ bỏ khỏi đường thẳng. */
export function fullPeriods(keys: (number | string)[], grain: Grain, span: { from: number; to: number }, from: string): boolean[] {
  if (grain === 'day') return keys.map(() => true);
  const covered = new Map<string, number>();
  for (let t = span.from; t <= span.to; t++) {
    const k = grain === 'week' ? String(Math.floor(t / 7)) : isoAt(from, t).slice(0, 7);
    covered.set(k, (covered.get(k) ?? 0) + 1);
  }
  return keys.map((k) => {
    const s = String(k);
    const need = grain === 'week' ? 7 : new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)), 0)).getUTCDate();
    return covered.get(s) === need;
  });
}

/* Nhãn chú thích "↗ 3,3 → 3,8/ngày (+14%)": mức của đường thẳng ở đầu → cuối kỳ; xanh khi đi theo hướng tốt
   của chỉ số, đỏ khi ngược lại, xám khi đi ngang. fit = null khi không đủ 3 kỳ đủ ngày. */
export function trendNote(values: (number | null)[], full: boolean[], o: { grain: Grain; int: boolean; better: 'higher' | 'lower'; f: (v: number) => string }):
  { fit: Fit | null; note?: string; tone?: string } {
  const fit = linearFit(values.map((v, i) => (full[i] ? v : null)));
  if (!fit) return { fit };
  const d = dirOf(fit);
  if (d === 'flat') return { fit, note: '→ đi ngang', tone: 'var(--ink3)' };
  const unit = o.grain === 'day' ? 'ngày' : o.grain === 'week' ? 'tuần' : 'tháng';
  const lvl = (v: number) => (o.int ? vi(Math.max(0, v), 1) : o.f(Math.max(0, v)));
  const ch = Number.isFinite(fit.change) ? ` (${fit.change > 0 ? '+' : '−'}${pct(Math.abs(fit.change), 0)})` : '';
  return { fit, note: `${d === 'up' ? '↗' : '↘'} ${lvl(fit.start)} → ${lvl(fit.end)}/${unit}${ch}`, tone: (d === 'up') === (o.better !== 'lower') ? 'var(--ok)' : 'var(--bad)' };
}

/* Dòng phụ của card: giải thích đường gạch đứt / đường mờ (chỉ khi có đường thẳng). */
export const guideSub = (grain: Grain): string =>
  ` · gạch đứt: xu hướng${grain === 'day' ? ' cả kỳ · đường mờ: TB 7 ngày' : ` (chỉ ${grain === 'week' ? 'tuần' : 'tháng'} đủ ngày)`}`;
