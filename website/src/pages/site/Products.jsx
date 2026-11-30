import { useMemo, useState } from 'react';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import ProductCard from '../../components/ProductCard.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useApi } from '../../lib/useApi.js';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { Link } from 'react-router-dom';
import { useLang } from '../../lib/i18n.jsx';

export default function Products() {
  const { t } = useLang();
  useTitle(t('products'), 'Cotton products from Sharmila Cotton West, Himatnagar, Gujarat.');
  const { data, loading, error } = useApi('/api/public/products', { auth: false });
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const products = data || [];
  const cats = useMemo(() => [...new Set(products.map(p => p.category).filter(Boolean))].sort(), [products]);
  const shown = products.filter(p => (!cat || p.category === cat) &&
    (!q || `${p.name} ${p.name_gu || ''} ${p.category || ''} ${p.description || ''}`.toLowerCase().includes(q.trim().toLowerCase())));

  return (
    <>
      <PageHero eyebrow={t('catalogue')} title={t('ourProducts')} art="carousel">{t('productsSub')}</PageHero>
      <section className="section">
        <div className="wrap">
          {products.length > 0 && (
            <div className="toolbar">
              <div className="chips" role="group" aria-label={t('filterCat')}>
                <button className="chip" aria-pressed={!cat} onClick={() => setCat('')}>{t('all')}</button>
                {cats.map(c => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
              </div>
              <label className="search field">
                <span className="sr-only">{t('searchProducts')}</span>
                <Icon name="search" size={18} />
                <input type="search" placeholder={t('searchProducts')} value={q} onChange={e => setQ(e.target.value)} />
              </label>
            </div>
          )}
          {loading ? <div className="spinner" role="status" aria-label={t('loading')} />
            : error ? <div className="alert alert-error">{t('productsError')}</div>
            : !products.length ? <EmptyState title={t('productsSoon')} action={<Link to="/contact" className="btn btn-primary">{t('askProducts')}</Link>}>{t('productsSoonText')}</EmptyState>
            : !shown.length ? <EmptyState title={t('noMatch')}>{t('noMatchText')}</EmptyState>
            : <div className="grid grid-3">{shown.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 80}><ProductCard p={p} /></Reveal>)}</div>}
        </div>
      </section>
    </>
  );
}
