import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, downloadJson } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { date, ewb, inr } from '../../lib/format.js';
import { biLabel } from '../../lib/text.js';
import BillDocument from '../../components/BillDocument.jsx';
import Modal from '../../components/Modal.jsx';
import Icon from '../../components/Icon.jsx';
import { useToast } from '../../components/Toast.jsx';
import { useAuth } from '../../components/AuthContext.jsx';
import { StatusBadge, PayBadge, EwbBadge } from './badges.jsx';
import { usePortalTitle } from './PortalLayout.jsx';

export default function BillView() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const { data: bill, error, loading, setData, reload } = useApi(`/api/bills/${id}`);
  const settings = useApi('/api/settings');
  const [busy, setBusy] = useState('');
  const [ewbErrors, setEwbErrors] = useState(null);
  const [jsonDialog, setJsonDialog] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  usePortalTitle(bill ? `Bill ${bill.bill_no}` : 'Bill');
  useEffect(() => { if (bill) document.title = `${bill.bill_no.replace(/\//g, '-')} · ${bill.party_name}`; }, [bill]);

  if (loading && !bill) return <div className="spinner" role="status" aria-label="Loading" />;
  if (error) return <div className="alert alert-error">{error.message}</div>;
  if (!bill) return null;
  const locked = bill.status === 'cancelled' || bill.eway_status === 'generated';

  async function run(key, fn) {
    setBusy(key);
    try { await fn(); } catch (e) { toast(e.message, true); } finally { setBusy(''); }
  }
  const setPayment = s => run('pay', async () => { setData(await api(`/api/bills/${id}/payment`, { method: 'PATCH', body: { payment_status: s } })); toast('Payment status updated'); });
  const cancel = () => run('cancel', async () => { setData(await api(`/api/bills/${id}/cancel`, { method: 'POST', body: { ewb_cancelled: bill.eway_status === 'generated' } })); setConfirmCancel(false); toast('Bill cancelled'); });
  const remove = () => run('del', async () => { if (!window.confirm('Delete this draft permanently?')) return; await api(`/api/bills/${id}`, { method: 'DELETE' }); toast('Draft deleted'); nav('/portal/bills'); });

  const createEwb = () => run('ewb', async () => {
    setEwbErrors(null);
    try {
      const r = await api(`/api/bills/${id}/eway-bill`, { method: 'POST' });
      if (r.mode === 'api') { setData(r.bill); toast(`E-way bill ${ewb(r.eway_bill_no)} generated`); }
      else { downloadJson(r.json, r.filename); setJsonDialog({ filename: r.filename, portal: r.portal }); reload(); }
    } catch (e) {
      if (e.status === 422 && e.data?.errors) setEwbErrors(e.data.errors); else throw e;
    }
  });
  const redownload = () => run('json', async () => { downloadJson(await api(`/api/bills/${id}/eway-json`), `EWB-${bill.bill_no.replace(/\//g, '-')}.json`); });

  return (
    <>
      <div className="page-title no-print">
        <div>
          <h1>{bill.bill_no}</h1>
          <div className="bill-actions" style={{ marginTop: 6 }}>
            <StatusBadge s={bill.status} /><PayBadge s={bill.payment_status} /><EwbBadge s={bill.eway_status} no={bill.eway_bill_no} />
            <span className="muted" style={{ fontSize: '.88rem' }}>{date(bill.bill_date)} · {biLabel(bill.party_name_gu, bill.party_name)} · <b>{inr(bill.total)}</b> · {bill.source === 'app' ? 'from mobile app' : 'from website'}</span>
          </div>
        </div>
        <div className="actions">
          <Link className="btn btn-ghost btn-sm" to="/portal/bills">All bills</Link>
          <button className="btn btn-ghost btn-sm" onClick={() => window.print()}><Icon name="print" size={16} /> Print</button>
          <button className="btn btn-ghost btn-sm" onClick={() => window.print()} title="Choose ‘Save as PDF’ in the print dialogue"><Icon name="download" size={16} /> Download PDF</button>
          {!locked && <Link className="btn btn-ghost btn-sm" to={`/portal/bills/${id}/edit`}><Icon name="edit" size={16} /> Edit</Link>}
          {bill.status !== 'cancelled' && <button className="btn btn-danger btn-sm" onClick={() => setConfirmCancel(true)}>Cancel bill</button>}
          {isAdmin && bill.status === 'draft' && <button className="btn btn-danger btn-sm" onClick={remove} disabled={busy === 'del'}><Icon name="trash" size={16} /> Delete draft</button>}
        </div>
      </div>

      {bill.status !== 'cancelled' && (
        bill.eway_status === 'generated' ? (
          <div className="ewb-cta done no-print">
            <div><h2>E-way bill {ewb(bill.eway_bill_no)}</h2>
              <p>Status: generated{bill.eway_bill_date ? ` on ${bill.eway_bill_date}` : ''}{bill.eway_valid_upto ? ` · valid until ${bill.eway_valid_upto}` : ''}</p></div>
            <Icon name="check" size={32} />
          </div>
        ) : (
          <div className="ewb-cta no-print">
            <div>
              <h2>E-way bill</h2>
              <p>{bill.eway_status === 'json_exported' ? 'JSON exported. Upload it on the portal, then save the 12-digit EWB number here.'
                : bill.status === 'draft' ? 'Save this bill as final before creating an e-way bill.'
                : bill.total >= 50000 ? 'This bill is ₹50,000 or more – an e-way bill is required for transport.' : 'Create an e-way bill for this dispatch.'}</p>
            </div>
            <div className="bill-actions">
              {bill.eway_status === 'json_exported' && <>
                <button className="btn btn-light btn-sm" onClick={redownload} disabled={!!busy}>Download JSON again</button>
                <button className="btn btn-light btn-sm" onClick={() => setJsonDialog({ portal: 'https://ewaybillgst.gov.in' })}>Enter EWB number</button>
              </>}
              <button className="btn btn-gold" onClick={createEwb} disabled={!!busy || bill.status !== 'final'}><Icon name="truck" size={18} /> {busy === 'ewb' ? 'Working…' : 'Create E-Way Bill'}</button>
            </div>
          </div>
        )
      )}
      {ewbErrors && (
        <div className="alert alert-error no-print" role="alert" style={{ marginBottom: 18 }}>
          <b>The e-way bill cannot be created yet. Please fix:</b>
          <ul>{ewbErrors.map(e => <li key={e}>{e}</li>)}</ul>
          <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!locked && <Link className="btn btn-ghost btn-sm" to={`/portal/bills/${id}/edit`}>Edit bill</Link>}
            {isAdmin && <Link className="btn btn-ghost btn-sm" to="/portal/settings">Company settings</Link>}
          </div>
        </div>
      )}

      <div className="card no-print" style={{ marginBottom: 18, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <b>Payment:</b>
        {['unpaid', 'partial', 'paid'].map(s => (
          <button key={s} className={`btn btn-sm ${bill.payment_status === s ? 'btn-primary' : 'btn-ghost'}`} disabled={busy === 'pay' || bill.payment_status === s}
            onClick={() => setPayment(s)} aria-pressed={bill.payment_status === s}>Mark {s === 'partial' ? 'partly paid' : s}</button>
        ))}
      </div>

      <div className="bill-stage print-area">
        {settings.data ? <BillDocument bill={bill} settings={settings.data} /> : <div className="spinner" />}
      </div>

      {confirmCancel && (
        <Modal title="Cancel this bill?" onClose={() => setConfirmCancel(false)}
          footer={<><button className="btn btn-ghost" onClick={() => setConfirmCancel(false)}>Keep bill</button><button className="btn btn-danger" onClick={cancel} disabled={busy === 'cancel'}>Cancel bill</button></>}>
          <p>Cancelled bills stay in the records (marked “Cancelled”) but are excluded from totals. This cannot be undone.</p>
          {bill.eway_status === 'generated' && <div className="alert alert-warn">This bill has e-way bill {ewb(bill.eway_bill_no)}. Remember to cancel it on ewaybillgst.gov.in as well (within 24 hours of generation).</div>}
        </Modal>
      )}
      {jsonDialog && <EwbDialog id={id} info={jsonDialog} onClose={() => setJsonDialog(null)} onSaved={b => { setData(b); setJsonDialog(null); toast('E-way bill number saved'); }} />}
    </>
  );
}

function EwbDialog({ id, info, onClose, onSaved }) {
  const [no, setNo] = useState('');
  const [dt, setDt] = useState('');
  const [upto, setUpto] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e?.preventDefault();
    const digits = no.replace(/\D/g, '');
    if (!/^\d{12}$/.test(digits)) return setErr('The e-way bill number must be exactly 12 digits.');
    setBusy(true); setErr('');
    try { onSaved(await api(`/api/bills/${id}/eway-bill`, { method: 'PUT', body: { eway_bill_no: digits, eway_bill_date: dt || undefined, eway_valid_upto: upto || undefined } })); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Upload the e-way bill JSON" onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Later</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save EWB number'}</button></>}>
      {info.filename && <div className="alert alert-ok" style={{ marginBottom: 12 }}>Downloaded <b>{info.filename}</b>.</div>}
      <ol className="steps">
        <li>Open <a href={info.portal || 'https://ewaybillgst.gov.in'} target="_blank" rel="noopener noreferrer">ewaybillgst.gov.in</a> and log in.</li>
        <li>Go to <b>e-Waybill → Generate Bulk</b>.</li>
        <li>Choose the downloaded JSON file, upload it and generate.</li>
        <li>Copy the 12-digit EWB number shown and save it below.</li>
      </ol>
      <form onSubmit={save} className="form-grid-2" style={{ marginTop: 14 }}>
        <label className="field span-all"><span>E-way bill number (12 digits)</span>
          <input value={no} onChange={e => setNo(e.target.value)} inputMode="numeric" placeholder="1234 5678 9012" maxLength={14} autoFocus /></label>
        <label className="field"><span>EWB date (optional)</span><input type="date" value={dt} onChange={e => setDt(e.target.value)} /></label>
        <label className="field"><span>Valid until (optional)</span><input type="date" value={upto} onChange={e => setUpto(e.target.value)} /></label>
        {err && <div className="alert alert-error span-all" role="alert">{err}</div>}
        <button hidden />
      </form>
    </Modal>
  );
}
