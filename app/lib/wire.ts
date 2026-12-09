/* Dạng gọn của dữ liệu gửi từ /api/data xuống trình duyệt (docs/2-design/pms-source.md §7).
   Mỗi dòng là một mảng số: [t, chỉ số từ điển của từng cột chữ…, giá trị từng cột số…]. Chữ (kênh, loại phòng,
   trạng thái, số khách) chỉ gửi một lần trong từ điển; ngày không gửi (suy ra từ t và meta.from).
   ~226 byte/dòng ⇒ ~40 byte/dòng: 30.000 dòng vẫn dưới giới hạn ~4,5 MB mỗi phản hồi của Vercel.
   Không đụng DOM, không đụng khoá ⇒ dùng được cả ở server (mã hoá) lẫn trình duyệt (giải mã). */
import { isoAt } from './format';
import type { Row } from './types';

export type Wire = { dims: string[]; dict: string[][]; metrics: string[]; rows: number[][] };

export function encodeRows(rows: Row[]): Wire {
  const first = rows[0];
  const dims = first ? Object.keys(first.d) : [], metrics = first ? Object.keys(first.m) : [];
  const dict: string[][] = dims.map(() => []);
  const idx = dims.map(() => new Map<string, number>());
  const out = rows.map((r) => [
    r.t,
    ...dims.map((d, i) => {
      const v = r.d[d] ?? '';
      let k = idx[i].get(v);
      if (k === undefined) { k = dict[i].length; dict[i].push(v); idx[i].set(v, k); }
      return k;
    }),
    // làm tròn 2 chữ số thập phân: bỏ nhiễu số thực (vd. 1299379024.9195402) mà không đổi số hiển thị
    ...metrics.map((m) => Math.round((r.m[m] ?? 0) * 100) / 100),
    ...(r.s ? [r.s[0], r.s[1], Math.round(r.s[2]), r.s[3] ?? 1] : []), // ngày ở (nếu có): ngày đến, số đêm, doanh thu dòng, số phòng vật lý
  ]);
  return { dims, dict, metrics, rows: out };
}

export function decodeRows(w: Wire, from: string): Row[] {
  const nd = w.dims.length, base = 1 + nd + w.metrics.length;
  return w.rows.map((a) => ({
    t: a[0],
    date: isoAt(from, a[0]),
    d: Object.fromEntries(w.dims.map((d, i) => [d, w.dict[i][a[1 + i]] ?? ''])),
    m: Object.fromEntries(w.metrics.map((m, i) => [m, a[1 + nd + i]])),
    ...(a.length >= base + 3 ? { s: [a[base], a[base + 1], a[base + 2], a[base + 3] ?? 1] as [number, number, number, number] } : {}),
  }));
}
