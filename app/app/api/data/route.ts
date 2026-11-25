/* GET /api/data           → { wire, meta }  (trình duyệt gọi một lần khi mở dashboard, và khi bấm Tải lại)
   GET /api/data?property=Jade → dữ liệu của tab "Jade"; meta.properties liệt kê mọi tab đủ cột (CMS hoặc PMS)
   GET /api/data?summary=1 → { meta, summary } (đối chiếu số tham chiếu)
   Dòng gửi ở dạng gọn (lib/wire.ts) — trình duyệt giải mã bằng decodeRows(wire, meta.from).
   Không bao giờ trả về khoá: meta.env chỉ cho biết biến nào CÓ, không cho biết giá trị. */
import { NextResponse } from 'next/server';
import { summary } from '@/lib/aggregate';
import { SourceError, loadData } from '@/lib/data-source';
import { encodeRows } from '@/lib/wire';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const data = await loadData(new URL(req.url).searchParams.get('property'));
    if (new URL(req.url).searchParams.has('summary')) {
      return NextResponse.json({ meta: data.meta, summary: summary(data.rows, data.meta) });
    }
    return NextResponse.json({ wire: encodeRows(data.rows), meta: data.meta });
  } catch (e) {
    const error = e instanceof Error ? e.message : 'Lỗi không xác định';
    const hint = e instanceof SourceError ? e.hint : undefined;
    return NextResponse.json({ error, hint }, { status: 500 });
  }
}
