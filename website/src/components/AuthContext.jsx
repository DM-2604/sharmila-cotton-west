import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore, onUnauthorized } from '../lib/api.js';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, checking: !!tokenStore.get() });
  const logout = useCallback(() => { tokenStore.set(null); setState({ user: null, checking: false }); }, []);
  useEffect(() => {
    onUnauthorized(logout);
    if (!tokenStore.get()) return;
    api('/api/auth/me').then(user => setState({ user, checking: false })).catch(() => logout());
  }, [logout]);
  const login = useCallback(async (username, password) => {
    const r = await api('/api/auth/login', { method: 'POST', body: { username, password }, auth: false });
    tokenStore.set(r.token);
    setState({ user: r.user, checking: false });
    return r.user;
  }, []);
  return <Ctx.Provider value={{ ...state, login, logout, isAdmin: state.user?.role === 'admin' }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
