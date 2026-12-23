import { Link } from 'react-router';
import BookingDetail from '../components/BookingDetail.jsx';
import StatusChip from '../components/StatusChip.jsx';
import Stepper from '../components/Stepper.jsx';
import { Notice } from '../components/ui.jsx';
import { useTitle } from '../lib/hooks.js';
import { useFlowBooking } from '../lib/useFlowBooking.jsx';

export default function Done() {
  useTitle('Hoàn tất');
  const { booking, fallback } = useFlowBooking(['PAID', 'TICKETED', 'NEEDS_ACTION', 'CANCEL_REQUESTED', 'CANCELLED']);
  if (fallback) return fallback;
  const ticketed = booking.status === 'TICKETED';
  return (
    <>
      <Stepper current={6} />
      <h1>{ticketed ? 'Đã xuất vé' : `Đơn ${booking.statusLabel.toLowerCase()}`}</h1>
      {ticketed && <Notice tone="good">Vé điện tử đã gửi tới {booking.contactEmail}. Mang theo hộ chiếu khi làm thủ tục.</Notice>}
      {booking.status === 'NEEDS_ACTION' && (
        <Notice tone="warn">
          Đại lý đã nhận tiền nhưng hãng chưa xuất được vé. Nhân viên sẽ liên hệ qua {booking.contactPhone} để đặt lại hoặc hoàn tiền. Bạn không cần thanh toán lại.
        </Notice>
      )}
      <section className="card">
        <div className="booking-head">
          <div><span className="muted">Mã đơn</span><strong className="num">{booking.code}</strong></div>
          <StatusChip status={booking.status} label={booking.statusLabel} />
        </div>
        <BookingDetail booking={booking} />
      </section>
      <div className="actions">
        <button type="button" className="button button-quiet" onClick={() => window.print()}>In vé</button>
        <Link to="/don-cua-toi" className="button">Xem Đơn của tôi</Link>
      </div>
    </>
  );
}
