// Settings → E-way bill connection (admin only).
// Off = JSON upload on the portal (no API). Sandbox = provider's test system. Production = live e-way bills.
// Passwords / client secrets are write-only: the server only says whether one is saved.
import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import Icon from '../../components/Icon.jsx';
import { PasswordInput } from './Login.jsx';

const ENVS = [['sandbox', 'Sandbox (testing)', 'Use the test login your provider gives you. Test e-way bill numbers are shown only and never saved on a bill.'],
  ['production', 'Production (live)', 'Real e-way bills on the government system. Switch to this only after sandbox works.']];
const SECRET_KEYS = { client_secret: true, password: true };
const PROVIDER = [['provider', 'Provider (GSP) name', 'e.g. Masters India, ClearTax'], ['api_base', 'API address', 'https://… from the provider'],
  ['client_id', 'Client ID', ''], ['client_secret', 'Client secret', '']];
const MODES = [['off', 'Off – JSON upload', 'Download a JSON file and upload it on ewaybillgst.gov.in yourself. Free, no provider needed.'],
  ['sandbox', 'Sandbox – testing', 'Creates TEST e-way bills on the provider’s test system.'],
  ['production', 'Production – live', 'Creates real e-way bills and saves the number on the bill.']];

export default function EwbConnection() {
  const toast = useToast();
  const [cfg, setCfg] = useState(null);
  const [edit, setEdit] = useState({ sandbox: {}, production: {} });
  const [mode, setMode] = useState('off');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [test, setTest] = useState(null);

  useEffect(() => { api('/api/eway/config').then(c => { setCfg(c); setMode(c.mode); }).catch(e => setErr(e.message)); }, []);
  if (!cfg) return err ? <div className="alert alert-error" style={{ marginTop: 18 }}>{err}</div> : null;

  const val = (e, k) => (edit[e][k] !== undefined ? edit[e][k] : cfg[e][k] || '');
  const set = (e, k) => ev => setEdit(s => ({ ...s, [e]: { ...s[e], [k]: ev.target.value } }));
  const clearSecret = (e, k) => setEdit(s => ({ ...s, [e]: { ...s[e], [k]: '' } }));
  function secretField(e, k, label) {
    const saved = cfg[e][`has_${k}`], cleared = edit[e][k] === '' && saved;
    return (
      <label key={k} className="field"><span>{label}</span>
        <PasswordInput value={edit[e][k] || ''} onChange={set(e, k)} autoComplete="new-password" required={false} />
        <span className="hint">
          {cleared ? 'Will be removed when you save.' : saved ? <>Saved ✓ – type to replace, or <button type="button" className="linkish" onClick={() => clearSecret(e, k)}>remove</button></> : 'Not saved yet'}
        </span>
      </label>
    );
  }
  const dirty = mode !== cfg.mode || ENVS.some(([e]) => Object.keys(edit[e]).length);

  async function save(ev) {
    ev.preventDefault(); setErr(''); setTest(null);
    if (mode === 'production' && cfg.mode !== 'production'
      && !window.confirm('Switch to PRODUCTION? From now on "Create e-way bill" makes real e-way bills on the government system.')) return;
    setBusy('save');
    try {
      const body = { mode };
      for (const [e] of ENVS) if (Object.keys(edit[e]).length) body[e] = edit[e];
      const c = await api('/api/eway/config', { method: 'PUT', body });
      setCfg(c); setMode(c.mode); setEdit({ sandbox: {}, production: {} }); toast('E-way bill connection saved');
    } catch (ex) { setErr(ex.message); } finally { setBusy(''); }
  }
  async function runTest(e) {
    setErr(''); setTest(null); setBusy(`test-${e}`);
    try { setTest(await api('/api/eway/test', { method: 'POST', body: { mode: e } })); } catch (ex) { setErr(ex.message); } finally { setBusy(''); }
  }

  return (
    <form className="card" id="e-way-bill-connection" style={{ marginTop: 18 }} onSubmit={save}>
      <div className="card-title"><div className="sec-head"><span className="sec-ic"><Icon name="truck" size={19} /></span>
        <div><h2>E-way bill connection</h2><p>Which way “Create e-way bill” works. Passwords and secrets are stored encrypted and are never shown again.</p></div></div></div>

      <div className="ewb-modes" role="radiogroup" aria-label="E-way bill mode">
        {MODES.map(([m, label, help]) => (
          <label key={m} className={`ewb-mode ${mode === m ? 'on' : ''} ${m}`}>
            <input type="radio" name="ewb-mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
            <b>{label}</b><span>{help}</span>
          </label>
        ))}
      </div>

      {mode === 'off' && (
        <p className="ewb-offnote"><Icon name="check" size={16} /> No login needed. “Create e-way bill” gives a JSON file to upload on ewaybillgst.gov.in yourself.</p>
      )}

      {ENVS.filter(([e]) => e === mode).map(([e, title]) => {
        const provMissing = ['api_base', 'client_id', 'client_secret'].filter(k => !(SECRET_KEYS[k] ? (cfg[e][`has_${k}`] && edit[e][k] !== '') || edit[e][k] : val(e, k))).length;
        return (
          <fieldset key={e} className="ewb-env active">
            <legend>{title}</legend>

            <h3 className="ewb-h">Your e-way bill API login</h3>
            <div className="form-grid-2 pw-grid">
              <label className="field"><span>E-way API username</span>
                <input value={val(e, 'username')} onChange={set(e, 'username')} autoComplete="off" spellCheck="false" />
              </label>
              {secretField(e, 'password', 'E-way API password')}
              <label className="field"><span>GSTIN</span>
                <input value={val(e, 'gstin')} onChange={set(e, 'gstin')} autoComplete="off" spellCheck="false" placeholder={cfg.company_gstin || ''} />
                <span className="hint">{cfg.company_gstin ? `Empty = ${cfg.company_gstin} from Company profile.` : 'Add your GSTIN in Company profile, or type it here.'}</span>
              </label>
            </div>

            <details className="ewb-help">
              <summary>Where do I get the username and password?</summary>
              <ol>
                <li>Open <a href={e === 'sandbox' ? 'https://docs.ewaybillgst.gov.in/' : 'https://ewaybillgst.gov.in'} target="_blank" rel="noopener noreferrer">{e === 'sandbox' ? 'the e-way bill sandbox (ask your provider for the test site and test GSTIN)' : 'ewaybillgst.gov.in'}</a> and log in with your normal e-way bill login.</li>
                <li>Go to <b>Registration → For GSP</b> and verify with the OTP sent to your registered mobile.</li>
                <li>Choose <b>Add / New</b>, select your provider (GSP) from the list, and create a <b>username and password</b> for it.</li>
                <li>Enter that username and password here. It is a separate login only for the API, not your normal portal password.</li>
              </ol>
            </details>

            <details className="ewb-help" open={provMissing > 0}>
              <summary>Provider details {provMissing ? <span className="badge pb-rose">{provMissing} missing</span> : <span className="badge pb-sage">Complete</span>}</summary>
              <p className="hint">Set once by Caret IT or whoever holds the e-way bill provider (GSP) account, e.g. Masters India. They are the same for every user; staff do not need them.</p>
              <div className="form-grid-2 pw-grid">
                {PROVIDER.map(([k, label, hint]) => SECRET_KEYS[k]
                  ? secretField(e, k, label)
                  : (
                    <label key={k} className="field"><span>{label}</span>
                      <input value={val(e, k)} onChange={set(e, k)} autoComplete="off" spellCheck="false" inputMode={k === 'api_base' ? 'url' : undefined} />
                      {hint && <span className="hint">{hint}</span>}
                    </label>
                  ))}
              </div>
            </details>

            <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => (dirty ? setTest({ ok: false, message: 'You have unsaved changes. Click “Save connection” first, then check.' }) : runTest(e))} disabled={!!busy}>{busy === `test-${e}` ? 'Checking…' : 'Check connection'}</button>
          </fieldset>
        );
      })}

      {test && <div className={`alert ${test.ok ? 'alert-ok' : 'alert-error'}`} role="status" style={{ marginTop: 14 }}><b>{test.ok ? '✓ Connection is working' : '✗ Not working yet'}</b><br />{test.message}</div>}
      {err && <div className="alert alert-error" role="alert" style={{ marginTop: 14 }}>{err}</div>}
      <div className="save-bar"><span>{mode === 'off' ? 'Off: e-way bills are made by JSON upload.' : `${mode === 'sandbox' ? 'Sandbox' : 'Production'} is in use.`}</span>
        <button className="btn btn-primary" disabled={!!busy || !dirty}><Icon name="check" size={17} /> {busy === 'save' ? 'Saving…' : 'Save connection'}</button></div>
    </form>
  );
}
