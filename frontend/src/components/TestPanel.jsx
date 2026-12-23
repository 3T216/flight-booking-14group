import { useState } from 'react';
import { getTestState, setSwitch } from '../api/testApi.js';
import { formatDateTime } from '../lib/format.js';
import { useAction, useConfig } from '../lib/hooks.js';
import { ErrorNotice } from './ui.jsx';

/** Bảng 6 công tắc tạo lỗi và hộp thư giả lập; chỉ hiện khi máy chủ bật chế độ kiểm thử. */
export default function TestPanel() {
  const config = useConfig();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ switches: [], emails: [] });
  const { busy, error, run } = useAction();
  if (!config?.testSwitches) return null;

  const refresh = () => run(async () => setState(await getTestState()));
  const toggle = () => {
    if (!open) refresh();
    setOpen(!open);
  };

  return (
    <div className="test-panel">
      {open && (
        <section className="card" aria-label="Công cụ kiểm thử">
          <h2>Tạo lỗi để kiểm thử</h2>
          <ErrorNotice error={error} />
          {state.switches.map((s) => (
            <label key={s.name} className="check">
              <input
                type="checkbox"
                checked={s.enabled}
                disabled={busy}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  run(async () => { await setSwitch(s.name, enabled); setState(await getTestState()); });
                }}
              />
              <span>{s.label}{s.oneShot && <small> (một lần)</small>}</span>
            </label>
          ))}
          <div className="test-mail-head">
            <h2>Hộp thư giả lập</h2>
            <button type="button" className="link" onClick={refresh}>Tải lại</button>
          </div>
          {state.emails.length === 0 && <p className="muted">Chưa có email nào.</p>}
          {state.emails.map((m) => (
            <details key={m.id}>
              <summary>{m.subject}</summary>
              <p className="muted">Tới {m.recipient}, {formatDateTime(m.sentAt)}</p>
              <pre>{m.body}</pre>
            </details>
          ))}
        </section>
      )}
      <button type="button" className="test-toggle" aria-expanded={open} onClick={toggle}>{open ? 'Đóng' : 'Kiểm thử'}</button>
    </div>
  );
}
