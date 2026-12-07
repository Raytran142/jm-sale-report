/* Trang 2 và 3 · Theo một dimension — cùng bố cục, đổi dimension.
   Màu của một nhóm = hạng của nó theo chỉ số đang chọn, giữ nguyên trên cả 4 chart của trang. */
import { GRAIN_VI, agg, byGrain, group, sortBy, topWith, valueOf } from '@/lib/aggregate';
import { CFG, PRIMARY, isAdditive, labelOf, lower, metric } from '@/lib/config';
import { fmt, pct } from '@/lib/format';
import { fullPeriods, guideSub, trendNote } from '@/lib/trend';
import { LGD1, LGD2, seriesColor, type Layout } from '@/lib/tokens';
import type { Grain, Group, Row, TableMode, Trend } from '@/lib/types';
import { ChartCard, Controls, GrainSeg, Legend, MetricSeg, TrendSeg, trendKey } from '../ChartCard';
import { DonutChart } from '../charts/DonutChart';
import { RankBars } from '../charts/RankBars';
import { DimTable, PeriodTable } from '../charts/Tables';
import { TrendChart } from '../charts/TrendChart';
import { short } from './OverviewPage';

export function DimPage({ rows, facet, picked, L, dim, param, grain, onGrain, trend, onTrend, span, shareMode, onShareMode, tableMode, onTableMode, from, onToggle }: {
  rows: Row[];
  facet: Row[];     // dòng cho chart xếp hạng: bỏ bộ lọc của chính dimension này để còn nhóm khác mà bấm thêm
  picked: string[]; // nhóm đang được chọn
  L: Layout;
  dim: string;
  param: string;
  grain: Grain;
  onGrain: (g: Grain) => void;
  trend: Trend;
  onTrend: (t: Trend) => void;
  span: { from: number; to: number }; // khoảng ngày đang lọc: chart theo kỳ có đủ mọi kỳ, kỳ trống = 0
  /** Có thì card tỷ trọng có nút chuyển chỉ số / Số booking (tab Theo kênh OTA, Theo loại phòng). */
  shareMode?: Trend;
  onShareMode?: (t: Trend) => void;
  /** Bảng góc phải: 'group' = mỗi nhóm một dòng, 'period' = mỗi ngày / tuần / tháng một dòng (theo nút kỳ). */
  tableMode: TableMode;
  onTableMode: (m: TableMode) => void;
  from: string;
  onToggle: (dim: string, key: string) => void;
}) {
  const p = metric(param);
  const f = (v: number) => fmt(p.format, v);
  const tk = trendKey(param, trend); // chart xu hướng: chỉ số đang chọn hoặc Số booking
  const tm = metric(tk);
  const ft = (v: number) => fmt(tm.format, v);
  const dl = lower(labelOf(dim));
  const total = agg(rows);
  const G = sortBy(group(rows, dim), param);
  const rank = new Map(G.map((g, i) => [g.k, i]));
  const colorOf = (g: Group) => seriesColor(g.v, rank.get(g.k) ?? 0);
  const ranked = topWith(sortBy(group(facet, dim), param), picked, 7);
  const off = (k: string) => picked.length > 0 && !picked.includes(k);
  const top = G.slice(0, 5); // 5 đường là trần đọc được của line chart
  const base = isAdditive(param) ? param : CFG.donutMetric; // donut chỉ vẽ chỉ số cộng được
  const dk = shareMode ? trendKey(base, shareMode) : base;
  const dm = metric(dk);
  const slices = sortBy([...G], dk).slice(0, 6);
  const periods = byGrain(rows, grain, from, span);
  const lines = top.map((g) => {
    const m = new Map(byGrain(rows.filter((r) => r.d[dim] === g.k), grain, from, span).map((x) => [x.k, valueOf(x.v, tk)]));
    return { name: g.k, color: colorOf(g), width: 2, values: periods.map((x) => m.get(x.k) ?? null) };
  });

  // Xu hướng từng đường (docs/2-design/trend-line.md)
  const full = fullPeriods(periods.map((x) => x.k), grain, span, from);
  const lineNote = (values: (number | null)[]) => trendNote(values, full, { grain, int: tm.format === 'int', better: tm.better, f: ft });
  const single = lines.length === 1 && !!lineNote(lines[0].values).fit;

  return (
    <>
      <div id="row2">
        <ChartCard width={L.a} title={`Xếp hạng ${dl}`} sub={`${p.label} · bấm để lọc, chọn được nhiều`}>
          <div className="plot">
            <RankBars w={L.p2a.w} h={L.p2a.h} pl={dim === PRIMARY ? 100 : 126} pr={76}
                      items={ranked.map((g) => ({
                        k: g.k, name: short(g.k, 14), v: g.v[param] ?? 0, lab: f(g.v[param] ?? 0), color: off(g.k) ? 'var(--series-4)' : colorOf(g),
                        onClick: () => onToggle(dim, g.k), off: off(g.k),
                      }))} />
          </div>
        </ChartCard>
        <ChartCard width={L.b} title={`${tm.label} theo ${dl} qua thời gian`} sub={`Top ${top.length} · theo ${lower(GRAIN_VI[grain])}${single ? guideSub(grain) : ''}`}
                   right={<Controls><TrendSeg param={param} trend={trend} onTrend={onTrend} /><GrainSeg grain={grain} onGrain={onGrain} /></Controls>}
                   legend={<Legend items={lines.map((l) => { const t = lineNote(l.values); return { name: l.name, color: l.color, note: t.note, tone: t.tone }; })} />}>
          <div className="plot">
            <TrendChart w={L.p2b.w} h={L.p2b.h - LGD1} labels={periods.map((x) => x.label)} series={lines} fmt={ft} int={tm.format === 'int'}
                        guide={{ ma: grain === 'day' ? 7 : undefined, maLabel: 'TB 7 ngày', full }} />
          </div>
        </ChartCard>
      </div>
      <div id="row3">
        <ChartCard width={L.c} title={`Tỷ trọng ${dm.label}`} sub={`Trên tổng ${fmt(dm.format, total[dk] ?? 0)}`}
                   right={shareMode && onShareMode ? <TrendSeg param={base} trend={shareMode} onTrend={onShareMode} /> : undefined}
                   legend={<Legend two items={slices.map((g) => ({ name: short(g.k, 22), color: colorOf(g) }))} />}>
          <div className="plot">
            <DonutChart w={L.p3c.w} h={L.p3c.h - LGD2}
                        items={slices.map((g) => ({
                          k: g.k, v: Math.max(0, g.v[dk] ?? 0), lab: fmt(dm.format, g.v[dk] ?? 0), color: colorOf(g),
                          onClick: () => onToggle(dim, g.k),
                        }))}
                        center={[slices.length ? pct((slices[0].v[dk] ?? 0) / (total[dk] || 1), 0) : '—', slices[0] ? short(slices[0].k, 18) : '']} />
          </div>
        </ChartCard>
        <ChartCard width={L.d}
                   title={tableMode === 'period' ? `Chi tiết theo ${lower(GRAIN_VI[grain])}` : 'Bảng chỉ số đầy đủ'}
                   sub={tableMode === 'period'
                     ? `${G.length === 1 ? G[0].k : `${G.length} ${dl}`} · kỳ trống = 0 · đổi kỳ ở chart bên trên`
                     : `Sắp theo ${p.label}`}
                   right={<MetricSeg value={tableMode} onChange={(k) => onTableMode(k as TableMode)}
                                     options={[{ k: 'group', label: labelOf(dim) }, { k: 'period', label: GRAIN_VI[grain] }]} />}>
          {tableMode === 'period'
            ? <PeriodTable periods={periods} total={total} keys={CFG.tableMetrics} />
            : <DimTable dim={dim} dimLabel={labelOf(dim)} groups={G} total={total} keys={CFG.tableMetrics} />}
        </ChartCard>
      </div>
    </>
  );
}
