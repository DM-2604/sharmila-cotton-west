// Settings → Google Drive backup (admin only).
// Connect a Google account, check the connection, back up now, and see the last backup.
// The nightly backup (23:50 IST) runs on the server; this screen only configures and reports.
import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import Icon from '../../components/Icon.jsx';
import { PasswordInput } from './Login.jsx';

const size = n => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} bytes`);
const gb = n => (n == null ? '' : `${(n / 1073741824).toFixed(1)} GB free`);
function when(iso) {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 330 * 60000), p = x => String(x).padStart(2, '0');
  return `${p(d.getUTCDate())}-${p(d.getUTCMonth() + 1)}-${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} IST`;
}

export default function DriveBackup() {
  const toast = useToast();
  const [cfg, setCfg] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [check, setCheck] = useState(null);      // result of "Check connection"
  const [form, setForm] = useState({ client_id: '', client_secret: undefined, retention_days: 0, enabled: true });
  const [setup, setSetup] = useState(false);       // Google app details open
  const [flash, setFlash] = useState(null);        // message after coming back from Google

  const load = () => api('/api/backup').then(c => {
    setCfg(c);
    setForm({ client_id: c.client_id, client_secret: undefined, retention_days: c.retention_days, enabled: c.enabled });
    if (!c.client_id || !c.has_client_secret) setSetup(true);
  }).catch(e => setErr(e.message));

  useEffect(() => {
    // Back from Google: ?drive=connected | error&drive_msg=…
    const q = new URLSearchParams(window.location.search);
    if (q.get('drive')) {
      setFlash(q.get('drive') === 'connected' ? { ok: true, message: 'Google account connected. Click “Check connection” to test it.' } : { ok: false, message: q.get('drive_msg') || 'Could not connect.' });
      q.delete('drive'); q.delete('drive_msg');
      window.history.replaceState(null, '', `${window.location.pathname}${q.toString() ? `?${q}` : ''}#google-drive-backup`);
      setTimeout(() => document.getElementById('google-drive-backup')?.scrollIntoView({ behavior: 'smooth' }), 300);
    }
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cfg) return err ? <div className="alert alert-error" style={{ marginTop: 18 }}>{err}</div> : null;

  async function run(key, fn) {
    setBusy(key);
    try { await fn(); } catch (e) { toast(e.message, true); } finally { setBusy(''); }
  }
  const save = e => { e?.preventDefault(); return run('save', async () => {
    const b = { client_id: form.client_id, retention_days: Number(form.retention_days) || 0, enabled: form.enabled };
    if (form.client_secret !== undefined) b.client_secret = form.client_secret;
    await api('/api/backup', { method: 'PUT', body: b });
    toast('Backup settings saved'); await load();
  }); };
  const connect = () => run('connect', async () => {
    const { url } = await api('/api/backup/google/connect', { query: { return: window.location.origin + window.location.pathname } });
    window.location.href = url;
  });
  const disconnect = () => run('disc', async () => {
    if (!window.confirm(`Disconnect ${cfg.account_email || 'the Google account'}? Nightly backups stop until you connect again. Existing backup files stay in Drive.`)) return;
    await api('/api/backup/google/disconnect', { method: 'POST' }); setCheck(null); toast('Google account disconnected'); await load();
  });
  const doCheck = () => run('check', async () => { setFlash(null); setCheck(await api('/api/backup/check', { method: 'POST' })); });
  const backupNow = () => run('run', async () => {
    try {
      const r = await api('/api/backup/run', { method: 'POST' });
      toast(`Backup saved: ${r.file}`);
    } finally { await load(); }
  });

  const last = cfg.last;
  const ready = cfg.client_id && cfg.has_client_secret;

  return (
    <section className="card" id="google-drive-backup" style={{ marginTop: 18 }}>
      <div className="card-title"><div className="sec-head"><span className="sec-ic"><Icon name="download" size={19} /></span>
        <div><h2>Google Drive backup</h2><p>The whole database (bills, customers, products, settings, users) is saved to Google Drive. {cfg.schedule}, plus “Back up now” at any time.</p></div></div></div>

      {flash && <div className={`alert ${flash.ok ? 'alert-ok' : 'alert-error'}`} style={{ marginBottom: 14 }}>{flash.message}</div>}

      {/* Connection status */}
      <div className={`bk-status ${cfg.connected ? 'on' : ''}`}>
        <span className="bk-dot" aria-hidden="true" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <b>{cfg.connected ? 'Connected Google account' : 'No Google account connected'}</b>
          <div className="bk-email">{cfg.connected ? (cfg.account_email || '(email not shared)') : ready ? 'Click “Connect Google account” and choose the Google account whose Drive should keep the backups.' : 'First fill in “Google app details” below, then connect.'}</div>
          {cfg.connected && <div className="hint">Folder in Drive: <b>SCW Backups</b></div>}
        </div>
        <div className="bk-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={connect} disabled={!!busy || !ready}>
            <Icon name="user" size={15} /> {busy === 'connect' ? 'Opening Google…' : cfg.connected ? 'Change account' : 'Connect Google account'}
          </button>
          {cfg.connected && <button type="button" className="btn btn-ghost btn-sm" onClick={disconnect} disabled={!!busy}>Disconnect</button>}
        </div>
      </div>

      <div className="acts" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={doCheck} disabled={!!busy}><Icon name="refresh" size={15} /> {busy === 'check' ? 'Checking…' : 'Check connection'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={backupNow} disabled={!!busy || !cfg.connected}><Icon name="download" size={15} /> {busy === 'run' ? 'Backing up…' : 'Back up now'}</button>
      </div>

      {check && (
        <div className={`alert ${check.ok ? 'alert-ok' : 'alert-error'}`} style={{ marginTop: 12 }} role="status">
          <b>{check.ok ? '✓ Connection is working' : '✗ Not working'}</b><br />
          {check.message}
          {check.ok && check.free_bytes != null && <><br />Google Drive space: {gb(check.free_bytes)}</>}
        </div>
      )}

      {/* Last backup */}
      <div className="bk-last">
        <h3>Last backup</h3>
        {!last ? <p className="hint">No backup yet.</p> : (
          <dl>
            <dt>Date &amp; time</dt><dd>{when(last.at)} <span className="hint">({last.trigger === 'daily' ? 'nightly' : 'Back up now'})</span></dd>
            <dt>Result</dt><dd>{last.status === 'ok' ? <span className="badge pb-sage">✓ Saved</span> : <span className="badge pb-rose">✗ Failed</span>}</dd>
            {last.status === 'ok' && <><dt>File</dt><dd>{last.link ? <a href={last.link} target="_blank" rel="noopener noreferrer">{last.file}</a> : last.file}</dd>
              <dt>Size</dt><dd>{size(last.size)} · {last.tables} tables · {last.rows} rows</dd></>}
            {last.status !== 'ok' && <><dt>Reason</dt><dd style={{ color: 'var(--rose)' }}>{last.error}</dd></>}
          </dl>
        )}
      </div>

      <form onSubmit={save}>
        <div className="form-grid-2" style={{ marginTop: 14 }}>
          <label className="field bk-toggle"><span>Daily automatic backup</span>
            <span className="bk-switch"><input type="checkbox" checked={form.enabled} onChange={e => setForm(f => ({ ...f, enabled: e.target.checked }))} /> {form.enabled ? 'On – every day at 23:50 IST' : 'Off'}</span>
          </label>
          <label className="field"><span>Keep backups for (days)</span>
            <input type="number" min="0" max="3650" value={form.retention_days} onChange={e => setForm(f => ({ ...f, retention_days: e.target.value }))} />
            <span className="hint">0 = keep every backup. E.g. 365 deletes backups older than one year.</span>
          </label>
        </div>

        <details className="bk-setup" open={setup} onToggle={e => setSetup(e.currentTarget.open)}>
          <summary>Google app details {ready ? <span className="badge pb-sage">Saved</span> : <span className="badge pb-rose">Needed once</span>}</summary>
          <ol className="hint bk-steps">
            <li>Open <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">console.cloud.google.com</a> with the Google account that will keep the backups and create a project (e.g. “SCW Backup”).</li>
            <li>APIs &amp; Services → Library → enable <b>Google Drive API</b>.</li>
            <li>OAuth consent screen: type <b>External</b>, app name “SCW Backup”, your email. Then <b>Publish app</b> (“In production”), otherwise Google stops the connection after 7 days.</li>
            <li>Credentials → Create credentials → <b>OAuth client ID</b> → Web application. Under “Authorised redirect URIs” add exactly:
              <code className="bk-uri">{cfg.redirect_uri}</code>
              <button type="button" className="linkish" onClick={() => navigator.clipboard?.writeText(cfg.redirect_uri).then(() => toast('Copied'))}>Copy</button></li>
            <li>Copy the Client ID and Client secret into the boxes below, click Save, then “Connect Google account”.</li>
          </ol>
          <div className="form-grid-2">
            <label className="field"><span>Client ID</span>
              <input value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value.trim() }))} placeholder="…apps.googleusercontent.com" autoComplete="off" spellCheck="false" />
            </label>
            <label className="field"><span>Client secret</span>
              <PasswordInput value={form.client_secret ?? ''} onChange={e => setForm(f => ({ ...f, client_secret: e.target.value }))} autoComplete="new-password" required={false} />
              <span className="hint">{cfg.has_client_secret ? 'Saved ✓ – type to replace. ' : ''}Stored encrypted, never shown again.</span>
            </label>
          </div>
        </details>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
          <button className="btn btn-primary" disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save backup settings'}</button>
        </div>
      </form>
    </section>
  );
}
