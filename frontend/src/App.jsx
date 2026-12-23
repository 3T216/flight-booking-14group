import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import Header from './components/Header.jsx';
import TestPanel from './components/TestPanel.jsx';
import { useCustomerSession } from './context/CustomerSessionContext.jsx';
import { useStaffSession } from './context/StaffSessionContext.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminLogin from './pages/admin/AdminLogin.jsx';
import AirlinesAirports from './pages/admin/AirlinesAirports.jsx';
import Bookings from './pages/admin/Bookings.jsx';
import ServiceFee from './pages/admin/ServiceFee.jsx';
import StaffAccounts from './pages/admin/StaffAccounts.jsx';
import CustomerAuth from './pages/CustomerAuth.jsx';
import Done from './pages/Done.jsx';
import Home from './pages/Home.jsx';
import MyBookings from './pages/MyBookings.jsx';
import NotFound from './pages/NotFound.jsx';
import Passengers from './pages/Passengers.jsx';
import Payment from './pages/Payment.jsx';
import Results from './pages/Results.jsx';
import Seat from './pages/Seat.jsx';
import Support from './pages/Support.jsx';

function CustomerLayout() {
  return (
    <>
      <Header />
      <main className="page"><Outlet /></main>
      <footer className="footer">
        <p>Đại lý vé 14Group. Chuyến bay, giá và thanh toán trên trang này là dữ liệu mẫu, không phải vé thật.</p>
      </footer>
    </>
  );
}

function RequireCustomer() {
  const { customer } = useCustomerSession();
  const { pathname, search } = useLocation();
  return customer ? <Outlet /> : <Navigate to={`/dang-nhap?next=${encodeURIComponent(pathname + search)}`} replace />;
}

function RequireStaff({ manager = false }) {
  const { staff } = useStaffSession();
  if (!staff) return <Navigate to="/admin/login" replace />;
  return manager && staff.role !== 'MANAGER' ? <Navigate to="/admin/don-dat-ve" replace /> : <Outlet />;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<CustomerLayout />}>
          <Route index element={<Home />} />
          <Route path="ket-qua" element={<Results />} />
          <Route path="dang-nhap" element={<CustomerAuth />} />
          <Route path="ho-tro" element={<Support />} />
          <Route element={<RequireCustomer />}>
            <Route path="hanh-khach" element={<Passengers />} />
            <Route path="chon-ghe" element={<Seat />} />
            <Route path="thanh-toan" element={<Payment />} />
            <Route path="hoan-tat" element={<Done />} />
            <Route path="don-cua-toi" element={<MyBookings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="admin/login" element={<AdminLogin />} />
        <Route path="admin" element={<RequireStaff />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Navigate to="don-dat-ve" replace />} />
            <Route path="don-dat-ve" element={<Bookings />} />
            <Route element={<RequireStaff manager />}>
              <Route path="phi-dich-vu" element={<ServiceFee />} />
              <Route path="hang-va-san-bay" element={<AirlinesAirports />} />
              <Route path="tai-khoan" element={<StaffAccounts />} />
            </Route>
          </Route>
        </Route>
      </Routes>
      <TestPanel />
    </>
  );
}
