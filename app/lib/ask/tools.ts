/* Công cụ của trang "Hỏi AI" (docs/2-design/ask-ai.md §4). CHỈ chạy ở server.
   Claude không tự cộng số: mọi con số đến từ đây, tính bằng đúng code của dashboard
   (agg/group của lib/aggregate.ts cho ngày đặt, stayTotals của lib/stay.ts cho ngày ở) ⇒ khớp data-rules.md.
   Kết quả chỉ có số tổng hợp và tên nhóm — không có dòng booking, mã booking hay thông tin khách. */
import 'server-only';
import type Anthropic from '@anthropic-ai/sdk';
import { agg } from '../aggregate';
import { FILTER_DIM, PRIMARY, SECONDARY } from '../config';
import { DAY, isoAt, isoToUtc } from '../format';
import { shiftMonth } from '../monthly';
import { stayTotals } from '../stay';
import { loadData } from '../data-source';
import type { Meta, Row } from '../types';

type Loaded = { rows: Row[]; meta: Meta };
type Dim = 'room_type' | 'channel' | 'status';
const COL: Record<Dim, string> = { room_type: SECONDARY, channel: PRIMARY, status: FILTER_DIM ?? 'status' };
const DIM_VI: Record<Dim, string> = { room_type: 'loại phòng', channel: 'kênh', status: 'trạng thái' };
const STATUS_VI: Record<string, string> = { new: 'mới', modified: 'đã sửa', cancelled: 'đã huỷ' };

/* Dữ liệu đọc một lần cho mỗi câu hỏi (một request /api/ask), dùng lại qua các lượt gọi công cụ. */
export class AskData {
  private tabs = new Map<string, Promise<Loaded>>();
  private names: Promise<string[]> | null = null;

  constructor(private readonly current: string | null) {}

  properties(): Promise<string[]> {
    this.names ??= this.load(this.current).then((d) => d.meta.properties);
    return this.names;
  }

  load(property: string | null): Promise<Loaded> {
    const key = property ?? '';
    let p = this.tabs.get(key);
    if (!p) {
      p = loadData(property).then((d) => {
        if (!this.tabs.has(d.meta.property)) this.tabs.set(d.meta.property, Promise.resolve(d));
        return d;
      });
      this.tabs.set(key, p);
    }
    return p;
  }
}

/* ── Định nghĩa công cụ gửi cho Claude (giữ nguyên từng byte giữa các request để cache prompt) ── */
export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: 'list_values',
    description:
      'Liệt kê giá trị có trong dữ liệu để dùng đúng tên khi gọi query_metrics. ' +
      'dimension = "property": danh sách khách sạn. dimension = "room_type" / "channel" / "status": các loại phòng / kênh bán / trạng thái booking ' +
      'của một khách sạn, kèm số booking của mỗi giá trị, và khoảng ngày có dữ liệu (ngày đặt đầu–cuối, đêm ở đầu–cuối). ' +
      'Luôn gọi trước khi lọc theo loại phòng hoặc kênh, để đổi cách gọi của người dùng (vd. "3br seaview") thành tên chính xác.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        dimension: { type: 'string', enum: ['property', 'room_type', 'channel', 'status'] },
        property: { type: 'string', description: 'Tên khách sạn. Bỏ trống ("") khi dimension = "property".' },
      },
      required: ['dimension', 'property'],
      additionalProperties: false,
    },
  },
  {
    name: 'query_metrics',
    description:
      'Tính chỉ số bán phòng theo đúng quy tắc của dashboard. Trả về dòng tổng và (nếu có group_by) từng nhóm. ' +
      'date_basis = "booking": theo NGÀY ĐẶT — trả revenue (doanh thu booking, không gồm booking huỷ), bookings (số booking, GỒM cả booking huỷ), ' +
      'cancelled (số booking huỷ), room_nights (không gồm huỷ), adr (= revenue / room_nights). ' +
      'date_basis = "stay": theo NGÀY Ở (đêm ở nằm trong khoảng, doanh thu chia đều theo đêm) — trả revenue, room_nights, bookings (booking có ít nhất một đêm trong khoảng), adr; không có cancelled. ' +
      'Bộ lọc là danh sách tên chính xác lấy từ list_values; danh sách rỗng = không lọc. from/to dạng YYYY-MM-DD, tính cả hai đầu.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        properties: { type: 'array', items: { type: 'string' }, description: 'Một hoặc nhiều khách sạn.' },
        date_basis: { type: 'string', enum: ['booking', 'stay'] },
        from: { type: 'string', description: 'YYYY-MM-DD' },
        to: { type: 'string', description: 'YYYY-MM-DD' },
        room_types: { type: 'array', items: { type: 'string' } },
        channels: { type: 'array', items: { type: 'string' } },
        statuses: { type: 'array', items: { type: 'string' }, description: 'Trạng thái booking: new, modified, cancelled.' },
        group_by: { type: 'string', enum: ['none', 'room_type', 'channel', 'status', 'month', 'property'] },
      },
      required: ['properties', 'date_basis', 'from', 'to', 'room_types', 'channels', 'statuses', 'group_by'],
      additionalProperties: false,
    },
  },
];

/* ── Kiểm tra đầu vào (không tin hẳn vào schema) ── */
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isIso = (s: unknown): s is string => typeof s === 'string' && ISO.test(s) && !Number.isNaN(isoToUtc(s));
const strs = (v: unknown): string[] | null => (Array.isArray(v) && v.every((x) => typeof x === 'string') ? v.map((x) => x.trim()).filter(Boolean) : null);
const norm = (s: string): string => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

class ToolError extends Error {}

/* Đổi tên người dùng / Claude đưa vào thành tên đúng trong dữ liệu (không phân biệt hoa thường, khoảng trắng). */
function resolve(wanted: string[], available: string[], what: string): string[] {
  const by = new Map(available.map((v) => [norm(v), v]));
  const out: string[] = [], bad: string[] = [];
  for (const w of wanted) {
    const hit = by.get(norm(w));
    if (hit) out.push(hit); else bad.push(w);
  }
  if (bad.length) {
    throw new ToolError(`Không có ${what} ${bad.map((b) => `"${b}"`).join(', ')}. Các giá trị có: ${available.map((v) => `"${v}"`).join(', ')}.`);
  }
  return out;
}

const distinct = (rows: Row[], col: string): string[] => [...new Set(rows.map((r) => r.d[col] ?? ''))].filter(Boolean).sort();

function bounds(d: Loaded) {
  let lo = Infinity, hi = -Infinity;
  for (const r of d.rows) if (r.s) { lo = Math.min(lo, r.s[0]); hi = Math.max(hi, r.s[0] + r.s[1] - 1); }
  return {
    booking_from: d.meta.from,
    booking_to: d.meta.to,
    stay_from: Number.isFinite(lo) ? isoAt(d.meta.from, lo) : null,
    stay_to: Number.isFinite(hi) ? isoAt(d.meta.from, hi) : null,
  };
}

async function listValues(data: AskData, input: Record<string, unknown>) {
  const dimension = input.dimension;
  const props = await data.properties();
  if (dimension === 'property') return { properties: props };
  if (dimension !== 'room_type' && dimension !== 'channel' && dimension !== 'status') throw new ToolError('dimension không hợp lệ');
  const [property] = resolve([String(input.property ?? '')], props, 'khách sạn');
  const d = await data.load(property);
  const col = COL[dimension];
  const count = new Map<string, number>();
  for (const r of d.rows) count.set(r.d[col] ?? '', (count.get(r.d[col] ?? '') ?? 0) + (r.m.booking_count ?? 0));
  const values = distinct(d.rows, col).map((v) => ({
    value: v,
    ...(dimension === 'status' && STATUS_VI[v] ? { meaning: STATUS_VI[v] } : {}),
    bookings: count.get(v) ?? 0,
  }));
  return { property, dimension, values, data_range: bounds(d) };
}

/* Số tròn cho gọn: tiền về đồng, ADR về đồng. */
const r0 = (n: number): number => Math.round(n);

function bookingFigures(rows: Row[]) {
  const a = agg(rows);
  const revenue = a.booking_total ?? 0, nights = a.room_night ?? 0;
  return {
    revenue: r0(revenue),
    bookings: a.booking_count ?? 0,
    cancelled: a.booking_cancelled ?? 0,
    room_nights: nights,
    adr: nights ? r0(revenue / nights) : null,
  };
}

function stayFigures(rows: Row[], from: string, a: string, b: string) {
  const s = stayTotals(rows, from, SECONDARY, a, b);
  return { revenue: r0(s.rev), bookings: s.bookings, room_nights: s.nights, adr: s.nights ? r0(s.rev / s.nights) : null };
}

/* Các tháng (yyyy-mm) mà khoảng [a, b] chạm tới, kèm phần giao. */
function monthSlices(a: string, b: string): { k: string; from: string; to: string }[] {
  const out: { k: string; from: string; to: string }[] = [];
  for (let k = a.slice(0, 7); k <= b.slice(0, 7); k = shiftMonth(k, 1)) {
    const end = new Date(isoToUtc(`${shiftMonth(k, 1)}-01`) - DAY).toISOString().slice(0, 10);
    out.push({ k, from: a > `${k}-01` ? a : `${k}-01`, to: b < end ? b : end });
  }
  return out;
}

async function queryMetrics(data: AskData, input: Record<string, unknown>) {
  const basis = input.date_basis;
  if (basis !== 'booking' && basis !== 'stay') throw new ToolError('date_basis phải là "booking" hoặc "stay"');
  if (!isIso(input.from) || !isIso(input.to)) throw new ToolError('from / to phải có dạng YYYY-MM-DD');
  const from = input.from, to = input.to;
  if (from > to) throw new ToolError('from phải ≤ to');
  const groupBy = String(input.group_by ?? 'none');
  if (!['none', 'room_type', 'channel', 'status', 'month', 'property'].includes(groupBy)) throw new ToolError('group_by không hợp lệ');

  const wantedProps = strs(input.properties);
  if (!wantedProps?.length) throw new ToolError('Cần ít nhất một khách sạn trong properties');
  const props = resolve(wantedProps, await data.properties(), 'khách sạn');
  const filters = { room_type: strs(input.room_types) ?? [], channel: strs(input.channels) ?? [], status: strs(input.statuses) ?? [] };
  if (basis === 'stay' && filters.status.includes('cancelled')) {
    throw new ToolError('Theo ngày ở, booking huỷ không có đêm ở nên không lọc được trạng thái "cancelled"');
  }

  const results: { property: string; total: Record<string, number | null>; groups?: unknown[]; notes: string[] }[] = [];
  for (const property of props) {
    const d = await data.load(property);
    // tên trong bộ lọc phải có trong khách sạn này
    const pick: Partial<Record<Dim, Set<string>>> = {};
    for (const dim of ['room_type', 'channel', 'status'] as Dim[]) {
      if (filters[dim].length) pick[dim] = new Set(resolve(filters[dim], distinct(d.rows, COL[dim]), `${DIM_VI[dim]} (${property})`));
    }
    const dimOk = (r: Row) => (['room_type', 'channel', 'status'] as Dim[]).every((dim) => !pick[dim] || pick[dim]!.has(r.d[COL[dim]] ?? ''));
    const range = bounds(d);
    const notes: string[] = [];

    if (basis === 'booking') {
      const rows = d.rows.filter((r) => r.date >= from && r.date <= to && dimOk(r));
      if (to > range.booking_to) notes.push(`Dữ liệu ngày đặt của ${property} chỉ tới ${range.booking_to}; phần sau đó chưa có.`);
      if (from < range.booking_from) notes.push(`Dữ liệu ngày đặt của ${property} bắt đầu từ ${range.booking_from}.`);
      let groups: { key: string; [k: string]: unknown }[] | undefined;
      if (groupBy === 'month') {
        groups = monthSlices(from, to).map((m) => ({ key: m.k, ...bookingFigures(rows.filter((r) => r.date >= m.from && r.date <= m.to)) }));
      } else if (groupBy === 'room_type' || groupBy === 'channel' || groupBy === 'status') {
        const col = COL[groupBy];
        groups = distinct(rows, col).map((k) => ({ key: k, ...bookingFigures(rows.filter((r) => r.d[col] === k)) }))
          .sort((a, b) => (b.revenue as number) - (a.revenue as number));
      }
      results.push({ property, total: bookingFigures(rows), ...(groups ? { groups } : {}), notes });
    } else {
      const rows = d.rows.filter(dimOk);
      if (range.stay_to && to > range.stay_to) notes.push(`Đêm ở cuối cùng đã có booking của ${property} là ${range.stay_to}; số của kỳ tương lai là doanh thu ĐÃ ĐẶT tới ngày ${range.booking_to}, còn tăng khi có booking mới.`);
      let groups: { key: string; [k: string]: unknown }[] | undefined;
      if (groupBy === 'month') {
        groups = monthSlices(from, to).map((m) => ({ key: m.k, ...stayFigures(rows, d.meta.from, m.from, m.to) }));
      } else if (groupBy === 'room_type' || groupBy === 'channel' || groupBy === 'status') {
        const col = COL[groupBy];
        groups = distinct(rows, col).map((k) => ({ key: k, ...stayFigures(rows.filter((r) => r.d[col] === k), d.meta.from, from, to) }))
          .filter((g) => (g.room_nights as number) > 0)
          .sort((a, b) => (b.revenue as number) - (a.revenue as number));
      }
      results.push({ property, total: stayFigures(rows, d.meta.from, from, to), ...(groups ? { groups } : {}), notes });
    }
  }

  const applied = Object.fromEntries(Object.entries(filters).filter(([, v]) => v.length));
  const out: Record<string, unknown> = { date_basis: basis, from, to, filters: applied, results };
  if (groupBy === 'property' || props.length > 1) {
    // dòng cộng của mọi khách sạn: cộng các số cộng được, ADR tính lại từ tổng
    const sum = (k: string) => results.reduce((s, r) => s + (r.total[k] ?? 0), 0);
    const revenue = sum('revenue'), nights = sum('room_nights');
    out.all_properties = {
      revenue, bookings: sum('bookings'), room_nights: nights, adr: nights ? r0(revenue / nights) : null,
      ...(basis === 'booking' ? { cancelled: sum('cancelled') } : {}),
    };
  }
  if (filters.room_type.length && basis === 'booking') {
    out.note_room_type = 'Theo ngày đặt, booking có nhiều loại phòng được tính trọn vào loại phòng của dòng đầu (giống dashboard).';
  }
  return out;
}

/* Tóm tắt một lượt gọi công cụ cho phần "Cách tính" trên giao diện. */
export function describeCall(name: string, input: Record<string, unknown>): string {
  if (name === 'list_values') {
    return input.dimension === 'property' ? 'Tra danh sách khách sạn'
      : `Tra ${DIM_VI[input.dimension as Dim] ?? input.dimension} của ${input.property}`;
  }
  const parts = [
    (strs(input.properties) ?? []).join(', '),
    input.date_basis === 'stay' ? 'theo ngày ở' : 'theo ngày đặt',
    `${fmtDate(input.from)} → ${fmtDate(input.to)}`,
  ];
  const f = (k: string, label: string) => { const v = strs(input[k]); if (v?.length) parts.push(`${label}: ${v.join(', ')}`); };
  f('room_types', 'loại phòng'); f('channels', 'kênh'); f('statuses', 'trạng thái');
  if (input.group_by && input.group_by !== 'none') {
    const g: Record<string, string> = { room_type: 'loại phòng', channel: 'kênh', status: 'trạng thái', month: 'tháng', property: 'khách sạn' };
    parts.push(`chia theo ${g[String(input.group_by)] ?? input.group_by}`);
  }
  return `Tính chỉ số · ${parts.join(' · ')}`;
}
const fmtDate = (v: unknown): string => (isIso(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : String(v));

/* Chạy một công cụ. Lỗi do đầu vào trả về is_error để Claude sửa và gọi lại; lỗi đọc dữ liệu cũng vậy. */
export async function runTool(data: AskData, name: string, input: unknown): Promise<{ content: string; isError: boolean }> {
  const args = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  try {
    const res = name === 'list_values' ? await listValues(data, args)
      : name === 'query_metrics' ? await queryMetrics(data, args)
      : (() => { throw new ToolError(`Không có công cụ ${name}`); })();
    return { content: JSON.stringify(res), isError: false };
  } catch (e) {
    return { content: e instanceof Error ? e.message : 'Lỗi không xác định', isError: true };
  }
}
