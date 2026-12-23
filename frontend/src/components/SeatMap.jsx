import { Fragment } from 'react';
import { vnd } from '../lib/format.js';

/**
 * Sơ đồ ghế. owners: {số ghế: số thứ tự hành khách} trong đơn hiện tại.
 * Loại ghế khác nhau cả về độ sáng để không phụ thuộc vào màu.
 */
export default function SeatMap({ map, owners, activeSeq, disabled, onPick }) {
  const typeName = Object.fromEntries(map.seatTypes.map((t) => [t.id, t.name]));
  const rows = Map.groupBy(map.seats, (s) => s.row);
  const middle = map.columns.length / 2;
  return (
    <div className="cabin">
      <p className="cabin-end">Đầu máy bay</p>
      <div className="seats" role="group" aria-label={`Sơ đồ ghế chuyến ${map.flightNo}`}>
        <span />
        {map.columns.map((column, i) => (
          <Fragment key={column}>
            {i === middle && <span />}
            <span className="seat-label">{column}</span>
          </Fragment>
        ))}
        {[...rows].map(([row, seats]) => (
          <Fragment key={row}>
            <span className="seat-label">{row}</span>
            {seats.map((seat, i) => {
              const owner = owners[seat.seatNo];
              const free = seat.available || owner;
              const price = seat.price === 0 ? 'Miễn phí' : vnd(seat.price);
              const label = `Ghế ${seat.seatNo}, ${typeName[seat.type]}, ${
                owner ? `hành khách ${owner}, ${price}` : free ? price : 'đã có người'}`;
              return (
                <Fragment key={seat.seatNo}>
                  {i === middle && <span />}
                  <button
                    type="button"
                    className={`seat seat-${seat.type} ${owner ? 'seat-mine' : ''} ${owner === activeSeq ? 'seat-active' : ''}`}
                    disabled={disabled || !free}
                    aria-label={label}
                    aria-pressed={Boolean(owner)}
                    title={label}
                    onClick={() => onPick(seat)}
                  >
                    {owner ?? (free ? '' : '×')}
                  </button>
                </Fragment>
              );
            })}
          </Fragment>
        ))}
      </div>
      <p className="cabin-end">Đuôi máy bay</p>
    </div>
  );
}

export function SeatLegend({ map }) {
  return (
    <div className="card">
      <h2>Loại ghế và giá</h2>
      <ul className="legend">
        {map.seatTypes.map((t) => (
          <li key={t.id}>
            <i className={`seat seat-${t.id}`} aria-hidden="true" />
            <span>{t.name} (hàng {t.rows})</span>
            <strong>{map.freeSeat ? 'Miễn phí' : vnd(t.price)}</strong>
          </li>
        ))}
        <li><i className="seat seat-taken" aria-hidden="true">×</i><span>Đã có người</span></li>
        <li><i className="seat seat-mine" aria-hidden="true">1</i><span>Ghế của hành khách trong đơn</span></li>
      </ul>
      <p className="muted">Rê chuột hoặc chạm vào ghế để xem giá.</p>
    </div>
  );
}
