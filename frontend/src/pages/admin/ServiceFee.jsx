import { useState } from 'react';
import { getFees, saveFees } from '../../api/adminApi.js';
import { ErrorNotice, Field, Loading, Notice } from '../../components/ui.jsx';
import { formatDateTime } from '../../lib/format.js';
import { useAction, useLoad, useTitle } from '../../lib/hooks.js';

const DEFAULT_FEE = 100_000;

export default function ServiceFee() {
  useTitle('Phí dịch vụ');
  const { data, error, setData } = useLoad(getFees, []);
  return (
    <>
      <h1>Phí dịch vụ</h1>
      <p>Mức phí mỗi khách, mỗi chặng. Áp dụng cho các lần tìm chuyến sau khi lưu; đơn đã tạo giữ nguyên phí cũ.</p>
      <ErrorNotice error={error} />
      {data ? <FeeForm fees={data} onSaved={setData} /> : !error && <Loading />}
    </>
  );
}

function FeeForm({ fees, onSaved }) {
  const [values, setValues] = useState(() => Object.fromEntries(fees.map((f) => [f.airlineCode, String(f.amount)])));
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const change = (next) => { setSaved(false); setValues(next); };
  const submit = (event) => {
    event.preventDefault();
    setSaved(false);
    run(async () => {
      const numbers = Object.entries(values).map(([code, value]) => [code, value.trim() === '' ? null : Number(value)]);
      onSaved(await saveFees(Object.fromEntries(numbers)));
      setSaved(true);
    });
  };
  return (
    <form className="card narrow" onSubmit={submit} noValidate>
      {fees.map((f) => (
        <Field key={f.airlineCode} label={`${f.airlineName} (₫)`} error={error?.fieldErrors?.[f.airlineCode]} hint={`Cập nhật ${formatDateTime(f.updatedAt)}`}>
          {(a) => (
            <input {...a} type="number" min={0} max={5_000_000} step={1000} value={values[f.airlineCode]}
              onChange={(e) => change({ ...values, [f.airlineCode]: e.target.value })} />
          )}
        </Field>
      ))}
      {error && <ErrorNotice error={error} />}
      {saved && <Notice tone="good">Đã lưu phí dịch vụ.</Notice>}
      <div className="actions">
        <button type="button" className="button button-quiet"
          onClick={() => change(Object.fromEntries(fees.map((f) => [f.airlineCode, String(DEFAULT_FEE)])))}>
          Về mức mặc định
        </button>
        <button type="submit" className="button" disabled={busy}>Lưu phí</button>
      </div>
    </form>
  );
}
