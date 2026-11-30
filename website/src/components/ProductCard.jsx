import CottonMark from './CottonMark.jsx';
import { useLang } from '../lib/i18n.jsx';

export default function ProductCard({ p }) {
  const { t, lang } = useLang();
  // Selected language first, the other one underneath
  const main = lang === 'gu' && p.name_gu ? p.name_gu : p.name;
  const sub = lang === 'gu' ? p.name : p.name_gu;
  return (
    <article className="product-card">
      <div className="img">
        {p.image_url ? <img src={p.image_url} alt={main} loading="lazy" /> : <div className="noimg"><CottonMark size={72} /></div>}
      </div>
      <div className="body">
        <h3 lang={lang === 'gu' && p.name_gu ? 'gu' : 'en'}>{main}</h3>
        {sub && sub !== main && <div lang={lang === 'gu' ? 'en' : 'gu'} style={{ color: 'var(--seed)', fontWeight: 500, marginTop: -2 }}>{sub}</div>}
        {p.description && <p>{p.description}</p>}
        <div className="meta">
          {p.category ? <span className="badge">{p.category}</span> : <span />}
          {p.unit && <span className="muted" style={{ fontSize: '.82rem' }}>{t('soldIn', { unit: p.unit })}</span>}
        </div>
      </div>
    </article>
  );
}
