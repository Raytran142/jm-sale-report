/* Toán của trang "Cảnh báo" (docs/2-design/alerts.md). Không JSX, không DOM, không đọc khoá — chạy ở server
   (app/api/alerts) trên bảng đã chuyển từ Guest Ledger về khung cột CMS (lib/pms.ts), từng property một.
   Mốc T = ngày đặt lớn nhất của property (file PMS import tay, mỗi tab dừng ở một ngày), không phải hôm nay. */

export type AlertsConfig = {
  lastBooking: { minPerYear: number; quantile: number; minDays: number; highFactor: number; channels: string[] };
  pace: { horizons: number[]; lyOffset: number; minLead: number; warn: number; high: number };
  cancel: { window: number; base: number; warnPts: number; highPts: number; minCancels: number };
  // §10 — riêng một kênh (Airbnb): E1 dùng lại lastBooking, E2 dùng lại pace (+ minLy)
  airbnb?: {
    channel: string;
    pace: { minLy: number };
    share: { window: number; base: number; warnPts: number; highPts: number; minBase: number };
    adr: { window: number; base: number; warn: number; high: number; minBookings: number };
  };
  // §11 F — OCC đã đặt của h ngày tới; so năm trước theo điểm %, chưa có năm trước thì so ngưỡng tuyệt đối
  occ?: { horizon: number; warnPts: number; highPts: number; floorWarn: number; floorHigh: number };
};

export type AlertKind = 'room' | 'channel' | 'pace' | 'cancel' | 'occ' | 'airbnb';
export type Level = 'high' | 'warn';

/* Đi tới đâu khi bấm "Xem": trang + bộ lọc (dim = tên cột, khoảng ngày theo ISO). also = lọc thêm một cột khác. */
export type GoFilter = { dim: string; key: string };
export type AlertGo =
  | { page: 'dim'; dim: string; key: string; days: number; also?: GoFilter }
  | { page: 'stay'; from: string; to: string; also?: GoFilter }
  | { page: 'home'; days: number };

export type SaleAlert = {
  id: string;
  kind: AlertKind;
  level: Level;
  property: string;
  subject: string;  // loại phòng / kênh / "30 ngày tới" / "Tỷ lệ huỷ"
  part?: string;    // loại con (Airbnb: Loại phòng / Nhịp bán / Tỷ phần / Giá)
  text: string;     // câu hiển thị
  figure: string;   // số ngắn ở cột "Số liệu"
  score: number;    // mức vượt ngưỡng (1 = đúng ngưỡng) — để sắp
  go: AlertGo;
};
export type Skip = { property: string; kind: AlertKind; subject: string; reason: string };
/* Số theo dõi của từng property (hiện ở cuối trang, kể cả khi không báo — để đối chiếu). */
export type PropInfo = {
  property: string; from: string; to: string;
  pace?: { h: number; cur: number; ly: number; curNights: number; lyNights: number }[];
  cancel?: { c: number; n: number; baseC: number; baseN: number };
  airbnb?: { share: number; baseShare: number; pace: { h: number; cur: number; ly: number }[] };
  occ?: { h: number; cur: number; ly: number | null; rn: number; cap: number; lyRn: number | null };
};
export type AlertsResult = {
  alerts: SaleAlert[];
  skipped: Skip[];
  properties: PropInfo[];
  errors: { property: string; error: string }[];
  computedAt: string;
};

export const KIND_LABEL: Record<AlertKind, string> = {
  room: 'Loại phòng', channel: 'Kênh', pace: 'Nhịp bán', cancel: 'Tỷ lệ huỷ', occ: 'OCC', airbnb: 'Airbnb',
};
export const LEVEL_LABEL: Record<Level, string> = { high: 'Cao', warn: 'Trung bình' };

const DAY = 86_400_000;
const dayOf = (iso: string): number => {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
};
const isoOf = (day: number): string => new Date(day * DAY).toISOString().slice(0, 10);
const ddmm = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const vi = (n: number): string => nf.format(Math.round(n));
const tr = (n: number): string => `${vi(n / 1e6)} tr`;

/* Một dòng phòng, đã gọn (ngày tính bằng số ngày từ 1970). */
type Line = {
  code: string; cancelled: boolean; booked: number; arr: number; nights: number;
  rev: number;              // doanh thu dòng: còn hiệu lực = stay_revenue; huỷ = cancel_revenue
  room: string; channel: string; cancelDay: number | null;
  rooms: number;            // số phòng vật lý (phòng ghép = 2) — tử số OCC
};

export function toLines(values: unknown[][]): Line[] {
  const head = (values[0] ?? []).map((v) => String(v ?? ''));
  const ix = (c: string): number => head.indexOf(c);
  const c = {
    code: ix('unique_id'), status: ix('status'), booked: ix('created_date'), arr: ix('checkin_date'), dep: ix('checkout_date'),
    room: ix('room_type_name'), channel: ix('ota_source'), nights: ix('room_night'), rev: ix('stay_revenue'),
    cdate: ix('cancelled_date'), crev: ix('cancel_revenue'), rooms: ix('stay_rooms'),
  };
  const s = (r: unknown[], i: number): string => (i < 0 ? '' : String(r[i] ?? '').trim());
  const n = (r: unknown[], i: number): number => { const x = Number(i < 0 ? 0 : r[i]); return Number.isFinite(x) ? x : 0; };
  const out: Line[] = [];
  for (const r of values.slice(1)) {
    const booked = s(r, c.booked), arr = s(r, c.arr);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(booked)) continue;
    const cancelled = s(r, c.status) === 'cancelled';
    const a = /^\d{4}-\d{2}-\d{2}$/.test(arr) ? dayOf(arr) : NaN;
    const dep = s(r, c.dep);
    const span = Number.isFinite(a) && /^\d{4}-\d{2}-\d{2}$/.test(dep) ? Math.max(1, dayOf(dep) - a) : 1;
    const cd = s(r, c.cdate);
    out.push({
      code: s(r, c.code), cancelled, booked: dayOf(booked), arr: a,
      // còn hiệu lực: room_night như trang Theo ngày ở; huỷ: room_night = 0 ⇒ suy từ ngày đến / ngày đi
      nights: cancelled ? span : Math.max(1, n(r, c.nights)),
      rev: cancelled ? n(r, c.crev) : n(r, c.rev),
      room: s(r, c.room), channel: s(r, c.channel),
      cancelDay: /^\d{4}-\d{2}-\d{2}$/.test(cd) ? dayOf(cd) : null,
      rooms: n(r, c.rooms) || 1,
    });
  }
  return out;
}

/* Phân vị theo hạng gần nhất: phần tử thứ ⌈q·n⌉ của dãy đã sắp. */
const nearestRank = (sorted: number[], q: number): number =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * q) - 1))] : 0;

/* Nhịp ngày có booking của từng nhóm: ngày từ booking cuối, N = max(minDays, p90 khoảng cách giữa các NGÀY có booking
   trong 365 ngày) — một đoàn 13 booking trong 2 ngày không cho ra nhịp nào. skip = lý do không xét (quá ít ngày). */
function cadence(lines: Line[], T: number, keyOf: (l: Line) => string, cfg: AlertsConfig['lastBooking']) {
  const by = new Map<string, Map<string, number>>(); // nhóm → mã booking → ngày đặt
  for (const l of lines) {
    if (l.cancelled) continue;
    const k = keyOf(l);
    if (!k) continue;
    let m = by.get(k);
    if (!m) by.set(k, (m = new Map()));
    m.set(l.code, l.booked); // mọi dòng của một mã cùng ngày đặt
  }
  return [...by].map(([k, codes]) => {
    const all = [...codes.values()];
    const since = T - Math.max(...all);
    const yr = all.filter((d) => d > T - 365);
    const days = [...new Set(yr)].sort((a, b) => a - b);
    if (days.length < cfg.minPerYear) {
      return { k, since, N: 0, skip: `${vi(yr.length)} booking / ${vi(days.length)} ngày có booking trong 365 ngày (cần ≥ ${cfg.minPerYear} ngày) · booking cuối ${since} ngày trước` };
    }
    const gaps = days.slice(1).map((d, i) => d - days[i]).sort((a, b) => a - b);
    return { k, since, N: Math.max(cfg.minDays, nearestRank(gaps, cfg.quantile)), skip: '' };
  });
}

/* A · B — loại phòng / kênh chưa có booking mới. */
function lastBooking(lines: Line[], T: number, property: string, kind: 'room' | 'channel', dim: string,
  cfg: AlertsConfig['lastBooking'], out: SaleAlert[], skipped: Skip[]) {
  // kênh: chỉ xét các kênh chính trong cfg.channels (rỗng = mọi kênh); các kênh khác không báo, không vào "Không xét"
  const keyOf = kind === 'room' ? (l: Line) => l.room
    : (l: Line) => (!cfg.channels.length || cfg.channels.includes(l.channel) ? l.channel : '');
  const what = kind === 'room' ? 'Loại phòng' : 'Kênh';
  for (const { k, since, N, skip } of cadence(lines, T, keyOf, cfg)) {
    if (skip) { skipped.push({ property, kind, subject: k, reason: skip }); continue; }
    if (since <= N) continue;
    out.push({
      id: `${kind}|${property}|${k}`, kind, level: since >= cfg.highFactor * N ? 'high' : 'warn', property, subject: k,
      text: `${what} ${k} của ${property} đã ${since} ngày chưa có booking mới (thường ≤ ${N} ngày)`,
      figure: `${since} / ${N} ngày`, score: since / N,
      go: { page: 'dim', dim, key: k, days: 90 },
    });
  }
}

/* Doanh thu và đêm theo ngày ở rơi vào (a, b] — mỗi đêm mang doanh thu dòng ÷ số đêm. */
function onBooks(lines: Line[], a: number, b: number, keep: (l: Line) => boolean): { rev: number; nights: number; rn: number } {
  let rev = 0, nights = 0, rn = 0;
  for (const l of lines) {
    if (!Number.isFinite(l.arr) || l.arr > b || l.arr + l.nights - 1 <= a || !keep(l)) continue;
    const lo = Math.max(l.arr, a + 1), hi = Math.min(l.arr + l.nights - 1, b);
    const k = hi - lo + 1;
    if (k <= 0) continue;
    rev += (l.rev / l.nights) * k;
    nights += k;
    rn += k * l.rooms;
  }
  return { rev, nights, rn };
}

/* Đã đặt cho (T, T+h] tính tới T, và cho (ly, ly+h] "như đứng ở ngày ly" — gồm cả booking về sau mới huỷ. */
function paceAt(lines: Line[], T: number, ly: number, h: number, only: (l: Line) => boolean) {
  return {
    cur: onBooks(lines, T, T + h, (l) => only(l) && !l.cancelled && l.booked <= T),
    prev: onBooks(lines, ly, ly + h, (l) => only(l) && l.booked <= ly && (!l.cancelled || (l.cancelDay !== null && l.cancelDay > ly))),
  };
}

/* C · nhịp bán theo ngày ở so với cùng thời điểm năm trước. */
function pace(lines: Line[], T: number, start: number, property: string, cfg: AlertsConfig['pace'], out: SaleAlert[], skipped: Skip[], info: PropInfo) {
  const ly = T - cfg.lyOffset;
  if (start > ly - cfg.minLead) {
    skipped.push({ property, kind: 'pace', subject: 'Mọi khoảng',
      reason: `dữ liệu bắt đầu ${ddmm(isoOf(start))}/${isoOf(start).slice(0, 4)}, cần từ ${ddmm(isoOf(ly - cfg.minLead))}/${isoOf(ly - cfg.minLead).slice(0, 4)} để có đủ năm trước` });
    return;
  }
  for (const h of cfg.horizons) {
    const { cur, prev } = paceAt(lines, T, ly, h, () => true);
    const subject = `${h} ngày tới`;
    (info.pace ??= []).push({ h, cur: Math.round(cur.rev), ly: Math.round(prev.rev), curNights: cur.nights, lyNights: prev.nights });
    if (prev.rev <= 0) {
      skipped.push({ property, kind: 'pace', subject, reason: 'năm trước không có doanh thu đã đặt cho kỳ này' });
      continue;
    }
    const d = cur.rev / prev.rev - 1;
    if (d > -cfg.warn) continue;
    const p = Math.round(-d * 100);
    out.push({
      id: `pace|${property}|${h}`, kind: 'pace', level: d <= -cfg.high ? 'high' : 'warn', property, subject,
      text: `Doanh thu đã đặt cho ${h} ngày tới của ${property} thấp hơn cùng kỳ năm trước ${p}% (${tr(cur.rev)} so với ${tr(prev.rev)}; đêm phòng ${vi(cur.nights)} so với ${vi(prev.nights)})`,
      figure: `−${p}%`, score: -d / cfg.warn,
      go: { page: 'stay', from: isoOf(T + 1), to: isoOf(T + h) },
    });
  }
}

/* D · tỷ lệ huỷ (huỷ theo ngày huỷ ÷ đặt mới) 30 ngày so với 90 ngày trước đó. */
function cancelRate(lines: Line[], T: number, property: string, cfg: AlertsConfig['cancel'], out: SaleAlert[], skipped: Skip[], info: PropInfo) {
  const bk = new Map<string, { booked: number; cancelled: boolean; cancelDay: number | null }>();
  for (const l of lines) if (!bk.has(l.code)) bk.set(l.code, { booked: l.booked, cancelled: l.cancelled, cancelDay: l.cancelDay });
  const rate = (a: number, b: number) => {
    let c = 0, n = 0;
    for (const x of bk.values()) {
      if (x.booked > a && x.booked <= b) n++;
      if (x.cancelled && x.cancelDay !== null && x.cancelDay > a && x.cancelDay <= b) c++;
    }
    return { c, n, r: n ? c / n : NaN };
  };
  const now = rate(T - cfg.window, T), base = rate(T - cfg.window - cfg.base, T - cfg.window);
  info.cancel = { c: now.c, n: now.n, baseC: base.c, baseN: base.n };
  if (!now.n || !base.n) {
    skipped.push({ property, kind: 'cancel', subject: 'Tỷ lệ huỷ', reason: 'không có booking mới trong kỳ so' });
    return;
  }
  const pts = (now.r - base.r) * 100;
  if (now.c < cfg.minCancels || pts < cfg.warnPts) return;
  out.push({
    id: `cancel|${property}`, kind: 'cancel', level: pts >= cfg.highPts ? 'high' : 'warn', property, subject: 'Tỷ lệ huỷ',
    text: `Tỷ lệ huỷ ${cfg.window} ngày của ${property} là ${Math.round(now.r * 100)}%, tăng ${Math.round(pts)} điểm so với ${cfg.base} ngày trước (${Math.round(base.r * 100)}%) — ${vi(now.c)} huỷ / ${vi(now.n)} đặt mới`,
    figure: `+${Math.round(pts)} điểm`, score: pts / cfg.warnPts,
    go: { page: 'home', days: cfg.window },
  });
}

/* §11 F · OCC đã đặt cho h ngày tới. Mẫu số = số phòng × số đêm từ ngày mở bán (ngày đến sớm nhất, như trang Theo ngày ở). */
function occAlert(lines: Line[], T: number, start: number, property: string, rooms: number | undefined, cfg: AlertsConfig,
  out: SaleAlert[], skipped: Skip[], info: PropInfo) {
  const oc = cfg.occ!, h = oc.horizon, subject = `${h} ngày tới`;
  if (!rooms) { skipped.push({ property, kind: 'occ', subject, reason: 'chưa có số phòng (pms.rooms)' }); return; }
  let open = Infinity;
  for (const l of lines) if (!l.cancelled && Number.isFinite(l.arr) && l.arr < open) open = l.arr;
  const cap = (a: number) => rooms * Math.max(0, a + h - Math.max(a + 1, open) + 1); // đêm (a, a+h]
  const ly = T - cfg.pace.lyOffset;
  const { cur, prev } = paceAt(lines, T, ly, h, () => true);
  const c0 = cap(T), cOcc = c0 ? cur.rn / c0 : 0;
  const hasLy = start <= ly - cfg.pace.minLead && cap(ly) > 0;
  const lOcc = hasLy ? prev.rn / cap(ly) : null;
  info.occ = { h, cur: cOcc, ly: lOcc, rn: cur.rn, cap: c0, lyRn: hasLy ? prev.rn : null };
  const p = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')}%`;
  const go: AlertGo = { page: 'stay', from: isoOf(T + 1), to: isoOf(T + h) };
  if (lOcc !== null) {
    const pts = (lOcc - cOcc) * 100;
    if (pts < oc.warnPts) return;
    out.push({
      id: `occ|${property}`, kind: 'occ', level: pts >= oc.highPts ? 'high' : 'warn', property, subject,
      text: `OCC đã đặt cho ${h} ngày tới của ${property} là ${p(cOcc)}, thấp hơn cùng kỳ năm trước ${Math.round(pts)} điểm (${p(lOcc)}; ${vi(cur.rn)} / ${vi(c0)} đêm phòng)`,
      figure: `−${Math.round(pts)} điểm`, score: pts / oc.warnPts, go,
    });
    return;
  }
  // chưa đủ năm trước ⇒ so ngưỡng tuyệt đối
  if (cOcc >= oc.floorWarn) return;
  out.push({
    id: `occ|${property}`, kind: 'occ', level: cOcc < oc.floorHigh ? 'high' : 'warn', property, subject,
    text: `OCC đã đặt cho ${h} ngày tới của ${property} là ${p(cOcc)}, dưới mức ${Math.round(oc.floorWarn * 100)}% (chưa đủ dữ liệu năm trước để so; ${vi(cur.rn)} / ${vi(c0)} đêm phòng)`,
    figure: p(cOcc), score: cOcc > 0 ? oc.floorWarn / cOcc : 10, go,
  });
}

/* §10 · cảnh báo riêng một kênh (Airbnb). Mọi số chỉ trên dòng có kênh = a.channel. */
function airbnb(lines: Line[], T: number, start: number, property: string, cfg: AlertsConfig, dims: { room: string; channel: string },
  out: SaleAlert[], skipped: Skip[], info: PropInfo) {
  const a = cfg.airbnb!;
  const ch = a.channel;
  const isCh = (l: Line) => l.channel === ch;
  const also = { dim: dims.channel, key: ch };
  const mine = lines.filter(isCh);
  const push = (x: Omit<SaleAlert, 'kind' | 'property'>) => out.push({ ...x, kind: 'airbnb', property });
  const skip = (subject: string, reason: string) => skipped.push({ property, kind: 'airbnb', subject, reason });

  // E1 · loại phòng chưa có booking của kênh mới
  const lb = cfg.lastBooking;
  for (const { k, since, N, skip: why } of cadence(mine, T, (l) => l.room, lb)) {
    if (why) { skip(`Loại phòng · ${k}`, why); continue; }
    if (since <= N) continue;
    push({
      id: `airbnb-room|${property}|${k}`, level: since >= lb.highFactor * N ? 'high' : 'warn', subject: k, part: 'Loại phòng',
      text: `Loại phòng ${k} của ${property} đã ${since} ngày chưa có booking ${ch} mới (thường ≤ ${N} ngày)`,
      figure: `${since} / ${N} ngày`, score: since / N,
      go: { page: 'dim', dim: dims.room, key: k, days: 90, also },
    });
  }

  // E3 · tỷ phần doanh thu đặt mới của kênh — theo ngày đặt, dòng chưa huỷ
  const sh = a.share;
  const share = (lo: number, hi: number) => {
    let all = 0, me = 0;
    for (const l of lines) if (!l.cancelled && l.booked > lo && l.booked <= hi) { all += l.rev; if (isCh(l)) me += l.rev; }
    return all > 0 ? me / all : NaN;
  };
  const sNow = share(T - sh.window, T), sBase = share(T - sh.window - sh.base, T - sh.window);
  info.airbnb = { share: sNow, baseShare: sBase, pace: [] };
  if (!(sBase >= sh.minBase)) skip('Tỷ phần', `tỷ phần ${sh.base} ngày trước ${Number.isFinite(sBase) ? Math.round(sBase * 100) : 0}% (cần ≥ ${Math.round(sh.minBase * 100)}%)`);
  else {
    const pts = (sBase - sNow) * 100;
    if (pts >= sh.warnPts) push({
      id: `airbnb-share|${property}`, level: pts >= sh.highPts ? 'high' : 'warn', subject: 'Tỷ phần', part: 'Tỷ phần',
      text: `Tỷ phần doanh thu ${ch} của ${property} ${sh.window} ngày qua là ${Math.round(sNow * 100)}%, giảm ${Math.round(pts)} điểm so với ${sh.base} ngày trước (${Math.round(sBase * 100)}%)`,
      figure: `−${Math.round(pts)} điểm`, score: pts / sh.warnPts,
      go: { page: 'dim', dim: dims.channel, key: ch, days: sh.window + sh.base },
    });
  }

  // E4 · giá phòng (doanh thu ÷ đêm) theo loại phòng, theo ngày đặt
  const ad = a.adr;
  const adr = (lo: number, hi: number) => {
    const m = new Map<string, { rev: number; nights: number; codes: Set<string> }>();
    for (const l of mine) {
      if (l.cancelled || l.booked <= lo || l.booked > hi || !l.room) continue;
      let x = m.get(l.room);
      if (!x) m.set(l.room, (x = { rev: 0, nights: 0, codes: new Set() }));
      x.rev += l.rev; x.nights += l.nights; x.codes.add(l.code);
    }
    return m;
  };
  const now = adr(T - ad.window, T), base = adr(T - ad.window - ad.base, T - ad.window);
  for (const [k, x] of now) {
    const b = base.get(k);
    if (x.codes.size < ad.minBookings || !b || b.codes.size < ad.minBookings) continue; // ít booking: không báo, không liệt kê
    const p1 = x.rev / x.nights, p0 = b.rev / b.nights, d = p1 / p0 - 1;
    if (d > -ad.warn) continue;
    const p = Math.round(-d * 100);
    push({
      id: `airbnb-adr|${property}|${k}`, level: d <= -ad.high ? 'high' : 'warn', subject: k, part: 'Giá',
      text: `Giá phòng ${ch} của ${k} ở ${property} (đặt ${ad.window} ngày qua) là ${vi(p1 / 1e3)}k/đêm, thấp hơn ${ad.base} ngày trước ${p}% (${vi(p0 / 1e3)}k; ${x.codes.size} so với ${b.codes.size} booking)`,
      figure: `−${p}%`, score: -d / ad.warn,
      go: { page: 'dim', dim: dims.room, key: k, days: ad.window, also },
    });
  }

  // E2 · nhịp bán của kênh so với cùng kỳ năm trước
  const pc = cfg.pace, ly = T - pc.lyOffset;
  if (start > ly - pc.minLead) { skip('Nhịp bán', 'thiếu dữ liệu năm trước (như cảnh báo Nhịp bán)'); return; }
  for (const h of pc.horizons) {
    const { cur, prev } = paceAt(lines, T, ly, h, isCh);
    info.airbnb.pace.push({ h, cur: Math.round(cur.rev), ly: Math.round(prev.rev) });
    if (prev.rev < a.pace.minLy) { skip(`Nhịp bán · ${h} ngày tới`, `năm trước chỉ ${tr(prev.rev)} doanh thu ${ch} (cần ≥ ${tr(a.pace.minLy)})`); continue; }
    const d = cur.rev / prev.rev - 1;
    if (d > -pc.warn) continue;
    const p = Math.round(-d * 100);
    push({
      id: `airbnb-pace|${property}|${h}`, level: d <= -pc.high ? 'high' : 'warn', subject: `${h} ngày tới`, part: 'Nhịp bán',
      text: `Doanh thu ${ch} đã đặt cho ${h} ngày tới của ${property} thấp hơn cùng kỳ năm trước ${p}% (${tr(cur.rev)} so với ${tr(prev.rev)})`,
      figure: `−${p}%`, score: -d / pc.warn,
      go: { page: 'stay', from: isoOf(T + 1), to: isoOf(T + h), also },
    });
  }
}

/* Mọi cảnh báo của một property. values = bảng khung CMS (hàng đầu là tiêu đề) từ pmsToCms. */
export function propertyAlerts(property: string, values: unknown[][], cfg: AlertsConfig, dims: { room: string; channel: string }, rooms?: number):
  { alerts: SaleAlert[]; skipped: Skip[]; info: PropInfo | null } {
  const lines = toLines(values);
  const alerts: SaleAlert[] = [], skipped: Skip[] = [];
  if (!lines.length) return { alerts, skipped, info: null };
  let T = -Infinity, start = Infinity;
  for (const l of lines) { if (l.booked > T) T = l.booked; if (l.booked < start) start = l.booked; }
  const info: PropInfo = { property, from: isoOf(start), to: isoOf(T) };
  lastBooking(lines, T, property, 'room', dims.room, cfg.lastBooking, alerts, skipped);
  lastBooking(lines, T, property, 'channel', dims.channel, cfg.lastBooking, alerts, skipped);
  pace(lines, T, start, property, cfg.pace, alerts, skipped, info);
  cancelRate(lines, T, property, cfg.cancel, alerts, skipped, info);
  if (cfg.occ) occAlert(lines, T, start, property, rooms, cfg, alerts, skipped, info);
  if (cfg.airbnb) airbnb(lines, T, start, property, cfg, dims, alerts, skipped, info);
  return { alerts, skipped, info };
}

export const sortAlerts = (a: SaleAlert[]): SaleAlert[] =>
  [...a].sort((x, y) => (x.level === y.level ? y.score - x.score : x.level === 'high' ? -1 : 1));
