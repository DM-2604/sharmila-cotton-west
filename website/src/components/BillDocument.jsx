// Renders a bill in the approved design (design/bill-template.html). A4, print-ready.
import { money, qty, date, signed, ewb, isReal, r2 } from '../lib/format.js';
import { rupeesInWords } from '../lib/numberToWords.js';
import { hsnSummary } from '../lib/taxSummary.js';
import { stateLabel, modeName } from '../lib/states.js';
import '../styles/bill.css';

const Ph = ({ v, label }) => (isReal(v) ? v : <span className="ph">{v || `[${label}]`}</span>);
const Logo = () => (
  <svg width="42" height="42" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 40 L22 56 M32 40 L42 56 M32 40 V58" stroke="#4F7A4A" strokeWidth="3" strokeLinecap="round" fill="none" />
    <circle cx="22" cy="28" r="11" fill="#fff" stroke="#E3DCCB" /><circle cx="42" cy="28" r="11" fill="#fff" stroke="#E3DCCB" />
    <circle cx="32" cy="18" r="12" fill="#fff" stroke="#E3DCCB" /><circle cx="32" cy="34" r="10" fill="#fff" stroke="#E3DCCB" />
    <path d="M18 42 Q32 50 46 42" stroke="#6B4E3D" strokeWidth="3" fill="none" strokeLinecap="round" />
  </svg>
);

/** "9726466743" -> "+91 97264 66743" */
export function prettyPhone(v) {
  const d = String(v || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : v;
}
const unitOf = items => { const u = [...new Set(items.map(i => i.unit))]; return u.length === 1 ? u[0] : ''; };
const PAY = { paid: 'Paid', partial: 'Partly paid', unpaid: 'Unpaid' };

// Bilingual text per bill_language: 'both' = Gujarati prominent + English below, 'gu' or 'en' = one language
// (falls back to the other language when one is missing).
function pickLang(gu, en, lang) {
  const g = (gu || '').trim(), e = (en || '').trim();
  if (lang === 'en') return { main: e || g, sub: '' };
  if (lang === 'gu') return { main: g || e, sub: '' };
  return { main: g || e, sub: g && e && g !== e ? e : '' };
}

function Desc({ gu, en, lang }) {
  const { main, sub } = pickLang(gu, en, lang);
  const [first, ...rest] = String(main).split('\n');
  const extra = [sub, ...rest].filter(Boolean);
  return <><span lang={main === gu ? 'gu' : 'en'}>{first}</span>{extra.length > 0 && <small>{extra.join(' · ')}</small>}</>;
}

export default function BillDocument({ bill, settings: s = {} }) {
  const items = bill.items || [];
  const tax = r2((+bill.cgst || 0) + (+bill.sgst || 0) + (+bill.igst || 0));
  const taxed = tax > 0;
  const sum = taxed ? hsnSummary(bill) : null;
  const rates = [...new Set(items.map(i => Number(i.gst_rate) || 0))];
  const rateLbl = mul => (rates.length === 1 ? ` @ ${r2(rates[0] * mul)}%` : '');
  const unit = unitOf(items);
  const totalQty = items.reduce((t, i) => t + (+i.qty || 0), 0);
  const totalBags = items.reduce((t, i) => t + (+i.bags || 0), 0);
  const pos = bill.ship_state_code || bill.party_state_code || s.state_code;
  const company = isReal(s.company_name) ? s.company_name : 'SHARMILA COTTON WEST';
  const companyAddr = [s.address, s.pincode && !String(s.address || '').includes(s.pincode) ? s.pincode : ''].filter(Boolean).join(' – ');
  const partyAddr = [bill.party_address, [bill.party_city, bill.party_state].filter(Boolean).join(', ') + (bill.party_pincode ? ` – ${bill.party_pincode}` : '')]
    .filter(x => x && x.trim()).join('\n');
  const lang = ['both', 'gu', 'en'].includes(s.bill_language) ? s.bill_language : 'both';
  const party = pickLang(bill.party_name_gu, bill.party_name, lang);
  const wm = bill.status === 'cancelled' ? 'CANCELLED' : bill.status === 'draft' ? 'DRAFT' : '';

  return (
    <div className="inv-page">
      {wm && <div className={`wm ${bill.status === 'cancelled' ? 'cancel' : ''}`}>{wm}</div>}
      <header>
        <div className="brand">
          <div className="logo"><Logo /></div>
          <div>
            <h1>{company.toUpperCase()}</h1>
            {lang !== 'en' && isReal(s.company_name_gu) && <div className="name-gu" lang="gu">{s.company_name_gu}</div>}
            {isReal(s.tagline) && <div className="tag">{s.tagline.replace(/\.\s*/g, ' · ').replace(/ · $/, '')}</div>}
            <div className="addr">
              {companyAddr || 'GIDC, Motipura, Himatnagar, Gujarat – 383001'}
              {(s.phone || s.email) && <br />}
              {s.phone && <>Mobile: <b>{isReal(s.phone) ? prettyPhone(s.phone) : <span className="ph">{s.phone}</span>}</b></>}
              {isReal(s.email) && <>{s.phone ? <>&nbsp;·&nbsp;</> : null}Email: {s.email}</>}
            </div>
          </div>
        </div>
        <div className="doc">
          <div className="t">{taxed ? 'TAX INVOICE' : 'INVOICE'}</div>
          <div className="copy">Original for Recipient</div>
          <div className="gst">GSTIN: <b><Ph v={s.gstin} label="GSTIN" /></b><br />State: {stateLabel(s.state_code || '24')}</div>
        </div>
      </header>

      <div className="body">
        <div className="meta">
          <div><span className="lbl">Invoice No.</span><b>{bill.bill_no}</b></div>
          <div><span className="lbl">Invoice Date</span><b>{date(bill.bill_date)}</b></div>
          <div><span className="lbl">Vehicle No.</span><b>{bill.vehicle_no || '—'}</b></div>
          <div className="ewb"><span className="lbl">E-Way Bill No.</span><b>{bill.eway_bill_no ? ewb(bill.eway_bill_no) : '—'}</b></div>
          <div><span className="lbl">Transporter</span><b>{bill.transporter_name || '—'}</b></div>
          <div><span className="lbl">LR / Doc No.</span><b>{bill.lr_no ? `${bill.lr_no}${bill.lr_date ? ` · ${date(bill.lr_date)}` : ''}` : '—'}</b></div>
          <div><span className="lbl">Place of Supply</span><b>{stateLabel(pos) || '—'}</b></div>
          <div><span className="lbl">Payment</span><b>{PAY[bill.payment_status] || '—'}</b></div>
        </div>

        <div className="parties">
          <div className="party">
            <h3>Bill To</h3>
            <div className="n" lang={party.main === bill.party_name_gu ? 'gu' : 'en'}>{party.main}</div>
            {party.sub && <div className="n-sub">{party.sub}</div>}
            {partyAddr && <p>{partyAddr}</p>}
            {(bill.party_gstin || bill.party_phone) && (
              <p>{bill.party_gstin && <>GSTIN: <b>{bill.party_gstin}</b></>}{bill.party_gstin && bill.party_phone && <>&nbsp;·&nbsp;</>}{bill.party_phone && <>Ph: {bill.party_phone}</>}</p>
            )}
          </div>
          <div className="party">
            <h3>Ship To</h3>
            {bill.ship_to ? (() => {
              const [n, ...rest] = String(bill.ship_to).split('\n');
              return <><div className="n">{n}</div>{(rest.length > 0 || bill.ship_pincode) && <p>{[rest.join('\n'), bill.ship_state_code ? stateLabel(bill.ship_state_code) : '', bill.ship_pincode ? `PIN ${bill.ship_pincode}` : ''].filter(Boolean).join('\n')}</p>}</>;
            })() : <><div className="n">{party.main}</div><p>Same as billing address</p></>}
            <p>{bill.distance_km ? `Distance: ${bill.distance_km} km` : ''}{bill.distance_km ? <>&nbsp;·&nbsp;</> : ''}Mode: {modeName(bill.transport_mode) || 'Road'}
              {bill.transporter_id ? <><br />Transporter ID: {bill.transporter_id}</> : null}</p>
          </div>
        </div>

        <table className="items">
          <thead><tr>
            <th style={{ width: '9mm' }}>#</th><th>Description of Goods</th>
            <th className="num" style={{ width: '16mm' }}>Bags</th><th className="num" style={{ width: '28mm' }}>Qty</th>
            <th className="num" style={{ width: '22mm' }}>Rate (₹)</th><th className="num" style={{ width: '32mm' }}>Amount (₹)</th>
          </tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={it.id || i}>
                <td>{i + 1}</td><td className="d"><Desc gu={it.description_gu} en={it.description} lang={lang} /></td>
                <td className="num">{+it.bags ? qty(it.bags).replace(/\.00$/, '') : ''}</td>
                <td className="num">{qty(it.qty)} {it.unit}</td>
                <td className="num">{money(it.rate)}</td>
                <td className="num">{money(it.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr>
            <td></td><td>Total</td><td className="num">{totalBags ? qty(totalBags).replace(/\.00$/, '') : ''}</td>
            <td className="num">{unit ? `${qty(totalQty)} ${unit}` : ''}</td><td></td><td className="num">{money(bill.subtotal)}</td>
          </tr></tfoot>
        </table>

        <div className="lower">
          <div>
            <div className="words"><span className="lbl">Amount in words</span><b>{rupeesInWords(bill.total)}</b></div>
            {taxed && (
              <table className="hsn">
                <thead>
                  {sum.isIgst
                    ? <tr><th style={{ width: '16%' }}>HSN</th><th className="num">Taxable Value</th><th className="num">IGST Rate</th><th className="num">IGST Amount</th><th className="num">Total Tax</th></tr>
                    : <tr><th style={{ width: '13%' }}>HSN</th><th className="num" style={{ width: '22%' }}>Taxable Value</th><th className="num" style={{ width: '17%' }}>GST Rate</th><th className="num" style={{ width: '16%' }}>CGST</th><th className="num" style={{ width: '16%' }}>SGST</th><th className="num" style={{ width: '16%' }}>Total Tax</th></tr>}
                </thead>
                <tbody>
                  {sum.rows.map(g => sum.isIgst
                    ? <tr key={g.hsn + g.rate}><td>{g.hsn}</td><td className="num">{money(g.taxable)}</td><td className="num">{g.rate}%</td><td className="num">{money(g.igst)}</td><td className="num">{money(g.tax)}</td></tr>
                    : <tr key={g.hsn + g.rate}><td>{g.hsn}</td><td className="num">{money(g.taxable)}</td><td className="num">{r2(g.rate / 2)}% + {r2(g.rate / 2)}%</td><td className="num">{money(g.cgst)}</td><td className="num">{money(g.sgst)}</td><td className="num">{money(g.tax)}</td></tr>)}
                </tbody>
                {sum.rows.length > 1 && (
                  <tfoot>{sum.isIgst
                    ? <tr><td>Total</td><td className="num">{money(sum.totals.taxable)}</td><td></td><td className="num">{money(sum.totals.igst)}</td><td className="num">{money(sum.totals.tax)}</td></tr>
                    : <tr><td>Total</td><td className="num">{money(sum.totals.taxable)}</td><td></td><td className="num">{money(sum.totals.cgst)}</td><td className="num">{money(sum.totals.sgst)}</td><td className="num">{money(sum.totals.tax)}</td></tr>}</tfoot>
                )}
              </table>
            )}
            {bill.notes && <div className="notes"><span className="lbl">Notes</span>{bill.notes}</div>}
          </div>
          <div>
            <table className="totals"><tbody>
              <tr><td>Sub Total</td><td className="num">{money(bill.subtotal)}</td></tr>
              <tr><td>Discount</td><td className="num">{money(bill.discount)}</td></tr>
              <tr><td>Freight</td><td className="num">{money(bill.freight)}</td></tr>
              <tr className="sep"><td>{taxed ? 'Taxable Value' : 'Net Value'}</td><td className="num">{money(bill.taxable_value)}</td></tr>
              {taxed && (+bill.is_igst
                ? <tr><td>IGST{rateLbl(1)}</td><td className="num">{money(bill.igst)}</td></tr>
                : <><tr><td>CGST{rateLbl(0.5)}</td><td className="num">{money(bill.cgst)}</td></tr><tr><td>SGST{rateLbl(0.5)}</td><td className="num">{money(bill.sgst)}</td></tr></>)}
              <tr><td>Round Off</td><td className="num">{signed(+bill.round_off || 0)}</td></tr>
            </tbody></table>
            <div className="grand"><span>Grand Total</span><b>₹ {money(bill.total)}</b></div>
          </div>
        </div>

        <div className="foot">
          <div><h4>Bank Details</h4><p><Ph v={s.bank_name} label="Bank name" /><br />A/c: <Ph v={s.bank_account} label="Account no." /><br />IFSC: <Ph v={s.bank_ifsc} label="IFSC" /> · <Ph v={s.bank_branch} label="Branch" /></p></div>
          <div><h4>Terms &amp; Conditions</h4>{isReal(s.terms) ? <p>{s.terms}</p> : <p className="ph">[Terms &amp; conditions – to be confirmed by {company}]</p>}</div>
          <div className="sign"><div className="for">For {company.toUpperCase()}</div><div className="line">Authorised Signatory</div></div>
        </div>
      </div>
      <div className="bottom"><span>This is a computer-generated invoice.</span><span>{bill.bill_no}</span></div>
    </div>
  );
}
