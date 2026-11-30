// Small building blocks shared by the portal screens.
import CottonMark from '../../components/CottonMark.jsx';
import Icon from '../../components/Icon.jsx';

export function PageHead({ title, sub, eyebrow, children }) {
  return (
    <div className="ph-head">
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
        {icon ? <Icon name={icon} size={compact ? 22 : 28} /> : <CottonMark size={compact ? 34 : 46} />}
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

export const Loading = () => <div className="spinner" role="status" aria-label="Loading" />;
