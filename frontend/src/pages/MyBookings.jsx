import { Link } from 'react-router';
import { getMyBookings } from '../api/bookingApi.js';
import BookingCard from '../components/BookingCard.jsx';
import { ErrorNotice, Loading } from '../components/ui.jsx';
import { useLoad, useTitle } from '../lib/hooks.js';

export default function MyBookings() {
  useTitle('Đơn của tôi');
  const { data, error, reload } = useLoad(getMyBookings, []);
  return (
    <>
      <div className="results-head">
        <h1>Đơn của tôi</h1>
        {data && <p>Đang giữ chỗ <strong>{data.holding}/{data.holdLimit}</strong> đơn</p>}
      </div>
      <ErrorNotice error={error} />
      {!data && !error && <Loading />}
      {data?.bookings.length === 0 && (
        <div className="card empty"><p>Bạn chưa có đơn nào.</p><Link to="/" className="button">Tìm chuyến bay</Link></div>
      )}
      {data?.bookings.map((b) => <BookingCard key={`${b.id}-${b.status}`} booking={b} onChange={reload} onExpire={reload} />)}
    </>
  );
}
