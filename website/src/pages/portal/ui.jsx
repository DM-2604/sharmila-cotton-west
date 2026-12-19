// Small building blocks shared by the portal screens.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import meldiMaLogo from '../../assets/branding/meldi-ma-logo.png';
import Icon from '../../components/Icon.jsx';

export function PageHead({ title, sub, eyebrow, back, children }) {
  return (
    <div className={`ph-head ${back ? 'has-back' : ''}`}>
      {back && <div className="ph-back">{back}</div>}
      <div className="ph-text">
        {eyebrow && <div className="ph-eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {sub && <p className="ph-sub">{sub}</p>}
      </div>
      {children && <div className="ph-actions">{children}</div>}
    </div>
  );
}

export function Empty({ icon, title, children, action, compact }) {
  return (
    <div className={`p-empty ${compact ? 'compact' : ''}`}>
      <div className="p-empty-art" aria-hidden="true">
        <span className="ring" />
        {icon ? <Icon name={icon} size={compact ? 22 : 28} /> : <MeldiMaLogo size={compact ? 34 : 46} />}
      </div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div className="p-empty-act">{action}</div>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, label, ...rest }) {
  return (
    <label className="p-search">
      <Icon name="search" size={18} />
      <input type="search" value={value} onChange={onChange} placeholder={placeholder} aria-label={label || placeholder} lang="gu" {...rest} />
    </label>
  );
}

/** Two-letter initials for an avatar (works for Gujarati too: first letter only). */
export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const a = [...parts[0]][0] || '';
  const b = parts.length > 1 ? [...parts[parts.length - 1]][0] || '' : '';
  return (a + b).toUpperCase();
}

export const Avatar = ({ name, tone = 0 }) => <span className={`p-avatar t${tone % 4}`} aria-hidden="true">{initials(name)}</span>;

/** Meldi Maa logo (staff panel and bills only; the public website keeps its own mark). */
export function MeldiMaLogo({ size = 40, className = '' }) {
  return <img src={meldiMaLogo} width={size} height={size} alt="Meldi Maa" className={`meldi-logo ${className}`} draggable="false" />;
}

/** Panel loader: the Meldi Maa logo inside a spinning sage ring. */
export function Loading({ size = 64, inline = false }) {
  return (
    <div className={`p-loader ${inline ? 'inline' : ''}`} role="status" aria-label="Loading" style={{ '--sz': `${size}px` }}>
      <span className="ring" aria-hidden="true" />
      <img src={meldiMaLogo} alt="" draggable="false" />
    </div>
  );
}

/** "← Back": history back when the user came from inside the app, otherwise the fallback route. */
export function BackButton({ fallback = '/portal/bills', label = 'Back', confirmMsg }) {
  const nav = useNavigate();
  const go = () => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    const idx = window.history.state?.idx;
    if (typeof idx === 'number' && idx > 0) nav(-1); else nav(fallback);
  };
  return <button type="button" className="btn btn-ghost btn-sm back-btn" onClick={go}><Icon name="left" size={17} stroke={2.2} />{label}</button>;
}

/** Warn before leaving a page with unsaved changes: browser close/reload and in-app link clicks. */
export function useUnsavedGuard(dirty, message = 'You have unsaved changes. Leave without saving?') {
  const ref = useRef(dirty); ref.current = dirty;
  useEffect(() => {
    const before = e => { if (ref.current) { e.preventDefault(); e.returnValue = ''; } };
    const click = e => {
      if (!ref.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      if (!window.confirm(message)) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('beforeunload', before);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', before); document.removeEventListener('click', click, true); };
  }, [message]);
}

/** Scales an A4 bill (210mm ≈ 794px) down to fit its container on screen. Print always uses 100%. */
export function FitPage({ children, className = '' }) {
  const ref = useRef(null);
  const [z, setZ] = useState(1);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const fit = () => { const w = el.clientWidth; setZ(w ? Math.min(1, w / 794) : 1); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className={`fit-page ${className}`} style={{ '--fit': z }}>{children}</div>;
}
