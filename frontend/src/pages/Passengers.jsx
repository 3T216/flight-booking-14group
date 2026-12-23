import { useState } from 'react';
import { useNavigate } from 'react-router';
import { saveContact, savePassengers } from '../api/bookingApi.js';
import PriceSummary from '../components/PriceSummary.jsx';
import Stepper from '../components/Stepper.jsx';
import { ErrorNotice, Field, Notice } from '../components/ui.jsx';
import { useCustomerSession } from '../context/CustomerSessionContext.jsx';
import { dateFromToday, formatDate, PAX_LABEL } from '../lib/format.js';
import { useAction, useTitle } from '../lib/hooks.js';
import { useFlowBooking } from '../lib/useFlowBooking.jsx';
import { addMonths, contactErrors, dobRange, normalizeName, passengerErrors } from '../lib/validation.js';

const COUNTRIES = {
  VN: 'Việt Nam', JP: 'Nhật Bản', KR: 'Hàn Quốc', TW: 'Đài Loan', SG: 'Singapore', TH: 'Thái Lan', CN: 'Trung Quốc',
  MY: 'Malaysia', ID: 'Indonesia', PH: 'Philippines', LA: 'Lào', KH: 'Campuchia', IN: 'Ấn Độ', AU: 'Úc', US: 'Hoa Kỳ',
  CA: 'Canada', GB: 'Anh', FR: 'Pháp', DE: 'Đức', RU: 'Nga',
};
const BLANK = { lastName: '', firstName: '', gender: '', dob: '', nationality: 'VN', passportNo: '', passportExpiry: '', needAssistance: false };

export default function Passengers() {
  useTitle('Thông tin hành khách');
  const { booking, fallback } = useFlowBooking(['DRAFT']);
  return (
    <>
      <Stepper current={3} />
      <h1>Thông tin hành khách</h1>
      {fallback ?? <PassengerForm booking={booking} />}
    </>
  );
}

function PassengerForm({ booking }) {
  const { customer } = useCustomerSession();
  const navigate = useNavigate();
  const types = [...Array(booking.adults).fill('ADT'), ...Array(booking.children).fill('CHD'), ...Array(booking.infants).fill('INF')];
  const [people, setPeople] = useState(() => types.map((_, i) => ({ ...BLANK, ...booking.passengers[i] })));
  const [contact, setContact] = useState({
    email: booking.contactEmail ?? customer.email, phone: booking.contactPhone ?? customer.phone,
  });
  const [errors, setErrors] = useState({});
  const { busy, error, run } = useAction();
  const lastFlightDate = booking.segments.at(-1).flightDate;
  const today = dateFromToday(0);

  const setPerson = (index, field, value) => {
    setPeople(people.map((p, i) => (i === index ? { ...p, [field]: value } : p)));
    setErrors(({ [`${index + 1}.${field}`]: _, ...rest }) => rest);
  };

  const submit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const found = { ...contactErrors(contact) };
    people.forEach((p, i) => {
      for (const [field, message] of Object.entries(passengerErrors(p, { paxType: types[i], lastFlightDate, today }))) {
        found[`${i + 1}.${field}`] = message;
      }
    });
    const showErrors = (list) => {
      setErrors(list);
      setTimeout(() => form.querySelector('[aria-invalid=true]')?.focus());
    };
    if (Object.keys(found).length > 0) {
      showErrors(found);
      return;
    }
    run(async () => {
      try {
        await savePassengers(booking.id, people);
        await saveContact(booking.id, contact);
        navigate('/chon-ghe');
      } catch (e) {
        showErrors(e.fieldErrors ?? {});
        throw e;
      }
    });
  };

  return (
    <form className="with-aside" onSubmit={submit} noValidate>
      <div>
        <Notice>
          Nhập đúng như trên hộ chiếu. Tên có dấu được tự bỏ dấu. Hộ chiếu phải còn hạn đến ít nhất {formatDate(addMonths(lastFlightDate, 6))}.
        </Notice>
        {people.map((p, i) => {
          const seq = i + 1;
          const field = (name, label, render, extra = {}) => (
            <Field label={label} error={errors[`${seq}.${name}`]} {...extra}>
              {(a) => render({ ...a, value: p[name], onChange: (e) => setPerson(i, name, e.target.value) })}
            </Field>
          );
          const range = dobRange(types[i], lastFlightDate, today);
          return (
            <fieldset key={seq} className="card passenger">
              <legend>{seq}. {PAX_LABEL[types[i]]}</legend>
              <div className="form-grid">
                {field('lastName', 'Họ', (a) => <input {...a} autoComplete="off" onBlur={() => setPerson(i, 'lastName', normalizeName(p.lastName))} />)}
                {field('firstName', 'Tên đệm và tên', (a) => <input {...a} autoComplete="off" onBlur={() => setPerson(i, 'firstName', normalizeName(p.firstName))} />)}
                {field('gender', 'Giới tính', (a) => (
                  <select {...a}><option value="">Chọn</option><option value="M">Nam</option><option value="F">Nữ</option></select>
                ))}
                {field('dob', 'Ngày sinh', (a) => <input {...a} type="date" min={range.min} max={range.max} />)}
                {field('nationality', 'Quốc tịch', (a) => (
                  <select {...a}>{Object.entries(COUNTRIES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>
                ))}
                {field('passportNo', 'Số hộ chiếu', (a) => <input {...a} autoComplete="off" maxLength={9} className="upper" />)}
                {field('passportExpiry', 'Hộ chiếu hết hạn', (a) => <input {...a} type="date" />)}
              </div>
              {types[i] === 'INF' ? <p className="muted">Em bé ngồi cùng người lớn {seq - booking.adults - booking.children}, không có ghế riêng.</p> : (
                <label className="check">
                  <input type="checkbox" checked={p.needAssistance} onChange={(e) => setPerson(i, 'needAssistance', e.target.checked)} />
                  <span>Cần hỗ trợ đặc biệt (xe lăn, mang thai, hạn chế vận động)</span>
                </label>
              )}
            </fieldset>
          );
        })}
        <fieldset className="card passenger">
          <legend>Liên hệ</legend>
          <div className="form-grid">
            <Field label="Email nhận vé" error={errors.email}>
              {(a) => <input {...a} type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />}
            </Field>
            <Field label="Số điện thoại" error={errors.phone}>
              {(a) => <input {...a} type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />}
            </Field>
          </div>
        </fieldset>
      </div>
      <PriceSummary price={booking.price}>
        <ErrorNotice error={error} />
        {Object.keys(errors).length > 0 && !error && <Notice tone="error">Còn {Object.keys(errors).length} ô cần sửa.</Notice>}
        <button type="submit" className="button button-large button-block" disabled={busy}>Tiếp tục chọn ghế</button>
      </PriceSummary>
    </form>
  );
}
