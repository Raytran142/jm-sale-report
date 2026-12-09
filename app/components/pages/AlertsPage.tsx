/* Trang "Cảnh báo" (docs/2-design/alerts.md) — cảnh báo bán hàng của MỌI property, tính ở server (/api/alerts).
   Không dùng bộ lọc trên header; có thanh lọc riêng (property · loại · mức). Bên phải: số theo dõi của từng property
   (cả khi không báo) và mục "Không xét" kèm lý do. */
import { useState } from 'react';
import { CFG } from '@/lib/config';
import { KIND_LABEL, LEVEL_LABEL, type AlertKind, type AlertsResult, type Level, type SaleAlert } from '@/lib/alerts';
import { ddmm, money } from '@/lib/format';
import type { Layout } from '@/lib/tokens';
import { ChartCard } from '../ChartCard';
import { Icon } from '../Icon';

export type AlertSel = { props: string[]; kinds: AlertKind[]; levels: Level[] }; // rỗng = tất cả
export const ALL_ALERTS: AlertSel = { props: [], kinds: [], levels: [] };

const KINDS = Object.keys(KIND_LABEL) as AlertKind[];
const LEVELS: Level[] = ['high', 'warn'];
const tone = (l: Level) => (l === 'high' ? 'var(--bad)' : 'var(--warn)');
const toggle = <T,>(list: T[], k: T): T[] => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);

function Kpi({ icon, label, value, note, color }: { icon: 'triangle-alert' | 'circle-check' | 'clock' | 'layout-dashboard'; label: string; value: string; note: string; color?: string }) {
  return (
    <div className="card kpi">
      <div className="kl"><Icon name={icon} className="lu-sm" />{label}</div>
      <div className="kv" style={{ color, marginTop: 8 }}>{value}</div>
      <div className="ks">{note}</div>
    </div>
  );
}

/* Nhóm nút bật / tắt (chọn nhiều). Không bật nút nào = tất cả. */
function Toggles<T extends string>({ label, items, on, onChange, name }: {
  label: string; items: T[]; on: T[]; onChange: (v: T[]) => void; name: (k: T) => string;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: 11, color: 'var(--ink3)' }}>{label}</span>
      <div className="seg sm">
        <button className={on.length === 0 ? 'on' : undefined} onClick={() => onChange([])}>Tất cả</button>
        {items.map((k) => <button key={k} className={on.includes(k) ? 'on' : undefined} onClick={() => onChange(toggle(on, k))}>{name(k)}</button>)}
      </div>
    </div>
  );
}

export function AlertsPage({ res, err, L, sel, onSel, onGo }: {
  res: AlertsResult | null; err: string | null; L: Layout;
  sel: AlertSel; onSel: (s: AlertSel) => void; onGo: (a: SaleAlert) => void;
}) {
  const [side, setSide] = useState<'stats' | 'airbnb' | 'skip'>('stats');
  if (err || !res) {
    return (
      <div id="row2" style={{ flex: 1, height: 'auto' }}>
        <div className="card empty" style={{ flex: 1 }}>
          {err ? <div className="err" style={{ maxWidth: 560 }}><b>Không tính được cảnh báo</b>{err}</div>
            : <><span className="spin" style={{ marginBottom: 10 }} />Đang tính cảnh báo của mọi property…</>}
        </div>
      </div>
    );
  }
  const props = res.properties.map((p) => p.property);
  const shown = res.alerts.filter((a) =>
    (!sel.props.length || sel.props.includes(a.property)) && (!sel.kinds.length || sel.kinds.includes(a.kind)) &&
    (!sel.levels.length || sel.levels.includes(a.level)));
  const high = res.alerts.filter((a) => a.level === 'high').length;
  const withAlert = new Set(res.alerts.map((a) => a.property)).size;
  const oldest = [...res.properties].sort((a, b) => a.to.localeCompare(b.to))[0];
  const pc = CFG.alerts?.pace, cc = CFG.alerts?.cancel, ab = CFG.alerts?.airbnb, oc = CFG.alerts?.occ;
  const pct = (d: number) => `${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d) * 100)}%`;
  const paceCol = (d: number) => (pc && d <= -pc.high ? 'var(--bad)' : pc && d <= -pc.warn ? 'var(--warn)' : 'var(--ink2)');
  const listW = L.innerW - L.c - 14;

  return (
    <>
      <div id="kpis">
        <Kpi icon="triangle-alert" label="Tổng cảnh báo" value={String(res.alerts.length)} note={`${props.length} property · tính lúc mở trang`} />
        <Kpi icon="triangle-alert" label="Mức cao" value={String(high)} color={high ? 'var(--bad)' : undefined} note="chạm ngưỡng cao của từng loại" />
        <Kpi icon="triangle-alert" label="Mức trung bình" value={String(res.alerts.length - high)} color={res.alerts.length - high ? 'var(--warn)' : undefined} note="vượt ngưỡng nhưng chưa tới mức cao" />
        <Kpi icon="layout-dashboard" label="Property có cảnh báo" value={`${withAlert} / ${props.length}`} note={props.filter((p) => !res.alerts.some((a) => a.property === p)).join(', ') ? `ổn: ${props.filter((p) => !res.alerts.some((a) => a.property === p)).join(', ')}` : 'mọi property đều có cảnh báo'} />
        <Kpi icon="clock" label="Dữ liệu cũ nhất" value={oldest ? `${oldest.property} · ${ddmm(oldest.to)}` : '—'} note="mốc tính của mỗi property = ngày cuối dữ liệu" />
      </div>
      <div style={{ display: 'flex', gap: 14, flex: 1, minHeight: 0 }}>
        <div className="card" style={{ width: listW, flex: `0 0 ${listW}px` }}>
          <div className="chead">
            <div><div className="ct">Danh sách cảnh báo · {shown.length}</div>
              <div className="cs">Mức cao trước, rồi theo độ vượt ngưỡng. “N ngày” tính tới ngày cuối dữ liệu của từng property</div></div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginBottom: 8 }}>
            <Toggles label="Property" items={props} on={sel.props} onChange={(v) => onSel({ ...sel, props: v })} name={(k) => k} />
            <Toggles label="Loại" items={KINDS} on={sel.kinds} onChange={(v) => onSel({ ...sel, kinds: v })} name={(k) => KIND_LABEL[k]} />
            <Toggles label="Mức" items={LEVELS} on={sel.levels} onChange={(v) => onSel({ ...sel, levels: v })} name={(k) => LEVEL_LABEL[k]} />
          </div>
          {shown.length ? (
            <div className="tscroll">
              <table>
                <thead><tr>
                  <th>Mức</th><th style={{ textAlign: 'left' }}>Property</th><th style={{ textAlign: 'left' }}>Loại</th>
                  <th style={{ textAlign: 'left' }}>Cảnh báo</th><th>Số liệu</th><th />
                </tr></thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.id}>
                      <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: tone(a.level), fontWeight: 600 }}>
                        <i style={{ width: 7, height: 7, borderRadius: '50%', background: tone(a.level) }} />{LEVEL_LABEL[a.level]}</span></td>
                      <td style={{ textAlign: 'left' }}>{a.property}</td>
                      <td style={{ textAlign: 'left', color: 'var(--ink2)' }}>{KIND_LABEL[a.kind]}{a.part ? ` · ${a.part}` : ''}</td>
                      <td style={{ textAlign: 'left', whiteSpace: 'normal', lineHeight: 1.4, color: 'var(--ink)' }}>{a.text}</td>
                      <td style={{ fontWeight: 600 }}>{a.figure}</td>
                      <td><button className="ibtn" style={{ height: 24, padding: '0 9px', fontSize: 11.5 }} onClick={() => onGo(a)}>Xem</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty"><span className="ok" style={{ marginBottom: 6 }}><Icon name="circle-check" className="lu-sm" />Không có cảnh báo nào</span>
              ở các property và loại đang chọn</div>
          )}
        </div>
        <ChartCard width={L.c} title={side === 'stats' ? 'Số theo dõi' : side === 'airbnb' ? 'Airbnb' : 'Không xét'}
                   sub={side === 'stats' ? 'Nhịp bán so cùng kỳ năm trước · tỷ lệ huỷ' : side === 'airbnb' ? 'Tỷ phần doanh thu · nhịp bán so năm trước' : 'Quá ít booking, hoặc thiếu năm trước'}
                   right={<div className="seg sm">
                     <button className={side === 'stats' ? 'on' : undefined} onClick={() => setSide('stats')}>Số</button>
                     {ab ? <button className={side === 'airbnb' ? 'on' : undefined} onClick={() => setSide('airbnb')}>Airbnb</button> : null}
                     <button className={side === 'skip' ? 'on' : undefined} onClick={() => setSide('skip')}>Không xét · {res.skipped.length}</button>
                   </div>}>
          <div className="tscroll">
            {side === 'stats' ? (
              <table>
                <thead><tr><th>Property</th><th>Tới</th>{(pc?.horizons ?? []).map((h) => <th key={h}>{h} ngày</th>)}<th>Huỷ 30n / 90n</th>{oc ? <th>OCC {oc.horizon}n / NT</th> : null}</tr></thead>
                <tbody>
                  {res.properties.map((p) => {
                    const c = p.cancel, r = c && c.n ? c.c / c.n : NaN, rb = c && c.baseN ? c.baseC / c.baseN : NaN;
                    const up = (r - rb) * 100;
                    return (
                      <tr key={p.property}>
                        <td>{p.property}</td>
                        <td style={{ color: 'var(--ink3)' }}>{ddmm(p.to)}</td>
                        {(pc?.horizons ?? []).map((h) => {
                          const x = p.pace?.find((v) => v.h === h);
                          if (!x || !x.ly) return <td key={h} style={{ color: 'var(--ink3)' }}>—</td>;
                          const d = x.cur / x.ly - 1;
                          return <td key={h} style={{ color: paceCol(d) }} title={`${money(x.cur)} so với ${money(x.ly)} cùng kỳ năm trước`}>{pct(d)}</td>;
                        })}
                        <td style={{ color: cc && up >= cc.highPts ? 'var(--bad)' : cc && up >= cc.warnPts ? 'var(--warn)' : 'var(--ink2)' }}
                            title={c ? `${c.c} huỷ / ${c.n} đặt mới (30 ngày) · ${c.baseC} / ${c.baseN} (90 ngày trước)` : ''}>
                          {Number.isFinite(r) ? `${Math.round(r * 100)}%` : '—'}{Number.isFinite(rb) ? <span style={{ color: 'var(--ink3)' }}> / {Math.round(rb * 100)}%</span> : null}
                        </td>
                        {oc ? (() => {
                          const o = p.occ;
                          if (!o) return <td style={{ color: 'var(--ink3)' }}>—</td>;
                          const pts = o.ly === null ? null : (o.ly - o.cur) * 100;
                          const col = pts === null
                            ? (o.cur < oc.floorHigh ? 'var(--bad)' : o.cur < oc.floorWarn ? 'var(--warn)' : 'var(--ink2)')
                            : (pts >= oc.highPts ? 'var(--bad)' : pts >= oc.warnPts ? 'var(--warn)' : 'var(--ink2)');
                          return (
                            <td style={{ color: col }} title={`${o.rn} / ${o.cap} đêm phòng${o.lyRn !== null ? ` · năm trước ${o.lyRn}` : ' · chưa có năm trước'}`}>
                              {Math.round(o.cur * 100)}%<span style={{ color: 'var(--ink3)' }}> / {o.ly === null ? '—' : `${Math.round(o.ly * 100)}%`}</span>
                            </td>
                          );
                        })() : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : side === 'airbnb' && ab ? (
              <table>
                <thead><tr><th>Property</th><th>Tỷ phần {ab.share.window}n / {ab.share.base}n</th>{(pc?.horizons ?? []).map((h) => <th key={h}>{h} ngày</th>)}</tr></thead>
                <tbody>
                  {res.properties.map((p) => {
                    const x = p.airbnb, drop = x ? (x.baseShare - x.share) * 100 : NaN;
                    return (
                      <tr key={p.property}>
                        <td>{p.property}</td>
                        <td style={{ color: x && x.baseShare >= ab.share.minBase ? (drop >= ab.share.highPts ? 'var(--bad)' : drop >= ab.share.warnPts ? 'var(--warn)' : 'var(--ink2)') : 'var(--ink2)' }}>
                          {x && Number.isFinite(x.share) ? `${Math.round(x.share * 100)}%` : '—'}
                          {x && Number.isFinite(x.baseShare) ? <span style={{ color: 'var(--ink3)' }}> / {Math.round(x.baseShare * 100)}%</span> : null}
                        </td>
                        {(pc?.horizons ?? []).map((h) => {
                          const v = x?.pace.find((q) => q.h === h);
                          if (!v || !v.ly) return <td key={h} style={{ color: 'var(--ink3)' }}>—</td>;
                          const d = v.cur / v.ly - 1;
                          return <td key={h} style={{ color: v.ly >= ab.pace.minLy ? paceCol(d) : 'var(--ink3)' }} title={`${money(v.cur)} so với ${money(v.ly)} cùng kỳ năm trước`}>{pct(d)}</td>;
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table>
                <thead><tr><th>Property</th><th style={{ textAlign: 'left' }}>Đối tượng</th><th style={{ textAlign: 'left' }}>Lý do</th></tr></thead>
                <tbody>
                  {res.skipped.map((s, i) => (
                    <tr key={i}>
                      <td>{s.property}</td>
                      <td style={{ textAlign: 'left' }}>{KIND_LABEL[s.kind]} · {s.subject}</td>
                      <td style={{ textAlign: 'left', whiteSpace: 'normal', lineHeight: 1.4, color: 'var(--label2)' }}>{s.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {res.errors.length ? <div className="cs" style={{ color: 'var(--bad)', marginTop: 8 }}>Không đọc được: {res.errors.map((e) => `${e.property} (${e.error})`).join(' · ')}</div> : null}
            <div className="cs" style={{ marginTop: 10 }}>
              {CFG.alerts?.lastBooking?.channels?.length ? `Kênh: chỉ xét ${CFG.alerts.lastBooking.channels.join(', ')}. ` : ''}{side === 'airbnb' && ab ? `Airbnb: tỷ phần = doanh thu phòng Airbnb ÷ mọi kênh, theo ngày đặt; nhịp bán xám khi năm trước dưới ${money(ab.pace.minLy)}. ` : ''}Nhịp bán: doanh thu đã đặt cho các đêm sắp tới so với cùng kỳ năm trước (lùi 364 ngày), tính như đứng ở ngày đó năm trước — gồm cả booking về sau mới huỷ. Huỷ: số huỷ theo ngày huỷ ÷ số đặt mới, 30 ngày / 90 ngày trước. Ngày huỷ lấy từ cột LastUpdated của Guest Ledger.
            </div>
          </div>
        </ChartCard>
      </div>
    </>
  );
}
