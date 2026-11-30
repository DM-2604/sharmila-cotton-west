import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import ProductCard from '../../components/ProductCard.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useApi } from '../../lib/useApi.js';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function Products() {
  const { t } = useLang();
  useTitle(t('products'), 'Cotton mattresses, cushions, foam mattresses, pillows and cotton from Sharmila Cotton West, Himatnagar, Gujarat.');
  const { data, loading, error } = useApi('/api/public/products', { auth: false });
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const products = data || [];
  const cats = useMemo(() => [...new Set(products.map(p => p.category).filter(Boolean))].sort(), [products]);
  const needle = q.trim().toLowerCase();
  const shown = products.filter(p =>
    (!cat || p.category === cat) &&
    (!needle || `${p.name} ${p.name_gu || ''} ${p.category || ''} ${p.description || ''}`.toLowerCase().includes(needle)));

  return (
    <>
      <PageHero eyebrow={t('catalogue')} title={t('ourProducts')} sub={t('productsSub')} scene="page-products" />

      <section className="pg-section">
        <div className="wrap">
          {products.length > 0 && (
            <div className="pg-toolbar">
              <div className="pg-chips" role="group" aria-label={t('filterCat')}>
                <button type="button" className={`pg-chip${!cat ? ' active' : ''}`} aria-pressed={!cat} onClick={() => setCat('')}>{t('all')}</button>
                {cats.map(c => (
                  <button type="button" key={c} className={`pg-chip${cat === c ? ' active' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>
                ))}
              </div>
              <label className="pg-search">
                <Icon name="search" size={17} />
                <span className="sr-only">{t('searchProducts')}</span>
                <input type="search" placeholder={t('searchProducts')} value={q} onChange={e => setQ(e.target.value)} />
              </label>
            </div>
          )}

          {loading ? <div className="spinner" role="status" aria-label={t('loading')} />
            : error ? <div className="alert alert-error">{t('productsError')}</div>
            : !products.length ? (
              <EmptyState art="page-products" title={t('productsSoon')} action={<Link to="/contact" className="btn btn-primary">{t('askProducts')}</Link>}>
                {t('productsSoonText')}
              </EmptyState>
            ) : !shown.length ? (
              <EmptyState art="page-gallery" title={t('noMatch')}>{t('noMatchText')}</EmptyState>
            ) : (
              <div className="pg-grid">
                {shown.map((p, i) => (
                  <Reveal key={p.id} delay={(i % 3) * 70}><ProductCard p={p} /></Reveal>
                ))}
              </div>
            )}
        </div>
      </section>
    </>
  );
}
