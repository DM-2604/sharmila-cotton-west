// Image picker for products and gallery: click or drag-and-drop a photo, it is resized in the
// browser (max 1600 px, WebP/JPEG) and uploaded to /api/uploads. A pasted image link also works.
// If the server has no image storage (501) the user is asked for a link instead.
import { useRef, useState } from 'react';
import { api } from '../lib/api.js';

const MAX_SIDE = 1600;

// Shrink large photos before upload so storage stays small and pages load fast.
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;            // keep GIF/AVIF as they are
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 600 * 1024) return file;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const type = file.type === 'image/png' ? 'image/webp' : file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  const blob = await new Promise(r => c.toBlob(r, type, 0.85));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.\w+$/, type === 'image/jpeg' ? '.jpg' : '.webp'), { type });
}

export default function ImageField({ value, onChange, folder = 'product' }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [noStorage, setNoStorage] = useState(false);
  const [drag, setDrag] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const fileRef = useRef(null);

  async function upload(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setMsg('Please choose an image file (JPG, PNG or WEBP).'); return; }
    setBusy(true); setMsg('');
    try {
      const small = await shrink(file);
      const form = new FormData(); form.append('file', small); form.append('folder', folder);
      const r = await api('/api/uploads', { method: 'POST', form });
      onChange(r.url);
    } catch (err) {
      if (err.status === 501) { setNoStorage(true); setShowUrl(true); setMsg('Photo upload is not switched on for this server yet. Paste an image link instead.'); }
      else setMsg(err.message || 'Upload failed. Please try again.');
    } finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }

  const onDrop = e => { e.preventDefault(); setDrag(false); if (!noStorage) upload(e.dataTransfer.files?.[0]); };

  return (
    <div className="imgf">
      {!noStorage && (
        <div className={`imgf-drop ${drag ? 'drag' : ''} ${value ? 'has' : ''} ${busy ? 'busy' : ''}`}
          onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
          onClick={() => !busy && fileRef.current?.click()} role="button" tabIndex={0}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}
          aria-label={value ? 'Change photo' : 'Upload photo'}>
          {value
            ? <><img src={value} alt="Selected" /><span className="imgf-over">{busy ? 'Uploading…' : 'Change photo'}</span></>
            : <div className="imgf-empty">
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 16l4.5-4.5a2 2 0 0 1 2.8 0L16 16M14 14l1.5-1.5a2 2 0 0 1 2.8 0L20 14" /><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="9" r="1.6" /></svg>
                <b>{busy ? 'Uploading…' : 'Click or drop a photo here'}</b>
                <small>JPG, PNG or WEBP · resized automatically</small>
              </div>}
          {busy && <span className="imgf-spin" aria-hidden="true" />}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden disabled={busy}
            onChange={e => upload(e.target.files?.[0])} />
        </div>
      )}
      {noStorage && value && <div className="imgf-drop has static"><img src={value} alt="Selected" /></div>}

      <div className="imgf-actions">
        {value && <button type="button" className="btn btn-ghost btn-sm imgf-remove" onClick={() => onChange('')}>Remove photo</button>}
        {!noStorage && !showUrl && <button type="button" className="imgf-link" onClick={() => setShowUrl(true)}>or use an image link</button>}
      </div>
      {(showUrl || noStorage) && (
        <label className="field"><span>Image link</span>
          <input type="url" value={value || ''} onChange={e => onChange(e.target.value)} placeholder="https://…" /></label>
      )}
      {msg && <div className={`alert ${noStorage ? 'alert-warn' : 'alert-error'}`} role="alert">{msg}</div>}
    </div>
  );
}
