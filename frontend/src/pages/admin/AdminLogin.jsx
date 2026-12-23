import { useState } from 'react';
import { Navigate } from 'react-router';
import { adminLogin } from '../../api/authApi.js';
import { ErrorNotice, Field } from '../../components/ui.jsx';
import { useStaffSession } from '../../context/StaffSessionContext.jsx';
import { useAction, useTitle } from '../../lib/hooks.js';

export default function AdminLogin() {
  useTitle('Đăng nhập quản trị');
  const { staff, signIn } = useStaffSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  if (staff) return <Navigate to="/admin/don-dat-ve" replace />;
  return (
    <main className="admin-login">
      <form className="card auth" onSubmit={(e) => { e.preventDefault(); run(async () => signIn(await adminLogin(email, password))); }}>
        <p className="brand">14Group</p>
        <h1>Đăng nhập quản trị</h1>
        <Field label="Email">
          {(a) => <input {...a} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Mật khẩu">
          {(a) => <input {...a} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <ErrorNotice error={error} />
        <button type="submit" className="button button-large button-block" disabled={busy}>Đăng nhập</button>
      </form>
    </main>
  );
}
