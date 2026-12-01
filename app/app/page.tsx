/* Khung đăng nhập. Đã đăng nhập thì proxy.ts chuyển thẳng sang /dashboard. */
import { LoginForm } from '@/components/LoginForm';
import { CFG } from '@/lib/config';

export default function Home() {
  return (
    <main id="login" className="full">
      <div className="logincard">
        <div className="loginbrand"><div className="mark" role="img" aria-label="JM Hotels & Villas" /><b>{CFG.app.name}</b></div>
        <LoginForm />
      </div>
    </main>
  );
}
