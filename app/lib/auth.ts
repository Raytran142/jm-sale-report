/* Đăng nhập bằng một tài khoản chung. CHỈ chạy ở server (proxy.ts và app/api/*).
   Tài khoản nằm ở biến môi trường DASHBOARD_USER (mặc định "jm") và DASHBOARD_PASSWORD — repo công khai nên không ghi vào code.
   Thiếu DASHBOARD_PASSWORD: chạy trên máy ⇒ không hỏi; bản production ⇒ khoá hết (không lỡ mở công khai vì quên đặt biến).
   Phiên = cookie httpOnly "<hạn>.<chữ ký HMAC>". Khoá ký gồm cả tài khoản: đổi mật khẩu là mọi phiên cũ hết hiệu lực. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'jm_session';
export const SESSION_DAYS = 30;

const user = (): string => process.env.DASHBOARD_USER?.trim() || 'jm';
const pass = (): string => process.env.DASHBOARD_PASSWORD?.trim() ?? '';

/* 'open' = không cần đăng nhập (máy cá nhân chưa đặt mật khẩu) · 'locked' = production chưa đặt mật khẩu */
export const authMode = (): 'on' | 'open' | 'locked' =>
  pass() ? 'on' : process.env.NODE_ENV === 'production' ? 'locked' : 'open';

const same = (a: string, b: string): boolean => {
  const h = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(a), h(b));
};

export function checkLogin(u: string, p: string): boolean {
  const okUser = same(u.trim().toLowerCase(), user().toLowerCase()), okPass = same(p, pass());
  return authMode() === 'on' && okUser && okPass;
}

const sign = (exp: string): string =>
  createHmac('sha256', `${user()}\n${pass()}\n${process.env.GOOGLE_PRIVATE_KEY ?? ''}`).update(exp).digest('base64url');

export function newSession(): string {
  const exp = String(Date.now() + SESSION_DAYS * 86_400_000);
  return `${exp}.${sign(exp)}`;
}

export function validSession(token: string | undefined): boolean {
  const mode = authMode();
  if (mode !== 'on') return mode === 'open';
  const [exp, sig] = (token ?? '').split('.');
  return !!exp && !!sig && Number(exp) > Date.now() && same(sig, sign(exp));
}
