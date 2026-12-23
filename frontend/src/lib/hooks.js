import { useCallback, useEffect, useRef, useState } from 'react';
import { getAirports, getConfig } from '../api/searchApi.js';

export function useTitle(title) {
  useEffect(() => { document.title = `${title} | 14Group`; }, [title]);
}

/** Tải dữ liệu khi deps đổi; kết quả của lần gọi cũ bị bỏ qua. */
export function useLoad(load, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const turn = ++latest.current;
    setState((s) => ({ ...s, error: null, loading: true }));
    try {
      const data = await load();
      if (turn === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (turn === latest.current) setState({ data: null, error, loading: false });
    }
  }, deps);
  useEffect(() => {
    reload();
    return () => { latest.current++; };
  }, [reload]);
  const setData = useCallback((data) => setState({ data, error: null, loading: false }), []);
  return { ...state, reload, setData };
}

/** Chạy một thao tác, khóa nút trong lúc chờ và giữ lại lỗi để hiển thị. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = useCallback(async (work) => {
    setBusy(true);
    setError(null);
    try {
      return await work();
    } catch (e) {
      setError(e);
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
}

let configPromise;
export function useConfig() {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    configPromise ??= getConfig().catch(() => {
      configPromise = undefined;
      return null;
    });
    let active = true;
    configPromise.then((c) => active && setConfig(c));
    return () => { active = false; };
  }, []);
  return config;
}

export function useAirports() {
  const { data } = useLoad(getAirports, []);
  const airports = data ?? [];
  const cityOf = (iata) => airports.find((a) => a.iata === iata)?.city ?? iata;
  return { airports, cityOf };
}
