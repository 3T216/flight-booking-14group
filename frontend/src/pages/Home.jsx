import { Link, useSearchParams } from 'react-router';
import LookupForm from '../components/LookupForm.jsx';
import SearchForm from '../components/SearchForm.jsx';
import { queryString } from '../api/client.js';
import { dateFromToday } from '../lib/format.js';
import { useAirports, useTitle } from '../lib/hooks.js';

const SUGGESTED = [['HAN', 'NRT'], ['SGN', 'ICN'], ['DAD', 'TPE'], ['SGN', 'SIN'], ['HAN', 'BKK'], ['DAD', 'ICN']];

export default function Home() {
  const [params, setParams] = useSearchParams();
  const lookup = params.get('tab') === 'tra-cuu';
  const { airports, cityOf } = useAirports();
  useTitle(lookup ? 'Tra cứu đơn' : 'Tìm chuyến bay quốc tế');

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>So sánh vé quốc tế của bốn hãng Việt Nam trên một trang</h1>
          <p>Bay thẳng từ Hà Nội, TP. Hồ Chí Minh và Đà Nẵng. Chọn ghế, thanh toán và nhận vé điện tử ngay.</p>
        </div>
        <div className="hero-card">
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={!lookup} onClick={() => setParams({})}>Tìm chuyến</button>
            <button type="button" role="tab" aria-selected={lookup} onClick={() => setParams({ tab: 'tra-cuu' })}>Tra cứu đơn</button>
          </div>
          {lookup ? <LookupForm /> : <SearchForm airports={airports} initial={Object.fromEntries(params)} key={params.toString()} />}
        </div>
      </section>
      {!lookup && (
        <section className="section">
          <h2>Đường bay thẳng được gợi ý</h2>
          <ul className="routes">
            {SUGGESTED.map(([from, to]) => (
              <li key={from + to}>
                <Link to={`/ket-qua?${queryString({ from, to, date: dateFromToday(14), adults: 1, children: 0, infants: 0 })}`}>
                  <span className="route-codes">{from}<i aria-hidden="true" />{to}</span>
                  <span>{cityOf(from)} đến {cityOf(to)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="muted">Chuyến một chiều, một người lớn, khởi hành sau hôm nay 14 ngày. Bạn đổi lại được ở trang kết quả.</p>
        </section>
      )}
    </>
  );
}
