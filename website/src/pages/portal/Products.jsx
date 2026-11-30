import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi, useDebounced } from '../../lib/useApi.js';
import { money } from '../../lib/format.js';
import { searchKey, biLabel } from '../../lib/text.js';
import { UNITS } from '../../lib/states.js';
import Modal from '../../components/Modal.jsx';
import ImageField from '../../components/ImageField.jsx';
import BiNameFields from '../../components/BiNameFields.jsx';
import Icon from '../../components/Icon.jsx';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { Empty, PageHead, SearchInput } from './ui.jsx';
import Select from '../../components/Select.jsx';

const EMPTY = { name: '', name_gu: '', category: '', description: '', hsn: '', unit: 'KGS', rate: '', gst_rate: '', image_url: '', show_on_website: 1, sort_order: 0 };

function ProductForm({ initial, categories, onClose, onSaved }) {
  const [f, setF] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ''])) }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));
  async function save(e) {
    e?.preventDefault(); setErr('');
    if (!f.name.trim() && !f.name_gu.trim()) return setErr('Enter the product name in English or Gujarati.');
    if (f.hsn && !/^\d{4,8}$/.test(String(f.hsn).trim())) return setErr('HSN should be 4 to 8 digits.');
    setBusy(true);
    const body = { name: f.name, name_gu: f.name_gu, category: f.category, description: f.description, hsn: String(f.hsn || ''), unit: f.unit,
      rate: Number(f.rate) || 0, gst_rate: Number(f.gst_rate) || 0, image_url: f.image_url, show_on_website: f.show_on_website ? 1 : 0, sort_order: Number(f.sort_order) || 0 };
    try {
      onSaved(initial.id ? await api(`/api/products/${initial.id}`, { method: 'PUT', body }) : await api('/api/products', { method: 'POST', body }));
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={initial.id ? 'Edit product' : 'New product'} onClose={onClose} wide
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button></>}>
      <form className="form-grid-2" onSubmit={save}>
        <BiNameFields value={f} onChange={v => setF(s => ({ ...s, name: v.name, name_gu: v.name_gu }))} kind="product" idPrefix="prod" />
        <label className="field"><span>Category</span><input value={f.category} onChange={set('category')} list="cat-list" /><datalist id="cat-list">{categories.map(c => <option key={c} value={c} />)}</datalist></label>
        <label className="field"><span>Unit</span><Select value={f.unit} onChange={set('unit')}>{[...new Set([...UNITS, f.unit])].map(u => <option key={u}>{u}</option>)}</Select></label>
        <label className="field"><span>Default rate (₹)</span><input type="number" min="0" step="0.01" value={f.rate} onChange={set('rate')} /></label>
        <label className="field"><span>HSN code <span className="muted" style={{ fontWeight: 400 }}>(needed for e-way bill)</span></span><input value={f.hsn} onChange={set('hsn')} inputMode="numeric" maxLength={8} /></label>
        <label className="field"><span>GST %</span><Select value={String(f.gst_rate || 0)} onChange={set('gst_rate')}>{['0', '0.25', '1.5', '3', '5', '12', '18', '28'].map(r => <option key={r} value={r}>{r}%</option>)}</Select></label>
        <label className="field"><span>Display order</span><input type="number" value={f.sort_order} onChange={set('sort_order')} /></label>
        <label className="field span-all"><span>Description (shown on the website)</span><textarea rows={3} value={f.description} onChange={set('description')} /></label>
        <div className="field span-all"><span className="label">Product image</span><ImageField value={f.image_url} onChange={v => setF(s => ({ ...s, image_url: v }))} folder="product" /></div>
        <label className="check span-all"><input type="checkbox" checked={!!Number(f.show_on_website)} onChange={e => setF(s => ({ ...s, show_on_website: e.target.checked ? 1 : 0 }))} /> Show on website</label>
        {err && <div className="alert alert-error span-all" role="alert">{err}</div>}
        <button hidden />
      </form>
    </Modal>
  );
}

export default function Products() {
  usePortalTitle('Products');
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const { data, loading, error, reload, setData } = useApi('/api/products', { query: { q: dq.trim() || undefined } });
  const [edit, setEdit] = useState(null);
  useEffect(() => { if (sp.get('new')) { setEdit({}); setSp({}, { replace: true }); } }, [sp, setSp]);
  const all = data || [];
  const words = searchKey(q).split(' ').filter(Boolean);
  const list = all.filter(p => { const h = searchKey(`${p.name} ${p.name_gu || ''} ${p.category || ''} ${p.hsn || ''}`); return words.every(w => h.includes(w)); });
  const categories = [...new Set(all.map(p => p.category).filter(Boolean))];
  async function toggleWeb(p) {
    const v = p.show_on_website ? 0 : 1;
    setData(l => l.map(x => (x.id === p.id ? { ...x, show_on_website: v } : x)));
    try { await api(`/api/products/${p.id}`, { method: 'PUT', body: { show_on_website: v } }); }
    catch (e) { toast(e.message, true); reload(); }
  }
  async function del(p) {
    if (!window.confirm(`Delete product “${p.name}”?`)) return;
    try { await api(`/api/products/${p.id}`, { method: 'DELETE' }); toast('Product deleted'); reload(); } catch (e) { toast(e.message, true); }
  }
  const missingHsn = all.filter(p => !p.hsn).length;
  return (
    <>
      <PageHead title="Products" sub={data ? `${all.length} product${all.length === 1 ? '' : 's'}${missingHsn ? ` · ${missingHsn} without HSN` : ''}` : 'Products for bills and the website'}>
        <button className="btn btn-primary btn-sm" onClick={() => setEdit({})}><Icon name="plus" size={16} /> New product</button>
      </PageHead>
      <div className="toolbar">
        <SearchInput value={q} onChange={e => setQ(e.target.value)} placeholder="Search name (ગુજરાતી / English), category, HSN" label="Search products" />
      </div>
      {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error.message}</div>}
      <div className="table-card">
        <div className="table-wrap">
          <table className="tbl tbl-stack">
            <thead><tr><th>Product</th><th>Category</th><th>HSN</th><th>Unit</th><th className="num">Rate (₹)</th><th className="num">GST</th><th>On website</th><th className="num">Actions</th></tr></thead>
            <tbody>
              {loading && !all.length ? <tr><td colSpan={8}><div className="spinner" /></td></tr>
                : !list.length ? <tr><td colSpan={8}><Empty icon="box" title={q ? 'No products match' : 'No products yet'}
                    action={!q && <button className="btn btn-primary btn-sm" onClick={() => setEdit({})}><Icon name="plus" size={16} /> Add first product</button>}>
                    {q ? 'Try another word or the other script.' : 'Products fill bill items with rate, HSN and GST in one click.'}</Empty></td></tr>
                : list.map(p => (
                  <tr key={p.id}>
                    <td className="stack-title"><div className="party-cell">
                      {p.image_url ? <img className="thumb" src={p.image_url} alt="" /> : <span className="thumb thumb-empty"><Icon name="box" size={18} /></span>}
                      <div style={{ minWidth: 0 }}><span className="one-line cell-main" title={biLabel(p.name_gu, p.name)}>{biLabel(p.name_gu, p.name)}</span></div></div></td>
                    <td data-label="Category">{p.category || '—'}</td>
                    <td data-label="HSN">{p.hsn || <span className="badge pb pb-rose">Missing</span>}</td>
                    <td data-label="Unit">{p.unit}</td>
                    <td data-label="Rate (₹)" className="num">{money(p.rate)}</td>
                    <td data-label="GST" className="num">{p.gst_rate}%</td>
                    <td data-label="On website"><label className="switch"><input type="checkbox" checked={!!p.show_on_website} onChange={() => toggleWeb(p)} aria-label={`Show ${p.name} on website`} /><span /></label></td>
                    <td className="stack-actions"><div className="row-actions">
                      <button className="btn btn-ghost btn-sm" onClick={() => setEdit(p)} aria-label={`Edit ${p.name}`}><Icon name="edit" size={15} /> Edit</button>
                      <button className="btn btn-danger btn-sm btn-icon" onClick={() => del(p)} aria-label={`Delete ${p.name}`} title="Delete"><Icon name="trash" size={16} /></button>
                    </div></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
      {edit && <ProductForm initial={edit} categories={categories} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast('Product saved'); reload(); }} />}
    </>
  );
}
