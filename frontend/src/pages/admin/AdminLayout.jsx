import { NavLink, Outlet } from 'react-router';
import { useStaffSession } from '../../context/StaffSessionContext.jsx';

export default function AdminLayout() {
  const { staff, signOut } = useStaffSession();
  return (
    <div className="admin">
      <aside className="admin-nav">
        <p className="brand">14Group <small>Quản trị</small></p>
        <nav aria-label="Quản trị">
          <NavLink to="/admin/don-dat-ve">Đơn đặt vé</NavLink>
          {staff.role === 'MANAGER' && (
            <>
              <NavLink to="/admin/phi-dich-vu">Phí dịch vụ</NavLink>
              <NavLink to="/admin/hang-va-san-bay">Hãng và sân bay</NavLink>
              <NavLink to="/admin/tai-khoan">Tài khoản nhân viên</NavLink>
            </>
          )}
        </nav>
        <div className="admin-me">
          <strong>{staff.fullName}</strong>
          <span>{staff.role === 'MANAGER' ? 'Quản lý' : 'Nhân viên'}</span>
          <button type="button" className="link" onClick={signOut}>Đăng xuất</button>
        </div>
      </aside>
      <main className="admin-main"><Outlet /></main>
    </div>
  );
}
