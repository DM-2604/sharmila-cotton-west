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
const PLAIN = [['provider', 'Provider (GSP) name', 'e.g. Masters India, ClearTax'], ['api_base', 'API address', 'https://… from the provider'],
  ['client_id', 'Client ID', ''], ['username', 'E-way API username', 'Created on ewaybillgst.gov.in → Registration → For GSP'], ['gstin', 'GSTIN', 'Your 15-character GSTIN']];
const SECRET = [['client_secret', 'Client secret'], ['password', 'E-way API password']];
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

      {ENVS.map(([e, title, help]) => (
        <fieldset key={e} className={`ewb-env ${mode === e ? 'active' : ''}`}>
          <legend>{title}{mode === e && <span className="badge pb-sage" style={{ marginLeft: 8 }}>In use</span>}</legend>
          <p className="hint" style={{ marginTop: 0 }}>{help}</p>
          <div className="form-grid-2 pw-grid">
            {PLAIN.map(([k, label, hint]) => (
              <label key={k} className="field"><span>{label}</span>
                <input value={val(e, k)} onChange={set(e, k)} autoComplete="off" spellCheck="false" inputMode={k === 'api_base' ? 'url' : undefined} />
                {hint && <span className="hint">{hint}</span>}
              </label>
            ))}
            {SECRET.map(([k, label]) => {
              const saved = cfg[e][`has_${k}`], cleared = edit[e][k] === '' && saved;
              return (
                <label key={k} className="field"><span>{label}</span>
                  <PasswordInput value={edit[e][k] || ''} onChange={set(e, k)} autoComplete="new-password" required={false} />
                  <span className="hint">
                    {cleared ? 'Will be removed when you save.' : saved ? <>Saved ✓ – type to replace, or <button type="button" className="linkish" onClick={() => clearSecret(e, k)}>remove</button></> : 'Not saved yet'}
                  </span>
                </label>
              );
            })}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => runTest(e)} disabled={!!busy || dirty}
            title={dirty ? 'Save first, then test' : undefined}>{busy === `test-${e}` ? 'Testing…' : `Test ${e} connection`}</button>
        </fieldset>
      ))}

      {test && <div className={`alert ${test.ok ? 'alert-ok' : 'alert-warn'}`} role="status" style={{ marginTop: 14 }}>{test.message}</div>}
      {err && <div className="alert alert-error" role="alert" style={{ marginTop: 14 }}>{err}</div>}
      <div className="save-bar"><span>{mode === 'off' ? 'Off: e-way bills are made by JSON upload.' : `${mode === 'sandbox' ? 'Sandbox' : 'Production'} is in use.`}</span>
        <button className="btn btn-primary" disabled={!!busy || !dirty}><Icon name="check" size={17} /> {busy === 'save' ? 'Saving…' : 'Save connection'}</button></div>
    </form>
  );
}
