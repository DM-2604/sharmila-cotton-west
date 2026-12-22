import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../components/AuthContext.jsx';
import Icon from '../../components/Icon.jsx';
import { api } from '../../lib/api.js';
import { BrandTile } from './PortalLayout.jsx';
import '../../styles/portal.css';

function AuthShell({ title, sub, children }) {
  return (
    <div className="auth-split">
      <aside className="auth-brand">
        <a href="/" className="auth-logo"><BrandTile size={46} /><span><b>SHARMILA COTTON WEST</b><small>Staff panel</small></span></a>
        <div>
          <h2>Billing, customers and website, <em>in one calm place.</em></h2>
          <p>Create GST bills in Gujarati or English, prepare e-way bills and keep the website up to date.</p>
          <div className="auth-feats">
            <div><span><Icon name="bill" size={18} /></span>GST bills with live totals and print-ready PDF</div>
            <div><span><Icon name="truck" size={18} /></span>E-way bill JSON for the government portal</div>
            <div><span><Icon name="chart" size={18} /></span>Sales at a glance, month by month</div>
          </div>
        </div>
        <div>
          <div className="auth-mini" aria-hidden="true">{[38, 55, 46, 70, 62, 80, 66, 100].map((h, i) => <i key={i} style={{ height: `${h}%`, animationDelay: `${i * 60}ms` }} />)}</div>
          <p className="auth-foot">GIDC, Motipura, Himatnagar, Gujarat</p>
        </div>
      </aside>
      <main className="auth-panel">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="lead">{sub}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

export function PasswordInput({ value, onChange, autoComplete, id, required = true }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} required={required} />
      <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}><Icon name="eye" size={18} /></button>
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
  useEffect(() => { document.title = 'Log in · Sharmila Cotton West'; api('/api/auth/status', { auth: false }).then(r => setNeedsSetup(!!r.needs_setup)).catch(() => {}); }, []);
  if (needsSetup) return <Navigate to="/portal/setup" replace />;
  if (user) return <Navigate to={loc.state?.from || '/portal'} replace />;
  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await login(f.username, f.password); nav(loc.state?.from || '/portal', { replace: true }); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <AuthShell title="Welcome back" sub="Log in to manage bills, products and the website.">
      <form onSubmit={submit}>
        <label className="field"><span>Username</span><input value={f.username} onChange={e => setF({ ...f, username: e.target.value })} autoComplete="username" autoCapitalize="none" required autoFocus /></label>
        <div className="field"><label className="label" htmlFor="login-pw">Password</label>
          <PasswordInput id="login-pw" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} autoComplete="current-password" /></div>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Logging in…' : <>Log in <Icon name="arrow" size={18} /></>}</button>
      </form>
      <p className="help">Forgot your password? Ask an administrator to reset it.<br /><a href="/">← Back to website</a></p>
    </AuthShell>
  );
}

export function Setup() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', username: '', password: '', confirm: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  useEffect(() => { document.title = 'First-time setup · Sharmila Cotton West'; api('/api/auth/status', { auth: false }).then(setStatus).catch(e => setErr(e.message)); }, []);
  if (user) return <Navigate to="/portal" replace />;
  if (status && !status.needs_setup) return <Navigate to="/portal/login" replace />;
  const set = k => e => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setErr('');
    if (!f.password) return setErr('Enter a password.');
    if (f.password !== f.confirm) return setErr('Passwords do not match.');
    setBusy(true);
    try {
      await api('/api/auth/setup', { method: 'POST', body: { name: f.name, username: f.username, password: f.password }, auth: false });
      await login(f.username, f.password); nav('/portal/settings', { replace: true });
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <AuthShell title="First-time setup" sub="Create the first administrator account. This screen disappears once an account exists.">
      <form onSubmit={submit}>
        <label className="field"><span>Your name</span><input value={f.name} onChange={set('name')} required autoComplete="name" /></label>
        <label className="field"><span>Username</span><input value={f.username} onChange={set('username')} required autoCapitalize="none" autoComplete="username" /></label>
        <div className="field"><label className="label" htmlFor="setup-pw">Password</label><PasswordInput id="setup-pw" value={f.password} onChange={set('password')} autoComplete="new-password" /></div>
        <div className="field"><label className="label" htmlFor="setup-pw2">Confirm password</label><PasswordInput id="setup-pw2" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></div>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create admin account'}</button>
      </form>
    </AuthShell>
  );
}
