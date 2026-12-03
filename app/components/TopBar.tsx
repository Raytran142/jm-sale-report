/* Header 46px: breadcrumb bên trái, hành động bên phải.
   Các ô lọc (FilterBar) nằm giữa, ngay trên header — không còn drawer ẩn. */
import type { ReactNode } from 'react';
import { KIND_LABEL, type AlertKind, type SaleAlert } from '@/lib/alerts';
import type { IconName } from '@/lib/icons';
import { Icon } from './Icon';

export function TopBar({ icon, label, synced, syncing, onRefresh, alerts, notifOpen, onNotif, onAlert, onExport, filterBar }: {
  icon: IconName;
  label: string;
  synced: string;
  syncing: boolean;
  onRefresh: () => void;
  alerts: SaleAlert[] | null; // null = đang tính
  notifOpen: boolean;
  onNotif: () => void;
  onAlert: (kind: AlertKind | null) => void; // sang trang Cảnh báo, lọc sẵn loại đó (null = mọi loại)
  onExport: () => void;
  filterBar: ReactNode;
}) {
  const n = alerts?.length ?? 0;
  // chuông: đếm theo loại (A–D) và theo mức — docs/2-design/alerts.md §6
  const kinds = (Object.keys(KIND_LABEL) as AlertKind[]).map((k) => {
    const of = (alerts ?? []).filter((a) => a.kind === k);
    return { k, n: of.length, high: of.filter((a) => a.level === 'high').length };
  }).filter((x) => x.n);
  return (
    <header id="top">
      <div className="htitle"><Icon name={icon} className="lu-sm" /><b>{label}</b></div>
      {filterBar}
      <div className="topright">
        <div className="sync"><span className={syncing ? 'led busy' : 'led'} />Cập nhật <b>{synced}</b></div>
        <button className={syncing ? 'ibtn icon spin' : 'ibtn icon'} onClick={onRefresh} disabled={syncing} title="Tải lại" aria-label="Tải lại">
          <Icon name="refresh-cw" className="lu-sm" />
        </button>
        <div className="wrap">
          <button className="ibtn icon" onClick={onNotif} title="Cảnh báo" aria-label="Cảnh báo">
            <Icon name="bell" className="lu-sm" />{n ? <s>{n}</s> : null}
          </button>
          <div className="pop" hidden={!notifOpen}>
            <div className="h">Cảnh báo bán hàng · mọi property</div>
            {alerts === null ? <div className="r" style={{ color: 'var(--ink3)' }}>Đang tính…</div>
              : kinds.length ? kinds.map((x) => (
                <button className="r" key={x.k} onClick={() => onAlert(x.k)}>
                  <i style={{ background: x.high ? 'var(--bad)' : 'var(--warn)' }} />{KIND_LABEL[x.k]}
                  {x.high ? <span style={{ color: 'var(--ink3)', fontSize: 11 }}>{x.high} cao</span> : null}<b>{x.n}</b>
                </button>
              )) : <div className="r" style={{ color: 'var(--ink3)' }}>Không có cảnh báo nào</div>}
            <button className="r" onClick={() => onAlert(null)} style={{ color: 'var(--ink2)' }}>Mở trang Cảnh báo</button>
          </div>
        </div>
        <button className="ibtn" onClick={onExport}><Icon name="download" className="lu-sm" />Xuất dữ liệu</button>
      </div>
    </header>
  );
}
