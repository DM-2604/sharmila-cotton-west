// E-way bills menu: every final invoice with its e-way bill status, number and validity.
// Tabs: All · Generated · Pending (needed, not made) · JSON exported · Not needed (below the amount).
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi, useDebounced } from '../../lib/useApi.js';
import { date, ewb, inr } from '../../lib/format.js';
import { biLabel } from '../../lib/text.js';
import Icon from '../../components/Icon.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { Empty, Loading, PageHead, SearchInput } from './ui.jsx';

const TABS = [['all', 'All'], ['generated', 'Generated'], ['pending', 'Pending'], ['exported', 'JSON exported'], ['not_needed', 'Not needed']];
const STATE = {
  generated: ['pb-leaf', 'Generated'],
  expired: ['pb-rose', 'Expired'],
  exported: ['pb-sand', 'JSON exported'],
  pending: ['pb-rose', 'Pending'],
  not_needed: ['pb-mist', 'Not needed'],
};
// Portal format "22/12/2026 11:59:00 PM" or ISO → DD-MM-YYYY (+ time if given)
const valid = v => {
  if (!v) return '';
  const m = String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})(.*)$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}${m[4] ? ` ${m[4].trim().replace(/:\d{2}(\s*[AP]M)?$/i, '$1')}` : ''}` : date(String(v).slice(0, 10));
};

export default function EwayBills() {
  usePortalTitle('E-way bills');
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const filter = sp.get('filter') || 'all';
  const page = Number(sp.get('page')) || 1;
  const [q, setQ] = useState(sp.get('q') || '');
  const dq = useDebounced(q, 300);
  const { data, error, loading } = useApi('/api/eway/bills', { query: { filter, page, q: dq } });
  const setParam = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setSp(n, { replace: true }); };
  const s = data?.summary || {};

  return (
    <>
      <PageHead eyebrow="Invoices" title="E-way bills" sub={`Every final invoice and its e-way bill. An e-way bill is needed from ${inr(data?.min_amount ?? 50000)} (Settings).`} />

      <div className="ewl-tabs" role="tablist" aria-label="E-way bill status">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={filter === k} className={`ewl-tab ${filter === k ? 'on' : ''} ${k}`} onClick={() => setParam('filter', k === 'all' ? '' : k)}>
            {label} <b>{s[k] ?? '–'}</b>
          </button>
        ))}
      </div>

      <div style={{ margin: '14px 0' }}>
        <SearchInput value={q} onChange={e => { setQ(e.target.value); setParam('page', ''); }} placeholder="Search bill no, customer, EWB no, vehicle" label="Search e-way bills" />
      </div>

      {error && <div className="alert alert-error">{error.message}</div>}
      {loading && !data ? <Loading /> : data && !data.items.length ? (
        <Empty icon="truck" title={filter === 'pending' ? 'No pending e-way bills' : 'No invoices here'}>
          {filter === 'pending' ? 'Every invoice that needs an e-way bill has one.' : 'Try another tab or search.'}
        </Empty>
      ) : data && (
        <div className="table-card">
          <div className="table-wrap">
            <table className="tbl ewl-table">
              <thead><tr>
                <th>Bill no</th><th>Date</th><th>Customer</th><th className="num">Amount</th><th>E-way bill</th><th>EWB no</th><th>Valid until</th><th>Vehicle</th><th aria-label="Open" />
              </tr></thead>
              <tbody>
                {data.items.map(b => {
                  const [cls, label] = STATE[b.ewb_state] || STATE.not_needed;
                  return (
                    <tr key={b.id} className="clickable" onClick={() => nav(`/portal/bills/${b.id}`)}>
                      <td><Link to={`/portal/bills/${b.id}`} onClick={e => e.stopPropagation()}><b>{b.bill_no}</b></Link>{b.status === 'cancelled' && <span className="badge pb-rose" style={{ marginLeft: 6 }}>Cancelled</span>}</td>
                      <td>{date(b.bill_date)}</td>
                      <td className="ewl-party">{biLabel(b.party_name_gu, b.party_name)}{b.party_gstin ? <small>{b.party_gstin}</small> : null}</td>
                      <td className="num">{inr(b.total)}</td>
                      <td><span className={`badge pb ${cls}`}>{label}</span></td>
                      <td className="ewl-no">{b.eway_bill_no ? ewb(b.eway_bill_no) : '—'}</td>
                      <td>{b.eway_status === 'generated' ? (valid(b.eway_valid_upto) || '—') : '—'}</td>
                      <td>{b.vehicle_no || '—'}</td>
                      <td className="ewl-go">
                        {b.ewb_state === 'pending' || b.ewb_state === 'exported'
                          ? <Link className="btn btn-primary btn-sm" to={`/portal/bills/${b.id}`} onClick={e => e.stopPropagation()}><Icon name="truck" size={15} /> {b.ewb_state === 'pending' ? 'Create' : 'Enter EWB no'}</Link>
                          : <Icon name="right" size={16} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data.pages > 1 && (
            <div className="ewl-pager">
              <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}>Previous</button>
              <span>Page {page} of {data.pages} · {data.count} invoices</span>
              <button type="button" className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => setParam('page', String(page + 1))}>Next</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
