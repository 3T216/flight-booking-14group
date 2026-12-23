import { useState } from 'react';
import { lookupBooking } from '../api/bookingApi.js';
import { useAction } from '../lib/hooks.js';
import BookingCard from './BookingCard.jsx';
import { ErrorNotice, Field } from './ui.jsx';

/** UC08: tra cứu bằng mã đơn và email, không cần đăng nhập. */
export default function LookupForm() {
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [booking, setBooking] = useState(null);
  const { busy, error, run } = useAction();
  const find = () => run(async () => {
    setBooking(null);
    setBooking(await lookupBooking(code.trim(), email.trim()));
  });

  return (
    <>
      <form className="lookup-form" onSubmit={(e) => { e.preventDefault(); find(); }}>
        <Field label="Mã đơn">
          {(props) => <input {...props} required placeholder="DL-VJ-262412-00001" value={code} onChange={(e) => setCode(e.target.value)} />}
        </Field>
        <Field label="Email liên hệ của đơn">
          {(props) => <input {...props} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <button type="submit" className="button button-large" disabled={busy}>Tra cứu đơn</button>
      </form>
      <ErrorNotice error={error} />
      {booking && <BookingCard key={`${booking.id}-${booking.status}`} booking={booking} defaultOpen onChange={setBooking} onExpire={find} />}
    </>
  );
}
