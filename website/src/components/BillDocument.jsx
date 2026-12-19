// Renders a bill in the classic GST tax-invoice layout (see design/bill-template.html). A4, print-ready.
// Every company detail (name, address, phone, state, email, GSTIN, PAN, bank, terms) comes from Settings,
// so nothing about the seller is hard-coded here. Settings → "Copies to print" decides how many copies
// (Original / Duplicate / Triplicate) are printed; the screen always shows the Original.
import { money, qty, date, ewb, isReal, r2, prettyPhone } from '../lib/format.js';
import { amountInWords } from '../lib/numberToWords.js';
import { hsnSummary } from '../lib/taxSummary.js';
import { stateName, modeName } from '../lib/states.js';
import meldiMaLogo from '../assets/branding/meldi-ma-logo.png';
import '../styles/bill.css';

export const COPY_LABELS = ['ORIGINAL FOR RECIPIENT', 'DUPLICATE FOR TRANSPORTER', 'TRIPLICATE FOR SUPPLIER'];

const Ph = ({ v, label }) => (isReal(v) ? v : <span className="ph">{v || `[${label}]`}</span>);
const pct = n => money(n);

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

/** PAN is characters 3–12 of a valid GSTIN. */
const panFromGstin = g => (/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(g || '').toUpperCase()) ? String(g).toUpperCase().slice(2, 12) : '');
const isMobile = p => /^(\+?91|0)?[6-9]\d{9}$/.test(String(p || '').replace(/[\s-]/g, ''));

/** Terms typed in Settings, one per line; any numbering the user typed is replaced by our own. */
const termLines = t => String(t || '').split('\n').map(l => l.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);

export function copyCount(s = {}) {
  const n = parseInt(s.bill_copies, 10);
  return n >= 1 && n <= 3 ? n : 1; // default: Original only
}

function KV({ k, children, bold }) {
  return <div className="kv"><span className="k">{k}</span><span className="c">:</span><span className={`v ${bold ? 'b' : ''}`}>{children}</span></div>;
}

function Page({ bill, s, copy, extra, single }) {
  const sellerPan = isReal(s.pan) ? s.pan : panFromGstin(s.gstin);
  // Settings → "Phone numbers on bills" (comma separated), else the main phone; two per line.
  const phones = String(isReal(s.bill_phones) ? s.bill_phones : (s.phone || '')).split(/[,/;\n]/).map(p => p.trim()).filter(p => p && isReal(p)).map(prettyPhone);
  const items = bill.items || [];
  const lang = ['both', 'gu', 'en'].includes(s.bill_language) ? s.bill_language : 'both';
  const cgst = +bill.cgst || 0, sgst = +bill.sgst || 0, igst = +bill.igst || 0;
  const tax = r2(cgst + sgst + igst);
  const taxed = tax > 0;
  const sum = taxed ? hsnSummary(bill) : null;
  const totalQty = items.reduce((t, i) => t + (+i.qty || 0), 0);
  const discount = +bill.discount || 0, freight = +bill.freight || 0;

  const company = isReal(s.company_name) ? s.company_name : 'SHARMILA COTTON WEST';
  const addrLines = String(s.address || '').split('\n').map(l => l.trim().replace(/[,\s]+$/, '')).filter(Boolean);
  if (s.pincode && !addrLines.join(' ').includes(s.pincode)) {
    if (addrLines.length) addrLines[addrLines.length - 1] += `-${s.pincode}`; else addrLines.push(s.pincode);
  }
  const coState = s.state || stateName(s.state_code) || '';

  const party = pickLang(bill.party_name_gu, bill.party_name, lang);
  const partyState = bill.party_state || stateName(bill.party_state_code);
  const cityLine = [bill.party_city, bill.party_pincode].filter(Boolean).join(' - ');
  const partyLines = [...String(bill.party_address || '').split('\n'), cityLine].map(l => l.trim()).filter(Boolean);
  const posCode = bill.ship_state_code || bill.party_state_code || s.state_code;
  const phone = bill.party_phone || '';
  const [shipName, ...shipRest] = String(bill.ship_to || '').split('\n');
  const shipLines = [...shipRest, [bill.ship_state_code ? stateName(bill.ship_state_code) : '', bill.ship_pincode].filter(Boolean).join(' - ')]
    .map(l => l.trim()).filter(Boolean);

  const terms = termLines(isReal(s.terms) ? s.terms : '');
  const wm = bill.status === 'cancelled' ? 'CANCELLED' : bill.status === 'draft' ? 'DRAFT' : '';
  const showCS = sum ? sum.showCS : !+bill.is_igst;
  const showI = sum ? sum.showI : !!+bill.is_igst;

  return (
    <div className={`inv-page ${extra ? 'inv-copy-extra' : ''}`}>
      {wm && <div className={`wm ${bill.status === 'cancelled' ? 'cancel' : ''}`}>{wm}</div>}
      <div className="inv-top">
        <span />
        <span className="inv-head">
          {isReal(s.bill_header) && <span className="inv-blessing">{s.bill_header}</span>}
          <b className="inv-title">{taxed ? 'TAX INVOICE' : 'INVOICE'}</b>
        </span>
        <span className="inv-copy">{single ? '' : copy}</span>
      </div>

      <div className="frame">
        {/* Seller: everything from Settings */}
        <section className="seller">
          {/* Like the printed bill book: tax IDs left, mobile numbers right, name and address centred */}
          <div className="seller-l">
            <b>GSTIN : <Ph v={s.gstin} label="GSTIN" /></b>
            {sellerPan && <b>PAN NO : {sellerPan}</b>}
            <span>STATE : {coState} ({s.state_code || ''})</span>
            {isReal(s.email) && <span>{s.email}</span>}
          </div>
          <div className="seller-c">
            <img className="seller-logo" src={meldiMaLogo} alt="Meldi Maa" />
            <h1>{company.toUpperCase()}</h1>
            {lang !== 'en' && isReal(s.company_name_gu) && <div className="seller-gu" lang="gu">{s.company_name_gu}</div>}
            {addrLines.map((l, i) => <div key={i}>{l}{i < addrLines.length - 1 ? ',' : ''}</div>)}
          </div>
          <div className="seller-r">
            {phones.map((p, i) => <b key={i}>{i === 0 ? 'Mo. ' : ''}{p.replace(/^\+91 /, '')}</b>)}
          </div>
        </section>

        {/* Receiver + bill details */}
        <section className="rcv">
          <div className="rcv-l">
            <div className="cap">DETAIL OF RECEIVER (BILL TO )</div>
            <div className="pname" lang={party.main === bill.party_name_gu ? 'gu' : 'en'}>{party.main}</div>
            {party.sub && <div className="psub">{party.sub}</div>}
            {partyLines.map((l, i) => <div key={i} className="pl">{l}</div>)}
            <div className="pos"><b>PLACE OF SUPPLY :</b> {stateName(posCode)}</div>
            <KV k="STATE">{partyState}&nbsp; <b>STATE CODE :</b> {bill.party_state_code || ''}</KV>
            <KV k="PHONE">{phone && !isMobile(phone) ? phone : ''}</KV>
            <KV k="MOBILE">{isMobile(phone) ? prettyPhone(phone) : ''}</KV>
            <KV k="GST NO">{bill.party_gstin || ''}</KV>
            {panFromGstin(bill.party_gstin) && <KV k="PAN NO">{panFromGstin(bill.party_gstin)}</KV>}
          </div>
          <div className="rcv-r">
            <div className="billno">
              <div className="row"><b className="k">BILL NO</b><b className="c">:</b><b className="v big">{bill.bill_no}</b></div>
              <div className="row"><b className="k">BILL DATE</b><b className="c">:</b><span className="v">{date(bill.bill_date)}</span></div>
            </div>
            <div className="ship">
              <div className="cap">DETAIL OF CONSIGNEE (SHIP TO)</div>
              {bill.ship_to
                ? <><div className="sname">{shipName}</div>{shipLines.map((l, i) => <div key={i} className="pl">{l}</div>)}</>
                : <div className="pl muted">Same as receiver</div>}
              <div className="sgst">GST NO :</div>
            </div>
          </div>
        </section>

        {/* Items */}
        <section className="items-wrap">
          <table className="items">
            <colgroup>
              <col style={{ width: '8mm' }} /><col style={{ width: '19mm' }} /><col />
              <col style={{ width: '19mm' }} /><col style={{ width: '13mm' }} /><col style={{ width: '18mm' }} />
              <col style={{ width: '13mm' }} /><col style={{ width: '13mm' }} /><col style={{ width: '24mm' }} />
            </colgroup>
            <thead><tr>
              <th>Sr.<br />No.</th><th>HSN<br />CODE</th><th>DESCRIPTION</th><th>QTY</th><th>UOM</th>
              <th>RATE</th><th>DISC<br />%</th><th>GST<br />%</th><th>AMOUNT</th>
            </tr></thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={it.id || i}>
                  <td className="ctr">{i + 1}</td>
                  <td>{it.hsn || ''}</td>
                  <td className="d"><Desc gu={it.description_gu} en={it.description} lang={lang} /></td>
                  <td className="num">{qty(it.qty)}</td>
                  <td className="ctr">{it.unit}</td>
                  <td className="num">{money(it.rate)}</td>
                  <td className="num">{pct(0)}</td>
                  <td className="num">{pct(it.gst_rate)}</td>
                  <td className="num">{money(it.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="qtyrow"><span className="num">{qty(totalQty)}</span></div>
        </section>

        {/* HSN-wise tax + totals */}
        <section className="taxrow">
          <div className="hsn-box">
            {taxed && (
              <table className="hsn">
                <thead><tr>
                  <th>HSN/SAC CODE</th><th>TAX SCHEME</th><th className="num">AMOUNT</th>
                  {showCS && <><th className="num">SGST %</th><th className="num">AMT</th><th className="num">CGST %</th><th className="num">AMT</th></>}
                  {showI && <><th className="num">IGST %</th><th className="num">AMT</th></>}
                </tr></thead>
                <tbody>
                  {sum.rows.map(g => {
                    const half = sum.manual ? (g.taxable ? r2((g.cgst / g.taxable) * 100) : 0) : r2(g.rate / 2);
                    const halfS = sum.manual ? (g.taxable ? r2((g.sgst / g.taxable) * 100) : 0) : r2(g.rate - g.rate / 2);
                    const full = sum.manual ? (g.taxable ? r2((g.igst / g.taxable) * 100) : 0) : g.rate;
                    const scheme = sum.manual ? `GST @ ${pct(g.taxable ? (g.tax / g.taxable) * 100 : 0)}%` : `GST @ ${pct(g.rate)}%`;
                    return (
                      <tr key={g.hsn + g.rate}>
                        <td>{g.hsn}</td><td>{scheme}</td><td className="num">{money(g.taxable)}</td>
                        {showCS && <><td className="num">{pct(halfS)}</td><td className="num">{money(g.sgst)}</td><td className="num">{pct(half)}</td><td className="num">{money(g.cgst)}</td></>}
                        {showI && <><td className="num">{pct(full)}</td><td className="num">{money(g.igst)}</td></>}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr>
                  <td /><td>TOTAL :</td><td />
                  {showCS && <><td /><td className="num">{money(sum.totals.sgst)}</td><td /><td className="num">{money(sum.totals.cgst)}</td></>}
                  {showI && <><td /><td className="num">{money(sum.totals.igst)}</td></>}
                </tr></tfoot>
              </table>
            )}
            {bill.notes && <div className="notes"><b>NOTE :</b> {bill.notes}</div>}
          </div>
          <div className="totals">
            <div className="t-rows">
              <div className="t"><b>SUB TOTAL</b><span>{money(bill.subtotal)}</span></div>
              {discount > 0 && <div className="t"><b>LESS DISCOUNT</b><span>{money(discount)}</span></div>}
              {freight > 0 && <div className="t"><b>FREIGHT</b><span>{money(freight)}</span></div>}
              {(discount > 0 || freight > 0) && <div className="t"><b>TAXABLE VALUE</b><span>{money(bill.taxable_value)}</span></div>}
              {showCS && taxed && <><div className="t"><b>TOTAL SGST</b><span>{money(sgst)}</span></div><div className="t"><b>TOTAL CGST</b><span>{money(cgst)}</span></div></>}
              {showI && taxed && <div className="t"><b>TOTAL IGST</b><span>{money(igst)}</span></div>}
            </div>
            <div className="t ro"><b>ROUND OFF</b><span>{money(+bill.round_off || 0)}</span></div>
            <div className="grand"><b>BILL AMOUNT</b><b>{money(bill.total)}</b></div>
          </div>
        </section>

        {/* Transport + amounts in words */}
        <section className="trans">
          <div className="trans-l">
            <KV k="MODE OF TRANSPORT" bold>{modeName(bill.transport_mode) || ''}{bill.transporter_name ? ` · ${bill.transporter_name}` : ''}</KV>
            <KV k="VEHICLE REG. NO." bold>{bill.vehicle_no || ''}</KV>
            <div className="kv lr"><span className="k">L.R. /A.W. Bill NO</span><span className="c">:</span><span className="v">{bill.lr_no || ''}</span><span className="dt">DT : {date(bill.lr_date)}</span></div>
            <KV k="E-WAY BILL NO" bold>{bill.eway_bill_no ? ewb(bill.eway_bill_no) : ''}</KV>
          </div>
          <div className="trans-r">
            {taxed && <p><b>GST Amount In Words :</b> {amountInWords(tax)}</p>}
            <p><b>Bill Amount In Words :</b> {amountInWords(bill.total)}</p>
          </div>
        </section>

        {/* Terms, bank, signature */}
        <section className="foot">
          <div className="terms">
            <b>Terms &amp; Condition</b>
            {terms.length ? <ol>{terms.map((t, i) => <li key={i}>{t}</li>)}</ol> : <p className="ph">[Add terms in Settings → Bills]</p>}
            <b className="eoe">E. &amp; O. E.</b>
          </div>
          <div className="bank">
            <KV k="BANK" bold><Ph v={s.bank_name} label="Bank name" /></KV>
            <KV k="A/C NO" bold><Ph v={s.bank_account} label="Account no." /></KV>
            <KV k="BRANCH" bold><Ph v={s.bank_branch} label="Branch" /></KV>
            <KV k="IFSC" bold><Ph v={s.bank_ifsc} label="IFSC" /></KV>
          </div>
          <div className="sign">
            <b>For, {company.toUpperCase()}</b>
            <b>{isReal(s.signatory) ? s.signatory.toUpperCase() : 'Authorized Signatory'}</b>
          </div>
        </section>
      </div>
    </div>
  );
}

/** One page per copy. Extra copies are hidden on screen and appear only when printing. */
export default function BillDocument({ bill, settings: s = {}, copies }) {
  const n = copies || copyCount(s);
  return <>{COPY_LABELS.slice(0, n).map((label, i) => <Page key={label} bill={bill} s={s} copy={label} extra={i > 0} single={n === 1} />)}</>;
}
