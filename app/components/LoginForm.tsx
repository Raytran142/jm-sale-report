'use client';
import { useState, type FormEvent } from 'react';

export function LoginForm() {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: f.get('user'), password: f.get('password') }),
      });
      if (res.ok) { location.href = '/dashboard'; return; }
      setErr(((await res.json()) as { error?: string }).error ?? 'Không đăng nhập được.');
    } catch {
      setErr('Không kết nối được máy chủ.');
    }
    setBusy(false);
  }

  return (
    <form className="loginform" method="post" onSubmit={submit}>
      <label>Tên đăng nhập<input name="user" autoComplete="username" autoCapitalize="none" required autoFocus /></label>
      <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
      <div className="loginerr" role="alert">{err}</div>
      <button className="dbtn pri" type="submit" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form>
  );
}
