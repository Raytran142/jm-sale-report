/* Chặn mọi trang và /api khi chưa đăng nhập (lib/auth.ts). Trang "/" là khung đăng nhập.
   Next.js 16: middleware đổi tên thành proxy, chạy Node.js runtime. */
import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE, validSession } from '@/lib/auth';

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path === '/api/login' || path === '/api/logout') return NextResponse.next();
  const ok = validSession(req.cookies.get(COOKIE)?.value);
  if (path === '/') return ok ? NextResponse.redirect(new URL('/dashboard', req.url)) : NextResponse.next();
  if (ok) return NextResponse.next();
  if (path.startsWith('/api/')) return NextResponse.json({ error: 'Phiên đăng nhập đã hết hạn' }, { status: 401 });
  return NextResponse.redirect(new URL('/', req.url));
}

export const config = {
  // bỏ qua file tĩnh của Next, favicon và logo (khung đăng nhập cần dùng)
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico$|jm-mark(?:-white)?\\.png$).*)'],
};
