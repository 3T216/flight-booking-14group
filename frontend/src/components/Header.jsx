import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useCustomerSession } from '../context/CustomerSessionContext.jsx';

export default function Header() {
  const { customer, signOut } = useCustomerSession();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const onLookup = pathname === '/' && search.includes('tab=tra-cuu');
  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="brand">14Group</Link>
        <nav aria-label="Điều hướng chính">
          <Link to="/" className={pathname === '/' && !onLookup ? 'active' : ''}>Tìm chuyến</Link>
          <Link to="/?tab=tra-cuu" className={onLookup ? 'active' : ''}>Tra cứu đơn</Link>
          <NavLink to="/ho-tro">Hỗ trợ</NavLink>
          {customer && <NavLink to="/don-cua-toi">Đơn của tôi</NavLink>}
        </nav>
        <div className="header-account">
          {customer ? (
            <>
              <span>{customer.fullName}</span>
              <button type="button" className="link" onClick={() => { signOut(); navigate('/'); }}>Đăng xuất</button>
            </>
          ) : (
            <Link to="/dang-nhap">Đăng nhập / Đăng ký</Link>
          )}
        </div>
      </div>
    </header>
  );
}
