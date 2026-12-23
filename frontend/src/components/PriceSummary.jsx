import { vnd } from '../lib/format.js';

const LINES = [['fare', 'Giá vé'], ['tax', 'Thuế phí'], ['seat', 'Giá ghế'], ['serviceFee', 'Phí dịch vụ']];

export default function PriceSummary({ price, title = 'Tóm tắt đơn', children }) {
  return (
    <aside className="card summary">
      <h2>{title}</h2>
      <dl>
        {LINES.map(([key, label]) => (
          <div key={key}><dt>{label}</dt><dd>{vnd(price[key])}</dd></div>
        ))}
        <div className="summary-total"><dt>Tổng tiền</dt><dd>{vnd(price.total)}</dd></div>
      </dl>
      {children}
    </aside>
  );
}
