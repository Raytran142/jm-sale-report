/* Nguồn PMS — báo cáo "Guest Ledger" (docs/2-design/pms-source.md, quy tắc ở docs/data-rules.md §8).
   Chuyển bảng PMS (mỗi dòng một phòng, huỷ vẫn giữ doanh thu, sửa = huỷ dòng cũ + thêm dòng mới cùng Code)
   về đúng khung cột CMS mà phần còn lại của app đang dùng — để Số booking, Booking huỷ, đêm phòng, ADR,
   mục tiêu ADR… không phải viết lại. Không import gì từ app (chạy thử được bằng node trên file thật). */

export type PmsConfig = {
  excludeRoomTypes: string[]; // vd. "Dummy room" — phòng ảo lễ tân dùng ghi doanh thu ngoài
  excludeStatuses: string[];  // vd. "No Show"
  cancelStatus: string;       // "Cancel"
  unmapped: string;           // nhóm cho tên Client chưa có trong bảng
  channels: Record<string, string>; // Client → nhóm kênh
  /* Sửa tên loại phòng ghi sai trong PMS (vd. đổi mã phòng giữa chừng khiến Guest Ledger và báo cáo
     "Doanh thu theo loại phòng" lệch nhau). Áp cho dòng của property (tên tab) có ngày đến trong [arrivalFrom, arrivalTo]. */
  rooms?: Record<string, number>; // số phòng vật lý của từng property (tên tab) — mẫu số % OCC (stay-date.md §9)
  roomTypeFixes?: { property: string; from: string; to: string; arrivalFrom: string; arrivalTo: string; note?: string }[];
};

export type PmsStats = {
  rows: number;                                   // dòng dữ liệu trong bảng PMS
  excludedRoomType: number;
  excludedStatus: number;
  bookings: { new: number; modified: number; cancelled: number };
  unmapped: string[];                             // tên Client chưa xếp nhóm
};

/* Cột bắt buộc của bảng PMS — nhận ra tab PMS khi một hàng trong 10 hàng đầu có đủ các cột này. */
export const PMS_HEADER = ['Code', 'Client', 'Arrival', 'Depature', 'Room Type', 'Nights', 'Room Revenue',
  'Adult', 'Child', 'Status', 'BookedDate'] as const;

const norm = (s: unknown): string => String(s ?? '').trim().toLowerCase();

export function findPmsHeader(values: unknown[][], scan = 10): number {
  const need = PMS_HEADER.map(norm);
  for (let i = 0; i < Math.min(scan, values.length); i++) {
    const h = new Set((values[i] ?? []).map(norm));
    if (need.every((c) => h.has(c))) return i;
  }
  return -1;
}

/* Ngày PMS được đọc ở dạng số ngày kiểu Excel/Sheets (SERIAL_NUMBER) để không phụ thuộc định dạng hiển thị.
   Phòng khi ô là chữ: chấp nhận yyyy-mm-dd và dd/mm/yyyy. */
function serialToIso(v: unknown): string {
  const n = typeof v === 'number' ? v : Number(v);
  if (Number.isFinite(n) && n > 20000 && n < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86_400_000).toISOString().slice(0, 10);
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
/* Số phòng vật lý trong ô Room No: các phần ngăn bởi "-" mà phần nào cũng có chữ số (206-207 ⇒ 2). */
export function physRooms(v: unknown): number {
  const parts = String(v ?? '').trim().split(/\s*-\s*/);
  return parts.length > 1 && parts.every((p) => /\d/.test(p)) ? parts.length : 1;
}
const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/* values: cả tab (gồm các dòng tiêu đề báo cáo phía trên); headerRow: chỉ số hàng tiêu đề bảng.
   out: tên cột CMS cần ghi (thứ tự cột của dashboard.json). Trả về bảng 2 chiều có hàng tiêu đề out. */
export function pmsToCms(values: unknown[][], headerRow: number, cfg: PmsConfig, out: string[], property = ''):
  { values: unknown[][]; stats: PmsStats } {
  const head = (values[headerRow] ?? []).map((v) => String(v ?? '').trim());
  const ix = new Map(head.map((h, i) => [h.toLowerCase(), i]));
  const at = (r: unknown[], c: string): unknown => r[ix.get(c.toLowerCase())!];

  const exRT = new Set(cfg.excludeRoomTypes.map(norm)), exST = new Set(cfg.excludeStatuses.map(norm));
  const cancel = norm(cfg.cancelStatus);
  const chan = new Map(Object.entries(cfg.channels).map(([k, v]) => [norm(k), v]));
  const unmapped = new Set<string>();
  const fixes = (cfg.roomTypeFixes ?? []).filter((f) => norm(f.property) === norm(property));
  const roomType = (r: unknown[]): string => {
    const rt = String(at(r, 'Room Type') ?? '').trim(), arr = serialToIso(at(r, 'Arrival'));
    const f = fixes.find((x) => norm(x.from) === norm(rt) && arr >= x.arrivalFrom && arr <= x.arrivalTo);
    return f ? f.to : rt;
  };
  const stats: PmsStats = { rows: 0, excludedRoomType: 0, excludedStatus: 0, bookings: { new: 0, modified: 0, cancelled: 0 }, unmapped: [] };

  // 1–2 · bỏ Dummy room / No Show, gom theo Code (giữ thứ tự xuất hiện)
  const byCode = new Map<string, unknown[][]>();
  for (const r of values.slice(headerRow + 1)) {
    if (!r || !r.some((v) => v !== '' && v != null)) continue;
    stats.rows++;
    if (exRT.has(norm(at(r, 'Room Type')))) { stats.excludedRoomType++; continue; }
    if (exST.has(norm(at(r, 'Status')))) { stats.excludedStatus++; continue; }
    const code = String(at(r, 'Code') ?? '').trim();
    if (!code) continue;
    let a = byCode.get(code);
    if (!a) byCode.set(code, (a = []));
    a.push(r);
  }

  const rows: unknown[][] = [];
  for (const [code, rs] of byCode) {
    const live = rs.filter((r) => norm(at(r, 'Status')) !== cancel);
    // 3 · trạng thái booking
    const status = live.length === 0 ? 'cancelled' : live.length < rs.length ? 'modified' : 'new';
    stats.bookings[status]++;
    // 4 · booking đã sửa: bỏ dòng Cancel (phòng / ngày cũ đã bị thay); booking huỷ: giữ để đếm Booking huỷ
    const keep = status === 'cancelled' ? rs : live;
    // 5 · ngày đặt = BookedDate sớm nhất của mã
    const booked = rs.map((r) => serialToIso(at(r, 'BookedDate'))).filter(Boolean).sort()[0] ?? '';
    // 6 · doanh thu booking = tổng Room Revenue các dòng còn hiệu lực (huỷ = 0)
    const total = live.reduce((s, r) => s + num(at(r, 'Room Revenue')), 0);
    // 7 · ngày huỷ của booking huỷ = LastUpdated muộn nhất của các dòng (Guest Ledger không có cột ngày huỷ;
    //     docs/2-design/alerts.md §5). Chỉ trang Cảnh báo dùng; cột cancelled_date là IGNORE ở các trang khác.
    const cancelled = status === 'cancelled'
      ? rs.map((r) => serialToIso(at(r, 'LastUpdated'))).filter(Boolean).sort().pop() ?? '' : '';
    for (const r of keep) {
      const client = String(at(r, 'Client') ?? '').trim();
      let channel = chan.get(norm(client));
      if (!channel) { channel = cfg.unmapped; if (client) unmapped.add(client); }
      const v: Record<string, unknown> = {
        unique_id: code,
        status,
        created_date: booked,
        checkin_date: serialToIso(at(r, 'Arrival')),
        checkout_date: serialToIso(at(r, 'Depature')),
        room_type_name: roomType(r),
        ota_source: channel,
        occupancy: `A:${num(at(r, 'Adult'))} C:${num(at(r, 'Child'))} I:0`,
        booking_total: total,
        room_night: status === 'cancelled' ? 0 : num(at(r, 'Nights')),
        // doanh thu của RIÊNG dòng phòng này (trang "Theo ngày ở" chia theo từng đêm); huỷ = 0
        stay_revenue: status === 'cancelled' ? 0 : num(at(r, 'Room Revenue')),
        // số phòng vật lý của dòng: phòng ghép ("206-207", "209 - 210") = 2 — tử số % OCC; "Un-Assign" = 1
        stay_rooms: physRooms(at(r, 'Room No')), // booking huỷ cũng giữ: cảnh báo OCC dựng lại sổ năm trước
        cancelled_date: cancelled,
        // doanh thu dòng của booking huỷ — trang Cảnh báo dựng lại "đã có trên sổ" năm trước (alerts.md §4 C)
        cancel_revenue: status === 'cancelled' ? num(at(r, 'Room Revenue')) : 0,
      };
      rows.push(out.map((c) => v[c] ?? ''));
    }
  }
  stats.unmapped = [...unmapped].sort();
  return { values: [out, ...rows], stats };
}
