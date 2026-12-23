import { useState } from 'react';
import { createStaff, listStaff, updateStaff } from '../../api/adminApi.js';
import { Dialog, ErrorNotice, Field, Loading } from '../../components/ui.jsx';
import { useStaffSession } from '../../context/StaffSessionContext.jsx';
import { useAction, useLoad, useTitle } from '../../lib/hooks.js';

const ROLE = { STAFF: 'Nhân viên', MANAGER: 'Quản lý' };

export default function StaffAccounts() {
  useTitle('Tài khoản nhân viên');
  const { staff: me } = useStaffSession();
  const { data, error: loadError, reload } = useLoad(listStaff, []);
  const [creating, setCreating] = useState(false);
  const { busy, error, run } = useAction();
  const change = (id, value) => run(async () => { await updateStaff(id, value); await reload(); });
  return (
    <>
      <div className="results-head">
        <h1>Tài khoản nhân viên</h1>
        <button type="button" className="button" onClick={() => setCreating(true)}>Thêm tài khoản</button>
      </div>
      <ErrorNotice error={error ?? loadError} />
      {!data && !loadError && <Loading />}
      {data && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
            <tbody>
              {data.map((s) => {
                const self = s.id === me.id;
                return (
                  <tr key={s.id}>
                    <td>{s.fullName}{self && <span className="sub">Tài khoản của bạn</span>}</td>
                    <td>{s.email}</td>
                    <td>
                      <select aria-label={`Vai trò của ${s.fullName}`} value={s.role} disabled={busy || self} onChange={(e) => change(s.id, { role: e.target.value })}>
                        {Object.entries(ROLE).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                      </select>
                    </td>
                    <td><span className={`chip chip-${s.active ? 'good' : 'neutral'}`}>{s.active ? 'Đang hoạt động' : 'Đã khóa'}</span></td>
                    <td>
                      <button type="button" className="button button-quiet" disabled={busy || self} onClick={() => change(s.id, { active: !s.active })}>
                        {s.active ? 'Khóa' : 'Mở khóa'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {creating && <StaffDialog onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />}
    </>
  );
}

function StaffDialog({ onClose, onSaved }) {
  const [values, setValues] = useState({ fullName: '', email: '', password: '', role: 'STAFF' });
  const { busy, error, run } = useAction();
  const input = (field, label, props) => (
    <Field label={label} error={error?.fieldErrors?.[field]}>
      {(a) => <input {...a} required value={values[field]} onChange={(e) => setValues({ ...values, [field]: e.target.value })} {...props} />}
    </Field>
  );
  return (
    <Dialog title="Thêm tài khoản nhân viên" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => onSaved(await createStaff(values))); }}>
        {input('fullName', 'Họ tên')}
        {input('email', 'Email', { type: 'email', autoComplete: 'off' })}
        {input('password', 'Mật khẩu', { type: 'password', autoComplete: 'new-password', minLength: 6 })}
        <Field label="Vai trò">
          {(a) => (
            <select {...a} value={values.role} onChange={(e) => setValues({ ...values, role: e.target.value })}>
              {Object.entries(ROLE).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          )}
        </Field>
        <ErrorNotice error={error} />
        <div className="actions">
          <button type="button" className="button button-quiet" onClick={onClose}>Đóng</button>
          <button type="submit" className="button" disabled={busy}>Tạo tài khoản</button>
        </div>
      </form>
    </Dialog>
  );
}
