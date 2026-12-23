const STEPS = ['Tìm chuyến', 'Chọn chuyến', 'Hành khách', 'Chọn ghế', 'Thanh toán', 'Hoàn tất'];

/** Thanh tiến trình 6 bước của luồng đặt vé. */
export default function Stepper({ current }) {
  return (
    <ol className="stepper" aria-label="Các bước đặt vé">
      {STEPS.map((step, i) => (
        <li
          key={step}
          className={i + 1 < current ? 'done' : i + 1 === current ? 'current' : ''}
          aria-current={i + 1 === current ? 'step' : undefined}
        >
          <span className="step-number">{i + 1}</span>
          <span className="step-name">{step}</span>
        </li>
      ))}
    </ol>
  );
}
