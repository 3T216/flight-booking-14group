import { useState } from 'react';
import { requestCancel } from '../api/bookingApi.js';
import { useAction, useConfig } from '../lib/hooks.js';
import { Dialog, ErrorNotice, Field } from './ui.jsx';

/** UC09: xem điều kiện hạng giá, chọn lý do và gửi yêu cầu hủy. */
export default function CancelDialog({ booking, onClose, onDone }) {
  const config = useConfig();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();

  const submit = (event) => {
    event.preventDefault();
    run(async () => onDone(await requestCancel(booking.code, { email: booking.contactEmail, reason, note })));
  };

  return (
    <Dialog title={`Yêu cầu hủy đơn ${booking.code}`} onClose={onClose}>
      <form onSubmit={submit}>
        <ul className="plain">
          {booking.segments.map((s) => (
            <li key={s.id}><strong>{s.flightNo}, {s.fare.name}:</strong> {s.fare.refund}, {s.fare.change.toLowerCase()}.</li>
          ))}
        </ul>
        <p>Nhân viên sẽ xem yêu cầu và hoàn tiền theo điều kiện hạng giá.</p>
        <Field label="Lý do hủy">
          {(props) => (
            <select {...props} required value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Chọn lý do</option>
              {Object.entries(config?.cancelReasons ?? {}).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </Field>
        <Field label="Ghi chú (không bắt buộc)">
          {(props) => <textarea {...props} rows={3} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        <ErrorNotice error={error} />
        <div className="actions">
          <button type="button" className="button button-quiet" onClick={onClose}>Giữ vé</button>
          <button type="submit" className="button button-danger" disabled={busy}>Gửi yêu cầu hủy</button>
        </div>
      </form>
    </Dialog>
  );
}
