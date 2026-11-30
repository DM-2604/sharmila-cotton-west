import CottonMark from './CottonMark.jsx';
export default function EmptyState({ title, children, action }) {
  return (
    <div className="empty">
      <div className="art"><CottonMark size={92} /></div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div style={{ marginTop: 18 }}>{action}</div>}
    </div>
  );
}
