import { useState } from 'react';
import { getBookingDetail, listBookings, performAction } from '../../api/adminApi.js';
import BookingDetail from '../../components/BookingDetail.jsx';
import StatusChip from '../../components/StatusChip.jsx';
import { Dialog, ErrorNotice, Field, Loading, Notice } from '../../components/ui.jsx';
import { formatDate, formatDateTime, vnd } from '../../lib/format.js';
import { useAction, useLoad, useTitle } from '../../lib/hooks.js';

const FILTERS = [
  ['', 'Tất cả'], ['NEEDS_ACTION', 'Cần xử lý'], ['CANCEL_REQUESTED', 'Yêu cầu hủy'], ['ON_HOLD', 'Đang giữ chỗ'],
  ['PAID', 'Đã thanh toán'], ['TICKETED', 'Đã xuất vé'], ['CANCELLED', 'Đã hủy'], ['EXPIRED', 'Hết hạn'],
];

const HINTS = {
  ON_HOLD: 'Khách chưa thanh toán. Có thể gửi email nhắc trước khi hết hạn giữ chỗ.',
  PAID: 'Đã thu tiền nhưng chưa xuất vé. Bấm Xuất vé.',
  NEEDS_ACTION: 'Đã thu tiền nhưng hãng không xuất được vé. Liên hệ khách, thử đặt lại; không được thì hủy và hoàn tiền.',
  CANCEL_REQUESTED: 'Kiểm tra điều kiện hạng giá, liên hệ khách rồi xác nhận hủy. Từ chối nếu khách rút yêu cầu.',
};

const ACTIONS = {
  remind: { label: 'Gửi email nhắc thanh toán', done: 'Đã gửi email nhắc thanh toán.' },
  issue: { label: 'Xuất vé', done: 'Hãng đã phản hồi yêu cầu xuất vé.' },
  rebook: { label: 'Đặt lại và xuất vé', confirm: 'Giữ chỗ bằng mã mới rồi xuất vé. Khách không trả thêm tiền.', done: 'Đã đặt lại và xuất vé.' },
  refund: { label: 'Hủy và hoàn tiền', danger: true, confirm: 'Hủy đơn và hoàn đủ số tiền đã thu. Không thể hoàn tác.', done: 'Đã hủy và hoàn tiền.' },
  'confirm-cancel': {
    label: 'Xác nhận hủy', danger: true, confirm: 'Hủy vé với hãng và ghi khoản hoàn chờ xác định số tiền. Không thể hoàn tác.', done: 'Đã hủy đơn.',
  },
  'reject-cancel': { label: 'Từ chối, giữ vé', confirm: 'Đơn trở lại "Đã xuất vé", số vé giữ nguyên.', done: 'Đã giữ vé cho khách.' },
};

export default function Bookings() {
  useTitle('Đơn đặt vé');
  const [filter, setFilter] = useState({ status: '', q: '', page: 1 });
  const [text, setText] = useState('');
  const [code, setCode] = useState(null);
  const { data, error, loading, reload } = useLoad(() => listBookings(filter), [filter]);
  const counts = data?.countByStatus ?? {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <div className="results-head">
        <h1>Đơn đặt vé</h1>
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); setFilter({ ...filter, q: text.trim(), page: 1 }); }}>
          <input type="search" aria-label="Tìm đơn" placeholder="Mã đơn, mã đặt chỗ, email, tên" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="button button-quiet">Tìm</button>
          <button type="button" className="button button-quiet" onClick={reload}>Tải lại</button>
        </form>
      </div>
      <div className="filter-airlines" role="group" aria-label="Lọc theo trạng thái">
        {FILTERS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter.status === id} onClick={() => setFilter({ ...filter, status: id, page: 1 })}>
            {label} ({id ? counts[id] ?? 0 : all})
          </button>
        ))}
      </div>
      <ErrorNotice error={error} />
      {!data && loading && <Loading />}
      {data && (data.items.length === 0 ? <div className="card empty"><p>Không có đơn nào khớp với bộ lọc.</p></div> : (
        <div className="card table-wrap">
          <table className="table-click">
            <thead><tr><th>Mã đơn</th><th>Hành trình</th><th>Khách</th><th>Tổng tiền</th><th>Trạng thái</th><th>Cập nhật</th></tr></thead>
            <tbody>
              {data.items.map((b) => (
                <tr key={b.id} onClick={() => setCode(b.code)}>
                  <td><button type="button" className="link num" onClick={(e) => { e.stopPropagation(); setCode(b.code); }}>{b.code}</button></td>
                  <td>
                    {b.segments[0].fromIata} {b.tripType === 'ROUND_TRIP' ? '⇄' : '→'} {b.segments[0].toIata}
                    <span className="sub">{b.segments.map((s) => `${s.flightNo} ${formatDate(s.flightDate)}`).join(', ')}</span>
                  </td>
                  <td>{b.passengers[0].lastName} {b.passengers[0].firstName}<span className="sub">{b.contactPhone}</span></td>
                  <td className="num">{vnd(b.price.total)}</td>
                  <td><StatusChip status={b.status} label={b.statusLabel} /></td>
                  <td>{formatDateTime(b.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {pages > 1 && (
        <div className="actions">
          <button type="button" className="button button-quiet" disabled={filter.page <= 1} onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>Trang trước</button>
          <span>Trang {filter.page}/{pages}</span>
          <button type="button" className="button button-quiet" disabled={filter.page >= pages} onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>Trang sau</button>
        </div>
      )}
      {code && <BookingPanel key={code} code={code} onClose={() => setCode(null)} onChanged={reload} />}
    </>
  );
}

function BookingPanel({ code, onClose, onChanged }) {
  const { data: booking, error: loadError, reload, setData } = useLoad(() => getBookingDetail(code), [code]);
  const [confirming, setConfirming] = useState(null);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const { busy, error, setError, run } = useAction();

  const perform = (action) => run(async () => {
    setMessage('');
    try {
      setData(await performAction(code, action, note));
      setMessage(ACTIONS[action].done);
      setConfirming(null);
      setNote('');
      onChanged();
    } catch (e) {
      // Đơn có thể đã đổi, ví dụ lịch sử có thêm lần đặt lại không thành công.
      setConfirming(null);
      reload();
      onChanged();
      throw e;
    }
  });

  return (
    <aside className="drawer" aria-label={`Chi tiết đơn ${code}`}>
      <div className="drawer-head">
        <h2 className="num">{code}</h2>
        <button type="button" className="button button-quiet" onClick={onClose}>Đóng</button>
      </div>
      <ErrorNotice error={loadError ?? error} />
      {message && <Notice tone="good">{message}</Notice>}
      {!booking ? !loadError && <Loading /> : (
        <>
          <p>
            <StatusChip status={booking.status} label={booking.statusLabel} />{' '}
            {booking.contactEmail}, {booking.contactPhone}
          </p>
          {HINTS[booking.status] && <Notice>{HINTS[booking.status]}</Notice>}
          {booking.allowedActions.length > 0 && (
            <div className="actions actions-start">
              {booking.allowedActions.map((id) => (
                <button key={id} type="button" disabled={busy} className={`button ${ACTIONS[id].danger ? 'button-danger' : ''}`}
                  onClick={() => { setError(null); if (ACTIONS[id].confirm) setConfirming(id); else perform(id); }}>
                  {ACTIONS[id].label}
                </button>
              ))}
            </div>
          )}
          <BookingDetail booking={booking} staff />
        </>
      )}
      {confirming && (
        <Dialog title={`${ACTIONS[confirming].label}?`} onClose={() => setConfirming(null)}>
          <p>{ACTIONS[confirming].confirm}</p>
          <Field label="Ghi chú (không bắt buộc)">
            {(a) => <textarea {...a} rows={3} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>
          <div className="actions">
            <button type="button" className="button button-quiet" onClick={() => setConfirming(null)}>Quay lại</button>
            <button type="button" disabled={busy} className={`button ${ACTIONS[confirming].danger ? 'button-danger' : ''}`} onClick={() => perform(confirming)}>
              {ACTIONS[confirming].label}
            </button>
          </div>
        </Dialog>
      )}
    </aside>
  );
}
