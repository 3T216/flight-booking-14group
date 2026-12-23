import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { readSession, SESSION_KEYS } from '../api/client.js';

/** Tạo context phiên đăng nhập; phiên hết hiệu lực ở máy chủ thì giao diện tự đăng xuất. */
export function createSession(kind) {
  const Context = createContext(null);

  function Provider({ children }) {
    const [session, setSession] = useState(() => readSession(kind));

    const signIn = useCallback((value) => {
      localStorage.setItem(SESSION_KEYS[kind], JSON.stringify(value));
      setSession(value);
    }, []);
    const signOut = useCallback(() => {
      localStorage.removeItem(SESSION_KEYS[kind]);
      setSession(null);
    }, []);

    useEffect(() => {
      const onExpired = (event) => event.detail === kind && signOut();
      const onStorage = (event) => event.key === SESSION_KEYS[kind] && setSession(readSession(kind));
      window.addEventListener('session-expired', onExpired);
      window.addEventListener('storage', onStorage);
      return () => {
        window.removeEventListener('session-expired', onExpired);
        window.removeEventListener('storage', onStorage);
      };
    }, [signOut]);

    const value = useMemo(() => ({ [kind]: session?.[kind] ?? null, signIn, signOut }), [session, signIn, signOut]);
    return <Context value={value}>{children}</Context>;
  }

  return [Provider, () => useContext(Context)];
}
