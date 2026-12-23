import { formatDuration, vnd } from '../lib/format.js';
import FareCard from './FareCard.jsx';

export function FlightTimes({ from, to, departTime, arriveTime, arriveDayOffset, durationMin }) {
  return (
    <div className="times">
      <div><strong>{departTime}</strong><span>{from}</span></div>
      <div className="times-line"><span>{formatDuration(durationMin)}</span><i aria-hidden="true" /><span>Bay thẳng</span></div>
      <div>
        <strong>{arriveTime}{arriveDayOffset > 0 && <sup title="Đến ngày hôm sau">+{arriveDayOffset}</sup>}</strong>
        <span>{to}</span>
      </div>
    </div>
  );
}

export default function FlightCard({ flight, cheapest, selectedFareId, onSelect }) {
  return (
    <article className={`flight ${selectedFareId ? 'flight-selected' : ''}`}>
      <div className="flight-main">
        <div className="flight-airline">
          <span className={`airline-code airline-${flight.airlineCode}`}>{flight.airlineCode}</span>
          <div>
            <strong>{flight.airlineName}</strong>
            <span>{flight.flightNo}, {flight.aircraft}</span>
          </div>
        </div>
        <FlightTimes {...flight} />
        {cheapest && <span className="flight-best">Giá tốt nhất</span>}
      </div>
      <div className="flight-fares">
        {flight.fares.map((fare) => (
          <FareCard key={fare.id} fare={fare} selected={fare.id === selectedFareId} onSelect={() => onSelect(fare)} />
        ))}
      </div>
      <p className="flight-note">
        Chưa gồm thuế phí {vnd(flight.tax)} và phí dịch vụ {vnd(flight.serviceFee)} mỗi khách mỗi chặng.
      </p>
    </article>
  );
}
