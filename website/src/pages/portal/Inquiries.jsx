import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { date } from '../../lib/format.js';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import Icon from '../../components/Icon.jsx';
import { Avatar, Empty, PageHead } from './ui.jsx';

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
      <PageHead title="Website enquiries" sub="Messages sent from the Contact page." />
      <div className="toolbar">
        <div className="seg" role="group" aria-label="Filter">
          {[['0', 'Open'], ['1', 'Handled'], ['all', 'All']].map(([v, l]) => <button key={v} type="button" aria-pressed={show === v} onClick={() => setShow(v)}>{l}</button>)}
        </div>
      </div>
      {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error.message}</div>}
      {loading && !list.length ? <div className="spinner" />
        : !list.length ? <div className="card"><Empty icon="inbox" title={show === '0' ? 'Inbox zero' : 'No enquiries here'}>{show === '0' ? 'All website enquiries have been handled.' : 'Enquiries from the website appear here.'}</Empty></div>
        : (
          <div className="enq-list">
            {list.map((i, k) => (
              <article key={i.id} className={`enq ${i.handled ? 'handled' : ''}`}>
                <Avatar name={i.name} tone={(k % 3) + 1} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span className="nm">{i.name}</span>
                    <span className="when">{date(i.created_at)}</span>{i.handled ? <span className="badge pb pb-leaf">Handled</span> : <span className="badge pb pb-sand">Open</span>}</div>
                  <div className="contact">
                    {i.phone && <a href={`tel:${i.phone}`}><Icon name="phone" size={15} />{i.phone}</a>}
                    {i.email && <a href={`mailto:${i.email}`}><Icon name="mail" size={15} />{i.email}</a>}
                  </div>
                  <p className="msg">{i.message}</p>
                </div>
                <div className="act">{i.handled
                  ? <button className="btn btn-ghost btn-sm" onClick={() => mark(i, 0)}>Reopen</button>
                  : <button className="btn btn-primary btn-sm" onClick={() => mark(i, 1)}><Icon name="check" size={15} /> Mark handled</button>}</div>
              </article>
            ))}
          </div>
        )}
    </>
  );
}
