import { vnd } from '../lib/format.js';

/** Một hạng giá của chuyến bay: giá, hành lý, điều kiện (UC02). */
export default function FareCard({ fare, selected, onSelect }) {
  return (
    <button type="button" className={`fare ${selected ? 'fare-selected' : ''}`} aria-pressed={selected} disabled={!fare.available} onClick={onSelect}>
      <span className="fare-name">{fare.name}</span>
      <span className="fare-price">{fare.available ? <>{vnd(fare.adultFare)} <small>/ khách</small></> : 'Hết chỗ'}</span>
      <span>{fare.carryOnKg} kg xách tay, {fare.checkedKg} kg ký gửi</span>
      <span>{fare.refund}, {fare.change.toLowerCase()}</span>
      <span>{fare.freeSeat ? 'Miễn phí chọn ghế' : 'Chọn ghế có phí'}</span>
      {fare.available && fare.seatsLeft <= 5 && <span className="fare-left">Còn {fare.seatsLeft} chỗ</span>}
    </button>
  );
}
