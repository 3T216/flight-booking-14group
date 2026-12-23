import { useState } from 'react';
import { useNavigate } from 'react-router';
import { queryString } from '../api/client.js';
import { dateFromToday } from '../lib/format.js';
import { Field, Notice } from './ui.jsx';

const DEFAULTS = {
  trip: 'ROUND_TRIP', from: 'HAN', to: 'NRT', date: dateFromToday(14), returnDate: dateFromToday(21), adults: 1, children: 0, infants: 0,
};

function validate(v) {
  const errors = {};
  if (v.date < dateFromToday(0)) errors.date = 'Ngày đi không được ở quá khứ.';
  if (v.trip === 'ROUND_TRIP' && (!v.returnDate || v.returnDate < v.date)) errors.returnDate = 'Ngày về phải bằng hoặc sau ngày đi.';
  if (v.infants > v.adults) errors.infants = 'Mỗi người lớn đi kèm tối đa một em bé.';
  if (v.adults + v.children + v.infants > 9) errors.adults = 'Mỗi đơn có tối đa 9 hành khách.';
  return errors;
}

export default function SearchForm({ airports, initial }) {
  const [values, setValues] = useState({ ...DEFAULTS, ...initial });
  const [errors, setErrors] = useState({});
  const navigate = useNavigate();
  const set = (field) => (e) => {
    const { value } = e.target;
    setValues((v) => ({ ...v, [field]: ['adults', 'children', 'infants'].includes(field) ? Number(value) : value }));
  };
  const list = (role) => airports.filter((a) => a.role === role);

  const submit = (event) => {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const { trip, returnDate, ...rest } = values;
    navigate(`/ket-qua?${queryString({ ...rest, returnDate: trip === 'ROUND_TRIP' ? returnDate : '' })}`);
  };

  const airportSelect = (field, role, label) => (
    <Field label={label}>
      {(props) => (
        <select {...props} required value={values[field]} onChange={set(field)}>
          {list(role).map((a) => <option key={a.iata} value={a.iata}>{a.city} ({a.iata})</option>)}
        </select>
      )}
    </Field>
  );
  const countSelect = (field, label, hint, min) => (
    <Field label={label} hint={hint} error={errors[field]}>
      {(props) => (
        <select {...props} value={values[field]} onChange={set(field)}>
          {Array.from({ length: 10 - min }, (_, i) => i + min).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      )}
    </Field>
  );

  if (airports.length === 0) return <Notice>Đang tải danh sách sân bay...</Notice>;
  return (
    <form className="search-form" onSubmit={submit} noValidate>
      <fieldset className="segmented">
        <legend className="sr-only">Loại hành trình</legend>
        {[['ROUND_TRIP', 'Khứ hồi'], ['ONE_WAY', 'Một chiều']].map(([id, label]) => (
          <label key={id}>
            <input type="radio" name="trip" value={id} checked={values.trip === id} onChange={set('trip')} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <div className="search-grid">
        {airportSelect('from', 'ORIGIN', 'Điểm đi')}
        {airportSelect('to', 'DESTINATION', 'Điểm đến')}
        <Field label="Ngày đi" error={errors.date}>
          {(props) => <input {...props} type="date" required min={dateFromToday(0)} value={values.date} onChange={set('date')} />}
        </Field>
        <Field label="Ngày về" error={errors.returnDate}>
          {(props) => (
            <input {...props} type="date" min={values.date} disabled={values.trip === 'ONE_WAY'}
              value={values.trip === 'ONE_WAY' ? '' : values.returnDate} onChange={set('returnDate')} />
          )}
        </Field>
        {countSelect('adults', 'Người lớn', 'Từ 12 tuổi', 1)}
        {countSelect('children', 'Trẻ em', '2 đến dưới 12 tuổi', 0)}
        {countSelect('infants', 'Em bé', 'Dưới 2 tuổi', 0)}
        <button type="submit" className="button button-large">Tìm chuyến bay</button>
      </div>
    </form>
  );
}
