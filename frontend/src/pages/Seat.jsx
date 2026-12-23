import { useState } from 'react';
import { useNavigate } from 'react-router';
import { getSeatMap, holdBooking, selectSeat } from '../api/bookingApi.js';
import PriceSummary from '../components/PriceSummary.jsx';
import SeatMap, { SeatLegend } from '../components/SeatMap.jsx';
import Stepper from '../components/Stepper.jsx';
import { ErrorNotice, Loading } from '../components/ui.jsx';
import { useAction, useLoad, useTitle } from '../lib/hooks.js';
import { useFlowBooking } from '../lib/useFlowBooking.jsx';

export default function Seat() {
  useTitle('Chọn ghế');
  const { booking, fallback, reload, setBooking } = useFlowBooking(['DRAFT']);
  return (
    <>
      <Stepper current={4} />
      <h1>Chọn ghế</h1>
      {fallback ?? <SeatPicker booking={booking} setBooking={setBooking} reloadBooking={reload} />}
    </>
  );
}

function SeatPicker({ booking, setBooking, reloadBooking }) {
  const navigate = useNavigate();
  const seated = booking.passengers.filter((p) => p.paxType !== 'INF');
  const [segmentId, setSegmentId] = useState(booking.segments[0].id);
  const [passengerId, setPassengerId] = useState(seated[0]?.id);
  const seatMap = useLoad(() => getSeatMap(segmentId), [segmentId]);
  const { busy, error, setError, run } = useAction();
  const active = seated.find((p) => p.id === passengerId);
  const owners = Object.fromEntries(seated.filter((p) => p.seats[segmentId]).map((p) => [p.seats[segmentId].seatNo, p.seq]));

  const firstUnseated = (b, segment) => b.passengers.find((p) => p.paxType !== 'INF' && !p.seats[segment]);
  const openSegment = (id, b = booking) => {
    setSegmentId(id);
    setPassengerId((firstUnseated(b, id) ?? seated[0]).id);
  };

  const pick = (seat) => {
    const owner = owners[seat.seatNo];
    if (owner && owner !== active.seq) {
      setPassengerId(seated.find((p) => p.seq === owner).id);
      return;
    }
    run(async () => {
      try {
        const updated = await selectSeat(booking.id, { passengerId, segmentId, seatNo: owner ? null : seat.seatNo });
        setBooking(updated);
        if (owner) return;
        const next = firstUnseated(updated, segmentId);
        if (next) setPassengerId(next.id);
      } catch (e) {
        if (e.code === 'SEAT_TAKEN') seatMap.reload();
        throw e;
      }
    });
  };

  const hold = () => run(async () => {
    try {
      await holdBooking(booking.id);
      navigate('/thanh-toan');
    } catch (e) {
      if (e.code === 'SEAT_TAKEN') {
        // Máy chủ đã bỏ ghế trùng khỏi đơn: mở đúng chặng và hành khách cần chọn lại.
        const lost = e.details.seats[0];
        const person = seated.find((p) => p.seats[lost.segmentId]?.seatNo === lost.seatNo);
        setSegmentId(lost.segmentId);
        if (person) setPassengerId(person.id);
        await Promise.all([reloadBooking(), seatMap.reload()]);
      }
      throw e;
    }
  });

  const skip = () => run(async () => {
    let updated = booking;
    for (const p of seated) {
      for (const id of Object.keys(p.seats)) {
        updated = await selectSeat(booking.id, { passengerId: p.id, segmentId: Number(id), seatNo: null });
      }
    }
    setBooking(updated);
    await holdBooking(booking.id);
    navigate('/thanh-toan');
  });

  if (seated.length === 0 || !booking.contactEmail) {
    return <ErrorNotice error={{ message: 'Vui lòng nhập thông tin hành khách trước khi chọn ghế.' }} />;
  }
  const map = seatMap.data;
  return (
    <div className="with-aside">
      <div>
        {booking.segments.length > 1 && (
          <div className="legs" role="tablist" aria-label="Chọn chặng bay">
            {booking.segments.map((s) => (
              <button key={s.id} type="button" role="tab" aria-selected={s.id === segmentId} onClick={() => { setError(null); openSegment(s.id); }}>
                <strong>{s.direction === 'OUTBOUND' ? 'Chiều đi' : 'Chiều về'}: {s.fromIata} → {s.toIata}</strong>
                <span>{s.flightNo}, đã chọn {seated.filter((p) => p.seats[s.id]).length}/{seated.length} ghế</span>
              </button>
            ))}
          </div>
        )}
        <div className="pax-tabs" role="group" aria-label="Chọn hành khách">
          {seated.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === passengerId} onClick={() => setPassengerId(p.id)}>
              <strong>{p.seq}. {p.lastName} {p.firstName}</strong>
              <span>{p.seats[segmentId] ? `Ghế ${p.seats[segmentId].seatNo}` : 'Chưa chọn ghế'}</span>
            </button>
          ))}
        </div>
        <ErrorNotice error={error ?? seatMap.error} />
        {map ? (
          <div className="seat-layout">
            <SeatMap map={map} owners={owners} activeSeq={active?.seq} disabled={busy} onPick={pick} />
            <SeatLegend map={map} />
          </div>
        ) : seatMap.loading && <Loading>Đang lấy sơ đồ ghế từ hãng...</Loading>}
      </div>
      <PriceSummary price={booking.price}>
        <button type="button" className="button button-large button-block" disabled={busy} onClick={hold}>Giữ chỗ và thanh toán</button>
        <button type="button" className="button button-quiet button-block" disabled={busy} onClick={skip}>Bỏ qua chọn ghế</button>
        <button type="button" className="link" onClick={() => navigate('/hanh-khach')}>Quay lại sửa hành khách</button>
        <p className="muted">Ghế chỉ được giữ khi hãng xác nhận ở bước này. Bỏ qua thì hãng xếp ghế khi làm thủ tục.</p>
      </PriceSummary>
    </div>
  );
}
