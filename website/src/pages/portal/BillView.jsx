import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, downloadJson } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { date, ewb, inr, money, signed } from '../../lib/format.js';
import { biLabel } from '../../lib/text.js';
import BillDocument from '../../components/BillDocument.jsx';
import Modal from '../../components/Modal.jsx';
import Icon from '../../components/Icon.jsx';
import { useToast } from '../../components/Toast.jsx';
import { useAuth } from '../../components/AuthContext.jsx';
import { StatusBadge, PayBadge, EwbBadge } from './badges.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { BackButton, FitPage, Loading } from './ui.jsx';

const PAY = [['unpaid', 'Unpaid'], ['partial', 'Partly paid'], ['paid', 'Paid']];

export default function BillView() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const { data: bill, error, loading, setData, reload } = useApi(`/api/bills/${id}`);
  const settings = useApi('/api/settings');
  // E-way bill check + details, loaded with the bill: the Create button only appears for an eligible invoice.
  const ewbOpen = bill && bill.status === 'final' && bill.eway_status !== 'generated';
  const check = useApi(ewbOpen ? `/api/bills/${id}/eway-check` : null, { query: { v: bill?.updated_at || '' } });
  const [busy, setBusy] = useState('');
  const [ewbErrors, setEwbErrors] = useState(null);   // { errors, warnings } when not eligible
  const [ewbConfirm, setEwbConfirm] = useState(null); // { warnings, mode } before creating
  const [ewbTest, setEwbTest] = useState(null);       // sandbox result
  const [ewbChecked, setEwbChecked] = useState(false); // user ticked "I have checked these details"
  const [jsonDialog, setJsonDialog] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  usePortalTitle(bill ? `Bill ${bill.bill_no}` : 'Bill');
  useEffect(() => { setEwbChecked(false); }, [bill?.updated_at]);
  useEffect(() => { if (bill) document.title = `${bill.bill_no.replace(/\//g, '-')} · ${bill.party_name}`; }, [bill]);

  if (loading && !bill) return <><div className="ph-back" style={{ marginBottom: 12 }}><BackButton /></div><Loading /></>;
  if (error) return <><div className="ph-back" style={{ marginBottom: 12 }}><BackButton /></div><div className="alert alert-error">{error.message}</div></>;
  if (!bill) return null;
  const locked = bill.status === 'cancelled' || bill.eway_status === 'generated';
  const manual = !!Number(bill.tax_manual);
  const tax = (+bill.cgst || 0) + (+bill.sgst || 0) + (+bill.igst || 0);

  async function run(key, fn) {
    setBusy(key);
    try { await fn(); } catch (e) { toast(e.message, true); } finally { setBusy(''); }
  }
  const setPayment = s => run('pay', async () => { setData(await api(`/api/bills/${id}/payment`, { method: 'PATCH', body: { payment_status: s } })); toast('Payment status updated'); });
  const cancel = () => run('cancel', async () => { setData(await api(`/api/bills/${id}/cancel`, { method: 'POST', body: { ewb_cancelled: bill.eway_status === 'generated' } })); setConfirmCancel(false); toast('Bill cancelled'); });
  const remove = () => run('del', async () => { if (!window.confirm('Delete this draft permanently?')) return; await api(`/api/bills/${id}`, { method: 'DELETE' }); toast('Draft deleted'); nav('/portal/bills', { replace: true }); });

  // Step 1: check everything the e-way bill needs. Not eligible → list what to fix; warnings or a live
  // connection → confirm first; otherwise create straight away.
  const createEwb = () => run('ewb', async () => {
    setEwbErrors(null); setEwbTest(null);
    const c = await api(`/api/bills/${id}/eway-check`);
    check.setData(c);
    if (!c.eligible) return;
    if (c.warnings.length || c.mode !== 'off') { setEwbConfirm(c); return; }
    await generateEwb();
  });
  async function generateEwb() {
    try {
      const r = await api(`/api/bills/${id}/eway-bill`, { method: 'POST' });
      setEwbConfirm(null);
      if (r.mode === 'sandbox') setEwbTest(r);
      else if (r.mode === 'api') { setData(r.bill); toast(`E-way bill ${ewb(r.eway_bill_no)} generated`); }
      else { downloadJson(r.json, r.filename); setJsonDialog({ filename: r.filename, portal: r.portal }); reload(); }
    } catch (e) {
      setEwbConfirm(null);
      if (e.status === 422 && e.data) setEwbErrors({ errors: e.data.issues || (e.data.errors || []).map(m => ({ section: '', message: m })), warnings: e.data.warnings || [] });
      else throw e;
    }
  }
  const confirmEwb = () => run('ewb', generateEwb);
  const redownload = () => run('json', async () => { downloadJson(await api(`/api/bills/${id}/eway-json`), `EWB-${bill.bill_no.replace(/\//g, '-')}.json`); });

  const ewbState = bill.status === 'cancelled' ? 'cancelled' : bill.eway_status === 'generated' ? 'done' : (bill.total >= 50000 && bill.status === 'final') ? 'warn' : '';

  return (
    <>
      <div className="bv-head no-print">
        <div className="ph-back"><BackButton fallback="/portal/bills" /></div>
        <div className="bv-title">
          <h1>{bill.bill_no}</h1>
          <div className="bv-meta">
            <StatusBadge s={bill.status} /><PayBadge s={bill.payment_status} />{bill.eway_status && bill.eway_status !== 'none' && <EwbBadge s={bill.eway_status} no={bill.eway_bill_no} />}
            {manual && <span className="badge pb pb-sand" title="CGST/SGST/IGST amounts were entered by hand">Manual tax</span>}
          </div>
          <p className="bv-sub">{date(bill.bill_date)} · <span lang="gu">{biLabel(bill.party_name_gu, bill.party_name)}</span> · {bill.source === 'app' ? 'from mobile app' : 'from website'}</p>
        </div>
        <div className="bv-actions" role="toolbar" aria-label="Bill actions">
          <button className="btn btn-ghost btn-sm" onClick={() => window.print()}><Icon name="print" size={16} /> Print</button>
          <button className="btn btn-ghost btn-sm" onClick={() => window.print()} title="Choose ‘Save as PDF’ in the print dialogue"><Icon name="download" size={16} /> Download PDF</button>
          {!locked && <Link className="btn btn-primary btn-sm" to={`/portal/bills/${id}/edit`}><Icon name="edit" size={16} /> Edit</Link>}
          {bill.status !== 'cancelled' && <button className="btn btn-danger btn-sm" onClick={() => setConfirmCancel(true)}><Icon name="close" size={15} /> Cancel bill</button>}
          {isAdmin && bill.status === 'draft' && <button className="btn btn-danger btn-sm" onClick={remove} disabled={busy === 'del'}><Icon name="trash" size={16} /> Delete draft</button>}
        </div>
      </div>

      {ewbErrors && (
        <div className="alert alert-error no-print ewb-check" role="alert" style={{ marginBottom: 18 }}>
          <b>Not eligible for an e-way bill yet. {ewbErrors.errors.length} thing{ewbErrors.errors.length === 1 ? '' : 's'} to fix:</b>
          <EwbIssues list={ewbErrors.errors} id={id} locked={locked} isAdmin={isAdmin} />
          {ewbErrors.warnings?.length > 0 && <><b style={{ display: 'block', marginTop: 10 }}>Also note:</b><EwbIssues list={ewbErrors.warnings} id={id} locked={locked} isAdmin={isAdmin} /></>}
          <div style={{ marginTop: 10 }}><button className="btn btn-ghost btn-sm" onClick={() => setEwbErrors(null)}>Close</button></div>
        </div>
      )}
      {ewbConfirm && (
        <Modal title={ewbConfirm.mode === 'production' ? 'Create a LIVE e-way bill?' : ewbConfirm.mode === 'sandbox' ? 'Create a TEST e-way bill?' : 'Create the e-way bill JSON?'}
          onClose={() => setEwbConfirm(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setEwbConfirm(null)}>Back</button>
            <button className="btn btn-primary" onClick={confirmEwb} disabled={busy === 'ewb'}>{busy === 'ewb' ? 'Working…' : 'Continue'}</button></>}>
          <div className="ewb-check">
            <p style={{ marginTop: 0 }}>All required details are present.{' '}
              {ewbConfirm.mode === 'production' ? 'This creates a real e-way bill on the government system and saves its number on this bill.'
                : ewbConfirm.mode === 'sandbox' ? 'This uses the provider’s test system. The test number is not saved on the bill.'
                : 'You will get a JSON file to upload on ewaybillgst.gov.in.'}</p>
            {ewbConfirm.warnings.length > 0 && <><b>Please check:</b><EwbIssues list={ewbConfirm.warnings} id={id} locked={locked} isAdmin={isAdmin} /></>}
          </div>
        </Modal>
      )}
      {ewbTest && (
        <Modal title="Test e-way bill created (sandbox)" onClose={() => setEwbTest(null)}
          footer={<button className="btn btn-primary" onClick={() => setEwbTest(null)}>OK</button>}>
          <p style={{ marginTop: 0 }}>Test EWB number: <b className="ewb-no">{ewb(ewbTest.eway_bill_no)}</b></p>
          <p className="muted">{ewbTest.note}</p>
        </Modal>
      )}

      <div className="bv-layout">
        <div className="bill-stage print-area">
          {settings.data ? <FitPage><BillDocument bill={bill} settings={settings.data} /></FitPage> : <Loading />}
        </div>

        <aside className="bv-side no-print" aria-label="Bill details">
          <section className={`card ewb-card ${ewbState}`}>
            <div className="ewb-top">
              <span className="ic"><Icon name={ewbState === 'done' ? 'check' : 'truck'} size={22} /></span>
              <div>
                <h2>{bill.eway_status === 'generated' ? 'E-way bill generated' : 'E-way bill'}</h2>
                {bill.eway_status === 'generated'
                  ? <p><b className="ewb-no">{ewb(bill.eway_bill_no)}</b>{bill.eway_bill_date ? <><br />Generated {bill.eway_bill_date}</> : null}{bill.eway_valid_upto ? <><br />Valid until {bill.eway_valid_upto}</> : null}</p>
                  : <p>{bill.status === 'cancelled' ? 'This bill is cancelled.'
                    : bill.eway_status === 'json_exported' ? 'JSON exported. Upload it on the portal, then save the 12-digit EWB number here.'
                    : bill.status === 'draft' ? 'Save this bill as final before creating an e-way bill.'
                    : bill.total >= 50000 ? 'This bill is ₹50,000 or more, so an e-way bill is required for transport.' : 'Create an e-way bill for this dispatch.'}</p>}
              </div>
            </div>
            {ewbOpen && check.loading && !check.data && <p className="ewb-checking">Checking e-way bill details…</p>}
            {ewbOpen && check.data && !check.data.eligible && (
              check.data.below_threshold && check.data.errors.length === 1
                ? <div className="ewb-na"><Icon name="alert" size={16} /> Bill amount is below {inr(check.data.min_amount)}: no e-way bill needed.</div>
                : <div className="ewb-na bad">
                    <b>Not eligible for an e-way bill. {check.data.errors.length} thing{check.data.errors.length === 1 ? '' : 's'} to fix:</b>
                    <EwbIssues list={check.data.errors} id={id} locked={locked} isAdmin={isAdmin} />
                  </div>
            )}
            {ewbOpen && check.data?.eligible && check.data.preview && <>
              <EwbDetails p={check.data.preview} warnings={check.data.warnings} mode={check.data.mode} />
              <label className="ewb-tick">
                <input type="checkbox" checked={ewbChecked} onChange={e => setEwbChecked(e.target.checked)} />
                <span>I have checked these details{check.data.mode === 'production' ? ' (a real e-way bill will be created)' : ''}</span>
              </label>
            </>}
            {bill.status !== 'cancelled' && bill.eway_status !== 'generated' && (
              <div className="acts">
                {(!ewbOpen || check.data?.eligible || (check.error && !check.data)) && (
                  <button className="btn btn-primary btn-sm" onClick={createEwb} disabled={!!busy || bill.status !== 'final' || (!!check.data?.preview && !ewbChecked)} title={check.data?.preview && !ewbChecked ? 'Tick “I have checked these details” first' : undefined}><Icon name="truck" size={16} /> {busy === 'ewb' ? 'Working…' : 'Create e-way bill'}</button>
                )}
                {bill.eway_status === 'json_exported' && <>
                  <button className="btn btn-ghost btn-sm" onClick={() => setJsonDialog({ portal: 'https://ewaybillgst.gov.in' })}>Enter EWB number</button>
                  <button className="btn btn-ghost btn-sm" onClick={redownload} disabled={!!busy}><Icon name="download" size={15} /> JSON again</button>
                </>}
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="side-h">Payment</h2>
            <div className="pay-seg" role="group" aria-label="Payment status">
              {PAY.map(([s, l]) => (
                <button key={s} className={s} aria-pressed={bill.payment_status === s} disabled={busy === 'pay' || bill.payment_status === s || bill.status === 'cancelled'}
                  onClick={() => setPayment(s)}>{bill.payment_status === s && <Icon name="check" size={14} stroke={2.4} />}{l}</button>
              ))}
            </div>
          </section>

          <section className="card bv-summary">
            <h2 className="side-h">Summary</h2>
            <dl>
              <div><dt>Customer</dt><dd lang="gu">{biLabel(bill.party_name_gu, bill.party_name)}</dd></div>
              {bill.party_gstin && <div><dt>GSTIN</dt><dd>{bill.party_gstin}</dd></div>}
              <div><dt>Bill date</dt><dd>{date(bill.bill_date)}</dd></div>
              {bill.vehicle_no && <div><dt>Vehicle</dt><dd>{bill.vehicle_no}</dd></div>}
              <div className="sep"><dt>{tax > 0 ? 'Taxable value' : 'Net value'}</dt><dd className="num">{money(bill.taxable_value)}</dd></div>
              {+bill.cgst > 0 && <div><dt>CGST</dt><dd className="num">{money(bill.cgst)}</dd></div>}
              {+bill.sgst > 0 && <div><dt>SGST</dt><dd className="num">{money(bill.sgst)}</dd></div>}
              {+bill.igst > 0 && <div><dt>IGST</dt><dd className="num">{money(bill.igst)}</dd></div>}
              <div><dt>Round off</dt><dd className="num">{signed(+bill.round_off || 0)}</dd></div>
            </dl>
            <div className="bv-total"><span>Grand total</span><b>{inr(bill.total)}</b></div>
          </section>
        </aside>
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
        <li><span>Open <a href={info.portal || 'https://ewaybillgst.gov.in'} target="_blank" rel="noopener noreferrer">ewaybillgst.gov.in</a> and log in.</span></li>
        <li><span>Go to <b>e-Waybill → Generate Bulk</b>.</span></li>
        <li><span>Choose the downloaded JSON file, upload it and generate.</span></li>
        <li><span>Copy the 12-digit EWB number shown and save it below.</span></li>
      </ol>
      <form onSubmit={save} className="form-grid-2" style={{ marginTop: 16 }}>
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

const FIX = { settings: ['Company settings', '/portal/settings', true], bill: ['Edit bill', 'edit', false], customer: ['Edit bill (customer details)', 'edit', false], product: ['Products', '/portal/products', false] };
/** E-way bill check results grouped by section, each with a link to where it is fixed. */
function EwbIssues({ list, id, locked, isAdmin }) {
  const groups = list.reduce((g, i) => ((g[i.section || 'Other'] ||= []).push(i), g), {});
  return Object.entries(groups).map(([section, items]) => (
    <div key={section}>
      <h4>{section}</h4>
      <ul>{items.map((i, k) => {
        const f = FIX[i.fix];
        const to = f && (f[1] === 'edit' ? (locked ? null : `/portal/bills/${id}/edit`) : f[1]);
        return <li key={k}>{i.message}{to && (!f[2] || isAdmin) && <Link className="fix" to={to}>{f[0]} →</Link>}</li>;
      })}</ul>
    </div>
  ));
}

/** E-way bill details as they will be filed (like the e-waybill tab in Odoo), shown above the Create button. */
function EwbDetails({ p, warnings, mode }) {
  const Row = ({ k, v }) => (v === '' || v == null ? null : <><dt>{k}</dt><dd>{v}</dd></>);
  const t = p.transport, v = p.values;
  return (
    <div className="ewb-details">
      <div className="ewb-ok"><Icon name="check" size={15} /> Eligible. Please check the details{mode === 'production' ? ' (LIVE)' : mode === 'sandbox' ? ' (TEST)' : ''}:</div>
      <h4>Document</h4>
      <dl>
        <Row k="Type" v={`${p.document.supply_type} · ${p.document.sub_type} · ${p.document.document_type}`} />
        <Row k="No. / date" v={`${p.document.document_no} · ${p.document.document_date}`} />
        <Row k="Transaction" v={p.document.transaction_type} />
      </dl>
      <h4>From</h4>
      <dl>
        <Row k="GSTIN" v={p.from.gstin} />
        <Row k="Place" v={[p.from.place, p.from.pincode].filter(Boolean).join(' – ')} />
        <Row k="State" v={p.from.state} />
      </dl>
      <h4>To</h4>
      <dl>
        <Row k="Name" v={p.to.name} />
        <Row k="GSTIN" v={p.to.gstin === 'URP' ? 'URP (unregistered)' : p.to.gstin} />
        <Row k="Place" v={[p.to.place, p.to.pincode].filter(Boolean).join(' – ')} />
        <Row k="State" v={p.to.state} />
        <Row k="Ship to" v={p.to.ship_to && `${p.to.ship_to}${p.to.ship_state ? ` · ${p.to.ship_state}` : ''}`} />
      </dl>
      <h4>Transport</h4>
      <dl>
        <Row k="Mode" v={t.mode} />
        <Row k="Distance" v={t.distance_km ? `${t.distance_km} km` : 'Auto (from PIN codes)'} />
        <Row k="Transporter" v={[t.transporter_name, t.transporter_id].filter(Boolean).join(' · ')} />
        <Row k="Vehicle no." v={t.vehicle_no} />
        <Row k="Vehicle type" v={t.vehicle_type} />
        <Row k="Doc no. / date" v={t.doc_no && `${t.doc_no}${t.doc_date ? ` · ${t.doc_date}` : ''}`} />
        <Row k="Part B" v={t.part_b ? 'Included' : 'Not yet (Part A only)'} />
      </dl>
      <h4>Items ({p.items.length})</h4>
      <dl>
        {p.items.map((i, n) => <Row key={n} k={`HSN ${i.hsn}`} v={`${i.name} · ${i.qty} ${i.unit} · ${inr(i.taxable)} @ ${i.rate}%`} />)}
      </dl>
      <h4>Values</h4>
      <dl>
        <Row k="Taxable" v={inr(v.taxable)} />
        {v.igst > 0 ? <Row k="IGST" v={inr(v.igst)} /> : <><Row k="CGST" v={inr(v.cgst)} /><Row k="SGST" v={inr(v.sgst)} /></>}
        {v.other ? <Row k="Other" v={inr(v.other)} /> : null}
        <dt><b>Invoice total</b></dt><dd><b>{inr(v.total)}</b></dd>
      </dl>
      {warnings?.length > 0 && <div className="ewb-warn"><b>Please check:</b><ul>{warnings.map((w, n) => <li key={n}>{w.message}</li>)}</ul></div>}
    </div>
  );
}
