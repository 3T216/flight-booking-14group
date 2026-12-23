import { Link, Navigate } from 'react-router';
import { getBooking } from '../api/bookingApi.js';
import { ErrorNotice, Loading } from '../components/ui.jsx';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import { useLoad } from './hooks.js';

/**
 * Tải đơn đang đặt. fallback là phần hiển thị thay trang khi chưa có đơn:
 * đang tải, lỗi, hoặc chuyển về trang đúng với trạng thái của đơn.
 */
export function useFlowBooking(allowedStatuses) {
  const { flow } = useBookingFlow();
  const { data: booking, error, loading, reload, setData } = useLoad(
    async () => (flow.bookingId ? getBooking(flow.bookingId) : null), [flow.bookingId],
  );
  let fallback = null;
  if (!flow.bookingId) fallback = <Navigate to="/" replace />;
  else if (error) fallback = <><ErrorNotice error={error} /><p><Link to="/">Tìm chuyến khác</Link></p></>;
  else if (!booking) fallback = loading ? <Loading /> : <Navigate to="/" replace />;
  else if (!allowedStatuses.includes(booking.status)) fallback = <Navigate to={pageFor(booking.status)} replace />;
  return { booking, fallback, reload, setBooking: setData };
}

const pageFor = (status) => ({ DRAFT: '/hanh-khach', ON_HOLD: '/thanh-toan', EXPIRED: '/thanh-toan' })[status] ?? '/hoan-tat';
