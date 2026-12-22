import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Lightbox from '../../components/Lightbox.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useApi } from '../../lib/useApi.js';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function Gallery() {
  const { t, pick } = useLang();
  useTitle(t('gallery'), 'Photo gallery of cotton mattresses, cushions, pillows and cotton from Sharmila Cotton West, Himatnagar, Gujarat.');
  const gallery = useApi('/api/public/gallery', { auth: false, query: { type: 'product' } });
  const products = useApi('/api/public/products', { auth: false });
  const [cat, setCat] = useState('');
  const [open, setOpen] = useState(-1);

  // Product photos from the gallery plus each product's main image (deduplicated by URL)
  const images = useMemo(() => {
    const out = [], seen = new Set();
    for (const p of products.data || []) {
      if (p.image_url && !seen.has(p.image_url)) {
        seen.add(p.image_url);
        out.push({ id: `p${p.id}`, image_url: p.image_url, title: pick(p.name, p.name_gu), caption: p.description, category: p.category || '' });
      }
    }
    for (const g of gallery.data || []) {
      if (!seen.has(g.image_url)) { seen.add(g.image_url); out.push({ ...g, category: g.album || '' }); }
    }
    return out;
  }, [gallery.data, products.data, pick]);

  const cats = [...new Set(images.map(i => i.category).filter(Boolean))].sort();
  const shown = images.filter(i => !cat || i.category === cat);
  const loading = gallery.loading || products.loading;

  return (
    <>
      <PageHero eyebrow={t('gallery')} title={t('productGallery')} sub={t('gallerySub')} scene="page-gallery" />

      <section className="pg-section">
        <div className="wrap">
          {cats.length > 0 && (
            <div className="pg-toolbar">
              <div className="pg-chips" role="group" aria-label={t('filterCat')}>
                <button type="button" className={`pg-chip${!cat ? ' active' : ''}`} aria-pressed={!cat} onClick={() => setCat('')}>{t('all')}</button>
                {cats.map(c => (
                  <button type="button" key={c} className={`pg-chip${cat === c ? ' active' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>
                ))}
              </div>
            </div>
          )}

          {loading ? <div className="spinner" role="status" aria-label={t('loading')} />
            : !shown.length ? (
              <EmptyState art="page-gallery" title={t('photosSoon')} action={<Link to="/products" className="btn btn-ghost">{t('allProducts')}</Link>}>
                {t('photosSoonText')}
              </EmptyState>
            ) : (
              <div className="pg-photo-grid">
                {shown.map((img, i) => (
                  <Reveal key={img.id} delay={(i % 4) * 55}>
                    <button type="button" className="pg-photo lift" onClick={() => setOpen(i)} aria-label={t('view', { x: img.title || t('photo') })}>
                      <img src={img.image_url} alt={img.title || t('productPhoto')} loading="lazy" />
                      {img.title && <span className="pg-photo__cap">{img.title}</span>}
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
