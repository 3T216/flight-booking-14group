import { useState } from 'react';
import { createAirport, saveAirline, updateAirport } from '../../api/adminApi.js';
import { getAirlines, getAirports } from '../../api/searchApi.js';
import { Dialog, ErrorNotice, Field, Loading } from '../../components/ui.jsx';
import { useAction, useLoad, useTitle } from '../../lib/hooks.js';

const ROLE = { ORIGIN: 'Điểm đi', DESTINATION: 'Điểm đến' };
const BLANK = { iata: '', name: '', city: '', country: '', utcOffset: 7, role: 'DESTINATION' };
const utc = (offset) => `UTC${offset >= 0 ? '+' : ''}${String(offset).replace('.', ',')}`;

export default function AirlinesAirports() {
  useTitle('Hãng và sân bay');
  const airlines = useLoad(getAirlines, []);
  const airports = useLoad(getAirports, []);
  const [editing, setEditing] = useState(null);
  const { busy, error, run } = useAction();
  const selling = airlines.data?.filter((a) => a.onSale).length;

  return (
    <>
      <h1>Hãng và sân bay</h1>
      <ErrorNotice error={error ?? airlines.error ?? airports.error} />
      <section className="card">
        <h2>Hãng được bán{airlines.data && ` (${selling}/${airlines.data.length})`}</h2>
        <p className="muted">Tắt một hãng thì lần tìm sau không còn chuyến của hãng đó. Đơn đã đặt không bị ảnh hưởng.</p>
        {!airlines.data && !airlines.error && <Loading />}
        {airlines.data?.map((a) => (
          <label key={a.code} className="check switch-row">
            <input type="checkbox" role="switch" checked={a.onSale} disabled={busy}
              onChange={(e) => { const on = e.target.checked; run(async () => airlines.setData(await saveAirline(a.code, on))); }} />
            <span className={`airline-code airline-${a.code}`}>{a.code}</span>
            <span>{a.name}</span>
            <span className="muted">{a.onSale ? 'Đang bán' : 'Đã tắt'}</span>
          </label>
        ))}
      </section>
      <section className="card">
        <div className="results-head">
          <h2>Sân bay</h2>
          <button type="button" className="button" onClick={() => setEditing({ airport: BLANK, isNew: true })}>Thêm sân bay</button>
        </div>
        {!airports.data && !airports.error && <Loading />}
        <div className="table-wrap">
          <table>
            <thead><tr><th>IATA</th><th>Sân bay</th><th>Thành phố</th><th>Quốc gia</th><th>Múi giờ</th><th>Loại</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
            <tbody>
              {airports.data?.map((a) => (
                <tr key={a.iata}>
                  <td><strong>{a.iata}</strong></td><td>{a.name}</td><td>{a.city}</td><td>{a.country}</td><td>{utc(a.utcOffset)}</td><td>{ROLE[a.role]}</td>
                  <td><button type="button" className="link" onClick={() => setEditing({ airport: a, isNew: false })}>Sửa</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {editing && <AirportDialog {...editing} onClose={() => setEditing(null)} onSaved={(list) => { airports.setData(list); setEditing(null); }} />}
    </>
  );
}

function AirportDialog({ airport, isNew, onClose, onSaved }) {
  const [values, setValues] = useState({ ...airport, utcOffset: String(airport.utcOffset) });
  const { busy, error, run } = useAction();
  const input = (field, label, props) => (
    <Field label={label} error={error?.fieldErrors?.[field]}>
      {(a) => <input {...a} required value={values[field]} onChange={(e) => setValues({ ...values, [field]: e.target.value })} {...props} />}
    </Field>
  );
  const submit = (event) => {
    event.preventDefault();
    run(async () => onSaved(await (isNew ? createAirport : updateAirport)({ ...values, utcOffset: Number(values.utcOffset) })));
  };
  return (
    <Dialog title={isNew ? 'Thêm sân bay' : `Sửa sân bay ${airport.iata}`} onClose={onClose}>
      <form onSubmit={submit}>
        {input('iata', 'Mã IATA', { maxLength: 3, disabled: !isNew, className: 'upper' })}
        {input('name', 'Tên sân bay')}
        {input('city', 'Thành phố')}
        {input('country', 'Quốc gia')}
        {input('utcOffset', 'Múi giờ so với UTC', { type: 'number', min: -12, max: 14, step: 0.5 })}
        <Field label="Loại" error={error?.fieldErrors?.role}>
          {(a) => (
            <select {...a} value={values.role} onChange={(e) => setValues({ ...values, role: e.target.value })}>
              {Object.entries(ROLE).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          )}
        </Field>
        <ErrorNotice error={error} />
        <div className="actions">
          <button type="button" className="button button-quiet" onClick={onClose}>Đóng</button>
          <button type="submit" className="button" disabled={busy}>Lưu sân bay</button>
        </div>
      </form>
    </Dialog>
  );
}
