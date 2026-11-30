import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { calculateBill } from '../../lib/billCalc.js';
import { money, inr, signed, todayIso } from '../../lib/format.js';
import { STATES, UNITS, TRANSPORT_MODES, stateLabel, stateName } from '../../lib/states.js';
import { biLabel, isGujarati } from '../../lib/text.js';
import Combo from '../../components/Combo.jsx';
import PartyForm from '../../components/PartyForm.jsx';
import Icon from '../../components/Icon.jsx';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';

let rowKey = 1;
const newRow = () => ({ key: rowKey++, product_id: null, product_text: '', description: '', description_gu: '', hsn: '', gst_rate: 0, bags: '', qty: '', unit: 'KGS', rate: '' });
const EMPTY = { bill_date: todayIso(), party_id: null, party_name: '', party_name_gu: '', party_gstin: '', party_address: '', party_city: '', party_state: '',
  party_state_code: '', party_pincode: '', party_phone: '', ship_to: '', ship_pincode: '', ship_state_code: '', vehicle_no: '', transporter_name: '',
  transporter_id: '', transport_mode: '1', distance_km: '', lr_no: '', lr_date: '', discount: '', freight: '', notes: '', payment_status: 'unpaid' };
const partyLabel = p => biLabel(p.name_gu, p.name);
const productLabel = p => biLabel(p.name_gu, p.name);
const remoteParties = q => api('/api/parties', { query: { q } });
const remoteProducts = q => api('/api/products', { query: { q } });

export default function BillForm() {
  const { id } = useParams();
  const editing = !!id;
  usePortalTitle(editing ? 'Edit bill' : 'New bill');
  const nav = useNavigate();
  const toast = useToast();
  const settings = useApi('/api/settings');
  const parties = useApi('/api/parties');
  const products = useApi('/api/products');
  const [f, setF] = useState(EMPTY);
  const [partyText, setPartyText] = useState('');
  const [rows, setRows] = useState(() => [newRow()]);
  const [loadErr, setLoadErr] = useState('');
  const [blocked, setBlocked] = useState('');
  const [billNo, setBillNo] = useState('');
  const [quickAdd, setQuickAdd] = useState(null);
  const [errs, setErrs] = useState([]);
  const [busy, setBusy] = useState('');
  const [showTransport, setShowTransport] = useState(true);

  useEffect(() => {
    if (!editing) return;
    api(`/api/bills/${id}`).then(b => {
      if (b.status === 'cancelled') setBlocked('This bill is cancelled and cannot be edited.');
      else if (b.eway_status === 'generated') setBlocked('An e-way bill has been generated for this bill, so it cannot be edited.');
      setBillNo(b.bill_no);
      setF(Object.fromEntries(Object.keys(EMPTY).map(k => [k, b[k] ?? (k === 'party_id' ? null : '')])));
      setPartyText(biLabel(b.party_name_gu, b.party_name));
      setRows(b.items.map(it => ({ key: rowKey++, product_id: it.product_id, product_text: biLabel(it.description_gu, it.description),
        description: it.description || '', description_gu: it.description_gu || '', hsn: it.hsn || '', gst_rate: it.gst_rate || 0,
        bags: it.bags || '', qty: it.qty, unit: it.unit || 'KGS', rate: it.rate })));
    }).catch(e => setLoadErr(e.message));
  }, [editing, id]);

  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));
  const pickParty = useCallback(p => {
    setPartyText(partyLabel(p));
    setF(s => ({ ...s, party_id: p.id, party_name: p.name || '', party_name_gu: p.name_gu || '', party_gstin: p.gstin || '', party_address: p.address || '',
      party_city: p.city || '', party_state: p.state || stateName(p.state_code), party_state_code: p.state_code || '', party_pincode: p.pincode || '', party_phone: p.phone || '' }));
  }, []);
  const setRow = (key, patch) => setRows(rs => rs.map(r => (r.key === key ? { ...r, ...patch } : r)));
  const pickProduct = (key, p) => setRow(key, { product_id: p.id, product_text: productLabel(p), description: p.name || '', description_gu: p.name_gu || '',
    unit: p.unit || 'KGS', rate: p.rate ?? '', hsn: p.hsn || '', gst_rate: p.gst_rate || 0 });
  const typeProduct = (key, text) => setRow(key, isGujarati(text)
    ? { product_text: text, product_id: null, description_gu: text, description: '', hsn: '', gst_rate: 0 }
    : { product_text: text, product_id: null, description: text, description_gu: '', hsn: '', gst_rate: 0 });

  const companyState = settings.data?.state_code || '24';
  const calc = useMemo(() => calculateBill({ ...f, items: rows.map(r => ({ ...r, description: r.description || r.description_gu })) }, companyState), [f, rows, companyState]);
  const tax = calc.cgst + calc.sgst + calc.igst;
  const lineAmount = r => (Number(r.qty) || 0) * (Number(r.rate) || 0);

  async function save(status) {
    const e = [...calc.errors];
    if (!f.party_id) e.unshift('Choose a customer from the list (or add a new one).');
    if (f.party_pincode && !/^\d{6}$/.test(f.party_pincode)) e.push('Customer PIN code must be 6 digits.');
    if (f.ship_pincode && !/^\d{6}$/.test(f.ship_pincode)) e.push('Ship-to PIN code must be 6 digits.');
    setErrs(e); if (e.length) return window.scrollTo({ top: 0, behavior: 'smooth' });
    setBusy(status);
    const body = { ...f, status, distance_km: Number(f.distance_km) || 0, discount: Number(f.discount) || 0, freight: Number(f.freight) || 0,
      items: rows.filter(r => (r.description || r.description_gu) && Number(r.qty) > 0).map(r => ({
        product_id: r.product_id || null, description: r.description, description_gu: r.description_gu, hsn: r.hsn || '', gst_rate: Number(r.gst_rate) || 0,
        bags: Number(r.bags) || 0, qty: Number(r.qty) || 0, unit: r.unit, rate: Number(r.rate) || 0 })) };
    if (!editing) body.source = 'web';
    try {
      const b = editing ? await api(`/api/bills/${id}`, { method: 'PUT', body }) : await api('/api/bills', { method: 'POST', body });
      toast(editing ? 'Bill updated' : `Bill ${b.bill_no} saved`);
      nav(`/portal/bills/${b.id}`);
    } catch (ex) { setErrs([ex.message]); window.scrollTo({ top: 0, behavior: 'smooth' }); } finally { setBusy(''); }
  }

  if (loadErr) return <div className="alert alert-error">{loadErr}</div>;
  if (blocked) return <><div className="alert alert-warn">{blocked}</div><p style={{ marginTop: 14 }}><Link to={`/portal/bills/${id}`}>Back to bill</Link></p></>;

  return (
    <>
      <div className="page-title"><h1>{editing ? `Edit bill ${billNo}` : 'New bill'}</h1>
        <div className="actions"><Link className="btn btn-ghost btn-sm" to={editing ? `/portal/bills/${id}` : '/portal/bills'}>Cancel</Link></div></div>
      {errs.length > 0 && <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}><b>Please fix the following:</b><ul>{errs.map(x => <li key={x}>{x}</li>)}</ul></div>}
      <div className="bill-editor">
        <div>
          <section className="card">
            <h2>Customer</h2>
            <div className="form-grid-4">
              <div className="field span-2"><label className="label" htmlFor="party-combo">Customer * <span className="muted" style={{ fontWeight: 400 }}>(search in Gujarati or English)</span></label>
                <Combo inputId="party-combo" items={parties.data} text={partyText} remote={remoteParties}
                  onText={t => { setPartyText(t); setF(s => ({ ...s, party_id: null })); }} onSelect={pickParty}
                  getLabel={partyLabel} getMeta={p => p.city} getSearch={p => `${p.gstin || ''} ${p.phone || ''}`}
                  placeholder="Type a name, e.g. રમેશ or Ramesh" createLabel="+ New customer" onCreate={t => setQuickAdd({ name: t })}
                  invalid={errs.length > 0 && !f.party_id} />
              </div>
              <label className="field"><span>Bill date *</span><input type="date" value={f.bill_date} onChange={set('bill_date')} required /></label>
              <label className="field"><span>Payment</span><select value={f.payment_status} onChange={set('payment_status')}><option value="unpaid">Unpaid</option><option value="partial">Partly paid</option><option value="paid">Paid</option></select></label>
              {f.party_id && <>
                <label className="field"><span>GSTIN</span><input value={f.party_gstin} onChange={e => setF(s => ({ ...s, party_gstin: e.target.value.toUpperCase(), party_state_code: /^\d{2}/.test(e.target.value) ? e.target.value.slice(0, 2) : s.party_state_code }))} maxLength={15} /></label>
                <label className="field"><span>State</span><select value={f.party_state_code} onChange={e => setF(s => ({ ...s, party_state_code: e.target.value, party_state: stateName(e.target.value) }))}>
                  <option value="">Select</option>{STATES.map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}</select></label>
                <label className="field"><span>City</span><input value={f.party_city} onChange={set('party_city')} /></label>
                <label className="field"><span>PIN code</span><input value={f.party_pincode} onChange={set('party_pincode')} inputMode="numeric" maxLength={6} /></label>
                <label className="field span-2"><span>Address</span><input value={f.party_address} onChange={set('party_address')} /></label>
                <label className="field"><span>Phone</span><input value={f.party_phone} onChange={set('party_phone')} /></label>
              </>}
            </div>
          </section>

          <section className="card">
            <div className="card-title"><h2>Items</h2><button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows(r => [...r, newRow()])}><Icon name="plus" size={16} /> Add item</button></div>
            <div style={{ overflowX: 'auto' }}>
              <table className="items-table">
                <thead><tr><th style={{ width: 30 }}>#</th><th style={{ minWidth: 260 }}>Product / description</th><th style={{ width: 70 }}>Bags</th><th style={{ width: 100 }}>Qty</th><th style={{ width: 92 }}>Unit</th><th style={{ width: 100 }}>Rate (₹)</th><th className="num" style={{ width: 110 }}>Amount (₹)</th><th style={{ width: 40 }} /></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.key}>
                      <td className="amt">{i + 1}</td>
                      <td>
                        <Combo items={products.data} text={r.product_text} remote={remoteProducts} ariaLabel={`Product for item ${i + 1}`}
                          onText={t => typeProduct(r.key, t)} onSelect={p => pickProduct(r.key, p)} getLabel={productLabel} getMeta={p => p.category}
                          getSearch={p => p.hsn} placeholder="Search product (ગુજરાતી / English)" />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                          <input lang="gu" aria-label={`Gujarati description, item ${i + 1}`} placeholder="વર્ણન (ગુજરાતી)" value={r.description_gu} onChange={e => setRow(r.key, { description_gu: e.target.value })} />
                          <input lang="en" aria-label={`English description, item ${i + 1}`} placeholder="Description (English)" value={r.description} onChange={e => setRow(r.key, { description: e.target.value })} />
                        </div>
                      </td>
                      <td><input type="number" min="0" step="1" inputMode="numeric" value={r.bags} onChange={e => setRow(r.key, { bags: e.target.value })} aria-label={`Bags, item ${i + 1}`} /></td>
                      <td><input type="number" min="0" step="0.001" inputMode="decimal" value={r.qty} onChange={e => setRow(r.key, { qty: e.target.value })} aria-label={`Quantity, item ${i + 1}`} /></td>
                      <td><select value={r.unit} onChange={e => setRow(r.key, { unit: e.target.value })} aria-label={`Unit, item ${i + 1}`}>{[...new Set([...UNITS, r.unit])].map(u => <option key={u}>{u}</option>)}</select></td>
                      <td><input type="number" min="0" step="0.01" inputMode="decimal" value={r.rate} onChange={e => setRow(r.key, { rate: e.target.value })} aria-label={`Rate, item ${i + 1}`} /></td>
                      <td className="num amt">{money(lineAmount(r))}</td>
                      <td><button type="button" className="icon-btn" onClick={() => setRows(rs => (rs.length > 1 ? rs.filter(x => x.key !== r.key) : [newRow()]))} aria-label={`Remove item ${i + 1}`}><Icon name="trash" size={18} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="form-grid-4" style={{ marginTop: 14 }}>
              <label className="field"><span>Discount (₹)</span><input type="number" min="0" step="0.01" value={f.discount} onChange={set('discount')} inputMode="decimal" /></label>
              <label className="field"><span>Freight (₹)</span><input type="number" min="0" step="0.01" value={f.freight} onChange={set('freight')} inputMode="decimal" /></label>
              <label className="field span-2"><span>Notes (printed on bill)</span><input value={f.notes} onChange={set('notes')} /></label>
            </div>
          </section>

          <section className="card">
            <div className="card-title"><h2>Transport &amp; shipping</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowTransport(v => !v)} aria-expanded={showTransport}>{showTransport ? 'Hide' : 'Show'}</button></div>
            {showTransport && (
              <div className="form-grid-4">
                <label className="field"><span>Vehicle no.</span><input value={f.vehicle_no} onChange={e => setF(s => ({ ...s, vehicle_no: e.target.value.toUpperCase() }))} placeholder="GJ09AB1234" /></label>
                <label className="field"><span>Transporter</span><input value={f.transporter_name} onChange={set('transporter_name')} /></label>
                <label className="field"><span>Transporter ID (GSTIN/TRANSIN)</span><input value={f.transporter_id} onChange={e => setF(s => ({ ...s, transporter_id: e.target.value.toUpperCase() }))} maxLength={15} /></label>
                <label className="field"><span>Mode</span><select value={f.transport_mode} onChange={set('transport_mode')}>{TRANSPORT_MODES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
                <label className="field"><span>Distance (km)</span><input type="number" min="0" value={f.distance_km} onChange={set('distance_km')} placeholder="0 = auto on portal" /></label>
                <label className="field"><span>LR no.</span><input value={f.lr_no} onChange={set('lr_no')} /></label>
                <label className="field"><span>LR date</span><input type="date" value={f.lr_date} onChange={set('lr_date')} /></label>
                <span />
                <label className="field span-2"><span>Ship to (name and address; blank = same as customer)</span><textarea rows={2} value={f.ship_to} onChange={set('ship_to')} /></label>
                <label className="field"><span>Ship-to PIN code</span><input value={f.ship_pincode} onChange={set('ship_pincode')} inputMode="numeric" maxLength={6} /></label>
                <label className="field"><span>Ship-to state (place of supply)</span><select value={f.ship_state_code} onChange={set('ship_state_code')}>
                  <option value="">Same as customer</option>{STATES.map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}</select></label>
              </div>
            )}
          </section>
        </div>

        <aside className="card preview" aria-label="Bill total preview">
          <h2>{tax > 0 ? 'Tax invoice' : 'Invoice'} preview</h2>
          <div className="pos">Place of supply: <b>{stateLabel(calc.pos) || '—'}</b><br />
            {tax > 0 ? (calc.is_igst ? 'Inter-state: IGST applies' : 'Intra-state: CGST + SGST apply') : 'No GST on these items'}</div>
          <div className="row"><span>Sub total</span><span className="num">{money(calc.subtotal)}</span></div>
          <div className="row"><span>Discount</span><span className="num">{money(calc.discount)}</span></div>
          <div className="row"><span>Freight</span><span className="num">{money(calc.freight)}</span></div>
          <div className="row sep"><span>{tax > 0 ? 'Taxable value' : 'Net value'}</span><span className="num">{money(calc.taxable_value)}</span></div>
          {tax > 0 && (calc.is_igst
            ? <div className="row"><span>IGST</span><span className="num">{money(calc.igst)}</span></div>
            : <><div className="row"><span>CGST</span><span className="num">{money(calc.cgst)}</span></div><div className="row"><span>SGST</span><span className="num">{money(calc.sgst)}</span></div></>)}
          <div className="row"><span>Round off</span><span className="num">{signed(calc.round_off)}</span></div>
          <div className="grand"><span>Grand total</span><b>{inr(calc.total)}</b></div>
          {calc.total >= 50000 && <p className="muted" style={{ fontSize: '.85rem' }}>₹50,000 or more: an e-way bill will be needed for transport.</p>}
          <div style={{ display: 'grid', gap: 8 }}>
            <button className="btn btn-primary" onClick={() => save('final')} disabled={!!busy}>{busy === 'final' ? 'Saving…' : 'Save as final'}</button>
            <button className="btn btn-ghost" onClick={() => save('draft')} disabled={!!busy}>{busy === 'draft' ? 'Saving…' : 'Save as draft'}</button>
          </div>
          <p className="muted" style={{ fontSize: '.78rem', marginTop: 10 }}>Final amounts are calculated by the server when you save.</p>
        </aside>
      </div>
      {quickAdd && <PartyForm initial={quickAdd} title="New customer" onClose={() => setQuickAdd(null)}
        onSaved={p => { parties.setData(list => [...(list || []), p]); pickParty(p); setQuickAdd(null); toast('Customer added'); }} />}
    </>
  );
}
