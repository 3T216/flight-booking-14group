import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { acceptPrice, pay } from '../api/paymentApi.js';
import Countdown from '../components/Countdown.jsx';
import PriceSummary from '../components/PriceSummary.jsx';
import StatusChip from '../components/StatusChip.jsx';
import Stepper from '../components/Stepper.jsx';
import { ErrorNotice, Notice } from '../components/ui.jsx';
import { formatLongDate, PAX_LABEL, vnd } from '../lib/format.js';
import { useAction, useConfig, useTitle } from '../lib/hooks.js';
import { useFlowBooking } from '../lib/useFlowBooking.jsx';

export default function Payment() {
  useTitle('Thanh toán');
  const { booking, fallback, reload, setBooking } = useFlowBooking(['ON_HOLD', 'EXPIRED']);
  return (
    <>
      <Stepper current={5} />
      <h1>Thanh toán</h1>
      {fallback ?? (booking.status === 'EXPIRED' ? (
        <>
          <Notice tone="error">Đơn {booking.code} đã hết hạn giữ chỗ. Ghế đã được trả lại và bạn chưa bị thu tiền cho đơn này.</Notice>
          <Link to="/" className="button">Tìm chuyến lại</Link>
        </>
      ) : <PaymentForm booking={booking} reload={reload} setBooking={setBooking} />)}
    </>
  );
}

function PaymentForm({ booking, reload, setBooking }) {
  const navigate = useNavigate();
  const config = useConfig();
  const [method, setMethod] = useState('CARD');
  const [accepted, setAccepted] = useState(false);
  const [remind, setRemind] = useState(false);
  const [change, setChange] = useState(null);
  const { busy, error, setError, run } = useAction();

  const charge = async () => {
    try {
      await pay(booking.id, method);
      navigate('/hoan-tat');
    } catch (e) {
      if (e.code === 'PRICE_CHANGED') {
        setChange(e.details);
        return;
      }
      if (e.code === 'HOLD_EXPIRED' || e.code === 'INVALID_STATE') reload();
      throw e;
    }
  };
  const submit = (event) => {
    event.preventDefault();
    setRemind(!accepted);
    if (accepted) run(charge);
  };
  const agree = () => run(async () => {
    setBooking(await acceptPrice(booking.id, change.newTotal));
    setChange(null);
    await charge();
  });
  const pnrs = [...new Set(booking.segments.map((s) => s.pnr))];

  return (
    <form className="with-aside" onSubmit={submit}>
      <div>
        <section className="card hold-info">
          <div><span>Mã đặt chỗ</span><strong className="hold-pnr">{pnrs.join(', ')}</strong></div>
          <div><span>Thời gian giữ chỗ còn lại</span><Countdown seconds={booking.holdSecondsLeft} onExpire={reload} /></div>
          <div><span>Mã đơn</span><strong className="num">{booking.code}</strong></div>
          <StatusChip status={booking.status} label={booking.statusLabel} />
        </section>

        <section className="card">
          <h2>Hành trình và hành khách</h2>
          {booking.segments.map((s) => (
            <p key={s.id}>
              <strong>{s.direction === 'OUTBOUND' ? 'Chiều đi' : 'Chiều về'}: {s.flightNo}, {s.fromIata} {s.departTime} → {s.toIata} {s.arriveTime}</strong>
              <br />{formatLongDate(s.flightDate)}
            </p>
          ))}
          <ol className="plain">
            {booking.passengers.map((p) => (
              <li key={p.id}>
                {p.seq}. {p.lastName} {p.firstName}, {PAX_LABEL[p.paxType].toLowerCase()}
                {p.paxType !== 'INF' && booking.segments.map((s) => (
                  <span key={s.id}>, ghế {s.direction === 'OUTBOUND' ? 'đi' : 'về'} {p.seats[s.id]?.seatNo ?? 'chưa chọn'}</span>
                ))}
              </li>
            ))}
          </ol>
        </section>

        <fieldset className="card">
          <legend>Phương thức thanh toán</legend>
          {Object.entries(config?.paymentMethods ?? {}).map(([id, label]) => (
            <label key={id} className="check">
              <input type="radio" name="method" value={id} checked={method === id} onChange={() => setMethod(id)} />
              <span>{label}</span>
            </label>
          ))}
          <p className="muted">Cổng thanh toán đang ở chế độ giả lập: không cần nhập số thẻ và không thu tiền thật.</p>
        </fieldset>

        <section className="card">
          <h2>Điều kiện hạng giá</h2>
          <ul className="plain">
            {booking.segments.map((s) => (
              <li key={s.id}>
                {s.flightNo}, {s.fare.name}: {s.fare.carryOnKg} kg xách tay, {s.fare.checkedKg} kg ký gửi. {s.fare.refund}, {s.fare.change.toLowerCase()}.
              </li>
            ))}
          </ul>
          <label className={`check ${remind && !accepted ? 'check-invalid' : ''}`}>
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>Tôi đã đọc và đồng ý với điều kiện hạng giá</span>
          </label>
          {remind && !accepted && <p className="field-error" role="alert">Vui lòng đánh dấu ô này trước khi thanh toán.</p>}
        </section>
      </div>

      <PriceSummary price={booking.price}>
        {change ? (
          <div className="price-change" role="alert">
            <h3>Giá vé vừa thay đổi</h3>
            <dl>
              <div><dt>Giá cũ</dt><dd>{vnd(change.oldTotal)}</dd></div>
              <div><dt>Giá mới</dt><dd>{vnd(change.newTotal)}</dd></div>
              <div><dt>Chênh lệch</dt><dd>{change.difference > 0 && '+'}{vnd(change.difference)}</dd></div>
            </dl>
            <p>Bạn chưa bị thu tiền.</p>
            <ErrorNotice error={error} />
            <button type="button" className="button button-block" disabled={busy} onClick={agree}>Đồng ý giá mới và thanh toán</button>
            <button type="button" className="button button-quiet button-block" disabled={busy} onClick={() => { setChange(null); setError(null); }}>
              Không đồng ý
            </button>
          </div>
        ) : (
          <>
            <ErrorNotice error={error} />
            <button type="submit" className="button button-large button-block" disabled={busy}>
              {busy ? 'Đang xử lý...' : `Thanh toán ${vnd(booking.price.total)}`}
            </button>
            <p className="muted">Trước khi thu tiền, hệ thống xác nhận lại giá với hãng.</p>
          </>
        )}
      </PriceSummary>
    </form>
  );
}
