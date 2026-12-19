import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { calculateBill } from '../../lib/billCalc.js';
import { money, inr, signed, todayIso, r2 } from '../../lib/format.js';
import { STATES, UNITS, TRANSPORT_MODES, stateLabel, stateName } from '../../lib/states.js';
import { biLabel, isGujarati } from '../../lib/text.js';
import Combo from '../../components/Combo.jsx';
import PartyForm from '../../components/PartyForm.jsx';
import Icon from '../../components/Icon.jsx';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { PageHead, BackButton, useUnsavedGuard } from './ui.jsx';
import Select from '../../components/Select.jsx';

let rowKey = 1;
const newRow = () => ({ key: rowKey++, product_id: null, product_text: '', description: '', description_gu: '', hsn: '', gst_rate: 0, qty: '', unit: 'KGS', rate: '' });
const EMPTY = { bill_date: todayIso(), party_id: null, party_name: '', party_name_gu: '', party_gstin: '', party_address: '', party_city: '', party_state: '',
  party_state_code: '', party_pincode: '', party_phone: '', ship_to: '', ship_pincode: '', ship_state_code: '', vehicle_no: '', transporter_name: '',
  transporter_id: '', transport_mode: '1', distance_km: '', lr_no: '', lr_date: '', discount: '', freight: '', notes: '', payment_status: 'unpaid' };
const NO_TAX = { cgst: '', sgst: '', igst: '' };
const partyLabel = p => biLabel(p.name_gu, p.name);
const productLabel = p => biLabel(p.name_gu, p.name);
const remoteParties = q => api('/api/parties', { query: { q } });
const remoteProducts = q => api('/api/products', { query: { q } });
const fix2 = n => (Number(n) || 0).toFixed(2);

function Section({ icon, title, sub, action, children }) {
  return (
    <section className="card">
      <div className="card-title">
        <div className="sec-head"><span className="sec-ic"><Icon name={icon} size={19} /></span><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div></div>
        {action}
      </div>
      {children}
    </section>
  );
}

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
  // Tax override: when taxManual is true the typed amounts (taxIn) are sent and used for the totals.
  const [taxManual, setTaxManual] = useState(false);
  const [taxIn, setTaxIn] = useState(NO_TAX);
  const [loaded, setLoaded] = useState(!editing);
  const [wasFinal, setWasFinal] = useState(false);
  const [baseline, setBaseline] = useState(null);
  const saved = useRef(false);

  useEffect(() => {
    if (!editing) return;
    api(`/api/bills/${id}`).then(b => {
      if (b.status === 'cancelled') setBlocked('This bill is cancelled and cannot be edited.');
      else if (b.eway_status === 'generated') setBlocked('An e-way bill has been generated for this bill, so it cannot be edited.');
      setBillNo(b.bill_no);
      setWasFinal(b.status === 'final');
      setF(Object.fromEntries(Object.keys(EMPTY).map(k => [k, b[k] ?? (k === 'party_id' ? null : '')])));
      setPartyText(biLabel(b.party_name_gu, b.party_name));
      setRows(b.items.map(it => ({ key: rowKey++, product_id: it.product_id, product_text: biLabel(it.description_gu, it.description),
        description: it.description || '', description_gu: it.description_gu || '', hsn: it.hsn || '', gst_rate: it.gst_rate || 0,
        qty: it.qty, unit: it.unit || 'KGS', rate: it.rate })));
      const manual = !!Number(b.tax_manual);
      setTaxManual(manual);
      setTaxIn(manual ? { cgst: fix2(b.cgst), sgst: fix2(b.sgst), igst: fix2(b.igst) } : NO_TAX);
      setLoaded(true);
    }).catch(e => setLoadErr(e.message));
  }, [editing, id]);

  // Unsaved-changes guard: compare the form with a snapshot taken right after it loaded.
  const snapshot = JSON.stringify([f, rows.map(({ key, ...r }) => r), taxManual, taxManual ? taxIn : null]);
  useEffect(() => { if (loaded && baseline === null) setBaseline(snapshot); }, [loaded, baseline, snapshot]);
  const dirty = baseline !== null && snapshot !== baseline && !saved.current;
  useUnsavedGuard(dirty);

  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));
  const pickParty = useCallback(p => {
    setPartyText(partyLabel(p));
    setF(s => ({ ...s, party_id: p.id, party_name: p.name || '', party_name_gu: p.name_gu || '', party_gstin: p.gstin || '', party_address: p.address || '',
      party_city: p.city || '', party_state: p.state || stateName(p.state_code), party_state_code: p.state_code || '', party_pincode: p.pincode || '', party_phone: p.phone || '' }));
  }, []);
  const setRow = (key, patch) => setRows(rs => rs.map(r => (r.key === key ? { ...r, ...patch } : r)));
  const pickProduct = (key, p) => setRow(key, { product_id: p.id, product_text: productLabel(p), description: p.name || '', description_gu: p.name_gu || '',
    unit: p.unit || 'KGS', hsn: p.hsn || '', gst_rate: p.gst_rate || 0 });
  const typeProduct = (key, text) => setRow(key, isGujarati(text)
    ? { product_text: text, product_id: null, description_gu: text, description: '', hsn: '', gst_rate: 0 }
    : { product_text: text, product_id: null, description: text, description_gu: '', hsn: '', gst_rate: 0 });

  const companyState = settings.data?.state_code || '24';
  const calc = useMemo(() => calculateBill({ ...f, items: rows.map(r => ({ ...r, description: r.description || r.description_gu })),
    tax_manual: taxManual, ...taxIn }, companyState), [f, rows, companyState, taxManual, taxIn]);
  const lineAmount = r => (Number(r.qty) || 0) * (Number(r.rate) || 0);
  const taxShown = taxManual ? taxIn : { cgst: fix2(calc.auto_cgst), sgst: fix2(calc.auto_sgst), igst: fix2(calc.auto_igst) };
  const autoOf = k => calc[`auto_${k}`];
  const editTax = k => e => {
    const v = e.target.value;
    setTaxIn(cur => ({ ...(taxManual ? cur : { cgst: fix2(calc.auto_cgst), sgst: fix2(calc.auto_sgst), igst: fix2(calc.auto_igst) }), [k]: v }));
    setTaxManual(true);
  };
  const resetTax = () => { setTaxManual(false); setTaxIn(NO_TAX); };
  const hasTax = calc.tax > 0 || calc.auto_tax > 0 || taxManual;

  async function save(status) {
    const e = [...calc.errors];
    if (!f.party_id) e.unshift('Choose a customer from the list (or add a new one).');
    if (f.party_pincode && !/^\d{6}$/.test(f.party_pincode)) e.push('Customer PIN code must be 6 digits.');
    if (f.ship_pincode && !/^\d{6}$/.test(f.ship_pincode)) e.push('Ship-to PIN code must be 6 digits.');
    setErrs(e); if (e.length) return window.scrollTo({ top: 0, behavior: 'smooth' });
    setBusy(status);
    const body = { ...f, status, distance_km: Number(f.distance_km) || 0, discount: Number(f.discount) || 0, freight: Number(f.freight) || 0,
      tax_manual: taxManual,
      ...(taxManual ? { cgst: r2(Number(taxIn.cgst) || 0), sgst: r2(Number(taxIn.sgst) || 0), igst: r2(Number(taxIn.igst) || 0) } : {}),
      items: rows.filter(r => (r.description || r.description_gu) && Number(r.qty) > 0).map(r => ({
        product_id: r.product_id || null, description: r.description, description_gu: r.description_gu, hsn: r.hsn || '', gst_rate: Number(r.gst_rate) || 0,
        qty: Number(r.qty) || 0, unit: r.unit, rate: Number(r.rate) || 0 })) };
    if (!editing) body.source = 'web';
    try {
      const b = editing ? await api(`/api/bills/${id}`, { method: 'PUT', body }) : await api('/api/bills', { method: 'POST', body });
      toast(editing ? 'Bill updated' : `Bill ${b.bill_no} saved`);
      saved.current = true;
      nav(`/portal/bills/${b.id}`, { replace: true });
    } catch (ex) { setErrs([ex.message]); window.scrollTo({ top: 0, behavior: 'smooth' }); } finally { setBusy(''); }
  }

  if (loadErr) return <div className="alert alert-error">{loadErr}</div>;
  if (blocked) return <><PageHead back={<BackButton fallback={`/portal/bills/${id}`} />} title={`Bill ${billNo}`} /><div className="alert alert-warn">{blocked}</div><p style={{ marginTop: 14 }}><Link className="btn btn-ghost btn-sm" to={`/portal/bills/${id}`}>Open the bill</Link></p></>;

  return (
    <>
      <PageHead back={<BackButton fallback={editing ? `/portal/bills/${id}` : '/portal/bills'} confirmMsg={dirty ? 'You have unsaved changes. Leave without saving?' : undefined} />}
        eyebrow={<><Link to="/portal/bills">Bills</Link><Icon name="right" size={13} />{editing ? 'Edit' : 'New'}</>}
        title={editing ? `Edit bill ${billNo}` : 'New bill'} sub={editing ? 'Changes are recalculated by the server when you save.' : 'Pick a customer, add items and save. Totals update as you type.'}>
        <Link className="btn btn-ghost btn-sm" to={editing ? `/portal/bills/${id}` : '/portal/bills'}>Cancel</Link>
        <button className="btn btn-primary btn-sm" onClick={() => save('final')} disabled={!!busy}><Icon name="check" size={16} /> {busy === 'final' ? 'Saving…' : 'Save as final'}</button>
      </PageHead>
      {errs.length > 0 && <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}><b>Please fix the following:</b><ul>{errs.map(x => <li key={x}>{x}</li>)}</ul></div>}
      <div className="bill-editor">
        <div>
          <Section icon="user" title="Customer" sub="Search in Gujarati or English">
            <div className="form-grid-4">
              <div className="field span-2"><label className="label" htmlFor="party-combo">Customer *</label>
                <Combo inputId="party-combo" items={parties.data} text={partyText} remote={remoteParties}
                  onText={t => { setPartyText(t); setF(s => ({ ...s, party_id: null })); }} onSelect={pickParty}
                  getLabel={partyLabel} getMeta={p => p.city} getSearch={p => `${p.gstin || ''} ${p.phone || ''}`}
                  placeholder="Type a name, e.g. રમેશ or Ramesh" createLabel="+ New customer" onCreate={t => setQuickAdd({ name: t })}
                  invalid={errs.length > 0 && !f.party_id} />
              </div>
              <label className="field"><span>Bill date *</span><input type="date" value={f.bill_date} onChange={set('bill_date')} required /></label>
              <label className="field"><span>Payment</span><Select value={f.payment_status} onChange={set('payment_status')}><option value="unpaid">Unpaid</option><option value="partial">Partly paid</option><option value="paid">Paid</option></Select></label>
              {f.party_id && <>
                <label className="field"><span>GSTIN</span><input value={f.party_gstin} onChange={e => setF(s => ({ ...s, party_gstin: e.target.value.toUpperCase(), party_state_code: /^\d{2}/.test(e.target.value) ? e.target.value.slice(0, 2) : s.party_state_code }))} maxLength={15} /></label>
                <label className="field"><span>State</span><Select value={f.party_state_code} onChange={e => setF(s => ({ ...s, party_state_code: e.target.value, party_state: stateName(e.target.value) }))}>
                  <option value="">Select</option>{STATES.map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}</Select></label>
                <label className="field"><span>City</span><input value={f.party_city} onChange={set('party_city')} /></label>
                <label className="field"><span>PIN code</span><input value={f.party_pincode} onChange={set('party_pincode')} inputMode="numeric" maxLength={6} /></label>
                <label className="field span-2"><span>Address</span><input value={f.party_address} onChange={set('party_address')} /></label>
                <label className="field"><span>Phone</span><input value={f.party_phone} onChange={set('party_phone')} /></label>
              </>}
            </div>
          </Section>

          <Section icon="box" title="Items" sub="Gujarati and English descriptions are printed as set in Settings"
            action={<button type="button" className="btn btn-soft btn-sm" onClick={() => setRows(r => [...r, newRow()])}><Icon name="plus" size={16} /> Add item</button>}>
            <div className="items-grid" role="table" aria-label="Bill items">
              <div className="item-row head" role="row">
                <span role="columnheader">#</span><span role="columnheader">Product / description</span><span role="columnheader">Qty</span><span role="columnheader">Unit</span>
                <span role="columnheader">Rate (₹)</span><span role="columnheader" className="num-cell">Amount (₹)</span><span />
              </div>
              {rows.map((r, i) => (
                <div className="item-row" role="row" key={r.key}>
                  <div className="c-idx"><span className="idx">{i + 1}</span></div>
                  <div className="c-prod">
                    <Combo items={products.data} text={r.product_text} remote={remoteProducts} ariaLabel={`Product for item ${i + 1}`}
                      onText={t => typeProduct(r.key, t)} onSelect={p => pickProduct(r.key, p)} getLabel={productLabel} getMeta={p => p.category}
                      getSearch={p => p.hsn} placeholder="Search product (ગુજરાતી / English)" />
                    <div className="desc2">
                      <input lang="gu" aria-label={`Gujarati description, item ${i + 1}`} placeholder="વર્ણન (ગુજરાતી)" value={r.description_gu} onChange={e => setRow(r.key, { description_gu: e.target.value })} />
                      <input lang="en" aria-label={`English description, item ${i + 1}`} placeholder="Description (English)" value={r.description} onChange={e => setRow(r.key, { description: e.target.value })} />
                    </div>
                  </div>
                  <div><span className="ml">Qty</span><input type="number" min="0" step="0.001" inputMode="decimal" value={r.qty} onChange={e => setRow(r.key, { qty: e.target.value })} aria-label={`Quantity, item ${i + 1}`} /></div>
                  <div><span className="ml">Unit</span><Select value={r.unit} onChange={e => setRow(r.key, { unit: e.target.value })} aria-label={`Unit, item ${i + 1}`}>{[...new Set([...UNITS, r.unit])].map(u => <option key={u}>{u}</option>)}</Select></div>
                  <div><span className="ml">Rate (₹)</span><input type="number" min="0" step="0.01" inputMode="decimal" value={r.rate} onChange={e => setRow(r.key, { rate: e.target.value })} aria-label={`Rate, item ${i + 1}`} /></div>
                  <div className="c-amt"><span className="ml">Amount</span><div className="amt">{money(lineAmount(r))}</div></div>
                  <div className="c-del"><button type="button" className="icon-btn" onClick={() => setRows(rs => (rs.length > 1 ? rs.filter(x => x.key !== r.key) : [newRow()]))} aria-label={`Remove item ${i + 1}`}><Icon name="trash" size={18} /></button></div>
                </div>
              ))}
              <div className="add-row"><button type="button" onClick={() => setRows(r => [...r, newRow()])}><Icon name="plus" size={16} /> Add another item</button></div>
            </div>
            <div className="extra-grid">
              <label className="field"><span>Discount</span><div className="amt-in"><input type="number" min="0" step="0.01" value={f.discount} onChange={set('discount')} inputMode="decimal" placeholder="0.00" onFocus={e => e.target.select()} /></div></label>
              <label className="field"><span>Freight</span><div className="amt-in"><input type="number" min="0" step="0.01" value={f.freight} onChange={set('freight')} inputMode="decimal" placeholder="0.00" onFocus={e => e.target.select()} /></div></label>
              <label className="field wide"><span>Notes (printed on bill)</span><input value={f.notes} onChange={set('notes')} placeholder="Optional note for the customer" /></label>
            </div>
          </Section>

          <Section icon="truck" title="Transport & shipping" sub="Needed for the e-way bill"
            action={<button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowTransport(v => !v)} aria-expanded={showTransport}>{showTransport ? 'Hide' : 'Show'}</button>}>
            {showTransport && (
              <div className="form-grid-4">
                <label className="field"><span>Vehicle no.</span><input value={f.vehicle_no} onChange={e => setF(s => ({ ...s, vehicle_no: e.target.value.toUpperCase() }))} placeholder="GJ09AB1234" /></label>
                <label className="field"><span>Transporter</span><input value={f.transporter_name} onChange={set('transporter_name')} placeholder="Transport company name" /></label>
                <label className="field"><span>Transporter ID</span><input placeholder="GSTIN / TRANSIN" value={f.transporter_id} onChange={e => setF(s => ({ ...s, transporter_id: e.target.value.toUpperCase() }))} maxLength={15} /></label>
                <label className="field"><span>Mode</span><Select value={f.transport_mode} onChange={set('transport_mode')}>{TRANSPORT_MODES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select></label>
                <label className="field"><span>Distance (km)</span><input type="number" min="0" value={f.distance_km} onChange={set('distance_km')} inputMode="numeric" placeholder="0 = auto on portal" /></label>
                <label className="field"><span>LR no.</span><input value={f.lr_no} onChange={set('lr_no')} placeholder="Lorry receipt no." /></label>
                <label className="field"><span>LR date</span><input type="date" className={f.lr_date ? '' : 'empty'} value={f.lr_date} onChange={set('lr_date')} /></label>
                <span />
                <label className="field span-2"><span>Ship to (blank = same as customer)</span><textarea rows={2} value={f.ship_to} onChange={set('ship_to')} /></label>
                <label className="field"><span>Ship-to PIN code</span><input value={f.ship_pincode} onChange={set('ship_pincode')} inputMode="numeric" maxLength={6} placeholder="6-digit PIN" /></label>
                <label className="field"><span>Place of supply</span><Select value={f.ship_state_code} onChange={set('ship_state_code')}>
                  <option value="">As customer</option>{STATES.map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}</Select></label>
              </div>
            )}
          </Section>
        </div>

        <aside className="card preview" aria-label="Bill total preview">
          <div className="pv-head">
            <h2><Icon name="bill" size={18} /> {calc.tax > 0 ? 'Tax invoice' : 'Invoice'} preview</h2>
            <div className="pos"><span>Place of supply:</span> <b>{stateLabel(calc.pos) || '—'}</b>
              <span className="badge pb pb-sage">{calc.auto_tax > 0 ? (calc.is_igst ? 'IGST' : 'CGST + SGST') : 'No GST rate'}</span></div>
          </div>
          <div className="pv-body">
            <div className="row"><span>Sub total</span><span className="num">{money(calc.subtotal)}</span></div>
            <div className="row"><span>Discount</span><span className="num">{money(calc.discount)}</span></div>
            <div className="row"><span>Freight</span><span className="num">{money(calc.freight)}</span></div>
            <div className="row sep"><span>{calc.tax > 0 ? 'Taxable value' : 'Net value'}</span><span className="num">{money(calc.taxable_value)}</span></div>

            <div className={`tax-box ${taxManual ? 'manual' : ''}`}>
              <div className="tb-head">
                <span className="tb-title">GST <span className="eff" title="Total tax ÷ taxable value">{calc.effective_rate}% effective</span></span>
                {taxManual
                  ? <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span className="manual-badge">Manual</span>
                    <button type="button" className="auto-btn" onClick={resetTax} title="Recalculate from the item GST rates"><Icon name="refresh" size={13} /> Auto</button></span>
                  : <span className="badge pb pb-leaf">Auto</span>}
              </div>
              {['cgst', 'sgst', 'igst'].map(k => (
                <div className="tax-in" key={k}>
                  <label htmlFor={`tax-${k}`}>{k.toUpperCase()}</label>
                  <div className="amt-in"><input id={`tax-${k}`} type="number" min="0" step="0.01" inputMode="decimal" value={taxShown[k]} onChange={editTax(k)}
                    className={taxManual && r2(Number(taxIn[k]) || 0) !== autoOf(k) ? 'changed' : !taxManual && !autoOf(k) ? 'dim' : ''}
                    onFocus={e => e.target.select()} aria-describedby="tax-note" /></div>
                </div>
              ))}
              <p className="tb-note" id="tax-note">{taxManual
                ? <>Auto would be {calc.auto_tax > 0 ? (calc.is_igst && !calc.cgst && !calc.sgst ? `IGST ${money(calc.auto_igst)}` : `CGST ${money(calc.auto_cgst)} + SGST ${money(calc.auto_sgst)}${calc.auto_igst ? ` + IGST ${money(calc.auto_igst)}` : ''}`) : '₹0.00'}.</>
                : hasTax ? 'Calculated from item GST rates. Type an amount to override.' : 'Items carry no GST. Type an amount to add tax manually.'}</p>
            </div>

            <div className="row"><span>Total tax</span><span className="num">{money(calc.tax)}</span></div>
            <div className="row"><span>Round off</span><span className="num">{signed(calc.round_off)}</span></div>
            <div className="grand"><span>Grand total</span><b>{inr(calc.total)}</b></div>
            {calc.total >= 50000 && <div className="ewb-note"><Icon name="truck" size={16} /> ₹50,000 or more: an e-way bill will be needed for transport.</div>}
            <div className="save-stack">
              <button className="btn btn-primary" onClick={() => save('final')} disabled={!!busy}><Icon name="check" size={17} /> {busy === 'final' ? 'Saving…' : 'Save as final'}</button>
              {!wasFinal && <button className="btn btn-ghost" onClick={() => save('draft')} disabled={!!busy}>{busy === 'draft' ? 'Saving…' : 'Save as draft'}</button>}
            </div>
            <p className="note">Final amounts are calculated by the server when you save.</p>
          </div>
        </aside>
      </div>
      <div className="mobile-save no-print">
        <div><small>Grand total</small><b>{inr(calc.total)}</b></div>
        <button className="btn btn-sm" onClick={() => save('final')} disabled={!!busy}>{busy === 'final' ? 'Saving…' : 'Save as final'}</button>
      </div>
      {quickAdd && <PartyForm initial={quickAdd} title="New customer" onClose={() => setQuickAdd(null)}
        onSaved={p => { parties.setData(list => [...(list || []), p]); pickParty(p); setQuickAdd(null); toast('Customer added'); }} />}
    </>
  );
}
