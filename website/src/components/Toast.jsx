import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Icon from './Icon.jsx';
const Ctx = createContext(() => {});
export function ToastProvider({ children }) {
  const [t, setT] = useState(null);
  const timer = useRef();
  const show = useCallback((msg, err = false) => {
    clearTimeout(timer.current); setT({ msg, err, k: Date.now() });
    timer.current = setTimeout(() => setT(null), 3500);
  }, []);
  return (
    <Ctx.Provider value={show}>{children}
      {t && <div key={t.k} className={`toast has-ic ${t.err ? 'err' : ''}`} role={t.err ? 'alert' : 'status'}>
        <span className="toast-ic" aria-hidden="true" style={{ marginRight: 8, verticalAlign: "-2px" }}><Icon name={t.err ? 'alert' : 'check'} size={14} stroke={2.4} /></span>{t.msg}</div>}
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);
