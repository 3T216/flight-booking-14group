import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { createBooking } from '../api/bookingApi.js';
import { queryString } from '../api/client.js';
import { searchFlights } from '../api/searchApi.js';
import FlightCard from '../components/FlightCard.jsx';
import Stepper from '../components/Stepper.jsx';
import { ErrorNotice, Loading, Notice } from '../components/ui.jsx';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import { useCustomerSession } from '../context/CustomerSessionContext.jsx';
import { formatDate, formatLongDate, paxSummary, vnd } from '../lib/format.js';
import { useAction, useAirports, useConfig, useLoad, useTitle } from '../lib/hooks.js';
import { estimatePrice } from '../lib/price.js';

const SORTS = {
  price: ['Giá thấp nhất', (a, b) => a.fares[0].adultFare - b.fares[0].adultFare],
  early: ['Giờ bay sớm nhất', (a, b) => a.departTime.localeCompare(b.departTime)],
  late: ['Giờ bay muộn nhất', (a, b) => b.departTime.localeCompare(a.departTime)],
};

export default function Results() {
  useTitle('Kết quả tìm kiếm');
  const [params] = useSearchParams();
  const search = params.toString();
  const query = useMemo(() => ({ adults: '1', children: '0', infants: '0', ...Object.fromEntries(new URLSearchParams(search)) }), [search]);
  const roundTrip = Boolean(query.returnDate);
  const { flow, update } = useBookingFlow();
  const { customer } = useCustomerSession();
  const { cityOf } = useAirports();
  const config = useConfig();
  const navigate = useNavigate();
  const booking = useAction();

  // Lựa chọn cũ chỉ còn giá trị khi vẫn là lần tìm đó (ví dụ vừa đăng nhập xong quay lại).
  const restored = flow.search === search;
  const outbound = restored ? flow.outbound : null;
  const inbound = restored && roundTrip ? flow.inbound : null;
  const [leg, setLeg] = useState(roundTrip && outbound && !inbound ? 'inbound' : 'outbound');
  const [airline, setAirline] = useState('');
  const [sort, setSort] = useState('price');
  const returning = leg === 'inbound';

  useEffect(() => { setLeg((l) => (roundTrip ? l : 'outbound')); setAirline(''); }, [search, roundTrip]);

  const { adults, children, infants } = query;
  const { data, error, loading } = useLoad(
    () => searchFlights({
      from: returning ? query.to : query.from,
      to: returning ? query.from : query.to,
      date: returning ? query.returnDate : query.date,
      returnDate: returning ? undefined : query.returnDate,
      adults, children, infants,
    }),
    [query, returning],
  );

  const flights = data?.flights ?? [];
  const countByAirline = [...Map.groupBy(flights, (f) => f.airlineCode)].map(([code, list]) => [code, list[0].airlineName, list.length]);
  const shown = flights.filter((f) => !airline || f.airlineCode === airline).sort(SORTS[sort][1]);
  const cheapest = flights[0]?.id;
  const chosen = returning ? inbound : outbound;
  const choices = [outbound, inbound].filter(Boolean);
  const complete = choices.length === (roundTrip ? 2 : 1);
  const price = config && choices.length > 0 ? estimatePrice(choices, query, config) : null;

  const choose = (flight, fare) => {
    const choice = { flight, fare };
    update({ search, bookingId: null, outbound, inbound, [leg]: choice });
    booking.setError(null);
    if (roundTrip && !returning && !inbound) {
      setLeg('inbound');
      setAirline('');
      window.scrollTo({ top: 0 });
    }
  };

  const proceed = () => {
    if (!customer) {
      navigate(`/dang-nhap?next=${encodeURIComponent(`/ket-qua?${search}`)}`);
      return;
    }
    booking.run(async () => {
      const created = await createBooking({
        flights: choices.map((c) => ({ flightId: c.flight.id, fareId: c.fare.id })),
        adults: Number(adults), children: Number(children), infants: Number(infants),
      });
      update({ bookingId: created.id });
      navigate('/hanh-khach');
    });
  };

  return (
    <>
      <Stepper current={2} />
      <div className="results-head">
        <div>
          <h1>{cityOf(query.from)} ({query.from}) {roundTrip ? '⇄' : '→'} {cityOf(query.to)} ({query.to})</h1>
          <p>
            {roundTrip ? 'Khứ hồi' : 'Một chiều'}, {formatDate(query.date ?? '')}
            {roundTrip && ` - ${formatDate(query.returnDate)}`}, {paxSummary(query)}
          </p>
        </div>
        <button type="button" className="button button-quiet"
          onClick={() => navigate(`/?${queryString({ ...query, trip: roundTrip ? 'ROUND_TRIP' : 'ONE_WAY' })}`)}>
          Sửa tìm kiếm
        </button>
      </div>

      {roundTrip && (
        <div className="legs" role="tablist" aria-label="Chọn chiều bay">
          {[['outbound', '1. Chuyến đi', `${query.from} → ${query.to}`, outbound], ['inbound', '2. Chuyến về', `${query.to} → ${query.from}`, inbound]]
            .map(([id, label, route, choice]) => (
              <button key={id} type="button" role="tab" aria-selected={leg === id} onClick={() => { setLeg(id); setAirline(''); }}>
                <strong>{label}</strong>
                <span>{route}{choice ? `, đã chọn ${choice.flight.flightNo}` : ', chưa chọn'}</span>
              </button>
            ))}
        </div>
      )}

      {loading && <Loading>Đang hỏi giá các hãng, tối đa 5 giây...</Loading>}
      <ErrorNotice error={error} />
      {data?.warnings.map((w) => <Notice key={w.airlineCode} tone="warn">{w.message} Các hãng còn lại vẫn hiển thị bên dưới.</Notice>)}

      {data && flights.length === 0 && (
        <Notice>Không có chuyến bay thẳng phù hợp trong ngày này. Hãy thử đổi ngày hoặc điểm đến ở nút Sửa tìm kiếm.</Notice>
      )}

      {flights.length > 0 && (
        <>
          <div className="filters">
            <div className="filter-airlines" role="group" aria-label="Lọc theo hãng">
              <button type="button" aria-pressed={!airline} onClick={() => setAirline('')}>Tất cả hãng</button>
              {countByAirline.map(([code, name, n]) => (
                <button key={code} type="button" aria-pressed={airline === code} onClick={() => setAirline(code)}>{name} ({n})</button>
              ))}
            </div>
            <label className="sort">
              Sắp xếp
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
          </div>
          <p className="muted">{shown.length} chuyến, {formatLongDate(flights[0].date)}. Giờ bay là giờ địa phương.</p>
          <div className="flights">
            {shown.map((f) => (
              <FlightCard
                key={f.id}
                flight={f}
                cheapest={f.id === cheapest}
                selectedFareId={chosen?.flight.id === f.id ? chosen.fare.id : null}
                onSelect={(fare) => choose(f, fare)}
              />
            ))}
          </div>
        </>
      )}

      {choices.length > 0 && (
        <div className="action-bar">
          <div className="action-info">
            {choices.map((c) => <span key={c.flight.id}>{c.flight.flightNo}, {c.fare.name}</span>)}
          </div>
          {price && <div className="action-total"><span>{complete ? 'Tổng tiền' : 'Tạm tính'}</span><strong>{vnd(price.total)}</strong></div>}
          <button type="button" className="button button-large" disabled={!complete || booking.busy} onClick={proceed}>
            {!complete ? (outbound ? 'Chọn chuyến về để tiếp tục' : 'Chọn chuyến đi để tiếp tục') : customer ? 'Tiếp tục đặt vé' : 'Đăng nhập để đặt vé'}
          </button>
          <ErrorNotice error={booking.error} />
        </div>
      )}
    </>
  );
}
