/* Toán của trang "Theo ngày ở" (docs/2-design/stay-date.md). Không JSX, không DOM.
   Mỗi dòng phòng có r.s = [ngày đến (theo t), số đêm, doanh thu dòng]. Mỗi đêm rơi vào đúng ngày của đêm đó và mang
   doanh thu dòng ÷ số đêm; kỳ ở vắt qua hai tháng được chia theo đêm. Tổng đêm / doanh thu trên toàn bộ dữ liệu
   bằng đúng tổng room night / doanh thu booking (chưa huỷ) ở các trang theo ngày đặt. */
import { isoAt } from './format';
import { monthLabel, shiftMonth } from './monthly';
import type { Row } from './types';

export type StayMonth = {
  k: string;          // yyyy-mm (tháng ở)
  label: string;      // T10/26
  rev: number;        // doanh thu rơi vào tháng
  nights: number;     // đêm ở trong tháng
  bookings: number;   // booking có ít nhất một đêm trong tháng (theo dòng đầu của booking)
  leadSum: number;    // tổng số ngày đặt trước của booking CÓ NGÀY ĐẾN trong tháng
  leadN: number;
  byDim: Record<string, { rev: number; nights: number }>; // theo nhóm (kênh) — cho thanh ngang
};
export type StayData = {
  months: StayMonth[];                                   // liên tục từ tháng ở đầu tới tháng ở cuối
  matrix: Map<string, Map<string, { rev: number; nights: number }>>; // tháng đặt → tháng ở → giá trị
};

const add = (o: { rev: number; nights: number }, rev: number, n: number) => { o.rev += rev; o.nights += n; };

export function stayData(rows: Row[], from: string, dim: string): StayData {
  const by = new Map<string, StayMonth>();
  const matrix: StayData['matrix'] = new Map();
  const get = (k: string): StayMonth => {
    let m = by.get(k);
    if (!m) by.set(k, (m = { k, label: monthLabel(k), rev: 0, nights: 0, bookings: 0, leadSum: 0, leadN: 0, byDim: {} }));
    return m;
  };
  for (const r of rows) {
    if (!r.s) continue;
    const [a, n, rev] = r.s;
    const perNight = n ? rev / n : 0;
    const arrIso = isoAt(from, a), arrMonth = arrIso.slice(0, 7), bookedMonth = r.date.slice(0, 7);
    const first = (r.m.booking_count ?? 0) > 0; // dòng đầu của booking: đếm booking một lần
    // đêm theo tháng: đi qua các ranh giới tháng thay vì từng đêm
    const touched = new Set<string>();
    let day = arrIso, left = n;
    while (left > 0) {
      const k = day.slice(0, 7);
      const nextMonth = `${shiftMonth(k, 1)}-01`;
      const inMonth = Math.min(left, Math.round((Date.parse(nextMonth) - Date.parse(day)) / 86_400_000));
      const m = get(k), v = perNight * inMonth;
      m.rev += v; m.nights += inMonth;
      const g = (m.byDim[r.d[dim] ?? ''] ??= { rev: 0, nights: 0 }); add(g, v, inMonth);
      let row = matrix.get(bookedMonth);
      if (!row) matrix.set(bookedMonth, (row = new Map()));
      const cell = row.get(k) ?? { rev: 0, nights: 0 }; add(cell, v, inMonth); row.set(k, cell);
      touched.add(k);
      left -= inMonth; day = nextMonth;
    }
    if (first) {
      for (const k of touched) get(k).bookings++;
      const am = get(arrMonth); am.leadSum += a - r.t; am.leadN++;
    }
  }
  const keys = [...by.keys()].sort();
  const months: StayMonth[] = [];
  if (keys.length) for (let k = keys[0]; k <= keys[keys.length - 1]; k = shiftMonth(k, 1)) months.push(by.get(k) ?? get(k));
  return { months, matrix };
}

export const adr = (m: { rev: number; nights: number }): number | null => (m.nights ? m.rev / m.nights : null);
export const lead = (m: StayMonth): number | null => (m.leadN ? m.leadSum / m.leadN : null);
