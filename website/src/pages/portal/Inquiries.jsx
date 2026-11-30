import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { date } from '../../lib/format.js';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';

export default function Inquiries() {
  usePortalTitle('Enquiries');
  const toast = useToast();
  const [show, setShow] = useState('0');
  const { data, loading, error, setData } = useApi('/api/inquiries', { query: { handled: show === 'all' ? undefined : show } });
  const list = data || [];
  async function mark(i, handled) {
    try { await api(`/api/inquiries/${i.id}`, { method: 'PUT', body: { handled } }); setData(l => (show === 'all' ? l.map(x => (x.id === i.id ? { ...x, handled } : x)) : l.filter(x => x.id !== i.id))); toast(handled ? 'Marked as handled' : 'Marked as open'); }
    catch (e) { toast(e.message, true); }
  }
  return (
    <>
      <div className="page-title"><h1>Website enquiries</h1></div>
      <div className="chips" role="group" aria-label="Filter" style={{ marginBottom: 16 }}>
        {[['0', 'Open'], ['1', 'Handled'], ['all', 'All']].map(([v, l]) => <button key={v} className="chip" aria-pressed={show === v} onClick={() => setShow(v)}>{l}</button>)}
      </div>
      {error && <div className="alert alert-error">{error.message}</div>}
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Received</th><th>Name</th><th>Contact</th><th style={{ width: '45%' }}>Message</th><th /></tr></thead>
          <tbody>
            {loading && !list.length ? <tr><td colSpan={5}><div className="spinner" /></td></tr>
              : !list.length ? <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 30 }}>No enquiries here.</td></tr>
              : list.map(i => (
                <tr key={i.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{date(i.created_at)}</td>
                  <td>{i.name}</td>
                  <td>{i.phone && <div><a href={`tel:${i.phone}`}>{i.phone}</a></div>}{i.email && <div><a href={`mailto:${i.email}`}>{i.email}</a></div>}</td>
                  <td style={{ whiteSpace: 'pre-line' }}>{i.message}</td>
                  <td>{i.handled ? <button className="btn btn-ghost btn-sm" onClick={() => mark(i, 0)}>Reopen</button> : <button className="btn btn-leaf btn-sm" onClick={() => mark(i, 1)}>Mark handled</button>}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
