// Bulk print: /portal/bills/print?ids=1,2,3 — one A4 page per bill.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import BillDocument from '../../components/BillDocument.jsx';
import Icon from '../../components/Icon.jsx';
import '../../styles/portal.css';

export default function BillsPrint() {
  const [sp] = useSearchParams();
  const ids = (sp.get('ids') || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 100);
  const [state, setState] = useState({ bills: null, settings: null, err: '' });
  useEffect(() => {
    document.title = `Print ${ids.length} bills · SCW Portal`;
    Promise.all([api('/api/settings'), ...ids.map(id => api(`/api/bills/${id}`))])
      .then(([settings, ...bills]) => setState({ settings, bills }))
      .catch(e => setState({ err: e.message }));
  }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!state.bills?.length) return;
    const t = setTimeout(() => (document.fonts?.ready || Promise.resolve()).then(() => window.print()), 400);
    return () => clearTimeout(t);
  }, [state.bills]);
  return (
    <div style={{ background: '#E9E4D8', minHeight: '100vh', padding: 20 }}>
      <div className="no-print" style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
        <Link to="/portal/bills" className="btn btn-ghost btn-sm">Back to bills</Link>
        <button className="btn btn-primary btn-sm" onClick={() => window.print()} disabled={!state.bills}><Icon name="print" size={16} /> Print {ids.length} bill{ids.length === 1 ? '' : 's'}</button>
      </div>
      {state.err && <div className="alert alert-error">{state.err}</div>}
      {!state.bills && !state.err && <div className="spinner" />}
      <div className="print-area" style={{ display: 'grid', gap: 20, justifyContent: 'center' }}>
        {state.bills?.map(b => <BillDocument key={b.id} bill={b} settings={state.settings} />)}
      </div>
    </div>
  );
}
