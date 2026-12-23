import { useEffect, useState } from 'react';
import { formatCountdown } from '../lib/format.js';

/** Đếm ngược thời hạn giữ chỗ; gọi onExpire một lần khi về 0. */
export default function Countdown({ seconds, onExpire }) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    const end = performance.now() + seconds * 1000;
    setLeft(seconds);
    const timer = setInterval(() => {
      const next = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      setLeft(next);
      if (next === 0) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 500);
    return () => clearInterval(timer);
    // onExpire đổi mỗi lần vẽ lại, không được làm đồng hồ chạy lại.
  }, [seconds]);

  return <strong className={`countdown ${left <= 120 ? 'countdown-low' : ''}`} role="timer">{formatCountdown(left)}</strong>;
}
