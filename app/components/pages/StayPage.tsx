/* Trang "Theo ngày ở" (docs/2-design/stay-date.md) — doanh thu và đêm phòng rơi vào tháng khách THỰC SỰ ở,
   bổ sung cho trục ngày đặt của các trang khác. Ô "Ngày ở" trên header chọn khoảng bất kỳ (cả tương lai):
   băng KPI và chart kênh tính đúng khoảng đó; chart tháng / ma trận / bảng là số trọn tháng. Giữ bộ lọc kênh / loại phòng / trạng thái. Tháng hiện tại và tương lai là "đã đặt" (on-the-books) — còn tăng. */
import { useState } from 'react';
import { labelOf, lower, PRIMARY, SECONDARY } from '@/lib/config';
import { ddmm, money, nowVN, pct, vi } from '@/lib/format';
import type { IconName } from '@/lib/icons';
import { change, monthLabel, monthLong, shiftMonth, yearAgoKey } from '@/lib/monthly';
import { adr, lead, monthsIn, occ, revpar, wholeMonth, yearAgoRange, type StayData, type StayMonth, type StayRange, type StayTotals } from '@/lib/stay';
import { LGD1, seriesColor, type Layout } from '@/lib/tokens';
import { ChartCard, Legend, MetricSeg } from '../ChartCard';
import { Icon } from '../Icon';
import { MonthBars } from '../charts/MonthBars';
import { RankBars } from '../charts/RankBars';
import { SparkLine } from '../charts/SparkLine';
import { Delta, signed } from './TimePage';
import { short } from './OverviewPage';

export type StayMode = 'rev' | 'nights' | 'occ';
const MODE_LABEL: Record<StayMode, string> = { rev: 'Doanh thu ở', nights: 'Đêm ở', occ: '% OCC' };
const fm = (mode: StayMode) => (v: number) => (mode === 'rev' ? money(v) : mode === 'occ' ? pct(v, 1) : vi(Math.round(v)));
/* Chênh lệch tỷ lệ theo điểm % (OCC 62% → 65% = +3,0 điểm). */
const pts = (d: number | null): string => (d === null ? '—' : `${d >= 0 ? '+' : '−'}${vi(Math.abs(d) * 100, 1)} điểm`);

export const thisMonth = (): string => nowVN().toISOString().slice(0, 7);

/* Tháng mặc định: tháng hiện tại nếu có trong dữ liệu, không thì tháng ở cuối cùng. */
export function defaultStayMonth(sd: StayData): string {
  const k = thisMonth();
  return sd.months.some((m) => m.k === k) ? k : sd.months[sd.months.length - 1]?.k ?? '';
}

type Kpi = { label: string; icon: IconName; v: (m: StayTotals) => number | null; f: (v: number) => string; better?: string; pp?: boolean };
/* stay-date.md §9.4: OCC và RevPAR thay Booking có ở / Đặt trước TB (hai chỉ số này chuyển xuống bảng theo tháng ở). */
const KPIS: Kpi[] = [
  { label: 'Doanh thu ở', icon: 'coins', v: (m) => m.rev, f: money },
  { label: 'Đêm ở', icon: 'clock', v: (m) => m.nights, f: (v) => vi(Math.round(v)) },
  { label: '% OCC', icon: 'circle-check', v: (m) => occ(m), f: (v) => pct(v, 1), pp: true },
  { label: 'ADR (theo ngày ở)', icon: 'gauge', v: (m) => adr(m), f: money },
  { label: 'RevPAR', icon: 'trending-up', v: (m) => revpar(m), f: money },
];

/* Tên khoảng: trọn tháng ⇒ T12/26, không thì 20/12/26 → 05/01/27. */
export function rangeLabel(r: StayRange): string {
  const w = wholeMonth(r), d = (iso: string) => `${ddmm(iso)}/${iso.slice(2, 4)}`;
  return w ? monthLabel(w) : `${d(r.from)} → ${d(r.to)}`;
}

function StayKpis({ sd, range, cur, ly, otb, kpiW, part }: {
  sd: StayData; range: StayRange; cur: StayTotals; ly: StayTotals | null; otb: boolean; kpiW: number; part: boolean;
}) {
  const lyName = rangeLabel(yearAgoRange(range)), whole = !!wholeMonth(range);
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
            <div className="kl"><Icon name={k.icon} className="lu-sm" />{k.label}{part && k.pp ? ' (đóng góp)' : ''}</div>
            {/* tháng đã đặt (chưa trọn) so với tháng đã trọn của năm trước: hiện số nhưng không tô xanh / đỏ */}
            <div className="kv">{v === null ? '—' : k.f(v)}{k.pp
              ? (() => { const d = v === null || lv === null ? null : v - lv;
                  return <span className={`del ${otb || d === null || Math.abs(d) < 0.0005 ? 'n' : d > 0 ? 'u' : 'd'}`}>{pts(d)}</span>; })()
              : k.better === 'none' || otb ? <span className="del n">{signed(yoy)}</span> : <Delta d={yoy} />}</div>
            <div className="kspark"><SparkLine w={kpiW - 28} h={34} values={values} color="var(--series-2)" base={base} /></div>
            <div className="ks"><Icon name="clock" className="lu-xs" />
              {ly && lv !== null ? `${whole ? `YoY so với ${lyName}` : 'Cùng kỳ năm trước'}: ${k.f(lv)}` : whole ? `chưa có dữ liệu ${lyName}` : 'chưa có cùng kỳ năm trước'}{otb ? ' · còn tăng' : ''}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function StayPage({ sd, L, range, cur, ly, curCh, curRt, lyRt, part, picked: pick, onToggle, onSel, mode, onMode }: {
  sd: StayData;
  L: Layout;
  range: StayRange;       // khoảng ngày ở đang xem
  cur: StayTotals;        // tổng của khoảng
  ly: StayTotals | null;  // cùng khoảng năm trước; null = chưa có dữ liệu
  /* Chart nhóm và bảng loại phòng: tính trên dòng BỎ bộ lọc của chính dimension đó, để còn các nhóm khác mà bấm chọn */
  curCh: StayTotals;       // byDim theo kênh
  curRt: StayTotals;       // byDim theo loại phòng
  lyRt: StayTotals | null;
  picked: { p: string[]; s: string[] }; // kênh / loại phòng đang lọc
  onToggle: (dim: string, key: string) => void;
  part: boolean;           // đang lọc kênh / loại phòng / trạng thái ⇒ OCC là OCC đóng góp của nhóm đã lọc
  onSel: (k: string) => void;
  mode: StayMode;
  onMode: (m: StayMode) => void;
}) {
  const f = fm(mode);
  // OCC chỉ có ở chart theo tháng; chart nhóm và ma trận đặt × ở không có mẫu số riêng ⇒ hiện Đêm ở
  const cm: StayMode = mode === 'occ' ? 'nights' : mode, fc = fm(cm);
  const val = (o: { rev: number; nights: number }) => (cm === 'rev' ? o.rev : o.nights);
  const bval = (m: StayMonth): number | null => (mode === 'occ' ? occ(m) : val(m));
  const idx = new Map(sd.months.map((m) => [m.k, m]));
  const now = thisMonth();
  const picked = monthsIn(range).filter((k) => idx.has(k));
  const sel = picked[0] ?? range.from.slice(0, 7);
  const otb = range.to >= nowVN().toISOString().slice(0, 10); // khoảng còn đêm chưa tới ⇒ còn tăng
  const dl = lower(labelOf(PRIMARY)), rl = lower(labelOf(SECONDARY));
  const [side, setSide] = useState<'p' | 's'>('p');           // chart trái: chia theo kênh hay loại phòng
  const [tab, setTab] = useState<'month' | 'room'>('month');  // bảng dưới phải: theo tháng ở hay theo loại phòng
  const seg = <MetricSeg value={mode} onChange={(k) => onMode(k as StayMode)}
                         options={[{ k: 'rev', label: 'Doanh thu' }, { k: 'nights', label: 'Đêm ở' }, { k: 'occ', label: 'OCC' }]} />;

  const bars = sd.months.map((m) => {
    const ly = idx.get(yearAgoKey(m.k));
    const lyv = ly && (ly.nights || ly.rev) ? bval(ly) : null, v = bval(m) ?? 0;
    return {
      k: m.k, label: m.label, v, ly: lyv, partial: m.k >= now,
      title: monthLong(m.k) + (m.k >= now ? ' (đã đặt, còn tăng)' : ''),
      tip: [
        { name: MODE_LABEL[mode], color: 'var(--focus)', v: mode === 'occ' && !m.cap ? '—' : f(v) },
        { name: 'Cùng kỳ năm trước', color: 'var(--ink)', v: lyv === null ? 'chưa có dữ liệu' : `${f(lyv)} (${mode === 'occ' ? pts(v - lyv) : signed(change(v, lyv))})` },
      ],
    };
  });

  // bấm một thanh = lọc nhóm đó (chọn được nhiều); nhóm chưa chọn vẽ mờ, nhóm đang chọn luôn có mặt
  const gDim = side === 'p' ? PRIMARY : SECONDARY, gPick = side === 'p' ? pick.p : pick.s;
  const allG = Object.entries((side === 'p' ? curCh : curRt).byDim).map(([k, o]) => ({ k, v: val(o) }))
    .filter((x) => x.v > 0 || gPick.includes(x.k)).sort((a, b) => b.v - a.v);
  const keepG = new Set([...allG.filter((x) => gPick.includes(x.k)), ...allG.filter((x) => !gPick.includes(x.k))].slice(0, 7).map((x) => x.k));
  const chans = allG.filter((x) => keepG.has(x.k));
  const rankG = new Map(allG.map((x, i) => [x.k, i]));
  const offG = (k: string) => gPick.length > 0 && !gPick.includes(k);

  // Bảng theo loại phòng: đúng khoảng ngày ở đang chọn (như báo cáo "Doanh thu theo loại phòng" của PMS)
  const rooms = Object.entries(curRt.byDim).filter(([, o]) => o.nights > 0 || o.rev > 0)
    .map(([k, o]) => ({ k, ...o, ly: lyRt?.byDim[k]?.rev || null })).sort((a, b) => b.rev - a.rev);

  // Ma trận đặt × ở: một tháng ⇒ 6 tháng ở quanh tháng đó (3 trước, 2 sau); nhiều tháng ⇒ các tháng của khoảng (tối đa 6 tháng đầu).
  const cols = picked.length > 1 ? picked.slice(0, 6) : [-3, -2, -1, 0, 1, 2].map((d) => shiftMonth(sel, d)).filter((k) => idx.has(k));
  const rowsM = [...sd.matrix.keys()].filter((b) => cols.some((c) => (sd.matrix.get(b)?.get(c)?.nights ?? 0) > 0)).sort().reverse();
  const colMax = new Map(cols.map((c) => [c, Math.max(0, ...rowsM.map((b) => val(sd.matrix.get(b)?.get(c) ?? { rev: 0, nights: 0 })))]));
  const heat = (c: string, v: number) => {
    const mx = colMax.get(c) ?? 0;
    return v > 0 && mx > 0 ? { background: `color-mix(in srgb, var(--focus) ${(5 + (v / mx) * 24).toFixed(0)}%, transparent)` } : undefined;
  };

  return (
    <>
      <StayKpis sd={sd} range={range} cur={cur} ly={ly} otb={otb} kpiW={L.kpiW} part={part} />
      <div id="row2">
        <ChartCard width={L.a} title={`${MODE_LABEL[cm]} theo ${side === 'p' ? dl : rl}`} sub={`${rangeLabel(range)}${otb ? ' · đã đặt, còn tăng' : ''} · bấm để lọc, chọn được nhiều`}
                   right={<MetricSeg value={side} onChange={(k) => setSide(k as 'p' | 's')}
                                     options={[{ k: 'p', label: labelOf(PRIMARY) }, { k: 's', label: labelOf(SECONDARY) }]} />}>
          <div className="plot">
            {chans.length
              ? <RankBars w={L.p2a.w} h={L.p2a.h} pl={side === 'p' ? 92 : 126} pr={70}
                          items={chans.map((c) => ({ k: c.k, name: short(c.k, side === 'p' ? 12 : 17), v: c.v, lab: fc(c.v),
                                                  color: offG(c.k) ? 'var(--series-4)' : seriesColor(null, rankG.get(c.k) ?? 0),
                                                  onClick: () => onToggle(gDim, c.k), off: offG(c.k) }))} />
              : <div className="cs">Không có đêm ở trong khoảng này</div>}
          </div>
        </ChartCard>
        <ChartCard width={L.b} title={`${MODE_LABEL[mode]} theo tháng`}
                   sub={`Vạch đen = cùng kỳ năm trước · * từ tháng này trở đi là đã đặt, còn tăng · bấm cột để chọn tháng`}
                   right={seg}
                   legend={<Legend items={[{ name: picked.length > 1 ? 'Tháng trong khoảng' : 'Tháng đang chọn', color: 'var(--focus)' }, { name: 'Tháng khác', color: 'var(--series-4)' }, { name: 'Cùng kỳ năm trước', color: 'var(--ink)' }]} />}>
          <div className="plot">
            <MonthBars w={L.p2b.w} h={L.p2b.h - LGD1} items={bars} selected={picked} onSelect={onSel} fmt={f} />
          </div>
        </ChartCard>
      </div>
      <div id="row3">
        <ChartCard width={L.c} title="Đặt tháng × ở tháng" sub={`${MODE_LABEL[cm]} · cột = tháng ở (trọn tháng), hàng = tháng đặt${picked.length > 6 ? ' · 6 tháng đầu của khoảng' : ''}`}>
          <div className="tscroll">
            <table>
              <thead><tr><th>Đặt \ Ở</th>{cols.map((c) => <th key={c} style={picked.includes(c) ? { color: 'var(--ink)' } : undefined}>{monthLabel(c)}</th>)}</tr></thead>
              <tbody>
                {rowsM.map((b) => (
                  <tr key={b}>
                    <td>{monthLabel(b)}</td>
                    {cols.map((c) => { const v = val(sd.matrix.get(b)?.get(c) ?? { rev: 0, nights: 0 });
                      return <td key={c}><span className="heat" style={heat(c, v)}>{v ? fc(v) : '·'}</span></td>; })}
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td>Tổng</td>{cols.map((c) => <td key={c}>{fc(val(idx.get(c) ?? { rev: 0, nights: 0 }))}</td>)}</tr></tfoot>
            </table>
          </div>
        </ChartCard>
        <ChartCard width={L.d} title={tab === 'month' ? 'Bảng theo tháng ở' : `Bảng theo ${rl}`}
                   sub={tab === 'month'
                     ? 'Trọn tháng, tới 3 tháng tới, mới nhất lên đầu · * đã đặt, còn tăng (YoY chưa so được) · bấm dòng để chọn tháng'
                     : `${rangeLabel(range)} · đêm và doanh thu rơi vào khoảng ngày ở · bấm dòng để lọc${otb ? ' · đã đặt, còn tăng (YoY chưa so được)' : ''}`}
                   right={<MetricSeg value={tab} onChange={(k) => setTab(k as 'month' | 'room')}
                                     options={[{ k: 'month', label: 'Tháng ở' }, { k: 'room', label: labelOf(SECONDARY) }]} />}>
          {tab === 'room' ? (
            <div className="tscroll">
              <table>
                <thead><tr><th>{labelOf(SECONDARY)}</th><th>Doanh thu ở</th><th>Đêm ở</th><th>ADR</th><th>Tỷ trọng DT</th><th>Tỷ trọng đêm</th><th>YoY doanh thu</th></tr></thead>
                <tbody>
                  {rooms.map((o) => {
                    const yoy = change(o.rev, o.ly);
                    return (
                      <tr key={o.k} onClick={() => onToggle(SECONDARY, o.k)} title="Bấm để lọc loại phòng này (bấm lại để bỏ)"
                          style={{ cursor: 'pointer', background: pick.s.includes(o.k) ? 'var(--sub2)' : undefined, fontWeight: pick.s.includes(o.k) ? 600 : undefined,
                                   opacity: pick.s.length && !pick.s.includes(o.k) ? 0.55 : undefined }}>
                        <td>{o.k}</td>
                        <td>{money(o.rev)}</td>
                        <td>{vi(o.nights)}</td>
                        <td>{o.nights ? money(o.rev / o.nights) : '—'}</td>
                        <td>{curRt.rev ? `${vi((o.rev / curRt.rev) * 100, 1)}%` : '—'}</td>
                        <td>{curRt.nights ? `${vi((o.nights / curRt.nights) * 100, 1)}%` : '—'}</td>
                        <td style={yoy === null || Math.abs(yoy) < 0.002 || otb ? { color: otb ? 'var(--ink3)' : undefined } : { color: yoy > 0 ? 'var(--ok)' : 'var(--bad)' }}>{signed(yoy)}</td>
                      </tr>
                    );
                  })}
                  {!rooms.length && <tr><td colSpan={7}>Không có đêm ở trong khoảng này</td></tr>}
                </tbody>
                <tfoot><tr><td>Tổng</td><td>{money(curRt.rev)}</td><td>{vi(curRt.nights)}</td><td>{curRt.nights ? money(curRt.rev / curRt.nights) : '—'}</td><td>100%</td><td>100%</td>
                  <td>{signed(change(curRt.rev, lyRt?.rev || null))}</td></tr></tfoot>
              </table>
            </div>
          ) : (
          <div className="tscroll">
            <table>
              <thead><tr><th>Tháng ở</th><th>Doanh thu ở</th><th>Đêm ở</th><th>{part ? 'OCC (đóng góp)' : 'OCC'}</th><th>ADR</th><th>RevPAR</th><th>Booking có ở</th><th>Đặt trước TB</th><th>YoY doanh thu</th></tr></thead>
              <tbody>
                {[...sd.months].filter((m) => m.k <= shiftMonth(now, 3) || picked.includes(m.k)).reverse().map((m) => {
                  const ly = idx.get(yearAgoKey(m.k));
                  const yoy = change(m.rev, ly && ly.rev ? ly.rev : null);
                  const on = picked.includes(m.k), a = adr(m), o = occ(m), rp = revpar(m), ld = lead(m);
                  return (
                    <tr key={m.k} onClick={() => onSel(m.k)} style={{ cursor: 'pointer', background: on ? 'var(--sub2)' : undefined, fontWeight: on ? 600 : undefined }}>
                      <td>{m.label}{m.k >= now ? '*' : ''}</td>
                      <td>{money(m.rev)}</td>
                      <td>{vi(m.nights)}</td>
                      <td>{o === null ? '—' : pct(o, 1)}</td>
                      <td>{a === null ? '—' : money(a)}</td>
                      <td>{rp === null ? '—' : money(rp)}</td>
                      <td>{vi(m.bookings)}</td>
                      <td>{ld === null ? '—' : vi(ld, 0)}</td>
                      <td style={yoy === null || Math.abs(yoy) < 0.002 || m.k >= now ? { color: m.k >= now ? 'var(--ink3)' : undefined } : { color: yoy > 0 ? 'var(--ok)' : 'var(--bad)' }}>{signed(yoy)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </ChartCard>
      </div>
    </>
  );
}
