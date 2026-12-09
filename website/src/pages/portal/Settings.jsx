import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { STATES, stateName } from '../../lib/states.js';
import { useAuth } from '../../components/AuthContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import Icon from '../../components/Icon.jsx';
import { PageHead } from './ui.jsx';
import Select from '../../components/Select.jsx';

const GROUPS = [
  ['Company profile', [['company_name', 'Company name (English)'], ['company_name_gu', 'કંપનીનું નામ (ગુજરાતી)', { lang: 'gu' }], ['tagline', 'Tagline'],
    ['gstin', 'GSTIN'], ['pan', 'PAN'], ['address', 'Address', { area: true, span: true }], ['city', 'City'], ['state_code', 'State', { state: true }],
    ['pincode', 'PIN code'], ['phone', 'Phone'], ['whatsapp', 'WhatsApp number (blank = same as phone)'], ['email', 'Email']]],
  ['Website', [['about', 'About text (About page)', { area: true, span: true, rows: 6 }], ['maps_url', 'Google Maps link', { span: true }]]],
  ['Bank details (printed on bills)', [['bank_name', 'Bank name'], ['bank_account', 'Account number'], ['bank_ifsc', 'IFSC'], ['bank_branch', 'Branch']]],
  ['Bills', [['bill_prefix', 'Bill number prefix', { hint: 'e.g. SCW → SCW/2026-27/0001' }], ['bill_language', 'Names on printed bills', { lang_select: true }],
    ['bill_copies', 'Copies to print', { copies_select: true, hint: 'The screen always shows the Original; Print and PDF add the other copies.' }],
    ['terms', 'Terms & conditions', { area: true, span: true, rows: 4, hint: 'One per line. They are numbered 1, 2, 3… on the bill.' }]]],
];

export default function Settings() {
  usePortalTitle('Settings');
  const { isAdmin } = useAuth();
  const toast = useToast();
  const { data, error } = useApi('/api/settings');
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (data) setF({ bill_language: 'both', bill_copies: '3', ...data }); }, [data]);
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));
  async function save(e) {
    e.preventDefault(); setErr('');
    if (f.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(f.gstin.trim().toUpperCase())) return setErr('GSTIN looks invalid.');
    if (f.pincode && !/^\d{6}$/.test(f.pincode.trim())) return setErr('PIN code must be 6 digits.');
    setBusy(true);
    try {
      const body = Object.fromEntries(GROUPS.flatMap(([, fs]) => fs.map(([k]) => [k, f[k] ?? ''])));
      body.gstin = (body.gstin || '').toUpperCase(); body.state = stateName(body.state_code) || f.state || '';
      setF(await api('/api/settings', { method: 'PUT', body })); toast('Settings saved');
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  const ICONS = ['building', 'external', 'wallet', 'bill'];
  const slug = t => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  return (
    <>
      <PageHead title="Settings" sub={isAdmin ? 'Company details printed on bills, website text and your password.' : 'Your password.'} />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          <a href="#my-password"><Icon name="lock" size={17} />My password</a>
          {isAdmin && GROUPS.map(([t], i) => <a key={t} href={`#${slug(t)}`}><Icon name={ICONS[i]} size={17} />{t.replace(/ \(.*\)$/, '')}</a>)}
        </nav>
        <div style={{ minWidth: 0 }}>
          <ChangePassword />
          {error && <div className="alert alert-error" style={{ marginTop: 16 }}>{error.message}</div>}
          {!isAdmin ? <div className="card" style={{ marginTop: 18 }}><p className="muted" style={{ margin: 0 }}>Only admins can change company settings.</p></div> : f && (
            <form onSubmit={save}>
              {GROUPS.map(([title, fields], i) => (
                <section className="card" key={title} id={slug(title)} style={{ marginTop: 18 }}>
                  <div className="card-title"><div className="sec-head"><span className="sec-ic"><Icon name={ICONS[i]} size={19} /></span><div><h2>{title}</h2></div></div></div>
                  <div className="form-grid-2">
                    {fields.map(([k, label, o = {}]) => (
                      <label key={k} className={`field ${o.span ? 'span-all' : ''}`}><span lang={o.lang}>{label}</span>
                        {o.state ? <Select value={f[k] || ''} onChange={set(k)}><option value="">Select</option>{STATES.map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}</Select>
                          : o.lang_select ? <Select value={f[k] || 'both'} onChange={set(k)}><option value="both">Both – ગુજરાતી with English below</option><option value="gu">Gujarati only (ગુજરાતી)</option><option value="en">English only</option></Select>
                          : o.copies_select ? <Select value={String(f[k] || '3')} onChange={set(k)}><option value="1">1 – Original for Recipient</option><option value="2">2 – Original + Duplicate for Transporter</option><option value="3">3 – Original + Duplicate + Triplicate for Supplier</option></Select>
                          : o.area ? <textarea rows={o.rows || 3} value={f[k] || ''} onChange={set(k)} />
                          : <input value={f[k] || ''} onChange={set(k)} lang={o.lang} />}
                        {o.hint && <span className="hint">{o.hint}</span>}
                      </label>
                    ))}
                  </div>
                </section>
              ))}
              {err && <div className="alert alert-error" role="alert" style={{ marginTop: 16 }}>{err}</div>}
              <div className="save-bar"><span>Company settings are printed on every new bill.</span><button className="btn btn-primary" disabled={busy}><Icon name="check" size={17} /> {busy ? 'Saving…' : 'Save settings'}</button></div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}

function ChangePassword() {
  const toast = useToast();
  const [f, setF] = useState({ old_password: '', new_password: '', confirm: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));
  async function save(e) {
    e.preventDefault(); setErr('');
    if (f.new_password.length < 8) return setErr('New password must be at least 8 characters.');
    if (f.new_password !== f.confirm) return setErr('New passwords do not match.');
    setBusy(true);
    try { await api('/api/auth/change-password', { method: 'POST', body: { old_password: f.old_password, new_password: f.new_password } }); setF({ old_password: '', new_password: '', confirm: '' }); toast('Password changed'); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <form className="card" onSubmit={save} id="my-password">
      <div className="card-title"><div className="sec-head"><span className="sec-ic"><Icon name="lock" size={19} /></span><div><h2>My password</h2><p>At least 8 characters.</p></div></div></div>
      <div className="form-grid-3">
        <label className="field"><span>Current password</span><input type="password" value={f.old_password} onChange={set('old_password')} autoComplete="current-password" /></label>
        <label className="field"><span>New password</span><input type="password" value={f.new_password} onChange={set('new_password')} autoComplete="new-password" /></label>
        <label className="field"><span>Confirm new password</span><input type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></label>
      </div>
      {err && <div className="alert alert-error" role="alert" style={{ marginTop: 12 }}>{err}</div>}
      <button className="btn btn-ghost btn-sm" style={{ marginTop: 16 }} disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  );
}
