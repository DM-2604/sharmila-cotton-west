import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../components/AuthContext.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import { api } from '../../lib/api.js';
import '../../styles/portal.css';

function AuthCard({ title, sub, children }) {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <a href="/" className="brand-link"><span className="mark" style={{ width: 44, height: 44, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center', boxShadow: 'var(--shadow)' }}><CottonMark size={32} /></span>
          <span><b>SHARMILA COTTON WEST</b><small style={{ display: 'block', fontSize: '.66rem', letterSpacing: '.18em', color: 'var(--muted)' }}>STAFF PORTAL</small></span></a>
        <h1>{title}</h1><p className="muted" style={{ margin: 0 }}>{sub}</p>
        {children}
      </div>
    </div>
  );
}

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  useEffect(() => { document.title = 'Log in · SCW Portal'; api('/api/auth/status', { auth: false }).then(r => setNeedsSetup(!!r.needs_setup)).catch(() => {}); }, []);
  if (needsSetup) return <Navigate to="/portal/setup" replace />;
  if (user) return <Navigate to={loc.state?.from || '/portal'} replace />;
  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await login(f.username, f.password); nav(loc.state?.from || '/portal', { replace: true }); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <AuthCard title="Welcome back" sub="Log in to manage bills, products and the website.">
      <form onSubmit={submit}>
        <label className="field"><span>Username</span><input value={f.username} onChange={e => setF({ ...f, username: e.target.value })} autoComplete="username" autoCapitalize="none" required autoFocus /></label>
        <label className="field"><span>Password</span><input type="password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} autoComplete="current-password" required /></label>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </AuthCard>
  );
}

export function Setup() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', username: '', password: '', confirm: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  useEffect(() => { document.title = 'First-time setup · SCW Portal'; api('/api/auth/status', { auth: false }).then(setStatus).catch(e => setErr(e.message)); }, []);
  if (user) return <Navigate to="/portal" replace />;
  if (status && !status.needs_setup) return <Navigate to="/portal/login" replace />;
  const set = k => e => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setErr('');
    if (f.password.length < 8) return setErr('Password must be at least 8 characters.');
    if (f.password !== f.confirm) return setErr('Passwords do not match.');
    setBusy(true);
    try {
      await api('/api/auth/setup', { method: 'POST', body: { name: f.name, username: f.username, password: f.password }, auth: false });
      await login(f.username, f.password); nav('/portal/settings', { replace: true });
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <AuthCard title="First-time setup" sub="Create the first administrator account. This screen disappears once an account exists.">
      <form onSubmit={submit}>
        <label className="field"><span>Your name</span><input value={f.name} onChange={set('name')} required autoComplete="name" /></label>
        <label className="field"><span>Username</span><input value={f.username} onChange={set('username')} required autoCapitalize="none" autoComplete="username" /></label>
        <label className="field"><span>Password (min. 8 characters)</span><input type="password" value={f.password} onChange={set('password')} required autoComplete="new-password" /></label>
        <label className="field"><span>Confirm password</span><input type="password" value={f.confirm} onChange={set('confirm')} required autoComplete="new-password" /></label>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create admin account'}</button>
      </form>
    </AuthCard>
  );
}
