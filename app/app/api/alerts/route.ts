/* GET /api/alerts → AlertsResult (lib/alerts.ts): cảnh báo bán hàng của MỌI property (docs/2-design/alerts.md).
   Server đọc cả các tab PMS và chỉ trả về danh sách cảnh báo (vài KB): không có dòng dữ liệu, mã booking hay thông tin khách. */
import { NextResponse, type NextRequest } from 'next/server';
import { propertyAlerts, sortAlerts, type AlertsConfig, type AlertsResult } from '@/lib/alerts';
import { COOKIE, validSession } from '@/lib/auth';
import { CFG } from '@/lib/config';
import { SourceError, loadAllPms } from '@/lib/data-source';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!validSession(req.cookies.get(COOKIE)?.value)) return NextResponse.json({ error: 'Phiên đăng nhập đã hết hạn' }, { status: 401 });
  const a = CFG.alerts ?? {};
  if (!a.lastBooking || !a.pace || !a.cancel) {
    return NextResponse.json({ error: 'Thiếu khối alerts (lastBooking, pace, cancel) trong dashboard.json' }, { status: 500 });
  }
  const cfg: AlertsConfig = { lastBooking: a.lastBooking, pace: a.pace, cancel: a.cancel, airbnb: a.airbnb, occ: a.occ };
  try {
    const tabs = await loadAllPms();
    const res: AlertsResult = { alerts: [], skipped: [], properties: [], errors: [], computedAt: new Date().toISOString() };
    for (const t of tabs) {
      if (!t.values) { res.errors.push({ property: t.property, error: t.error ?? 'Không đọc được tab' }); continue; }
      const r = propertyAlerts(t.property, t.values, cfg, { room: CFG.pages.secondary, channel: CFG.pages.primary },
        CFG.pms?.rooms?.[t.property]);
      res.alerts.push(...r.alerts);
      res.skipped.push(...r.skipped);
      if (r.info) res.properties.push(r.info);
    }
    res.alerts = sortAlerts(res.alerts);
    return NextResponse.json(res);
  } catch (e) {
    const error = e instanceof Error ? e.message : 'Lỗi không xác định';
    return NextResponse.json({ error, hint: e instanceof SourceError ? e.hint : undefined }, { status: 500 });
  }
}
