/* POST /api/login { user, password } → đặt cookie phiên. Sai thì chờ 1 giây để chậm việc dò mật khẩu. */
import { NextResponse } from 'next/server';
import { COOKIE, SESSION_DAYS, authMode, checkLogin, newSession } from '@/lib/auth';

export async function POST(req: Request) {
  if (authMode() === 'locked') {
    return NextResponse.json({ error: 'Máy chủ chưa đặt mật khẩu (biến DASHBOARD_PASSWORD).' }, { status: 503 });
  }
  const b: unknown = await req.json().catch(() => null);
  const { user, password } = (b && typeof b === 'object' ? b : {}) as { user?: unknown; password?: unknown };
  if (typeof user !== 'string' || typeof password !== 'string' || !checkLogin(user, password)) {
    await new Promise((r) => setTimeout(r, 1000));
    return NextResponse.json({ error: 'Sai tên đăng nhập hoặc mật khẩu.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, newSession(), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_DAYS * 86_400,
  });
  return res;
}
