// Styled drop-in replacement for <select> in the staff portal.
// Usage is the same as a native select: <Select value={v} onChange={e => set(e.target.value)}><option value="a">A</option></Select>
// The list opens in a floating panel (fixed position, so modals and scroll areas never clip it),
// with keyboard support: ↑/↓, Home/End, Enter/Space, Esc, Tab and type-to-jump.
import { Children, Fragment, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

function flattenOptions(children) {
  const out = [];
  const walk = nodes => Children.forEach(nodes, ch => {
    if (!isValidElement(ch)) return;
    if (ch.type === Fragment) return walk(ch.props.children);
    if (ch.type === 'option') {
      const label = Children.toArray(ch.props.children).join('');
      out.push({ value: ch.props.value !== undefined ? String(ch.props.value) : label, label, disabled: !!ch.props.disabled });
    } else if (ch.type === 'optgroup') walk(ch.props.children);
  });
  walk(children);
  return out;
}

export default function Select({ value, defaultValue, onChange, children, className = '', disabled, id, name, required,
  'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledby, style, title }) {
  const options = useMemo(() => flattenOptions(children), [children]);
  const [inner, setInner] = useState(defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? '');
  const current = value !== undefined && value !== null ? String(value) : inner;
  const selected = options.find(o => o.value === current) || options[0];
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const btn = useRef(null), list = useRef(null), typed = useRef({ s: '', t: 0 });
  const listId = useId();

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return;
    const want = Math.min(300, options.length * 40 + 12);
    const below = window.innerHeight - r.bottom - 8, above = r.top - 8;
    const up = below < want && above > below;
    setPos({ left: r.left, width: r.width, top: up ? undefined : r.bottom + 6, bottom: up ? window.innerHeight - r.top + 6 : undefined, max: Math.max(120, Math.min(300, up ? above : below)) });
  }, [options.length]);

  const openList = () => { if (disabled) return; place(); setActive(Math.max(0, options.findIndex(o => o.value === current))); setOpen(true); };
  const close = (focus = true) => { setOpen(false); if (focus) btn.current?.focus(); };
  const choose = i => {
    const o = options[i]; if (!o || o.disabled) return;
    if (value === undefined) setInner(o.value);
    if (o.value !== current) onChange?.({ target: { value: o.value, name }, currentTarget: { value: o.value, name } });
    close();
  };

  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return undefined;
    const outside = e => { if (!btn.current?.contains(e.target) && !list.current?.contains(e.target)) close(false); };
    const reflow = () => place();
    document.addEventListener('mousedown', outside);
    window.addEventListener('resize', reflow); window.addEventListener('scroll', reflow, true);
    return () => { document.removeEventListener('mousedown', outside); window.removeEventListener('resize', reflow); window.removeEventListener('scroll', reflow, true); };
  }, [open, place]);
  useEffect(() => { if (open && active >= 0) list.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  const move = d => setActive(a => {
    let i = a;
    for (let k = 0; k < options.length; k++) { i = (i + d + options.length) % options.length; if (!options[i].disabled) return i; }
    return a;
  });
  const onKey = e => {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openList(); }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') close(false);
    else if (e.key.length === 1) {
      const now = Date.now(); typed.current = { s: (now - typed.current.t < 700 ? typed.current.s : '') + e.key.toLowerCase(), t: now };
      const i = options.findIndex(o => o.label.toLowerCase().startsWith(typed.current.s)); if (i >= 0) setActive(i);
    }
  };

  return (
    <>
      <button type="button" ref={btn} id={id} name={name} title={title}
        className={`ui-select ${open ? 'open' : ''} ${className}`} style={style} disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-label={ariaLabel} aria-labelledby={ariaLabelledby} aria-required={required || undefined}
        onClick={() => (open ? close() : openList())} onKeyDown={onKey}>
        <span className="ui-select__value">{selected?.label ?? ''}</span>
        <svg className="ui-select__chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && pos && createPortal(
        <ul ref={list} id={listId} role="listbox" className="ui-select__list" tabIndex={-1}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, minWidth: pos.width, maxHeight: pos.max }}>
          {options.map((o, i) => (
            <li key={o.value + i} id={`${listId}-${i}`} role="option" aria-selected={o.value === current} aria-disabled={o.disabled || undefined}
              className={`ui-select__opt ${i === active ? 'active' : ''} ${o.value === current ? 'selected' : ''} ${o.disabled ? 'disabled' : ''}`}
              onMouseEnter={() => setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}>
              <span>{o.label}</span>
              {o.value === current && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>}
            </li>
          ))}
        </ul>, document.body)}
    </>
  );
}
