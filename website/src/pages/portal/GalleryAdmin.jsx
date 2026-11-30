import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { date } from '../../lib/format.js';
import { biLabel } from '../../lib/text.js';
import Modal from '../../components/Modal.jsx';
import ImageField from '../../components/ImageField.jsx';
import Icon from '../../components/Icon.jsx';
import { useToast } from '../../components/Toast.jsx';
import { usePortalTitle } from './PortalLayout.jsx';
import { Empty, PageHead } from './ui.jsx';
import Select from '../../components/Select.jsx';

const EMPTY = { type: 'memory', title: '', caption: '', album: '', image_url: '', product_id: '', taken_on: '', sort_order: 0 };

function GalleryForm({ initial, albums, products, onClose, onSaved }) {
  const [f, setF] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ''])) }));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));
  async function save(e) {
    e?.preventDefault(); setErr('');
    if (!f.image_url) return setErr('Please upload an image or paste an image URL.');
    setBusy(true);
    const body = { type: f.type, title: f.title, caption: f.caption, album: f.album, image_url: f.image_url,
      product_id: f.type === 'product' && f.product_id ? Number(f.product_id) : null, taken_on: f.taken_on, sort_order: Number(f.sort_order) || 0 };
    try { onSaved(initial.id ? await api(`/api/gallery/${initial.id}`, { method: 'PUT', body }) : await api('/api/gallery', { method: 'POST', body })); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={initial.id ? 'Edit photo' : 'Add photo'} onClose={onClose} wide
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save photo'}</button></>}>
      <form className="form-grid-2" onSubmit={save}>
        <div className="field span-all"><span className="label">Image *</span><ImageField value={f.image_url} onChange={v => setF(s => ({ ...s, image_url: v }))} folder={f.type} /></div>
        <label className="field"><span>Type</span><Select value={f.type} onChange={set('type')}><option value="memory">Memory (Memories page)</option><option value="product">Product photo (Gallery page)</option></Select></label>
        <label className="field"><span>{f.type === 'memory' ? 'Album' : 'Category / album'}</span><input value={f.album} onChange={set('album')} list="album-list" placeholder={f.type === 'memory' ? 'e.g. Diwali 2026' : 'e.g. Cotton bales'} /><datalist id="album-list">{albums.map(a => <option key={a} value={a} />)}</datalist></label>
        <label className="field"><span>Title</span><input value={f.title} onChange={set('title')} /></label>
        <label className="field"><span>Date taken</span><input type="date" value={f.taken_on} onChange={set('taken_on')} /></label>
        {f.type === 'product' && <label className="field"><span>Linked product (optional)</span><Select value={f.product_id} onChange={set('product_id')}><option value="">None</option>{products.map(p => <option key={p.id} value={p.id}>{biLabel(p.name_gu, p.name)}</option>)}</Select></label>}
        <label className="field"><span>Display order</span><input type="number" value={f.sort_order} onChange={set('sort_order')} /></label>
        <label className="field span-all"><span>Caption</span><textarea rows={2} value={f.caption} onChange={set('caption')} /></label>
        {err && <div className="alert alert-error span-all" role="alert">{err}</div>}
        <button hidden />
      </form>
    </Modal>
  );
}

export default function GalleryAdmin() {
  usePortalTitle('Gallery');
  const toast = useToast();
  const [type, setType] = useState('');
  const { data, loading, error, reload } = useApi('/api/gallery', { query: { type: type || undefined } });
  const products = useApi('/api/products');
  const [edit, setEdit] = useState(null);
  const list = data || [];
  const albums = [...new Set(list.map(g => g.album).filter(Boolean))];
  async function del(g) {
    if (!window.confirm('Delete this photo from the website?')) return;
    try { await api(`/api/gallery/${g.id}`, { method: 'DELETE' }); toast('Photo deleted'); reload(); } catch (e) { toast(e.message, true); }
  }
  const counts = { memory: list.filter(g => g.type === 'memory').length, product: list.filter(g => g.type === 'product').length };
  return (
    <>
      <PageHead title="Gallery & memories" sub="Product photos show on the Gallery page; memories on the Memories page.">
        <button className="btn btn-primary btn-sm" onClick={() => setEdit({ type: type || 'memory' })}><Icon name="plus" size={16} /> Add photo</button>
      </PageHead>
      <div className="toolbar">
        <div className="seg" role="group" aria-label="Filter by type">
          {[['', 'All'], ['memory', 'Memories'], ['product', 'Product photos']].map(([v, l]) => <button key={v} type="button" aria-pressed={type === v} onClick={() => setType(v)}>{l}</button>)}
        </div>
        {!type && list.length > 0 && <span className="muted" style={{ fontSize: '.84rem', marginLeft: 'auto', paddingRight: 8 }}>{counts.product} product · {counts.memory} memories</span>}
      </div>
      {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error.message}</div>}
      {loading && !list.length ? <div className="spinner" /> : !list.length ? (
        <div className="card"><Empty icon="image" title="No photos yet" action={<button className="btn btn-primary btn-sm" onClick={() => setEdit({ type: type || 'memory' })}><Icon name="plus" size={16} /> Add photo</button>}>
          Add product photos for the Gallery page and memories for the Memories page.</Empty></div>
      ) : (
        <div className="gallery-admin">
          {list.map(g => (
            <div className="g-card" key={g.id}>
              <div className="img"><img src={g.image_url} alt={g.title || ''} loading="lazy" />
                <span className={`badge pb ${g.type === 'memory' ? 'pb-sand' : 'pb-sage'}`}>{g.type === 'memory' ? 'Memory' : 'Product'}</span></div>
              <div className="b"><b>{g.title || <span className="muted">Untitled</span>}</b>
                <span className="muted">{[g.album, date(g.taken_on)].filter(Boolean).join(' · ') || '—'}</span></div>
              <div className="acts"><button className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={() => setEdit(g)}><Icon name="edit" size={15} /> Edit</button>
                <button className="btn btn-danger btn-sm btn-icon" onClick={() => del(g)} aria-label="Delete photo" title="Delete"><Icon name="trash" size={16} /></button></div>
            </div>
          ))}
        </div>
      )}
      {edit && <GalleryForm initial={edit} albums={albums} products={products.data || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast('Photo saved'); reload(); }} />}
    </>
  );
}
