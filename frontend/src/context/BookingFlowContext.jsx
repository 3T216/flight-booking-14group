import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const KEY = '14group.flow';
const EMPTY = { search: '', outbound: null, inbound: null, bookingId: null };
const Context = createContext(null);

function read() {
  try {
    return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(KEY)) };
  } catch {
    return EMPTY;
  }
}

/** Trạng thái luồng đặt vé, lưu ở sessionStorage để tải lại trang không mất dữ liệu. */
export function BookingFlowProvider({ children }) {
  const [flow, setFlow] = useState(read);
  const update = useCallback((change) => {
    setFlow((current) => {
      const next = { ...current, ...change };
      sessionStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const value = useMemo(() => ({ flow, update }), [flow, update]);
  return <Context value={value}>{children}</Context>;
}

export const useBookingFlow = () => useContext(Context);
