import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { login, register } from '../api/authApi.js';
import { ErrorNotice, Field } from '../components/ui.jsx';
import { useCustomerSession } from '../context/CustomerSessionContext.jsx';
import { useAction, useTitle } from '../lib/hooks.js';

/** Chỉ chuyển tới đường dẫn trong trang, không cho chuyển sang trang khác. */
export const safeNext = (next) => (next && /^\/(?![/\\])/.test(next) ? next : '/don-cua-toi');

export default function CustomerAuth() {
  useTitle('Đăng nhập');
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { customer, signIn } = useCustomerSession();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [values, setValues] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '' });
  const [mismatch, setMismatch] = useState(false);
  const { busy, error, setError, run } = useAction();
  if (customer) return <Navigate to={next} replace />;

  const registering = mode === 'register';
  const fieldErrors = { ...error?.fieldErrors, ...(mismatch && { confirm: 'Mật khẩu nhập lại chưa khớp.' }) };
  const input = (field, label, props = {}) => (
    <Field label={label} error={fieldErrors[field]} hint={props.hint}>
      {(a) => (
        <input {...a} type={props.type ?? 'text'} autoComplete={props.autoComplete} required value={values[field]}
          onChange={(e) => setValues({ ...values, [field]: e.target.value })} />
      )}
    </Field>
  );
  const submit = (event) => {
    event.preventDefault();
    const wrong = registering && values.password !== values.confirm;
    setMismatch(wrong);
    if (wrong) return;
    run(async () => {
      signIn(await (registering ? register(values) : login(values.email, values.password)));
      navigate(next, { replace: true });
    });
  };

  return (
    <div className="card auth">
      <div className="tabs" role="tablist">
        {[['login', 'Đăng nhập'], ['register', 'Đăng ký']].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => { setMode(id); setError(null); setMismatch(false); }}>
            {label}
          </button>
        ))}
      </div>
      <h1>{registering ? 'Tạo tài khoản' : 'Đăng nhập để đặt vé'}</h1>
      {params.get('next')?.startsWith('/ket-qua') && <p>Chuyến bay bạn đã chọn được giữ nguyên sau khi đăng nhập.</p>}
      <form onSubmit={submit}>
        {registering && input('fullName', 'Họ và tên', { autoComplete: 'name' })}
        {input('email', 'Email', { type: 'email', autoComplete: 'email' })}
        {registering && input('phone', 'Số điện thoại', { type: 'tel', autoComplete: 'tel', hint: '9 đến 11 chữ số' })}
        {input('password', 'Mật khẩu', {
          type: 'password', autoComplete: registering ? 'new-password' : 'current-password', hint: registering ? 'Ít nhất 6 ký tự' : undefined,
        })}
        {registering && input('confirm', 'Nhập lại mật khẩu', { type: 'password', autoComplete: 'new-password' })}
        {error && Object.keys(error.fieldErrors).length === 0 && <ErrorNotice error={error} />}
        <button type="submit" className="button button-large button-block" disabled={busy}>{registering ? 'Đăng ký' : 'Đăng nhập'}</button>
      </form>
    </div>
  );
}
