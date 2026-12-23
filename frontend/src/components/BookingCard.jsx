import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import { formatDate, vnd } from '../lib/format.js';
import BookingDetail from './BookingDetail.jsx';
import CancelDialog from './CancelDialog.jsx';
import Countdown from './Countdown.jsx';
import StatusChip from './StatusChip.jsx';
import { Notice } from './ui.jsx';

/** Một đơn của khách, mở rộng để xem chi tiết; nút theo trạng thái (UC08). */
export default function BookingCard({ booking, defaultOpen = false, onChange, onExpire }) {
  const [open, setOpen] = useState(defaultOpen);
  const [cancelling, setCancelling] = useState(false);
  const { update } = useBookingFlow();
  const navigate = useNavigate();
  const [first] = booking.segments;

  return (
    <article className="card booking-card">
      <div className="booking-head">
        <div>
          <strong className="booking-route">{first.fromIata} {booking.tripType === 'ROUND_TRIP' ? '⇄' : '→'} {first.toIata}</strong>
          <span className="muted">{booking.segments.map((s) => formatDate(s.flightDate)).join(' - ')}</span>
        </div>
        <div><span className="muted">Mã đơn</span><strong className="num">{booking.code}</strong></div>
        <div><span className="muted">Tổng tiền</span><strong>{vnd(booking.price.total)}</strong></div>
        <StatusChip status={booking.status} label={booking.statusLabel} />
      </div>
      {booking.status === 'NEEDS_ACTION' && (
        <Notice tone="warn">Hãng chưa xuất được vé. Đại lý đã nhận tiền và sẽ liên hệ với bạn để xử lý.</Notice>
      )}
      {open && <BookingDetail booking={booking} />}
      <div className="actions">
        <button type="button" className="button button-quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Thu gọn' : 'Xem chi tiết'}
        </button>
        {booking.status === 'TICKETED' && (
          <button type="button" className="button button-quiet" onClick={() => setCancelling(true)}>Gửi yêu cầu hủy</button>
        )}
        {booking.status === 'ON_HOLD' && (
          <>
            <span>Còn <Countdown seconds={booking.holdSecondsLeft} onExpire={onExpire} /></span>
            <button type="button" className="button" onClick={() => { update({ bookingId: booking.id }); navigate('/thanh-toan'); }}>
              Tiếp tục thanh toán
            </button>
          </>
        )}
      </div>
      {cancelling && (
        <CancelDialog booking={booking} onClose={() => setCancelling(false)} onDone={(b) => { setCancelling(false); onChange(b); }} />
      )}
    </article>
  );
}
