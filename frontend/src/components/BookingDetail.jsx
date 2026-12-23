import { formatDateTime, formatLongDate, PAX_LABEL, vnd } from '../lib/format.js';
import { FlightTimes } from './FlightCard.jsx';

const PAYMENT_STATUS = { SUCCESS: 'Thành công', FAILED: 'Thất bại', MANUAL: 'Chờ nhân viên xác định số tiền' };

/** Hành trình, hành khách, thanh toán và lịch sử của một đơn; dùng cho cả khách và nhân viên. */
export default function BookingDetail({ booking, staff = false }) {
  return (
    <div className="booking-detail">
      {booking.segments.map((s) => (
        <section key={s.id} className="segment">
          <div className="segment-head">
            <div>
              <strong>{s.direction === 'OUTBOUND' ? 'Chiều đi' : 'Chiều về'}: {s.flightNo}</strong>
              <span>{formatLongDate(s.flightDate)}. {s.fare.name}</span>
            </div>
            {s.pnr && <div className="pnr"><span>Mã đặt chỗ</span><strong>{s.pnr}</strong></div>}
          </div>
          <FlightTimes {...s} from={s.fromIata} to={s.toIata} />
          <p className="muted">
            {s.fare.carryOnKg} kg xách tay, {s.fare.checkedKg} kg ký gửi. {s.fare.refund}, {s.fare.change.toLowerCase()}.
          </p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Hành khách</th><th>Ghế</th><th>Số vé</th></tr></thead>
              <tbody>
                {booking.passengers.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.lastName} {p.firstName}
                      <span className="sub">{PAX_LABEL[p.paxType]}{staff && `, hộ chiếu ${p.passportNo}`}{p.needAssistance && ', cần hỗ trợ'}</span>
                    </td>
                    <td>{p.seats[s.id]?.seatNo ?? (p.paxType === 'INF' ? 'Ngồi cùng người lớn' : 'Xếp khi làm thủ tục')}</td>
                    <td className="num">{p.tickets[s.id] ?? 'Chưa có'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section>
        <h3>Thanh toán</h3>
        <p>Tổng tiền <strong>{vnd(booking.price.total)}</strong></p>
        {booking.payments.length > 0 && (
          <ul className="plain">
            {booking.payments.map((p) => (
              <li key={p.id}>
                {p.type === 'CHARGE' ? 'Thu' : 'Hoàn'} {p.status === 'MANUAL' ? '' : vnd(p.amount)} ({PAYMENT_STATUS[p.status]}), {formatDateTime(p.paidAt)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>Lịch sử</h3>
        <ol className="history">
          {booking.logs.map((log) => (
            <li key={log.id}>
              <time dateTime={log.createdAt}>{formatDateTime(log.createdAt)}</time>
              <div><strong>{log.action}</strong> <span className="muted">({log.actor})</span>{log.note && <p>{log.note}</p>}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
