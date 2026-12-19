import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore, onUnauthorized } from '../lib/api.js';

const Ctx = createContext(null);

// Last known user, so a dropped connection doesn't log staff out (a real 401 still does).
const KEY = 'scw_user';
const remember = u => { try { u ? localStorage.setItem(KEY, JSON.stringify(u)) : localStorage.removeItem(KEY); } catch { /* storage blocked */ } };
const cachedUser = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, checking: !!tokenStore.get() });
  const logout = useCallback(() => { tokenStore.set(null); remember(null); setState({ user: null, checking: false }); }, []);
  useEffect(() => {
    onUnauthorized(logout);
    if (!tokenStore.get()) return;
    // Only a real 401 logs out; a dropped connection or a server hiccup keeps the session.
    api('/api/auth/me').then(user => { remember(user); setState({ user, checking: false }); })
      .catch(e => (e?.status === 401 ? logout() : setState({ user: cachedUser(), checking: false })));
  }, [logout]);
  const login = useCallback(async (username, password) => {
    const r = await api('/api/auth/login', { method: 'POST', body: { username, password }, auth: false });
    tokenStore.set(r.token);
    remember(r.user);
    setState({ user: r.user, checking: false });
    return r.user;
  }, []);
  const setUser = useCallback(user => { remember(user); setState(s => ({ ...s, user })); }, []);
  return <Ctx.Provider value={{ ...state, login, logout, setUser, isAdmin: state.user?.role === 'admin' }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
