/* Toán của trang "Theo ngày ở" (docs/2-design/stay-date.md). Không JSX, không DOM.
   Mỗi dòng phòng có r.s = [ngày đến (theo t), số đêm, doanh thu dòng]. Mỗi đêm rơi vào đúng ngày của đêm đó và mang
   doanh thu dòng ÷ số đêm; kỳ ở vắt qua hai tháng được chia theo đêm. Tổng đêm / doanh thu trên toàn bộ dữ liệu
   bằng đúng tổng room night / doanh thu booking (chưa huỷ) ở các trang theo ngày đặt. */
import { DAY, isoAt, isoToUtc, utcToIso } from './format';
import { monthLabel, shiftMonth } from './monthly';
import type { Row } from './types';

export type StayMonth = {
  k: string;          // yyyy-mm (tháng ở)
  label: string;      // T10/26
  rev: number;        // doanh thu rơi vào tháng
  nights: number;     // đêm ở trong tháng
  roomNights: number; // đêm phòng vật lý (phòng ghép × 2) — tử số % OCC
  cap: number;        // đêm phòng sẵn có (số phòng × ngày từ ngày mở bán); 0 = chưa có số phòng ⇒ OCC "—"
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

/* Mẫu số % OCC (stay-date.md §9): số phòng của property, ngày mở bán = ngày đến sớm nhất trong dữ liệu (theo t). */
export type Capacity = { rooms: number; open: number };
export function capacityOf(rows: Row[], rooms: number | undefined): Capacity | null {
  if (!rooms) return null;
  let open = Infinity;
  for (const r of rows) if (r.s && r.s[0] < open) open = r.s[0];
  return Number.isFinite(open) ? { rooms, open } : null;
}
/* Đêm phòng sẵn có của [ta, tb] (theo t, hai đầu tính cả). */
const capIn = (c: Capacity | null | undefined, ta: number, tb: number): number => (c ? c.rooms * Math.max(0, tb - Math.max(ta, c.open) + 1) : 0);
const tOf = (from: string, iso: string): number => Math.round((isoToUtc(iso) - isoToUtc(from)) / DAY);

export function stayData(rows: Row[], from: string, dim: string, cap?: Capacity | null): StayData {
  const by = new Map<string, StayMonth>();
  const matrix: StayData['matrix'] = new Map();
  const get = (k: string): StayMonth => {
    let m = by.get(k);
    if (!m) by.set(k, (m = { k, label: monthLabel(k), rev: 0, nights: 0, roomNights: 0, cap: 0, bookings: 0, leadSum: 0, leadN: 0, byDim: {} }));
    return m;
  };
  for (const r of rows) {
    if (!r.s) continue;
    const [a, n, rev] = r.s, rm = r.s[3] ?? 1;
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
      m.rev += v; m.nights += inMonth; m.roomNights += inMonth * rm;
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
  for (const m of months) { const r = monthRange(m.k); m.cap = capIn(cap, tOf(from, r.from), tOf(from, r.to)); }
  return { months, matrix };
}

/* Tổng của một KHOẢNG NGÀY Ở bất kỳ [a, b] (hai đầu tính cả, là ngày của đêm ở) — quá khứ hay tương lai.
   Khoảng trọn một tháng cho đúng số của tháng đó trong stayData. */
export type StayTotals = Pick<StayMonth, 'rev' | 'nights' | 'roomNights' | 'cap' | 'bookings' | 'leadSum' | 'leadN' | 'byDim'>;
export function stayTotals(rows: Row[], from: string, dim: string, a: string, b: string, cap?: Capacity | null): StayTotals {
  const ta = Math.round((isoToUtc(a) - isoToUtc(from)) / DAY), tb = Math.round((isoToUtc(b) - isoToUtc(from)) / DAY);
  const o: StayTotals = { rev: 0, nights: 0, roomNights: 0, cap: capIn(cap, ta, tb), bookings: 0, leadSum: 0, leadN: 0, byDim: {} };
  for (const r of rows) {
    if (!r.s) continue;
    const [arr, n, rev] = r.s;
    const k = Math.min(arr + n, tb + 1) - Math.max(arr, ta);
    if (k <= 0) continue;
    const v = (rev / n) * k;
    o.rev += v; o.nights += k; o.roomNights += k * (r.s[3] ?? 1);
    add((o.byDim[r.d[dim] ?? ''] ??= { rev: 0, nights: 0 }), v, k);
    if ((r.m.booking_count ?? 0) > 0) {
      o.bookings++;
      if (arr >= ta && arr <= tb) { o.leadSum += arr - r.t; o.leadN++; }
    }
  }
  return o;
}

/* ── Khoảng ngày ở ───────────────────────────────────────────────────────── */
export type StayRange = { from: string; to: string };
const monthEnd = (k: string): string => utcToIso(isoToUtc(`${shiftMonth(k, 1)}-01`) - DAY);
export const monthRange = (k: string, last = k): StayRange => ({ from: `${k}-01`, to: monthEnd(last) });
export const nightsIn = (r: StayRange): number => Math.round((isoToUtc(r.to) - isoToUtc(r.from)) / DAY) + 1;
/* Các tháng mà khoảng chạm tới. */
export function monthsIn(r: StayRange): string[] {
  const out: string[] = [];
  for (let k = r.from.slice(0, 7); k <= r.to.slice(0, 7); k = shiftMonth(k, 1)) out.push(k);
  return out;
}
/* Khoảng đúng trọn một tháng ⇒ tháng đó, không thì null. */
export function wholeMonth(r: StayRange): string | null {
  const k = r.from.slice(0, 7), w = monthRange(k);
  return w.from === r.from && w.to === r.to ? k : null;
}
/* Cùng khoảng năm trước. Ngày cuối tháng ứng với ngày cuối tháng (tháng 2 năm nhuận). */
export function yearAgoRange(r: StayRange): StayRange {
  const back = (iso: string, end: boolean): string => {
    const k = shiftMonth(iso.slice(0, 7), -12), e = monthEnd(k);
    if (end && iso === monthEnd(iso.slice(0, 7))) return e;
    const d = `${k}-${iso.slice(8)}`;
    return d > e ? e : d;
  };
  return { from: back(r.from, false), to: back(r.to, true) };
}
/* Giới hạn ô chọn ngày ở: từ tháng ở đầu tiên tới tháng ở cuối cùng trong dữ liệu (ít nhất tới 3 tháng sau). */
export function stayBounds(rows: Row[], from: string, thisMonth: string): StayRange {
  let lo = Infinity, hi = -Infinity;
  for (const r of rows) if (r.s) { lo = Math.min(lo, r.s[0]); hi = Math.max(hi, r.s[0] + r.s[1] - 1); }
  const far = shiftMonth(thisMonth, 3);
  const a = Number.isFinite(lo) ? isoAt(from, lo).slice(0, 7) : thisMonth, z = Number.isFinite(hi) ? isoAt(from, hi).slice(0, 7) : far;
  return monthRange(a, z > far ? z : far);
}

export const adr = (m: { rev: number; nights: number }): number | null => (m.nights ? m.rev / m.nights : null);
export const occ = (m: { roomNights: number; cap: number }): number | null => (m.cap ? m.roomNights / m.cap : null);
export const revpar = (m: { rev: number; cap: number }): number | null => (m.cap ? m.rev / m.cap : null);
export const lead = (m: { leadSum: number; leadN: number }): number | null => (m.leadN ? m.leadSum / m.leadN : null);
