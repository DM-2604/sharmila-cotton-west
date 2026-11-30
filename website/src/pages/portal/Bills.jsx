import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi } from '../../lib/useApi.js';
import { downloadFile } from '../../lib/api.js';
import { date, inr, int, money } from '../../lib/format.js';
import Icon from '../../components/Icon.jsx';
import Combo from '../../components/Combo.jsx';
import { api } from '../../lib/api.js';
import { biLabel } from '../../lib/text.js';

const partyLabel = p => biLabel(p.name_gu, p.name);
const remoteParties = q => api('/api/parties', { query: { q } });
import { useToast } from '../../components/Toast.jsx';
import { StatusBadge, PayBadge, EwbBadge } from './badges.jsx';
import { usePortalTitle } from './PortalLayout.jsx';

const KEYS = ['q', 'from', 'to', 'party_id', 'status', 'payment_status', 'eway', 'source', 'min', 'max', 'sort', 'page', 'limit'];

const isLocked = b => b.status === 'cancelled' || b.eway_status === 'generated';
// Clicking a bill opens its form (edit). Locked bills open the bill view instead.
const openPath = b => (isLocked(b) ? `/portal/bills/${b.id}` : `/portal/bills/${b.id}/edit`);

export default function Bills() {
  usePortalTitle('Bills');
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const filters = useMemo(() => Object.fromEntries(KEYS.map(k => [k, sp.get(k) || ''])), [sp]);
  const [draft, setDraft] = useState(filters);
  useEffect(() => setDraft(filters), [filters]);
  const query = { ...filters, limit: filters.limit || 25 };
  const { data, loading, error } = useApi('/api/bills', { query });
  const parties = useApi('/api/parties');
  const [sel, setSel] = useState(() => new Set());
  const [busy, setBusy] = useState('');
  const [partyText, setPartyText] = useState('');
  useEffect(() => {
    if (!filters.party_id) { setPartyText(''); return; }
    const p = (parties.data || []).find(x => String(x.id) === filters.party_id);
    if (p) setPartyText(partyLabel(p));
  }, [filters.party_id, parties.data]);

  const apply = (next, keepPage = false) => {
    const o = {}; for (const k of KEYS) if (next[k]) o[k] = next[k];
    if (!keepPage) delete o.page;
    setSp(o);
  };
  const set = k => e => setDraft(d => ({ ...d, [k]: e.target.value }));
  const setNow = k => e => apply({ ...draft, [k]: e.target.value });
  const items = data?.items || [];
  const allSel = items.length > 0 && items.every(b => sel.has(b.id));
  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setSel(s => { const n = new Set(s); items.forEach(b => (allSel ? n.delete(b.id) : n.add(b.id))); return n; });
  const exportQ = Object.fromEntries(Object.entries(filters).filter(([k, v]) => v && !['page', 'limit'].includes(k)));
  async function doExport(withItems) {
    setBusy(withItems ? 'items' : 'csv');
    try { await downloadFile('/api/bills/export', { ...exportQ, ...(withItems ? { items: 1 } : {}) }, 'scw-bills.csv'); }
    catch (e) { toast(e.message, true); } finally { setBusy(''); }
  }
  const page = data?.page || 1, pages = data?.pages || 1;

  return (
    <>
      <div className="page-title">
        <h1>Bills</h1>
        <div className="actions">
          <button className="btn btn-ghost btn-sm" onClick={() => doExport(false)} disabled={!!busy}><Icon name="download" size={16} /> {busy === 'csv' ? 'Exporting…' : 'Export CSV'}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => doExport(true)} disabled={!!busy}><Icon name="download" size={16} /> {busy === 'items' ? 'Exporting…' : 'Export with items'}</button>
          <Link className="btn btn-primary btn-sm" to="/portal/bills/new"><Icon name="plus" size={16} /> New bill</Link>
        </div>
      </div>

      <form className="card filters" onSubmit={e => { e.preventDefault(); apply(draft); }} aria-label="Filter bills">
        <label className="field wide"><span>Search</span><input type="search" value={draft.q} onChange={set('q')} placeholder="Bill no., party (ગુજરાતી / English), vehicle, EWB, GSTIN" lang="gu" /></label>
        <label className="field"><span>From</span><input type="date" value={draft.from} onChange={set('from')} /></label>
        <label className="field"><span>To</span><input type="date" value={draft.to} onChange={set('to')} /></label>
        <div className="field wide"><label className="label" htmlFor="party-filter">Party</label>
          <Combo inputId="party-filter" items={parties.data} text={partyText} remote={remoteParties}
            onText={t => { setPartyText(t); if (!t) apply({ ...draft, party_id: '' }); }}
            onSelect={p => { setPartyText(partyLabel(p)); apply({ ...draft, party_id: String(p.id) }); }}
            getLabel={partyLabel} getMeta={p => p.city} placeholder="All parties (type to search)" /></div>
        <label className="field"><span>Status</span>
          <select value={draft.status} onChange={setNow('status')}><option value="">Any</option><option value="final">Final</option><option value="draft">Draft</option><option value="cancelled">Cancelled</option></select></label>
        <label className="field"><span>Payment</span>
          <select value={draft.payment_status} onChange={setNow('payment_status')}><option value="">Any</option><option value="unpaid">Unpaid</option><option value="partial">Partial</option><option value="paid">Paid</option></select></label>
        <label className="field"><span>E-way bill</span>
          <select value={draft.eway} onChange={setNow('eway')}><option value="">Any</option><option value="yes">Generated</option><option value="no">Not generated</option></select></label>
        <label className="field"><span>Source</span>
          <select value={draft.source} onChange={setNow('source')}><option value="">Any</option><option value="web">Website</option><option value="app">Mobile app</option></select></label>
        <label className="field"><span>Min amount (₹)</span><input type="number" min="0" value={draft.min} onChange={set('min')} inputMode="decimal" /></label>
        <label className="field"><span>Max amount (₹)</span><input type="number" min="0" value={draft.max} onChange={set('max')} inputMode="decimal" /></label>
        <label className="field"><span>Sort</span>
          <select value={draft.sort} onChange={setNow('sort')}><option value="">Newest first</option><option value="date_asc">Oldest first</option><option value="total_desc">Highest total</option><option value="total_asc">Lowest total</option></select></label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary btn-sm">Apply</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSp({}); setPartyText(''); }}>Reset</button>
        </div>
      </form>

      <div className="summary-bar" aria-live="polite">
        <div><small>Bills</small><b>{int(data?.summary?.bills)}</b></div>
        <div><small>Taxable</small><b>{inr(data?.summary?.taxable)}</b></div>
        <div><small>Tax</small><b>{inr(data?.summary?.tax)}</b></div>
        <div><small>Total</small><b>{inr(data?.summary?.total)}</b></div>
        <span className="spacer" />
        <small style={{ color: '#B9C6DA' }}>Totals exclude cancelled bills</small>
        <button className="btn btn-gold btn-sm" disabled={!sel.size} onClick={() => nav(`/portal/bills/print?ids=${[...sel].join(',')}`)}>
          <Icon name="print" size={16} /> Print selected ({sel.size})</button>
      </div>

      {error && <div className="alert alert-error">{error.message}</div>}
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr>
            <th><input type="checkbox" checked={allSel} onChange={toggleAll} aria-label="Select all bills on this page" /></th>
            <th>Bill no.</th><th>Date</th><th>Party</th><th>Vehicle</th><th className="num">Taxable</th><th className="num">Tax</th><th className="num">Total</th>
            <th>Status</th><th>Payment</th><th>E-way</th><th>Source</th><th className="nowrap">Actions</th>
          </tr></thead>
          <tbody>
            {loading && !items.length ? <tr><td colSpan={13}><div className="spinner" /></td></tr>
              : !items.length ? <tr><td colSpan={13} className="muted" style={{ textAlign: 'center', padding: 30 }}>No bills match these filters.</td></tr>
              : items.map(b => (
                <tr key={b.id} className={`row-link ${b.status === 'cancelled' ? 'cancelled' : ''}`} title="Open bill form"
                  onClick={e => { if (e.target.closest('a,button,input,label')) return; nav(openPath(b)); }}>
                  <td><input type="checkbox" checked={sel.has(b.id)} onChange={() => toggle(b.id)} aria-label={`Select ${b.bill_no}`} /></td>
                  <td className="nowrap"><Link to={openPath(b)}>{b.bill_no}</Link></td>
                  <td className="nowrap">{date(b.bill_date)}</td>
                  <td><span className="one-line" title={biLabel(b.party_name_gu, b.party_name)}>{biLabel(b.party_name_gu, b.party_name)}</span>{b.party_gstin && <div className="muted" style={{ fontSize: '.78rem' }}>{b.party_gstin}</div>}</td>
                  <td className="nowrap">{b.vehicle_no}</td>
                  <td className="num">{money(b.taxable_value)}</td>
                  <td className="num">{money(b.cgst + b.sgst + b.igst)}</td>
                  <td className="num"><b>{money(b.total)}</b></td>
                  <td><StatusBadge s={b.status} /></td><td><PayBadge s={b.payment_status} /></td>
                  <td><EwbBadge s={b.eway_status} no={b.eway_bill_no} /></td>
                  <td>{b.source === 'app' ? 'App' : 'Web'}</td>
                  <td className="nowrap row-actions">
                    {isLocked(b)
                      ? <span className="muted" title={b.status === 'cancelled' ? 'Cancelled bills cannot be edited' : 'E-way bill generated – editing is locked'} style={{ fontSize: '.8rem', marginRight: 6 }}>Locked</span>
                      : <Link className="btn btn-ghost btn-sm" to={`/portal/bills/${b.id}/edit`}><Icon name="edit" size={15} /> Edit</Link>}
                    <Link className="btn btn-ghost btn-sm" to={`/portal/bills/${b.id}`}>View / Print</Link>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <span>{int(data?.count)} bills · page {page} of {Math.max(pages, 1)}</span>
        <div className="btns">
          <select className="input" style={{ width: 'auto' }} value={filters.limit || '25'} onChange={e => apply({ ...filters, limit: e.target.value })} aria-label="Rows per page">
            {[25, 50, 100, 200].map(n => <option key={n} value={n}>{n} per page</option>)}</select>
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => apply({ ...filters, page: String(page - 1) }, true)}>Previous</button>
          <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => apply({ ...filters, page: String(page + 1) }, true)}>Next</button>
        </div>
      </div>
    </>
  );
}
