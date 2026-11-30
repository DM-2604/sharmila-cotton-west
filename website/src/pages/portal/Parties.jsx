import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi, useDebounced } from '../../lib/useApi.js';
import { searchKey, biLabel } from '../../lib/text.js';
import { stateLabel } from '../../lib/states.js';
import PartyForm from '../../components/PartyForm.jsx';
import Icon from '../../components/Icon.jsx';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';

export default function Parties() {
  usePortalTitle('Customers');
  const toast = useToast();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const { data, loading, error, reload } = useApi('/api/parties', { query: { q: dq.trim() || undefined } });
  const [edit, setEdit] = useState(null);
  const all = data || [];
  // server q already matches both scripts; also filter locally for multi-word queries
  const words = searchKey(q).split(' ').filter(Boolean);
  const list = all.filter(p => { const h = searchKey(`${p.name} ${p.name_gu || ''} ${p.city || ''} ${p.gstin || ''} ${p.phone || ''}`); return words.every(w => h.includes(w)); });
  async function del(p) {
    if (!window.confirm(`Delete customer “${p.name}”? Existing bills keep their copy of the details.`)) return;
    try { await api(`/api/parties/${p.id}`, { method: 'DELETE' }); toast('Customer deleted'); reload(); } catch (e) { toast(e.message, true); }
  }
  return (
    <>
      <div className="page-title"><h1>Customers (parties)</h1>
        <div className="actions"><button className="btn btn-primary btn-sm" onClick={() => setEdit({})}><Icon name="plus" size={16} /> New customer</button></div></div>
      <div className="card" style={{ marginBottom: 16 }}>
        <label className="field"><span>Search (Gujarati or English, GSTIN, city, phone)</span><input type="search" value={q} onChange={e => setQ(e.target.value)} lang="gu" /></label>
      </div>
      {error && <div className="alert alert-error">{error.message}</div>}
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Name</th><th>GSTIN</th><th>City</th><th>State</th><th>PIN</th><th>Phone</th><th /></tr></thead>
          <tbody>
            {loading && !all.length ? <tr><td colSpan={7}><div className="spinner" /></td></tr>
              : !list.length ? <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 30 }}>{q ? 'No customers match.' : 'No customers yet. Add your first customer.'}</td></tr>
              : list.map(p => (
                <tr key={p.id}>
                  <td><span className="one-line" title={biLabel(p.name_gu, p.name)}>{biLabel(p.name_gu, p.name)}</span></td>
                  <td>{p.gstin}</td><td>{p.city}</td><td>{stateLabel(p.state_code)}</td><td>{p.pincode}</td><td>{p.phone}</td>
                  <td><div className="row-actions">
                    <Link className="btn btn-ghost btn-sm" to={`/portal/bills?party_id=${p.id}`}>Bills</Link>
                    <button className="btn btn-ghost btn-sm" onClick={() => setEdit(p)} aria-label={`Edit ${p.name}`}><Icon name="edit" size={16} /></button>
                    <button className="btn btn-danger btn-sm" onClick={() => del(p)} aria-label={`Delete ${p.name}`}><Icon name="trash" size={16} /></button>
                  </div></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {edit && <PartyForm initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast('Customer saved'); reload(); }} />}
    </>
  );
}
