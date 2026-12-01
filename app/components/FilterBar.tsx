'use client';
/* Thanh ô lọc trên header (thay drawer ẩn): Chỉ số · Thời gian · Kênh OTA · Loại phòng · Trạng thái.
   Chọn là áp dụng ngay, không có nháp. Mỗi ô dimension chọn được nhiều giá trị; rỗng = tất cả.
   Ô thời gian đổi nghĩa theo trang: Ngày đặt (các trang bán hàng) hoặc Ngày ở (trang Theo ngày ở, chọn được tương lai);
   trang Theo ngày đặt so đủ mọi tháng nên ô này khoá. */
import { useMemo, type ReactNode } from 'react';
import { presetOf } from '@/lib/aggregate';
import { CFG, FILTER_DIM, PRIMARY, SECONDARY, labelOf, lower, metric } from '@/lib/config';
import { DAY, ddmm, ddmmyyyy, isoAt, isoToUtc, nowVN, utcToIso, vi } from '@/lib/format';
import { monthLabel, monthLong, shiftMonth } from '@/lib/monthly';
import { monthRange, nightsIn, wholeMonth, type StayRange } from '@/lib/stay';
import type { Filters, Preset, Row } from '@/lib/types';
import { Icon } from './Icon';
import { DimName } from './charts/Tables';

export type FilterPop = 'f-param' | 'f-time' | 'f-primary' | 'f-secondary' | 'f-filter';
export type TimeMode = 'booked' | 'stay' | 'locked';

function Field({ id, label, value, active, open, onPop, disabled, title, wide, children }: {
  id: FilterPop; label: string; value: string; active?: boolean; open: boolean; onPop: (p: FilterPop) => void;
  disabled?: boolean; title?: string; wide?: boolean; children: ReactNode;
}) {
  return (
    <div className="wrap">
      <button className={['fbtn', active && 'on', id === 'f-time' && 'time'].filter(Boolean).join(' ')} onClick={() => onPop(id)} disabled={disabled} title={title ?? `${label}: ${value}`}
              aria-haspopup="dialog" aria-expanded={open}>
        <span className="fk">{label}</span><span className="fv">{value}</span><Icon name="chevron-down" className="lu-xs" />
      </button>
      <div className={['pop', 'fpop', wide && 'wide'].filter(Boolean).join(' ')} role="dialog" aria-label={label} hidden={!open}>{children}</div>
    </div>
  );
}

function CheckList({ dim, values, picked, onChange }: {
  dim: string; values: [string, number][]; picked: string[]; onChange: (v: string[]) => void;
}) {
  const toggle = (k: string) => onChange(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);
  return (
    <>
      <div className="fhead">
        <span>{picked.length ? `Đang chọn ${picked.length} / ${values.length}` : `Tất cả ${values.length} ${lower(labelOf(dim))}`}</span>
        {/* luôn có mặt (chỉ khoá): nút biến mất giữa cú bấm làm popover tưởng là bấm ra ngoài */}
        <button onClick={() => onChange([])} disabled={!picked.length}>Bỏ chọn</button>
      </div>
      <div className="flist">
        {values.map(([k, n]) => (
          <button className="cbx" key={k} onClick={() => toggle(k)} role="checkbox" aria-checked={picked.includes(k)}>
            <span className={picked.includes(k) ? 'box on' : 'box'}><Icon name="check" /></span>
            <DimName dim={dim} value={k} /><span className="n">{vi(n)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

const summary = (picked: string[]): string => (!picked.length ? 'Tất cả' : picked.length === 1 ? picked[0] : `${picked.length} đã chọn`);

export function FilterBar({ filters, onFilters, rows, days, from, mode, param, stay, stayMax, onStay, onGoStay, pop, onPop }: {
  filters: Filters;
  onFilters: (p: Partial<Filters>) => void;
  rows: Row[];
  days: number;
  from: string;
  mode: TimeMode;
  param: boolean;          // trang có dùng "chỉ số theo dõi" không
  stay: StayRange;         // khoảng ngày ở đang xem
  stayMax: StayRange;      // giới hạn chọn
  onStay: (r: StayRange) => void;
  onGoStay: () => void;    // mở trang Theo ngày ở
  pop: string | null;
  onPop: (p: FilterPop) => void;
}) {
  const lists = useMemo(() => {
    const count = (dim: string): [string, number][] => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(r.d[dim], (m.get(r.d[dim]) ?? 0) + 1);
      return [...m].sort((a, b) => b[1] - a[1]);
    };
    return { primary: count(PRIMARY), secondary: count(SECONDARY), filter: FILTER_DIM ? count(FILTER_DIM) : [] };
  }, [rows]);

  /* Ngày đặt */
  const last = days - 1;
  const presets: [Preset, string][] = [[7, '7 ngày'], [30, '30 ngày'], [90, '3 tháng'], ['all', 'Toàn bộ']];
  const pickPreset = (p: Preset) => {
    const n = p === 'all' ? days : Number(p);
    onFilters({ preset: presetOf(n, days), from: Math.max(0, days - n), to: last });
  };
  const bookedDate = (which: 'from' | 'to', v: string) => {
    const t = v ? Math.max(0, Math.min(last, Math.round((isoToUtc(v) - isoToUtc(from)) / DAY))) : NaN;
    if (!Number.isFinite(t)) return;
    onFilters(which === 'from' ? { from: t, to: Math.max(t, filters.to), preset: 'custom' } : { from: Math.min(t, filters.from), to: t, preset: 'custom' });
  };

  /* Ngày ở */
  const today = nowVN().toISOString().slice(0, 10), tm = today.slice(0, 7);
  const stayPresets: [string, StayRange][] = [
    ['Tháng này', monthRange(tm)],
    ['Tháng sau', monthRange(shiftMonth(tm, 1))],
    ['30 ngày tới', { from: today, to: utcToIso(isoToUtc(today) + 29 * DAY) }],
    ['3 tháng tới', monthRange(shiftMonth(tm, 1), shiftMonth(tm, 3))],
    ['Toàn bộ', stayMax],
  ];
  const sameRange = (a: StayRange) => a.from === stay.from && a.to === stay.to;
  const stayDate = (which: 'from' | 'to', v: string) => {
    if (!v || v < stayMax.from || v > stayMax.to) return; // đang gõ dở năm (0002…) hoặc ngoài dữ liệu
    onStay(which === 'from' ? { from: v, to: v > stay.to ? v : stay.to } : { from: v < stay.from ? v : stay.from, to: v });
  };

  const dates = (a: string, b: string) => (a.slice(0, 4) === b.slice(0, 4) ? `${ddmm(a)} → ${ddmm(b)}/${b.slice(2, 4)}` : `${ddmm(a)}/${a.slice(2, 4)} → ${ddmm(b)}/${b.slice(2, 4)}`);
  const bFrom = isoAt(from, filters.from), bTo = isoAt(from, filters.to);
  const hit = presets.find(([p]) => p === filters.preset);
  const whole = wholeMonth(stay);
  const timeValue = mode === 'locked' ? 'Mọi tháng' : mode === 'stay' ? (whole ? monthLabel(whole) : dates(stay.from, stay.to)) : hit ? hit[1] : dates(bFrom, bTo);

  return (
    <div className="fbar">
      <Field id="f-param" label="Chỉ số" value={metric(filters.param).label} open={pop === 'f-param'} onPop={onPop}
             disabled={!param} title={param ? undefined : 'Trang này có nút Doanh thu / Đêm ở riêng trên chart'}>
        <div className="h">Mọi chart vẽ theo chỉ số này</div>
        {CFG.params.map((k) => (
          <button className="r" key={k} onClick={() => { onFilters({ param: k }); onPop('f-param'); }}>
            {metric(k).label}{filters.param === k && <span style={{ marginLeft: 'auto', display: 'flex' }}><Icon name="check" className="lu-sm" /></span>}
          </button>
        ))}
      </Field>

      <Field id="f-time" label={mode === 'stay' ? 'Ngày ở' : 'Ngày đặt'} value={timeValue} open={pop === 'f-time' && mode !== 'locked'} onPop={onPop} wide
             disabled={mode === 'locked'} title={mode === 'locked' ? 'Trang này so đủ mọi tháng — bấm cột để chọn tháng' : undefined}>
        {mode === 'stay' ? (
          <>
            <div className="h">Khoảng ngày khách ở</div>
            <div className="seg sm fseg">
              {stayPresets.map(([l, r]) => <button key={l} className={sameRange(r) ? 'on' : undefined} onClick={() => onStay(r)}>{l}</button>)}
            </div>
            <div className="dates">
              <label>Từ ngày<input type="date" value={stay.from} min={stayMax.from} max={stayMax.to} onChange={(e) => stayDate('from', e.target.value)} /></label>
              <label>Đến ngày<input type="date" value={stay.to} min={stayMax.from} max={stayMax.to} onChange={(e) => stayDate('to', e.target.value)} /></label>
            </div>
            <div className="fnote">{whole ? monthLong(whole) : `${ddmmyyyy(stay.from)} → ${ddmmyyyy(stay.to)}`} · {vi(nightsIn(stay))} ngày · chọn được tới {ddmmyyyy(stayMax.to)}</div>
          </>
        ) : (
          <>
            <div className="h">Khoảng ngày đặt</div>
            <div className="seg sm fseg">
              {presets.map(([p, l]) => <button key={String(p)} className={filters.preset === p ? 'on' : undefined} onClick={() => pickPreset(p)}>{l}</button>)}
            </div>
            <div className="dates">
              <label>Từ ngày<input type="date" value={bFrom} min={from} max={isoAt(from, last)} onChange={(e) => bookedDate('from', e.target.value)} /></label>
              <label>Đến ngày<input type="date" value={bTo} min={from} max={isoAt(from, last)} onChange={(e) => bookedDate('to', e.target.value)} /></label>
            </div>
            <div className="fnote">{ddmmyyyy(bFrom)} → {ddmmyyyy(bTo)} · {vi(filters.to - filters.from + 1)} ngày · dữ liệu đặt phòng tới {ddmmyyyy(isoAt(from, last))}</div>
            <button className="flink" onClick={onGoStay}>Xem ngày ở trong tương lai → trang Theo ngày ở</button>
          </>
        )}
      </Field>

      <Field id="f-primary" label="OTA" value={summary(filters.primary)} active={!!filters.primary.length} open={pop === 'f-primary'} onPop={onPop}>
        <CheckList dim={PRIMARY} values={lists.primary} picked={filters.primary} onChange={(v) => onFilters({ primary: v })} />
      </Field>
      <Field id="f-secondary" label={labelOf(SECONDARY)} value={summary(filters.secondary)} active={!!filters.secondary.length} open={pop === 'f-secondary'} onPop={onPop} wide>
        <CheckList dim={SECONDARY} values={lists.secondary} picked={filters.secondary} onChange={(v) => onFilters({ secondary: v })} />
      </Field>
      {FILTER_DIM && (
        <Field id="f-filter" label={labelOf(FILTER_DIM)} value={summary(filters.filter)} active={!!filters.filter.length} open={pop === 'f-filter'} onPop={onPop}>
          <CheckList dim={FILTER_DIM} values={lists.filter} picked={filters.filter} onChange={(v) => onFilters({ filter: v })} />
        </Field>
      )}
    </div>
  );
}
