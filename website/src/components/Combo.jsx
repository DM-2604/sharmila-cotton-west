// Accessible searchable dropdown (combobox).
// Options are ONE line: label (e.g. "રમેશભાઈ પટેલ · Rameshbhai Patel") + muted meta (city) at the end, ellipsis on overflow.
// Search matches both scripts client-side (case-insensitive, whitespace-normalised) and can also ask the server (`remote`).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { searchKey } from '../lib/text.js';

export default function Combo({ items, text, onText, onSelect, getLabel, getMeta, getSearch, remote, placeholder,
  createLabel, onCreate, ariaLabel, inputId, max = 60, invalid }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [remoteHits, setRemoteHits] = useState([]);
  const listId = useId();
  const wrap = useRef(null);
  const [pos, setPos] = useState(null);
  // The list is position:fixed so it is never clipped by scrolling tables/modals
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = wrap.current?.getBoundingClientRect(); if (!r) return;
      const below = window.innerHeight - r.bottom;
      const up = below < 240 && r.top > below;
      setPos({ left: r.left, width: Math.max(r.width, 260), ...(up ? { bottom: window.innerHeight - r.top + 4, maxHeight: Math.min(280, r.top - 12) } : { top: r.bottom + 4, maxHeight: Math.min(280, below - 12) }) });
    };
    place();
    window.addEventListener('scroll', place, true); window.addEventListener('resize', place);
    return () => { window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [open]);
  const q = searchKey(text);
  const hay = it => searchKey(`${getLabel(it)} ${getMeta?.(it) || ''} ${getSearch?.(it) || ''}`);

  // Server-side search (q param matches English + Gujarati), debounced
  useEffect(() => {
    if (!remote || !open || !q) { setRemoteHits([]); return; }
    let live = true;
    const t = setTimeout(() => remote(q).then(r => live && setRemoteHits(r || [])).catch(() => {}), 250);
    return () => { live = false; clearTimeout(t); };
  }, [q, open, remote]);

  const filtered = useMemo(() => {
    const all = items || [];
    const words = q ? q.split(' ') : [];
    const local = words.length ? all.filter(it => { const h = hay(it); return words.every(w => h.includes(w)); }) : all;
    const seen = new Set(local.map(i => i.id));
    return [...local, ...remoteHits.filter(r => !seen.has(r.id))].slice(0, max);
  }, [items, q, remoteHits, max]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = onCreate ? [...filtered, { __create: true }] : filtered;
  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    if (!open) return;
    const off = e => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', off); return () => document.removeEventListener('mousedown', off);
  }, [open]);
  const choose = o => { setOpen(false); if (o.__create) onCreate(text); else onSelect(o); };
  const onKey = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, options.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && open && options[active]) { e.preventDefault(); choose(options[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <div className="combo" ref={wrap}>
      <input id={inputId} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-label={ariaLabel}
        aria-invalid={invalid || undefined} autoComplete="off" value={text || ''} placeholder={placeholder} lang="gu"
        onChange={e => { onText(e.target.value); setOpen(true); }} onFocus={e => { setOpen(true); e.target.select(); }} onKeyDown={onKey}
        aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined} />
      {open && options.length > 0 && (
        <ul className="combo-list" role="listbox" id={listId} style={pos || undefined}>
          {options.map((o, i) => (
            <li key={o.__create ? '__create' : o.id ?? i} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={e => { e.preventDefault(); choose(o); }} onMouseEnter={() => setActive(i)} className={o.__create ? 'create' : ''}
              title={o.__create ? undefined : [getLabel(o), getMeta?.(o)].filter(Boolean).join(' · ')}>
              {o.__create ? <span className="opt-main">{createLabel}{text ? `: “${text}”` : ''}</span>
                : <><span className="opt-main">{getLabel(o)}</span>{getMeta?.(o) && <span className="opt-meta">{getMeta(o)}</span>}</>}
            </li>
          ))}
        </ul>
      )}
      {open && !options.length && q && <ul className="combo-list" style={pos || undefined}><li aria-disabled="true" className="muted">No matches</li></ul>}
    </div>
  );
}
