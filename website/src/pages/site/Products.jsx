import { useMemo, useState } from 'react';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import ProductCard from '../../components/ProductCard.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useApi } from '../../lib/useApi.js';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { Link } from 'react-router-dom';

export default function Products() {
  useTitle('Products', 'Cotton products from Sharmila Cotton West, Himatnagar, Gujarat.');
  const { data, loading, error } = useApi('/api/public/products', { auth: false });
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const products = data || [];
  const cats = useMemo(() => [...new Set(products.map(p => p.category).filter(Boolean))].sort(), [products]);
  const shown = products.filter(p => (!cat || p.category === cat) &&
    (!q || `${p.name} ${p.category || ''} ${p.description || ''}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <PageHero eyebrow="Catalogue" title="Our products">Browse our range. Contact us for current availability, rates and quantities.</PageHero>
      <section className="section">
        <div className="wrap">
          {products.length > 0 && (
            <div className="toolbar">
              <div className="chips" role="group" aria-label="Filter by category">
                <button className="chip" aria-pressed={!cat} onClick={() => setCat('')}>All</button>
                {cats.map(c => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
              </div>
              <label className="search field">
                <span className="sr-only">Search products</span>
                <Icon name="search" size={18} />
                <input type="search" placeholder="Search products" value={q} onChange={e => setQ(e.target.value)} />
              </label>
            </div>
          )}
          {loading ? <div className="spinner" role="status" aria-label="Loading" />
            : error ? <div className="alert alert-error">Could not load products. Please try again later.</div>
            : !products.length ? <EmptyState title="Products coming soon" action={<Link to="/contact" className="btn btn-primary">Ask about products</Link>}>Our catalogue is being prepared. Please contact us for what is currently available.</EmptyState>
            : !shown.length ? <EmptyState title="No matching products">Try a different search or category.</EmptyState>
            : <div className="grid grid-3">{shown.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 80}><ProductCard p={p} /></Reveal>)}</div>}
        </div>
      </section>
    </>
  );
}
