import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi, useDebounced } from '../../lib/useApi.js';
import { searchKey, biLabel } from '../../lib/text.js';
import { stateLabel } from '../../lib/states.js';
import PartyForm from '../../components/PartyForm.jsx';
import Icon from '../../components/Icon.jsx';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { Avatar, Empty, PageHead, SearchInput } from './ui.jsx';

export default function Parties() {
  usePortalTitle('Customers');
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const { data, loading, error, reload } = useApi('/api/parties', { query: { q: dq.trim() || undefined } });
  const [edit, setEdit] = useState(null);
  // Dashboard quick action: /portal/parties?new=1 opens the form straight away
  useEffect(() => { if (sp.get('new')) { setEdit({}); setSp({}, { replace: true }); } }, [sp, setSp]);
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
      <PageHead title="Customers" sub={data ? `${all.length} customer${all.length === 1 ? '' : 's'} · names in Gujarati and English` : 'Customer master for bills'}>
        <button className="btn btn-primary btn-sm" onClick={() => setEdit({})}><Icon name="plus" size={16} /> New customer</button>
      </PageHead>
      <div className="toolbar">
        <SearchInput value={q} onChange={e => setQ(e.target.value)} placeholder="Search name (ગુજરાતી / English), GSTIN, city, phone" label="Search customers" />
      </div>
      {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error.message}</div>}
      <div className="table-card">
        <div className="table-wrap">
          <table className="tbl tbl-stack">
            <thead><tr><th>Customer</th><th>GSTIN</th><th>City</th><th>State</th><th>PIN</th><th>Phone</th><th className="num">Actions</th></tr></thead>
            <tbody>
              {loading && !all.length ? <tr><td colSpan={7}><div className="spinner" /></td></tr>
                : !list.length ? <tr><td colSpan={7}><Empty icon="users" title={q ? 'No customers match' : 'No customers yet'}
                    action={!q && <button className="btn btn-primary btn-sm" onClick={() => setEdit({})}><Icon name="plus" size={16} /> Add first customer</button>}>
                    {q ? 'Try a shorter name, or search in the other script.' : 'Add a customer once and pick them on every bill.'}</Empty></td></tr>
                : list.map((p, i) => (
                  <tr key={p.id}>
                    <td className="stack-title"><div className="party-cell"><Avatar name={p.name} tone={(i % 3) + 1} /><div style={{ minWidth: 0 }}>
                      <span className="one-line cell-main" title={biLabel(p.name_gu, p.name)}>{biLabel(p.name_gu, p.name)}</span>
                      {p.email && <div className="cell-sub">{p.email}</div>}</div></div></td>
                    <td data-label="GSTIN" className="nowrap">{p.gstin || <span className="muted">Unregistered</span>}</td>
                    <td data-label="City">{p.city || '—'}</td>
                    <td data-label="State">{stateLabel(p.state_code) || '—'}</td>
                    <td data-label="PIN">{p.pincode || '—'}</td>
                    <td data-label="Phone" className="nowrap">{p.phone ? <a href={`tel:${p.phone}`}>{p.phone}</a> : '—'}</td>
                    <td className="stack-actions"><div className="row-actions">
                      <Link className="btn btn-ghost btn-sm" to={`/portal/bills?party_id=${p.id}`}><Icon name="bill" size={15} /> Bills</Link>
                      <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setEdit(p)} aria-label={`Edit ${p.name}`} title="Edit"><Icon name="edit" size={16} /></button>
                      <button className="btn btn-danger btn-sm btn-icon" onClick={() => del(p)} aria-label={`Delete ${p.name}`} title="Delete"><Icon name="trash" size={16} /></button>
                    </div></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
      {edit && <PartyForm initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast('Customer saved'); reload(); }} />}
    </>
  );
}
