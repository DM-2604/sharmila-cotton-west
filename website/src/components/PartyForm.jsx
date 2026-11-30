import { useState } from 'react';
import Modal from './Modal.jsx';
import BiNameFields from './BiNameFields.jsx';
import { api } from '../lib/api.js';
import { STATES, stateName } from '../lib/states.js';
import { isGujarati } from '../lib/text.js';
import Select from './Select.jsx';

const EMPTY = { name: '', name_gu: '', gstin: '', address: '', city: '', state: '', state_code: '', pincode: '', phone: '', email: '' };

/** Create/edit a party (customer). `initial.name` may be a typed search text — put it in the right language field. */
export default function PartyForm({ initial, onClose, onSaved, title }) {
  const [f, setF] = useState(() => {
    const base = { ...EMPTY, ...Object.fromEntries(Object.entries(initial || {}).map(([k, v]) => [k, v ?? ''])) };
    if (!initial?.id && base.name && isGujarati(base.name) && !base.name_gu) { base.name_gu = base.name; base.name = ''; }
    return base;
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));
  const setGstin = e => {
    const g = e.target.value.toUpperCase();
    setF(s => {
      const code = /^\d{2}/.test(g) ? g.slice(0, 2) : s.state_code;
      return { ...s, gstin: g, state_code: code, state: stateName(code) || s.state };
    });
  };
  async function save(e) {
    e?.preventDefault(); setErr('');
    if (!f.name.trim() && !f.name_gu.trim()) return setErr('Enter the customer name in English or Gujarati.');
    if (f.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(f.gstin.trim())) return setErr('GSTIN looks invalid (15 characters, e.g. 24ABCDE1234F1Z5).');
    if (f.pincode && !/^\d{6}$/.test(f.pincode.trim())) return setErr('PIN code must be 6 digits.');
    setBusy(true);
    const body = { name: f.name, name_gu: f.name_gu, gstin: f.gstin, address: f.address, city: f.city, state: f.state,
      state_code: f.state_code, pincode: f.pincode, phone: f.phone, email: f.email };
    try {
      const saved = initial?.id ? await api(`/api/parties/${initial.id}`, { method: 'PUT', body }) : await api('/api/parties', { method: 'POST', body });
      onSaved(saved);
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={title || (initial?.id ? 'Edit customer' : 'New customer')} onClose={onClose} wide
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save customer'}</button></>}>
      <form className="form-grid-2" onSubmit={save}>
        <BiNameFields value={f} onChange={v => setF(s => ({ ...s, name: v.name, name_gu: v.name_gu }))} kind="name" idPrefix="party" />
        <label className="field"><span>GSTIN</span><input value={f.gstin} onChange={setGstin} maxLength={15} placeholder="Leave blank if unregistered" /></label>
        <label className="field"><span>Phone</span><input value={f.phone} onChange={set('phone')} inputMode="tel" /></label>
        <label className="field span-all"><span>Address</span><textarea rows={2} value={f.address} onChange={set('address')} /></label>
        <label className="field"><span>City</span><input value={f.city} onChange={set('city')} /></label>
        <label className="field"><span>State</span>
          <Select value={f.state_code} onChange={e => setF(s => ({ ...s, state_code: e.target.value, state: stateName(e.target.value) }))}>
            <option value="">Select state</option>{STATES.map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}</Select></label>
        <label className="field"><span>PIN code</span><input value={f.pincode} onChange={set('pincode')} inputMode="numeric" maxLength={6} /></label>
        <label className="field"><span>Email</span><input type="email" value={f.email} onChange={set('email')} /></label>
        {err && <div className="alert alert-error span-all" role="alert">{err}</div>}
        <button hidden />
      </form>
    </Modal>
  );
}
