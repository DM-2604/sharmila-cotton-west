// Bulk print: /portal/bills/print?ids=1,2,3 — one A4 page per bill.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import BillDocument from '../../components/BillDocument.jsx';
import Icon from '../../components/Icon.jsx';
import { BackButton, FitPage, Loading } from './ui.jsx';
import '../../styles/portal.css';

export default function BillsPrint() {
  const [sp] = useSearchParams();
  const ids = (sp.get('ids') || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 100);
  const [state, setState] = useState({ bills: null, settings: null, err: '' });
  useEffect(() => {
    document.title = `Print ${ids.length} bills · Sharmila Cotton West`;
    Promise.all([api('/api/settings'), ...ids.map(id => api(`/api/bills/${id}`))])
      .then(([settings, ...bills]) => setState({ settings, bills }))
      .catch(e => setState({ err: e.message }));
  }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!state.bills?.length || sp.get('auto') === '0') return;
    const t = setTimeout(() => (document.fonts?.ready || Promise.resolve()).then(() => window.print()), 400);
    return () => clearTimeout(t);
  }, [state.bills]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="print-shell">
      <div className="print-bar no-print">
        <BackButton fallback="/portal/bills" label="Back to bills" />
        <b>{ids.length} bill{ids.length === 1 ? '' : 's'} · one A4 page each</b>
        <button className="btn btn-primary btn-sm" onClick={() => window.print()} disabled={!state.bills}><Icon name="print" size={16} /> Print</button>
      </div>
      {state.err && <div className="alert alert-error" style={{ maxWidth: 794, margin: '0 auto 16px' }}>{state.err}</div>}
      {!state.bills && !state.err && <Loading inline />}
      <div className="print-area print-stack">
        {state.bills?.map(b => <FitPage key={b.id}><BillDocument bill={b} settings={state.settings} /></FitPage>)}
      </div>
    </div>
  );
}
