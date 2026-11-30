import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi, useDebounced } from '../../lib/useApi.js';
import { api, downloadFile } from '../../lib/api.js';
import { date, inr, int, money, todayIso } from '../../lib/format.js';
import Icon from '../../components/Icon.jsx';
import Combo from '../../components/Combo.jsx';
import { biLabel } from '../../lib/text.js';
import { useToast } from '../../components/Toast.jsx';
import { StatusBadge, PayBadge, EwbBadge, isLocked, openPath } from './badges.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { Avatar, Empty, PageHead, SearchInput } from './ui.jsx';
import Select from '../../components/Select.jsx';

const partyLabel = p => biLabel(p.name_gu, p.name);
const remoteParties = q => api('/api/parties', { query: { q } });

const KEYS = ['q', 'from', 'to', 'party_id', 'status', 'payment_status', 'eway', 'source', 'min', 'max', 'sort', 'page', 'limit'];
const ADV = ['party_id', 'status', 'payment_status', 'eway', 'source', 'min', 'max', 'sort'];

// Date presets (IST)
const pad = n => String(n).padStart(2, '0');
function presets() {
  const t = todayIso();
  const [y, m] = t.split('-').map(Number);
  const lmY = m === 1 ? y - 1 : y, lmM = m === 1 ? 12 : m - 1;
  const lmEnd = new Date(Date.UTC(lmY, lmM, 0)).getUTCDate();
  const fyStart = m >= 4 ? y : y - 1;
  return [
    ['all', 'All time', '', ''],
    ['today', 'Today', t, t],
    ['month', 'This month', `${y}-${pad(m)}-01`, t],
    ['last', 'Last month', `${lmY}-${pad(lmM)}-01`, `${lmY}-${pad(lmM)}-${pad(lmEnd)}`],
    ['fy', `FY ${fyStart}-${String(fyStart + 1).slice(2)}`, `${fyStart}-04-01`, t],
  ];
}
const LABELS = {
  status: { final: 'Final', draft: 'Draft', cancelled: 'Cancelled' },
  payment_status: { unpaid: 'Unpaid', partial: 'Partly paid', paid: 'Paid' },
  eway: { yes: 'E-way generated', no: 'No e-way bill' },
  source: { web: 'From website', app: 'From mobile app' },
  sort: { date_asc: 'Oldest first', total_desc: 'Highest total', total_asc: 'Lowest total' },
};

function FilterDrawer({ filters, parties, partyText: initialPartyText, onApply, onClose }) {
  const [d, setD] = useState(filters);
  const [partyText, setPartyText] = useState(initialPartyText);
  const set = k => e => setD(s => ({ ...s, [k]: e.target.value }));
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Filters">
        <header><h2>Filters</h2><button className="icon-btn" onClick={onClose} aria-label="Close filters"><Icon name="close" /></button></header>
        <form className="drawer-body" id="adv-filters" onSubmit={e => { e.preventDefault(); onApply(d, partyText); }}>
          <div className="two">
            <label className="field"><span>From</span><input type="date" value={d.from} onChange={set('from')} /></label>
            <label className="field"><span>To</span><input type="date" value={d.to} onChange={set('to')} /></label>
          </div>
          <div className="field"><label className="label" htmlFor="party-filter">Customer</label>
            <Combo inputId="party-filter" items={parties} text={partyText} remote={remoteParties}
              onText={t => { setPartyText(t); if (!t) setD(s => ({ ...s, party_id: '' })); }}
              onSelect={p => { setPartyText(partyLabel(p)); setD(s => ({ ...s, party_id: String(p.id) })); }}
              getLabel={partyLabel} getMeta={p => p.city} placeholder="All customers (type to search)" /></div>
          <div className="two">
            <label className="field"><span>Status</span>
              <Select value={d.status} onChange={set('status')}><option value="">Any</option><option value="final">Final</option><option value="draft">Draft</option><option value="cancelled">Cancelled</option></Select></label>
            <label className="field"><span>Payment</span>
              <Select value={d.payment_status} onChange={set('payment_status')}><option value="">Any</option><option value="unpaid">Unpaid</option><option value="partial">Partly paid</option><option value="paid">Paid</option></Select></label>
            <label className="field"><span>E-way bill</span>
              <Select value={d.eway} onChange={set('eway')}><option value="">Any</option><option value="yes">Generated</option><option value="no">Not generated</option></Select></label>
            <label className="field"><span>Source</span>
              <Select value={d.source} onChange={set('source')}><option value="">Any</option><option value="web">Website</option><option value="app">Mobile app</option></Select></label>
            <label className="field"><span>Min amount (₹)</span><input type="number" min="0" value={d.min} onChange={set('min')} inputMode="decimal" /></label>
            <label className="field"><span>Max amount (₹)</span><input type="number" min="0" value={d.max} onChange={set('max')} inputMode="decimal" /></label>
          </div>
          <label className="field"><span>Sort</span>
            <Select value={d.sort} onChange={set('sort')}><option value="">Newest first</option><option value="date_asc">Oldest first</option><option value="total_desc">Highest total</option><option value="total_asc">Lowest total</option></Select></label>
        </form>
        <footer>
          <button type="button" className="btn btn-ghost" onClick={() => { setPartyText(''); setD(s => ({ ...Object.fromEntries(KEYS.map(k => [k, ''])), q: s.q, limit: s.limit })); }}>Clear all</button>
          <button className="btn btn-primary" form="adv-filters">Show results</button>
        </footer>
      </aside>
    </>
  );
}

export default function Bills() {
  usePortalTitle('Bills');
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const filters = useMemo(() => Object.fromEntries(KEYS.map(k => [k, sp.get(k) || ''])), [sp]);
  const query = { ...filters, limit: filters.limit || 25 };
  const { data, loading, error } = useApi('/api/bills', { query });
  const parties = useApi('/api/parties');
  const [sel, setSel] = useState(() => new Set());
  const [busy, setBusy] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [partyText, setPartyText] = useState('');
  const [qText, setQText] = useState(filters.q);
  const dq = useDebounced(qText, 400);
  useEffect(() => { setQText(filters.q); }, [filters.q]);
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
  useEffect(() => { if (dq.trim() !== filters.q) apply({ ...filters, q: dq.trim() }); }, [dq]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const pre = presets();
  const activePreset = (pre.find(([, , f, t]) => f === filters.from && t === filters.to) || [])[0];
  const advCount = ADV.filter(k => filters[k]).length + ((filters.from || filters.to) && !activePreset ? 1 : 0);
  const chips = [];
  if ((filters.from || filters.to) && !activePreset) chips.push(['from', `${filters.from ? date(filters.from) : '…'} → ${filters.to ? date(filters.to) : '…'}`, { from: '', to: '' }]);
  if (filters.party_id) chips.push(['party_id', partyText || 'Customer', { party_id: '' }]);
  for (const k of ['status', 'payment_status', 'eway', 'source', 'sort']) if (filters[k]) chips.push([k, LABELS[k][filters[k]] || filters[k], { [k]: '' }]);
  if (filters.min) chips.push(['min', `≥ ₹${int(filters.min)}`, { min: '' }]);
  if (filters.max) chips.push(['max', `≤ ₹${int(filters.max)}`, { max: '' }]);
  const anyFilter = KEYS.some(k => !['page', 'limit'].includes(k) && filters[k]);
  const open = b => nav(openPath(b));

  return (
    <>
      <PageHead title="Bills" sub={data ? `${int(data.count)} bill${data.count === 1 ? '' : 's'}${anyFilter ? ' match these filters' : ' in total'}` : 'Search, filter, export and print bills.'}>
        <button className="btn btn-ghost btn-sm" onClick={() => doExport(false)} disabled={!!busy}><Icon name="download" size={16} /> {busy === 'csv' ? 'Exporting…' : 'Export CSV'}</button>
        <button className="btn btn-ghost btn-sm" onClick={() => doExport(true)} disabled={!!busy}><Icon name="download" size={16} /> {busy === 'items' ? 'Exporting…' : 'Export with items'}</button>
        <Link className="btn btn-primary btn-sm" to="/portal/bills/new"><Icon name="plus" size={16} /> New bill</Link>
      </PageHead>

      <form className="toolbar" onSubmit={e => { e.preventDefault(); apply({ ...filters, q: qText.trim() }); }} role="search" aria-label="Filter bills">
        <SearchInput value={qText} onChange={e => setQText(e.target.value)} placeholder="Bill no., customer (ગુજરાતી / English), vehicle, EWB, GSTIN" label="Search bills" />
        <div className="seg" role="group" aria-label="Date range">
          {pre.map(([k, l, f, t]) => (
            <button type="button" key={k} aria-pressed={(activePreset || (!filters.from && !filters.to ? 'all' : '')) === k}
              onClick={() => apply({ ...filters, from: f, to: t })}>{l}</button>
          ))}
        </div>
        <button type="button" className="btn btn-ghost filter-btn" onClick={() => setDrawer(true)} aria-haspopup="dialog">
          <Icon name="filter" size={17} /> Filters{advCount > 0 && <span className="count">{advCount}</span>}</button>
      </form>

      {chips.length > 0 && (
        <div className="active-filters" aria-label="Active filters">
          {chips.map(([k, l, patch]) => (
            <button key={k} className="af-chip" onClick={() => apply({ ...filters, ...patch })} aria-label={`Remove filter ${l}`}>{l}<span><Icon name="close" size={11} stroke={2.6} /></span></button>
          ))}
          <button className="af-clear" onClick={() => setSp({})}>Clear all</button>
        </div>
      )}

      <div className="summary-chips" aria-live="polite">
        <div className="s-chip"><small>Bills</small><b>{int(data?.summary?.bills)}</b></div>
        <div className="s-chip"><small>Taxable</small><b>{inr(data?.summary?.taxable)}</b></div>
        <div className="s-chip"><small>Tax</small><b>{inr(data?.summary?.tax)}</b></div>
        <div className="s-chip total"><small>Total</small><b>{inr(data?.summary?.total)}</b></div>
        <span className="note">Totals exclude cancelled bills</span>
        <span className="spacer" />
        <button className="btn btn-gold btn-sm" disabled={!sel.size} onClick={() => nav(`/portal/bills/print?ids=${[...sel].join(',')}`)}>
          <Icon name="print" size={16} /> Print selected ({sel.size})</button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error.message}</div>}
      <div className="table-card">
        <div className="table-wrap bills-table">
          <table className="tbl">
            <thead><tr>
              <th style={{ width: 44 }}><input type="checkbox" checked={allSel} onChange={toggleAll} aria-label="Select all bills on this page" /></th>
              <th>Bill no. / date</th><th>Customer</th><th className="num">Taxable</th><th className="num">Tax</th><th className="num">Total</th>
              <th>Status</th><th className="num">Actions</th>
            </tr></thead>
            <tbody>
              {loading && !items.length ? <tr><td colSpan={8}><div className="spinner" /></td></tr>
                : !items.length ? <tr><td colSpan={8}><Empty icon="search" title={anyFilter ? 'No bills match these filters' : 'No bills yet'}
                    action={anyFilter ? <button className="btn btn-ghost btn-sm" onClick={() => setSp({})}>Clear filters</button> : <Link className="btn btn-primary btn-sm" to="/portal/bills/new"><Icon name="plus" size={16} /> New bill</Link>}>
                    {anyFilter ? 'Try another date range or remove a filter.' : 'Create your first bill to see it here.'}</Empty></td></tr>
                : items.map((b, i) => (
                  <tr key={b.id} className={`row-link ${b.status === 'cancelled' ? 'cancelled' : ''} ${sel.has(b.id) ? 'selected' : ''}`} title={isLocked(b) ? 'Open bill' : 'Open bill form'}
                    onClick={e => { if (e.target.closest('a,button,input,label')) return; open(b); }}>
                    <td><input type="checkbox" checked={sel.has(b.id)} onChange={() => toggle(b.id)} aria-label={`Select ${b.bill_no}`} /></td>
                    <td className="nowrap"><Link to={openPath(b)} className="strike">{b.bill_no}</Link>{b.source === 'app' && <> <span className="tag-mini" title="Created in the mobile app">App</span></>}
                      <div className="cell-sub">{date(b.bill_date)}</div></td>
                    <td><div className="party-cell"><Avatar name={b.party_name} tone={(b.id % 3) + 1} /><div>
                      <span className="one-line cell-main strike" title={biLabel(b.party_name_gu, b.party_name)}>{biLabel(b.party_name_gu, b.party_name)}</span>
                      {(b.party_gstin || b.vehicle_no) && <div className="cell-sub">{[b.party_gstin, b.vehicle_no].filter(Boolean).join(' · ')}</div>}</div></div></td>
                    <td className="num">{money(b.taxable_value)}</td>
                    <td className="num">{money(b.cgst + b.sgst + b.igst)}</td>
                    <td className="num"><b className="strike">{money(b.total)}</b></td>
                    <td><div className="badge-stack"><StatusBadge s={b.status} /><PayBadge s={b.payment_status} />{b.eway_status !== 'none' && b.eway_status && <EwbBadge s={b.eway_status} no={b.eway_bill_no} />}</div></td>
                    <td className="nowrap"><div className="row-actions">
                      {isLocked(b)
                        ? <span className="locked" title={b.status === 'cancelled' ? 'Cancelled bills cannot be edited' : 'E-way bill generated – editing is locked'}><Icon name="lock" size={14} />Locked</span>
                        : <Link className="btn btn-ghost btn-sm" to={`/portal/bills/${b.id}/edit`}><Icon name="edit" size={15} /> Edit</Link>}
                      <Link className="btn btn-ghost btn-sm" to={`/portal/bills/${b.id}`}><Icon name="print" size={15} /> View / Print</Link>
                    </div></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className="bill-cards">
          {loading && !items.length ? <div className="spinner" />
            : !items.length ? <Empty icon="search" title={anyFilter ? 'No bills match' : 'No bills yet'} compact
                action={anyFilter ? <button className="btn btn-ghost btn-sm" onClick={() => setSp({})}>Clear filters</button> : null}>{anyFilter ? 'Try another date range.' : 'Create your first bill.'}</Empty>
            : items.map((b, i) => (
              <div key={b.id} className={`bill-card ${b.status === 'cancelled' ? 'cancelled' : ''}`} onClick={e => { if (e.target.closest('a,button,input,label')) return; open(b); }}>
                <input type="checkbox" checked={sel.has(b.id)} onChange={() => toggle(b.id)} aria-label={`Select ${b.bill_no}`} style={{ marginTop: 3 }} />
                <div style={{ minWidth: 0 }}>
                  <div className="nm">{biLabel(b.party_name_gu, b.party_name)}</div>
                  <div className="meta">{b.bill_no} · {date(b.bill_date)}{b.source === 'app' ? ' · App' : ''}</div>
                </div>
                <div className="amt">{inr(b.total)}</div>
                <div className="badges"><StatusBadge s={b.status} /><PayBadge s={b.payment_status} />{b.eway_status && b.eway_status !== 'none' && <EwbBadge s={b.eway_status} no={b.eway_bill_no} />}</div>
                <div className="acts">
                  {isLocked(b) ? <span className="locked"><Icon name="lock" size={14} />Locked</span>
                    : <Link className="btn btn-ghost btn-sm" to={`/portal/bills/${b.id}/edit`}><Icon name="edit" size={15} /> Edit</Link>}
                  <Link className="btn btn-ghost btn-sm" to={`/portal/bills/${b.id}`}>View / Print</Link>
                </div>
              </div>
            ))}
        </div>

        <div className="pager">
          <span>{int(data?.count)} bills · page {page} of {Math.max(pages, 1)}</span>
          <div className="btns">
            <Select className="input" value={filters.limit || '25'} onChange={e => apply({ ...filters, limit: e.target.value })} aria-label="Rows per page">
              {[25, 50, 100, 200].map(n => <option key={n} value={n}>{n} per page</option>)}</Select>
            <button className="btn btn-ghost btn-sm btn-icon" disabled={page <= 1} onClick={() => apply({ ...filters, page: String(page - 1) }, true)} aria-label="Previous page"><Icon name="left" size={16} /></button>
            <button className="btn btn-ghost btn-sm btn-icon" disabled={page >= pages} onClick={() => apply({ ...filters, page: String(page + 1) }, true)} aria-label="Next page"><Icon name="right" size={16} /></button>
          </div>
        </div>
      </div>

      {drawer && <FilterDrawer filters={filters} parties={parties.data} partyText={partyText} onClose={() => setDrawer(false)}
        onApply={(d, pt) => { setPartyText(pt); apply({ ...d, q: filters.q }); setDrawer(false); }} />}
    </>
  );
}
