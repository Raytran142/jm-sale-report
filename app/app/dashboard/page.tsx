'use client';
/* Trang dashboard: CHỈ giữ state và bố cục. Toán ở lib/aggregate.ts, hình vẽ ở components/.
   Dữ liệu tải MỘT lần từ /api/data; mọi thao tác lọc chạy trên mảng đã có trong bộ nhớ. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FilterBar, type FilterPop } from '@/components/FilterBar';
import { ExportModal } from '@/components/ExportModal';
import { GreetBar, type Chip } from '@/components/GreetBar';
import { KpiBand } from '@/components/KpiBand';
import { Shell } from '@/components/Shell';
import { Sidebar, navItems } from '@/components/Sidebar';
import { Tip } from '@/components/Tip';
import { TopBar } from '@/components/TopBar';
import { DimPage } from '@/components/pages/DimPage';
import { OverviewPage } from '@/components/pages/OverviewPage';
import { SourcePage } from '@/components/pages/SourcePage';
import { TimePage } from '@/components/pages/TimePage';
import { ALL_ALERTS, AlertsPage, type AlertSel } from '@/components/pages/AlertsPage';
import { AskPage, type AskMsg } from '@/components/pages/AskPage';
import type { AlertKind, AlertsResult, SaleAlert } from '@/lib/alerts';
import { StayPage, defaultStayMonth, rangeLabel, thisMonth, type StayMode } from '@/components/pages/StayPage';
import { capacityOf, monthRange, nightsIn, stayBounds, stayData, stayTotals, yearAgoRange, type StayRange } from '@/lib/stay';
import { defaultMonth, monthLabel, months } from '@/lib/monthly';
import { decodeRows } from '@/lib/wire';
import { CFG, PRIMARY, SECONDARY, appName, applyTargets, labelOf, lower } from '@/lib/config';
import { applyDims, applyFilters, defaultFilters, facetRows, presetOf, prevRows } from '@/lib/aggregate';
import { clockOf, ddmm, isoAt, vi } from '@/lib/format';
import { SIDE_RAIL, SIDE_WIDE, layout } from '@/lib/tokens';
import type { DataErr, DataOk, Filters, Grain, Meta, PageId, Row, TableMode, Trend } from '@/lib/types';

type Load = 'loading' | 'error' | 'ready';

export default function DashboardPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [load, setLoad] = useState<Load>('loading');
  const [err, setErr] = useState<DataErr | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [filters, setFilters] = useState<Filters>(() => defaultFilters(0));
  const [page, setPage] = useState<PageId>('home');
  const [grain, setGrain] = useState<Grain>('day'); // mặc định theo ngày (dùng chung chart xu hướng và bảng theo kỳ)
  const [trend, setTrend] = useState<Trend>('count'); // chart xu hướng: Số booking (mặc định) hay chỉ số đang chọn — dùng chung 3 trang
  const [shareMode, setShareMode] = useState<Trend>('count'); // donut tỷ trọng ở tab Theo kênh OTA và Theo loại phòng: Số booking (mặc định) hay chỉ số đang chọn — dùng chung
  const [tableMode, setTableMode] = useState<TableMode>('group'); // bảng chỉ số đầy đủ (tab kênh OTA, loại phòng): theo nhóm hay theo kỳ — dùng chung
  const [rail, setRail] = useState(false);
  // Điện thoại (màn hẹp): sidebar thu gọn sẵn để tấm cuộn ngang dành chỗ cho nội dung; bấm nút để mở lại.
  useEffect(() => { if (innerWidth < 768) setRail(true); }, []);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [exporting, setExporting] = useState(false);
  const [pop, setPop] = useState<'notif' | 'acct' | 'prop' | FilterPop | null>(null);
  const [month, setMonth] = useState<string | null>(null); // tháng đang chọn ở trang "Theo ngày đặt"; null = mặc định
  const [stayPick, setStayPick] = useState<StayRange | null>(null); // khoảng ngày ở đang xem ở trang "Theo ngày ở"; null = tháng hiện tại
  const [stayMode, setStayMode] = useState<StayMode>('rev'); // trang Theo ngày ở: Doanh thu hay Đêm ở
  const req = useRef(0); // đổi property liên tục: chỉ nhận phản hồi của lần gọi cuối
  const want = useRef<string | null>(null); // property của lần gọi cuối (để "Thử lại" gọi đúng property)
  // Trang Cảnh báo (docs/2-design/alerts.md): tính ở server cho MỌI property, tải song song với dữ liệu trang
  const [alertsRes, setAlertsRes] = useState<AlertsResult | null>(null);
  const [alertsErr, setAlertsErr] = useState<string | null>(null);
  const [alertSel, setAlertSel] = useState<AlertSel>(ALL_ALERTS);
  const after = useRef<((m: Meta) => void) | null>(null); // việc làm tiếp sau khi tải xong property mới (nút "Xem" của cảnh báo)
  const [askMsgs, setAskMsgs] = useState<AskMsg[]>([]); // hội thoại trang Hỏi AI: giữ khi chuyển tab, mất khi tải lại trang

  /* first = tải mới (mở trang hoặc đổi property): đặt lại bộ lọc và tháng vì nhóm của property khác nhau.
     property = tab muốn xem; null ⇒ server chọn mặc định. Property đang xem được nhớ trong localStorage. */
  const fetchData = useCallback(async (first: boolean, property: string | null) => {
    const id = ++req.current;
    want.current = property;
    if (first) setLoad('loading');
    else setSyncing(true);
    try {
      const q = property ? `?property=${encodeURIComponent(property)}` : '';
      const res = await fetch('/api/data' + q, { cache: 'no-store' });
      if (res.status === 401) { location.href = '/'; return; } // hết phiên đăng nhập
      const json = (await res.json()) as DataOk | DataErr;
      if (id !== req.current) return;
      if ('error' in json) throw json;
      applyTargets(json.meta.targets ?? {}); // trước setRows: lần vẽ kế tiếp đọc ngưỡng của property mới
      setRows(decodeRows(json.wire, json.meta.from));
      setMeta(json.meta);
      try { localStorage.setItem('property', json.meta.property); } catch { /* chế độ riêng tư: bỏ qua */ }
      // khoảng ngày mặc định tính từ NGÀY CUỐI TRONG DỮ LIỆU, không phải từ hôm nay
      if (first) { setFilters(defaultFilters(json.meta.days)); setMonth(null); setStayPick(null); }
      if (first && after.current) { after.current(json.meta); after.current = null; }
      setErr(null);
      setLoad('ready');
    } catch (e) {
      if (id !== req.current) return;
      setErr(e && typeof e === 'object' && 'error' in e ? (e as DataErr) : { error: e instanceof Error ? e.message : 'Không gọi được /api/data' });
      if (first) setLoad('error');
    } finally {
      if (id === req.current) setSyncing(false);
    }
  }, []);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/alerts', { cache: 'no-store' });
      if (res.status === 401) { location.href = '/'; return; }
      const json = (await res.json()) as AlertsResult | DataErr;
      if ('error' in json) throw new Error(json.error);
      setAlertsRes(json);
      setAlertsErr(null);
    } catch (e) {
      setAlertsErr(e instanceof Error ? e.message : 'Không gọi được /api/alerts');
    }
  }, []);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('property'); } catch { /* bỏ qua */ }
    void fetchData(true, saved);
    void fetchAlerts();
  }, [fetchData, fetchAlerts]);

  useEffect(() => { if (meta) document.title = appName(meta.property); }, [meta]);

  const property = meta?.property ?? null;
  const switchProperty = (p: string) => {
    setPop(null);
    if (p !== property) void fetchData(true, p);
  };

  useEffect(() => {
    if (document.documentElement.dataset.theme === 'dark') setTheme('dark');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setExporting(false); setPop(null); } };
    const onClick = (e: MouseEvent) => { if (!(e.target as Element).closest?.('.wrap')) setPop(null); };
    addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => { removeEventListener('keydown', onKey); document.removeEventListener('click', onClick); };
  }, []);

  function toggleTheme() {
    const t = theme === 'light' ? 'dark' : 'light';
    setTheme(t);
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch { /* chế độ riêng tư: bỏ qua */ }
  }

  const filtered = useMemo(() => applyFilters(rows, filters), [rows, filters]);
  const prev = useMemo(() => prevRows(rows, filters), [rows, filters]);
  const L = useMemo(() => layout(rail ? SIDE_RAIL : SIDE_WIDE), [rail]);
  const days = meta?.days ?? 0;
  const from = meta?.from ?? '2000-01-01';
  const isTime = page === 'time';
  const isAlerts = page === 'alerts';
  const isAsk = page === 'ask'; // trang Hỏi AI: không dùng bộ lọc trên header
  const isStay = page === 'stay'; // trang Theo ngày ở: dùng khoảng ngày ở riêng (stayRange), không áp khoảng ngày đặt
  const noRange = isTime || isStay;
  const span = useMemo(() => ({ from: filters.from, to: filters.to }), [filters.from, filters.to]); // khoảng t đang lọc: chart theo kỳ điền đủ mọi kỳ
  const dimRows = useMemo(() => applyDims(rows, filters), [rows, filters]);
  const ms = useMemo(() => (meta ? months(dimRows, meta.from, meta.to) : []), [dimRows, meta]);
  const sel = month && ms.some((m) => m.k === month) ? month : defaultMonth(ms);
  // mẫu số % OCC: số phòng của property (dashboard.json pms.rooms), mở bán từ ngày đến sớm nhất của TOÀN BỘ dữ liệu
  const cap = useMemo(() => (meta ? capacityOf(rows, CFG.pms?.rooms?.[meta.property]) : null), [rows, meta]);
  const sd = useMemo(() => (meta && isStay ? stayData(dimRows, meta.from, PRIMARY, cap) : null), [dimRows, meta, isStay, cap]);
  const stayMax = useMemo(() => stayBounds(rows, from, thisMonth()), [rows, from]);
  const stayRange = useMemo(() => stayPick ?? monthRange((sd && defaultStayMonth(sd)) || thisMonth()), [stayPick, sd]);
  const stayCur = useMemo(() => (sd ? stayTotals(dimRows, from, PRIMARY, stayRange.from, stayRange.to, cap) : null), [sd, dimRows, from, stayRange, cap]);
  const stayLy = useMemo(() => {
    const y = yearAgoRange(stayRange);
    return sd?.months.length && y.from.slice(0, 7) >= sd.months[0].k ? stayTotals(dimRows, from, PRIMARY, y.from, y.to, cap) : null;
  }, [sd, dimRows, from, stayRange, cap]);
  // chart nhóm và bảng loại phòng của trang Theo ngày ở: bỏ bộ lọc của chính dimension đó (như facetRows) để còn
  // các nhóm khác mà bấm chọn thêm; giữ các bộ lọc khác. Khoảng ngày ở, không áp khoảng ngày đặt.
  const stayFacet = useMemo(() => (isStay ? {
    p: applyDims(rows, { ...filters, primary: [] }), s: applyDims(rows, { ...filters, secondary: [] }),
  } : null), [isStay, rows, filters]);
  const stayCurCh = useMemo(() => (sd && stayFacet ? stayTotals(stayFacet.p, from, PRIMARY, stayRange.from, stayRange.to, cap) : null), [sd, stayFacet, from, stayRange, cap]);
  const stayCurRt = useMemo(() => (sd && stayFacet ? stayTotals(stayFacet.s, from, SECONDARY, stayRange.from, stayRange.to, cap) : null), [sd, stayFacet, from, stayRange, cap]);
  const stayLyRt = useMemo(() => {
    const y = yearAgoRange(stayRange);
    return sd?.months.length && stayFacet && y.from.slice(0, 7) >= sd.months[0].k ? stayTotals(stayFacet.s, from, SECONDARY, y.from, y.to, cap) : null;
  }, [sd, stayFacet, from, stayRange, cap]);
  const facet = useMemo(() => ({ primary: facetRows(rows, filters, 'primary'), secondary: facetRows(rows, filters, 'secondary') }), [rows, filters]);

  const items = navItems({
    alerts: alertsRes?.alerts.length ?? 0,
    alertsHigh: alertsRes?.alerts.some((a) => a.level === 'high'),
    primary: new Set(rows.map((r) => r.d[PRIMARY])).size,
    secondary: new Set(rows.map((r) => r.d[SECONDARY])).size,
  });
  const current = items.find((p) => p.id === page) ?? items[0];

  const go = (p: PageId) => { setPage(p); setPop(null); };
  const toggleIn = (list: string[], k: string) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
  function onToggle(dim: string, key: string) {
    if (dim === PRIMARY) setFilters((f) => ({ ...f, primary: toggleIn(f.primary, key) }));
    else if (dim === SECONDARY) setFilters((f) => ({ ...f, secondary: toggleIn(f.secondary, key) }));
  }
  // chuông: sang trang Cảnh báo, lọc sẵn loại đã bấm
  function onAlert(kind: AlertKind | null) {
    setAlertSel({ ...ALL_ALERTS, kinds: kind ? [kind] : [] });
    go('alerts');
  }
  // nút "Xem" của một cảnh báo: đổi sang property của nó rồi mở đúng trang + bộ lọc (alerts.md §6)
  function onGoAlert(a: SaleAlert) {
    const apply = (m: Meta) => {
      const g = a.go;
      const last = (n: number): Partial<Filters> => ({ from: Math.max(0, m.days - n), to: m.days - 1, preset: presetOf(n, m.days) });
      const base = { ...defaultFilters(m.days), primary: [] as string[], secondary: [] as string[] };
      const slot = (dim: string) => (dim === PRIMARY ? 'primary' : 'secondary');
      const also = g.page !== 'home' && g.also ? { [slot(g.also.dim)]: [g.also.key] } : {};
      if (g.page === 'dim') {
        setFilters({ ...base, ...last(g.days), ...also, [slot(g.dim)]: [g.key] });
        setPage(slot(g.dim));
      } else if (g.page === 'stay') {
        setFilters({ ...base, ...also }); setStayPick({ from: g.from, to: g.to }); setPage('stay');
      } else {
        setFilters({ ...base, ...last(g.days) }); setPage('home');
      }
    };
    setPop(null);
    if (meta && a.property === meta.property) apply(meta);
    else { after.current = apply; void fetchData(true, a.property); }
  }
  const reset = () => { setFilters(defaultFilters(days)); setStayPick(null); setPop(null); };
  const patch = (p: Partial<Filters>) => setFilters((f) => ({ ...f, ...p }));

  const chips: Chip[] = [
    ...filters.primary.map((k) => ({ key: 'p' + k, label: k, remove: () => onToggle(PRIMARY, k) })),
    ...filters.secondary.map((k) => ({ key: 's' + k, label: k, remove: () => onToggle(SECONDARY, k) })),
    ...filters.filter.map((k) => ({ key: 'f' + k, label: k, remove: () => setFilters((f) => ({ ...f, filter: f.filter.filter((x) => x !== k) })) })),
    ...(filters.losing ? [{ key: 'l', label: 'Đang lỗ', remove: () => setFilters((f) => ({ ...f, losing: false })) }] : []),
  ];
  const n = filters.to - filters.from + 1;
  const period = filters.preset === 'custom' ? `${n} ngày (tùy chọn)` : filters.preset === 'all' ? `Toàn bộ ${n} ngày` : `${n} ngày`;
  const context = isAsk
    ? `Hỏi AI · tra dữ liệu của mọi khách sạn (mặc định ${property ?? 'property đang xem'}) · mặc định tính theo ngày đặt · trang này không dùng bộ lọc trên header`
    : isAlerts
    ? alertsRes
      ? `Cảnh báo bán hàng · ${alertsRes.properties.length} property · ${alertsRes.alerts.length} cảnh báo · trang này không dùng bộ lọc trên header`
      : 'Cảnh báo bán hàng · đang tính cho mọi property'
    : meta && isStay && sd && stayCur
    ? `Theo ngày ở · ${sd.months.length} tháng (${sd.months[0]?.label ?? '—'} → ${sd.months[sd.months.length - 1]?.label ?? '—'}) · đang xem ${rangeLabel(stayRange)} (${vi(nightsIn(stayRange))} ngày)`
    : meta && isTime
    ? `${ms.length} tháng (${ms[0]?.label} → ${ms[ms.length - 1]?.label}) · đang xem ${monthLabel(sel)} · trang này không áp khoảng ngày của bộ lọc`
    : meta
    ? `${period} (${ddmm(isoAt(from, filters.from))} → ${ddmm(isoAt(from, filters.to))}) · ${vi(new Set(filtered.map((r) => r.d[SECONDARY])).size)} ${lower(labelOf(SECONDARY))} trên ${vi(new Set(filtered.map((r) => r.d[PRIMARY])).size)} ${lower(labelOf(PRIMARY))}`
    : 'Đang tải dữ liệu';

  const isSource = page === 'source';
  let body: ReactNode;
  if (load === 'loading') {
    body = <div id="row2"><div className="card empty" style={{ flex: 1 }}><span className="spin" style={{ marginBottom: 10 }} />Đang tải dữ liệu…</div></div>;
  } else if (load === 'error' || !meta) {
    body = (
      <div id="row2">
        <div className="card empty" style={{ flex: 1 }}>
          <div className="err" style={{ maxWidth: 560 }}>
            <b>Không tải được dữ liệu</b>
            {err?.error}
            {err?.hint && <div style={{ marginTop: 6 }}>{err.hint}</div>}
            <button onClick={() => void fetchData(true, want.current)}>Thử lại</button>
          </div>
        </div>
      </div>
    );
  } else if (isAsk) {
    body = <AskPage msgs={askMsgs} setMsgs={setAskMsgs} property={property} />;
  } else if (isAlerts) {
    body = <AlertsPage res={alertsRes} err={alertsErr} L={L} sel={alertSel} onSel={setAlertSel} onGo={onGoAlert} />;
  } else if (isSource) {
    body = <SourcePage rows={rows} meta={meta} L={L} />;
  } else if (isTime && dimRows.length) {
    body = <TimePage ms={ms} rows={dimRows} L={L} param={filters.param} sel={sel} onSel={setMonth} />;
  } else if (isStay && sd && stayCur && dimRows.length) {
    body = <StayPage sd={sd} L={L} range={stayRange} cur={stayCur} ly={stayLy} curCh={stayCurCh!} curRt={stayCurRt!} lyRt={stayLyRt} picked={{ p: filters.primary, s: filters.secondary }} onToggle={onToggle} part={!!(filters.primary.length || filters.secondary.length || filters.filter.length)} onSel={(k) => setStayPick(monthRange(k))} mode={stayMode} onMode={setStayMode} />;
  } else if (!(noRange ? dimRows : filtered).length) {
    body = (
      <>
        <KpiBand rows={[]} prev={prev} kpiW={L.kpiW} from={from} />
        <div id="row2"><div className="card empty" style={{ flex: 1 }}><b>Không có dòng nào khớp bộ lọc</b>Mở rộng khoảng thời gian hoặc bấm “Xoá tất cả”.</div></div>
        <div id="row3" />
      </>
    );
  } else {
    const common = { rows: filtered, L, param: filters.param, grain, onGrain: setGrain, trend, onTrend: setTrend, span, from, onToggle };
    body = (
      <>
        <KpiBand rows={filtered} prev={prev} kpiW={L.kpiW} from={from} span={span} />
        {page === 'home' && <OverviewPage {...common} facet={facet} picked={filters} />}
        {page === 'primary' && <DimPage {...common} facet={facet.primary} picked={filters.primary} dim={PRIMARY} shareMode={shareMode} onShareMode={setShareMode} tableMode={tableMode} onTableMode={setTableMode} />}
        {page === 'secondary' && <DimPage {...common} facet={facet.secondary} picked={filters.secondary} dim={SECONDARY} shareMode={shareMode} onShareMode={setShareMode} tableMode={tableMode} onTableMode={setTableMode} />}
      </>
    );
  }

  const stageClass = [rail && 'rail', exporting && 'modal'].filter(Boolean).join(' ');

  return (
    <>
      <Shell className={stageClass}>
        <Sidebar items={items} page={page} onPage={go} onRail={() => setRail((v) => !v)}
                 shown={filtered.length} total={rows.length}
                 note={meta ? `${vi(items[1].badge ?? 0)} ${lower(labelOf(PRIMARY))} · ${vi(days)} ngày dữ liệu` : '—'}
                 theme={theme} onTheme={toggleTheme} onReset={reset}
                 acctOpen={pop === 'acct'} onAcct={() => setPop((p) => (p === 'acct' ? null : 'acct'))}
                 property={property} properties={meta?.properties ?? []} onProperty={switchProperty}
                 propOpen={pop === 'prop'} onPropToggle={() => setPop((p) => (p === 'prop' ? null : 'prop'))} />
        <main id="main">
          <TopBar icon={current.icon} label={current.label}
                  synced={meta ? clockOf(meta.fetchedAt) : '—'} syncing={syncing} onRefresh={() => { void fetchData(false, property); void fetchAlerts(); }}
                  alerts={alertsErr ? [] : alertsRes?.alerts ?? null} notifOpen={pop === 'notif'} onNotif={() => setPop((p) => (p === 'notif' ? null : 'notif'))} onAlert={onAlert}
                  onExport={() => { setPop(null); setExporting(true); }}
                  filterBar={load === 'ready' && !isSource && !isAlerts && !isAsk && (
                    <FilterBar filters={filters} onFilters={patch} rows={rows} days={Math.max(1, days)} from={from}
                               mode={isStay ? 'stay' : isTime ? 'locked' : 'booked'} param={!isStay}
                               stay={stayRange} stayMax={stayMax} onStay={setStayPick} onGoStay={() => go('stay')}
                               pop={pop} onPop={(p) => setPop((c) => (c === p ? null : p))} />
                  )} />
          <div id="body" className={isSource ? 'nokpi' : undefined}>
            <GreetBar context={context} chips={isAlerts || isAsk ? [] : chips} onClear={reset} />
            {body}
          </div>
        </main>
        <ExportModal open={exporting} filtered={filtered} rows={rows} filters={filters} days={Math.max(1, days)} from={from}
                     property={property} onClose={() => setExporting(false)} />
      </Shell>
      <Tip />
    </>
  );
}
