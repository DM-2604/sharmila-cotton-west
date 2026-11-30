import { useMemo, useState } from 'react';
import Lightbox from '../../components/Lightbox.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useApi } from '../../lib/useApi.js';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function Gallery() {
  useTitle('Gallery', 'Product photo gallery – Sharmila Cotton West.');
  const gallery = useApi('/api/public/gallery', { auth: false, query: { type: 'product' } });
  const products = useApi('/api/public/products', { auth: false });
  const [cat, setCat] = useState('');
  const [open, setOpen] = useState(-1);

  // Product photos from the gallery plus each product's main image (deduplicated by URL)
  const images = useMemo(() => {
    const out = [], seen = new Set();
    for (const p of products.data || []) if (p.image_url && !seen.has(p.image_url)) {
      seen.add(p.image_url); out.push({ id: `p${p.id}`, image_url: p.image_url, title: p.name, caption: p.description, category: p.category || '' });
    }
    for (const g of gallery.data || []) if (!seen.has(g.image_url)) {
      seen.add(g.image_url); out.push({ ...g, category: g.album || '' });
    }
    return out;
  }, [gallery.data, products.data]);
  const cats = [...new Set(images.map(i => i.category).filter(Boolean))].sort();
  const shown = images.filter(i => !cat || i.category === cat);
  const loading = gallery.loading || products.loading;

  return (
    <>
      <PageHero eyebrow="Gallery" title="Product gallery">A closer look at our products.</PageHero>
      <section className="section">
        <div className="wrap">
          {cats.length > 0 && (
            <div className="chips" role="group" aria-label="Filter by category" style={{ marginBottom: 26 }}>
              <button className="chip" aria-pressed={!cat} onClick={() => setCat('')}>All</button>
              {cats.map(c => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
            </div>
          )}
          {loading ? <div className="spinner" role="status" aria-label="Loading" />
            : !shown.length ? <EmptyState title="Photos coming soon">Product photos will appear here once they are added.</EmptyState>
            : (
              <div className="photo-grid">
                {shown.map((img, i) => (
                  <Reveal key={img.id} delay={(i % 4) * 60}>
                    <button className="photo" onClick={() => setOpen(i)} aria-label={`View ${img.title || 'photo'}`}>
                      <img src={img.image_url} alt={img.title || 'Product photo'} loading="lazy" />
                      {img.title && <span className="cap">{img.title}</span>}
                    </button>
                  </Reveal>
                ))}
              </div>
            )}
        </div>
      </section>
      {open >= 0 && <Lightbox items={shown} index={open} onIndex={setOpen} onClose={() => setOpen(-1)} />}
    </>
  );
}
