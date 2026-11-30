import { SceneArt } from './CottonMark.jsx';

/** Friendly empty state with a product illustration (`art` = SceneArt kind). */
export default function EmptyState({ title, children, action, art = 'cotton' }) {
  return (
    <div className="empty">
      <div className="empty__art"><SceneArt kind={art} /></div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div className="empty__action">{action}</div>}
    </div>
  );
}
