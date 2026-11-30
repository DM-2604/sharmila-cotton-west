import { createContext, useCallback, useContext, useRef, useState } from 'react';
const Ctx = createContext(() => {});
export function ToastProvider({ children }) {
  const [t, setT] = useState(null);
  const timer = useRef();
  const show = useCallback((msg, err = false) => {
    clearTimeout(timer.current); setT({ msg, err });
    timer.current = setTimeout(() => setT(null), 3500);
  }, []);
  return <Ctx.Provider value={show}>{children}{t && <div className={`toast ${t.err ? 'err' : ''}`} role="status">{t.msg}</div>}</Ctx.Provider>;
}
export const useToast = () => useContext(Ctx);
