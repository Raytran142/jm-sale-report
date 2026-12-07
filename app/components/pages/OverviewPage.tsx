/* Trang 1 · Tổng quan — đúng 4 chart, chia 30/70 (Row 2) và 40/60 (Row 3). */
import { GRAIN_VI, agg, byGrain, group, sortBy, topWith, valueOf } from '@/lib/aggregate';
import { CFG, PRIMARY, SECONDARY, isAdditive, labelOf, lower, metric, thresholdsOf } from '@/lib/config';
import { fmt, pct } from '@/lib/format';
import { LGD1, LGD2, seriesColor, type Layout } from '@/lib/tokens';
import { fullPeriods, guideSub, trendNote } from '@/lib/trend';
import type { Grain, Row, Trend } from '@/lib/types';
import { ChartCard, Controls, GrainSeg, Legend, TrendSeg, trendKey } from '../ChartCard';
import { DonutChart } from '../charts/DonutChart';
import { RankBars } from '../charts/RankBars';
import { PeriodTable } from '../charts/Tables';
import { TrendChart } from '../charts/TrendChart';

export const short = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function OverviewPage({ rows, facet, picked, L, param, grain, onGrain, trend, onTrend, span, from, onToggle }: {
  rows: Row[];
  facet: { primary: Row[]; secondary: Row[] };      // dòng cho chart lọc chéo (bỏ bộ lọc của chính dimension đó)
  picked: { primary: string[]; secondary: string[] }; // nhóm đang được chọn
  L: Layout;
  param: string;
  grain: Grain;
  onGrain: (g: Grain) => void;
  trend: Trend;
  onTrend: (t: Trend) => void;
  span: { from: number; to: number }; // khoảng ngày đang lọc: chart theo kỳ có đủ mọi kỳ, kỳ trống = 0
  from: string;
  onToggle: (dim: string, key: string) => void;
}) {
  const p = metric(param);
  const f = (v: number) => fmt(p.format, v);
  const tk = trendKey(param, trend); // chart xu hướng: chỉ số đang chọn hoặc Số booking
  const tm = metric(tk);
  const ft = (v: number) => fmt(tm.format, v);
  const dk = isAdditive(param) ? param : CFG.donutMetric; // donut chỉ vẽ chỉ số cộng được
  const dm = metric(dk);
  const total = agg(rows);
  const byPrim = sortBy(group(facet.primary, PRIMARY), dk);
  const bySec = topWith(sortBy(group(facet.secondary, SECONDARY), param), picked.secondary, 7);
  const offP = (k: string) => picked.primary.length > 0 && !picked.primary.includes(k);
  const offS = (k: string) => picked.secondary.length > 0 && !picked.secondary.includes(k);
  // giữa donut: nhóm lớn nhất, hoặc phần của các nhóm đang chọn
  const primTotal = byPrim.reduce((s, g) => s + (g.v[dk] ?? 0), 0) || 1;
  const onP = picked.primary.length ? byPrim.filter((g) => !offP(g.k)) : byPrim.slice(0, 1);
  const center: [string, string] = [onP.length ? pct(onP.reduce((s, g) => s + (g.v[dk] ?? 0), 0) / primTotal, 0) : '—',
    onP.length > 1 ? `${onP.length} nhóm đang chọn` : onP[0]?.k ?? ''];
  const periods = byGrain(rows, grain, from, span);
  const slices = byPrim.map((g, i) => ({
    k: g.k, v: Math.max(0, g.v[dk] ?? 0), lab: fmt(dm.format, g.v[dk] ?? 0), color: seriesColor(g.v, i),
    onClick: () => onToggle(PRIMARY, g.k), off: offP(g.k),
  }));
  // Đường xu hướng (docs/2-design/trend-line.md): một đường tổng ⇒ luôn có TB 7 ngày + đường thẳng khi đủ kỳ
  const values = periods.map((x) => valueOf(x.v, tk));
  const full = fullPeriods(periods.map((x) => x.k), grain, span, from);
  const tn = trendNote(values, full, { grain, int: tm.format === 'int', better: tm.better, f: ft });
  const bad = CFG.matrixMetrics.filter((k) => thresholdsOf(k).some((t) => t.kind === 'unit_cost') || metric(k).better === 'lower').map((k) => metric(k).label);

  return (
    <>
      <div id="row2">
        <ChartCard width={L.a} title={`Tỷ trọng theo ${lower(labelOf(PRIMARY))}`} sub={`${dm.label} · bấm để lọc, chọn được nhiều`}
                   legend={<Legend two items={slices.map((s) => ({ name: s.k, color: s.color }))} />}>
          <div className="plot">
            <DonutChart w={L.p2a.w} h={L.p2a.h - LGD2} items={slices} center={center} />
          </div>
        </ChartCard>
        <ChartCard width={L.b} title={`Xu hướng ${tm.label}`} sub={`Theo ${lower(GRAIN_VI[grain])}${tn.fit ? guideSub(grain) : ' · đưa chuột lên chart để xem chi tiết'}`}
                   right={<Controls><TrendSeg param={param} trend={trend} onTrend={onTrend} /><GrainSeg grain={grain} onGrain={onGrain} /></Controls>}
                   legend={<Legend items={[{ name: tm.label, color: 'var(--focus)', note: tn.note, tone: tn.tone }]} />}>
          <div className="plot">
            <TrendChart w={L.p2b.w} h={L.p2b.h - LGD1} labels={periods.map((x) => x.label)} fmt={ft} int={tm.format === 'int'}
                        guide={{ ma: grain === 'day' ? 7 : undefined, maLabel: 'TB 7 ngày', full }}
                        series={[{ name: tm.label, color: 'var(--focus)', area: true, values }]} />
          </div>
        </ChartCard>
      </div>
      <div id="row3">
        <ChartCard width={L.c} title={`Top ${lower(labelOf(SECONDARY))}`} sub={`${p.label} · bấm để lọc chéo, chọn được nhiều`}>
          <div className="plot">
            <RankBars w={L.p3c.w} h={L.p3c.h} pl={132} pr={76}
                      items={bySec.map((g, i) => ({
                        k: g.k, name: short(g.k, 16), v: g.v[param] ?? 0, lab: f(g.v[param] ?? 0), color: seriesColor(g.v, i),
                        onClick: () => onToggle(SECONDARY, g.k), off: offS(g.k),
                      }))} />
          </div>
        </ChartCard>
        <ChartCard width={L.d} title={`Hiệu quả theo ${lower(GRAIN_VI[grain])}`}
                   sub={'Ô càng đậm càng cao' + (bad.length ? ` · ${bad.join(', ')} đỏ là càng xấu` : '')}>
          <PeriodTable periods={periods} total={total} keys={CFG.matrixMetrics} />
        </ChartCard>
      </div>
    </>
  );
}
