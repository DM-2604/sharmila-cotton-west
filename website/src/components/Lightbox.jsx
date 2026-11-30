import { useEffect, useCallback } from 'react';
import Icon from './Icon.jsx';
import { date } from '../lib/format.js';
import { pauseSmoothScroll } from '../pages/site/smooth.js';

export default function Lightbox({ items, index, onClose, onIndex }) {
  const item = items[index];
  const go = useCallback(d => onIndex((index + d + items.length) % items.length), [index, items.length, onIndex]);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    document.addEventListener('keydown', onKey);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; pauseSmoothScroll(true);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = o; pauseSmoothScroll(false); };
  }, [go, onClose]);
  if (!item) return null;
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image viewer" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <span className="lb-count">{index + 1} / {items.length}</span>
      <button className="lb-btn lb-close" onClick={onClose} aria-label="Close" autoFocus><Icon name="close" /></button>
      {items.length > 1 && <>
        <button className="lb-btn lb-prev" onClick={() => go(-1)} aria-label="Previous image"><Icon name="left" /></button>
        <button className="lb-btn lb-next" onClick={() => go(1)} aria-label="Next image"><Icon name="right" /></button>
      </>}
      <figure>
        <img src={item.image_url} alt={item.title || item.caption || 'Photo'} />
        {(item.title || item.caption || item.taken_on) && (
          <figcaption>{item.title && <b>{item.title}</b>}{item.caption}{item.taken_on && <span className="muted"> · {date(item.taken_on)}</span>}</figcaption>
        )}
      </figure>
    </div>
  );
}
