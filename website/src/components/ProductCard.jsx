import CottonMark from './CottonMark.jsx';
export default function ProductCard({ p }) {
  return (
    <article className="product-card">
      <div className="img">
        {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" /> : <div className="noimg"><CottonMark size={72} /></div>}
      </div>
      <div className="body">
        <h3>{p.name}</h3>
        {p.name_gu && p.name_gu !== p.name && <div lang="gu" style={{ color: 'var(--seed)', fontWeight: 500, marginTop: -2 }}>{p.name_gu}</div>}
        {p.description && <p>{p.description}</p>}
        <div className="meta">
          {p.category ? <span className="badge">{p.category}</span> : <span />}
          {p.unit && <span className="muted" style={{ fontSize: '.82rem' }}>Sold in {p.unit}</span>}
        </div>
      </div>
    </article>
  );
}
