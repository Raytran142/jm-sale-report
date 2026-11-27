/* Trang "Theo ngày ở" (docs/2-design/stay-date.md) — doanh thu và đêm phòng rơi vào tháng khách THỰC SỰ ở,
   bổ sung cho trục ngày đặt của các trang khác. Bỏ qua khoảng ngày của bộ lọc (có trục tháng riêng), giữ bộ lọc
   kênh / loại phòng / trạng thái. Tháng hiện tại và tương lai là "đã đặt" (on-the-books) — còn tăng. */
import { labelOf, lower, PRIMARY } from '@/lib/config';
import { money, nowVN, vi } from '@/lib/format';
import type { IconName } from '@/lib/icons';
import { change, monthLabel, monthLong, shiftMonth, yearAgoKey } from '@/lib/monthly';
import { adr, lead, type StayData, type StayMonth } from '@/lib/stay';
import { LGD1, seriesColor, type Layout } from '@/lib/tokens';
import { ChartCard, Legend, MetricSeg } from '../ChartCard';
import { Icon } from '../Icon';
import { MonthBars } from '../charts/MonthBars';
import { RankBars } from '../charts/RankBars';
import { SparkLine } from '../charts/SparkLine';
import { Delta, signed } from './TimePage';
import { short } from './OverviewPage';

export type StayMode = 'rev' | 'nights';
const MODE_LABEL: Record<StayMode, string> = { rev: 'Doanh thu ở', nights: 'Đêm ở' };
const fm = (mode: StayMode) => (v: number) => (mode === 'rev' ? money(v) : vi(Math.round(v)));

export const thisMonth = (): string => nowVN().toISOString().slice(0, 7);

/* Tháng mặc định: tháng hiện tại nếu có trong dữ liệu, không thì tháng ở cuối cùng. */
export function defaultStayMonth(sd: StayData): string {
  const k = thisMonth();
  return sd.months.some((m) => m.k === k) ? k : sd.months[sd.months.length - 1]?.k ?? '';
}

type Kpi = { label: string; icon: IconName; v: (m: StayMonth) => number | null; f: (v: number) => string; better?: string };
const KPIS: Kpi[] = [
  { label: 'Doanh thu ở', icon: 'coins', v: (m) => m.rev, f: money },
  { label: 'Đêm ở', icon: 'clock', v: (m) => m.nights, f: (v) => vi(Math.round(v)) },
  { label: 'ADR (theo ngày ở)', icon: 'gauge', v: (m) => adr(m), f: money },
  { label: 'Booking có ở', icon: 'circle-check', v: (m) => m.bookings, f: (v) => vi(Math.round(v)) },
  { label: 'Đặt trước TB (ngày)', icon: 'trending-up', v: (m) => lead(m), f: (v) => vi(v, 0), better: 'none' },
];

function StayKpis({ sd, sel, kpiW }: { sd: StayData; sel: string; kpiW: number }) {
  const idx = new Map(sd.months.map((m) => [m.k, m]));
  const cur = idx.get(sel), ly = idx.get(yearAgoKey(sel));
  if (!cur) return <div id="kpis" />;
  const otb = sel >= thisMonth();
  return (
    <div id="kpis">
      {KPIS.map((k) => {
        const v = k.v(cur), lv = ly ? k.v(ly) : null;
        const values = sd.months.map((m) => k.v(m));
        const known = values.filter((x): x is number => x !== null);
        const base = known.length ? known.reduce((s, x) => s + x, 0) / known.length : null;
        const yoy = v === null ? null : change(v, lv);
        return (
          <div className="card kpi" key={k.label}>
            <div className="kl"><Icon name={k.icon} className="lu-sm" />{k.label}</div>
            {/* tháng đã đặt (chưa trọn) so với tháng đã trọn của năm trước: hiện số nhưng không tô xanh / đỏ */}
            <div className="kv">{v === null ? '—' : k.f(v)}{k.better === 'none' || otb ? <span className="del n">{signed(yoy)}</span> : <Delta d={yoy} />}</div>
            <div className="kspark"><SparkLine w={kpiW - 28} h={34} values={values} color="var(--series-2)" base={base} /></div>
            <div className="ks"><Icon name="clock" className="lu-xs" />
              {ly && lv !== null ? `YoY so với ${monthLabel(ly.k)}: ${k.f(lv)}` : `chưa có dữ liệu ${monthLabel(yearAgoKey(sel))}`}{otb ? ' · đã đặt, còn tăng' : ''}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function StayPage({ sd, L, sel, onSel, mode, onMode }: {
  sd: StayData;
  L: Layout;
  sel: string;
  onSel: (k: string) => void;
  mode: StayMode;
  onMode: (m: StayMode) => void;
}) {
  const f = fm(mode);
  const val = (o: { rev: number; nights: number }) => (mode === 'rev' ? o.rev : o.nights);
  const idx = new Map(sd.months.map((m) => [m.k, m]));
  const now = thisMonth();
  const cur = idx.get(sel);
  const dl = lower(labelOf(PRIMARY));
  const seg = <MetricSeg value={mode} onChange={(k) => onMode(k as StayMode)}
                         options={[{ k: 'rev', label: 'Doanh thu' }, { k: 'nights', label: 'Đêm ở' }]} />;

  const bars = sd.months.map((m) => {
    const ly = idx.get(yearAgoKey(m.k));
    const lyv = ly && (ly.nights || ly.rev) ? val(ly) : null;
    return {
      k: m.k, label: m.label, v: val(m), ly: lyv, partial: m.k >= now,
      title: monthLong(m.k) + (m.k >= now ? ' (đã đặt, còn tăng)' : ''),
      tip: [
        { name: MODE_LABEL[mode], color: 'var(--focus)', v: f(val(m)) },
        { name: 'Cùng kỳ năm trước', color: 'var(--ink)', v: lyv === null ? 'chưa có dữ liệu' : `${f(lyv)} (${signed(change(val(m), lyv))})` },
      ],
    };
  });

  const chans = cur ? Object.entries(cur.byDim).map(([k, o]) => ({ k, v: val(o) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 7) : [];

  // Ma trận đặt × ở: 6 tháng ở quanh tháng đang chọn (3 trước, 2 sau); hàng = tháng đặt mới nhất lên đầu
  const cols = [-3, -2, -1, 0, 1, 2].map((d) => shiftMonth(sel, d)).filter((k) => idx.has(k));
  const rowsM = [...sd.matrix.keys()].filter((b) => cols.some((c) => (sd.matrix.get(b)?.get(c)?.nights ?? 0) > 0)).sort().reverse();
  const colMax = new Map(cols.map((c) => [c, Math.max(0, ...rowsM.map((b) => val(sd.matrix.get(b)?.get(c) ?? { rev: 0, nights: 0 })))]));
  const heat = (c: string, v: number) => {
    const mx = colMax.get(c) ?? 0;
    return v > 0 && mx > 0 ? { background: `color-mix(in srgb, var(--focus) ${(5 + (v / mx) * 24).toFixed(0)}%, transparent)` } : undefined;
  };

  return (
    <>
      <StayKpis sd={sd} sel={sel} kpiW={L.kpiW} />
      <div id="row2">
        <ChartCard width={L.a} title={`${MODE_LABEL[mode]} theo ${dl}`} sub={cur ? `${monthLong(cur.k)}${cur.k >= now ? ' · đã đặt' : ''}` : '—'}>
          <div className="plot">
            {chans.length
              ? <RankBars w={L.p2a.w} h={L.p2a.h} pl={92} pr={70}
                          items={chans.map((c, i) => ({ k: c.k, name: short(c.k, 12), v: c.v, lab: f(c.v), color: seriesColor(null, i) }))} />
              : <div className="cs">Không có đêm ở trong tháng này</div>}
          </div>
        </ChartCard>
        <ChartCard width={L.b} title={`${MODE_LABEL[mode]} theo tháng`}
                   sub={`Vạch đen = cùng kỳ năm trước · * từ tháng này trở đi là đã đặt, còn tăng · bấm cột để chọn tháng`}
                   right={seg}
                   legend={<Legend items={[{ name: 'Tháng đang chọn', color: 'var(--focus)' }, { name: 'Tháng khác', color: 'var(--series-4)' }, { name: 'Cùng kỳ năm trước', color: 'var(--ink)' }]} />}>
          <div className="plot">
            <MonthBars w={L.p2b.w} h={L.p2b.h - LGD1} items={bars} selected={sel} onSelect={onSel} fmt={f} />
          </div>
        </ChartCard>
      </div>
      <div id="row3">
        <ChartCard width={L.c} title="Đặt tháng × ở tháng" sub={`${MODE_LABEL[mode]} · cột = tháng ở, hàng = tháng đặt`}>
          <div className="tscroll">
            <table>
              <thead><tr><th>Đặt \ Ở</th>{cols.map((c) => <th key={c} style={c === sel ? { color: 'var(--ink)' } : undefined}>{monthLabel(c)}</th>)}</tr></thead>
              <tbody>
                {rowsM.map((b) => (
                  <tr key={b}>
                    <td>{monthLabel(b)}</td>
                    {cols.map((c) => { const v = val(sd.matrix.get(b)?.get(c) ?? { rev: 0, nights: 0 });
                      return <td key={c}><span className="heat" style={heat(c, v)}>{v ? f(v) : '·'}</span></td>; })}
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td>Tổng</td>{cols.map((c) => <td key={c}>{f(val(idx.get(c) ?? { rev: 0, nights: 0 }))}</td>)}</tr></tfoot>
            </table>
          </div>
        </ChartCard>
        <ChartCard width={L.d} title="Bảng theo tháng ở" sub="Tới 3 tháng tới, mới nhất lên đầu · * đã đặt, còn tăng (YoY chưa so được) · bấm dòng để chọn tháng">
          <div className="tscroll">
            <table>
              <thead><tr><th>Tháng ở</th><th>Doanh thu ở</th><th>Đêm ở</th><th>ADR</th><th>Booking có ở</th><th>YoY doanh thu</th></tr></thead>
              <tbody>
                {[...sd.months].filter((m) => m.k <= shiftMonth(now, 3)).reverse().map((m) => {
                  const ly = idx.get(yearAgoKey(m.k));
                  const yoy = change(m.rev, ly && ly.rev ? ly.rev : null);
                  const on = m.k === sel, a = adr(m);
                  return (
                    <tr key={m.k} onClick={() => onSel(m.k)} style={{ cursor: 'pointer', background: on ? 'var(--sub2)' : undefined, fontWeight: on ? 600 : undefined }}>
                      <td>{m.label}{m.k >= now ? '*' : ''}</td>
                      <td>{money(m.rev)}</td>
                      <td>{vi(m.nights)}</td>
                      <td>{a === null ? '—' : money(a)}</td>
                      <td>{vi(m.bookings)}</td>
                      <td style={yoy === null || Math.abs(yoy) < 0.002 || m.k >= now ? { color: m.k >= now ? 'var(--ink3)' : undefined } : { color: yoy > 0 ? 'var(--ok)' : 'var(--bad)' }}>{signed(yoy)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </>
  );
}
