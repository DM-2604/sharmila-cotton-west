import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

/** Load data from the API. `path` null = skip. Returns { data, error, loading, reload, setData }. */
export function useApi(path, opts) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const key = path ? path + JSON.stringify(opts?.query || {}) : null;
  const optsRef = useRef(opts); optsRef.current = opts;
  const seq = useRef(0);
  const load = useCallback(() => {
    if (!key) return;
    const n = ++seq.current;
    setState(s => ({ ...s, loading: true, error: null }));
    api(path, optsRef.current)
      .then(data => { if (n === seq.current) setState({ data, error: null, loading: false }); })
      .catch(error => { if (n === seq.current) setState(s => ({ ...s, error, loading: false })); });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const setData = useCallback(fn => setState(s => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), []);
  return { ...state, reload: load, setData };
}

/** Debounced copy of a value (for search boxes that hit the server). */
export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
