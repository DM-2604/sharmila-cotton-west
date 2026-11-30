// Image upload to /api/uploads (R2). On 501 (storage not set up) the user pastes an image URL instead.
import { useRef, useState } from 'react';
import { api } from '../lib/api.js';

export default function ImageField({ value, onChange, folder = 'product' }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [noStorage, setNoStorage] = useState(false);
  const fileRef = useRef(null);
  async function upload(e) {
    const file = e.target.files?.[0]; if (!file) return;
    setBusy(true); setMsg('');
    const form = new FormData(); form.append('file', file); form.append('folder', folder);
    try { const r = await api('/api/uploads', { method: 'POST', form }); onChange(r.url); }
    catch (err) {
      if (err.status === 501) { setNoStorage(true); setMsg('Image storage is not set up on the server. Paste an image URL below instead.'); }
      else setMsg(err.message);
    } finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }
  return (
    <div className="img-field">
      <div className="prev">{value ? <img src={value} alt="Selected" /> : 'No image'}</div>
      <div style={{ display: 'grid', gap: 10 }}>
        {!noStorage && (
          <label className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }}>
            {busy ? 'Uploading…' : 'Upload image'}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={upload} hidden disabled={busy} />
          </label>
        )}
        <label className="field"><span>{noStorage ? 'Image URL' : 'or paste an image URL'}</span>
          <input type="url" value={value || ''} onChange={e => onChange(e.target.value)} placeholder="https://…" /></label>
        {msg && <div className={`alert ${noStorage ? 'alert-warn' : 'alert-error'}`} role="alert">{msg}</div>}
        {value && <button type="button" className="btn btn-danger btn-sm" style={{ justifySelf: 'start' }} onClick={() => onChange('')}>Remove image</button>}
      </div>
    </div>
  );
}
