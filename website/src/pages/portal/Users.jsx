import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { date } from '../../lib/format.js';
import Modal from '../../components/Modal.jsx';
import Icon from '../../components/Icon.jsx';
import { useAuth } from '../../components/AuthContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';

export default function Users() {
  usePortalTitle('Users');
  const { isAdmin, user: me } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi(isAdmin ? '/api/users' : null);
  const [adding, setAdding] = useState(false);
  const [resetFor, setResetFor] = useState(null);
  if (!isAdmin) return <Navigate to="/portal" replace />;
  async function update(u, body, msg) {
    try { await api(`/api/users/${u.id}`, { method: 'PUT', body }); toast(msg); reload(); } catch (e) { toast(e.message, true); }
  }
  return (
    <>
      <div className="page-title"><h1>Users</h1><div className="actions"><button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Add user</button></div></div>
      <p className="muted">All active users can create and manage bills. Admins can also manage users and company settings.</p>
      {error && <div className="alert alert-error">{error.message}</div>}
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th>Added</th><th /></tr></thead>
          <tbody>
            {loading && !data ? <tr><td colSpan={6}><div className="spinner" /></td></tr> : (data || []).map(u => (
              <tr key={u.id}>
                <td>{u.name}{u.id === me.id && <span className="badge" style={{ marginLeft: 6 }}>You</span>}</td><td>{u.username}</td>
                <td><select className="input" style={{ width: 'auto', padding: '.35em .5em' }} value={u.role} disabled={u.id === me.id}
                  onChange={e => update(u, { role: e.target.value }, 'Role updated')} aria-label={`Role for ${u.name}`}><option value="staff">Staff</option><option value="admin">Admin</option></select></td>
                <td>{u.active ? <span className="badge badge-leaf">Active</span> : <span className="badge badge-rose">Disabled</span>}</td>
                <td>{date(u.created_at)}</td>
                <td><div className="row-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => setResetFor(u)}>Reset password</button>
                  {u.id !== me.id && (u.active
                    ? <button className="btn btn-danger btn-sm" onClick={() => update(u, { active: 0 }, 'User disabled')}>Disable</button>
                    : <button className="btn btn-leaf btn-sm" onClick={() => update(u, { active: 1 }, 'User enabled')}>Enable</button>)}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {adding && <AddUser onClose={() => setAdding(false)} onSaved={() => { setAdding(false); toast('User added'); reload(); }} />}
      {resetFor && <ResetPassword user={resetFor} onClose={() => setResetFor(null)} onSaved={() => { setResetFor(null); toast('Password reset'); }} />}
    </>
  );
}

function AddUser({ onClose, onSaved }) {
  const [f, setF] = useState({ name: '', username: '', password: '', role: 'staff' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));
  async function save(e) {
    e?.preventDefault(); setErr('');
    if (f.password.length < 8) return setErr('Password must be at least 8 characters.');
    setBusy(true);
    try { await api('/api/users', { method: 'POST', body: f }); onSaved(); } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Add user" onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy}>Add user</button></>}>
      <form className="form-grid-2" onSubmit={save}>
        <label className="field"><span>Name *</span><input value={f.name} onChange={set('name')} required /></label>
        <label className="field"><span>Username *</span><input value={f.username} onChange={set('username')} autoCapitalize="none" required /></label>
        <label className="field"><span>Password * (min. 8)</span><input type="password" value={f.password} onChange={set('password')} autoComplete="new-password" required /></label>
        <label className="field"><span>Role</span><select value={f.role} onChange={set('role')}><option value="staff">Staff</option><option value="admin">Admin</option></select></label>
        {err && <div className="alert alert-error span-all" role="alert">{err}</div>}
        <button hidden />
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onClose, onSaved }) {
  const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function save(e) {
    e?.preventDefault(); setErr('');
    if (pw.length < 8) return setErr('Password must be at least 8 characters.');
    setBusy(true);
    try { await api(`/api/users/${user.id}`, { method: 'PUT', body: { password: pw } }); onSaved(); } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={`Reset password – ${user.name}`} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy}>Set password</button></>}>
      <form onSubmit={save} style={{ display: 'grid', gap: 12 }}>
        <label className="field"><span>New password (min. 8 characters)</span><input type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" /></label>
        <p className="muted" style={{ margin: 0 }}>Share the new password with the user privately and ask them to change it after logging in.</p>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
      </form>
    </Modal>
  );
}
