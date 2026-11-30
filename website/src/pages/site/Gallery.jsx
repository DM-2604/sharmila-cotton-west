import { useMemo, useState } from 'react';
import Lightbox from '../../components/Lightbox.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useApi } from '../../lib/useApi.js';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { useLang } from '../../lib/i18n.jsx';

export default function Gallery() {
  const { t, pick } = useLang();
  useTitle(t('gallery'), 'Product photo gallery – Sharmila Cotton West.');
  const gallery = useApi('/api/public/gallery', { auth: false, query: { type: 'product' } });
  const products = useApi('/api/public/products', { auth: false });
  const [cat, setCat] = useState('');
  const [open, setOpen] = useState(-1);

  // Product photos from the gallery plus each product's main image (deduplicated by URL)
  const images = useMemo(() => {
    const out = [], seen = new Set();
    for (const p of products.data || []) if (p.image_url && !seen.has(p.image_url)) {
      seen.add(p.image_url); out.push({ id: `p${p.id}`, image_url: p.image_url, title: pick(p.name, p.name_gu), caption: p.description, category: p.category || '' });
    }
    for (const g of gallery.data || []) if (!seen.has(g.image_url)) {
      seen.add(g.image_url); out.push({ ...g, category: g.album || '' });
    }
    return out;
  }, [gallery.data, products.data, pick]);
  const cats = [...new Set(images.map(i => i.category).filter(Boolean))].sort();
  const shown = images.filter(i => !cat || i.category === cat);
  const loading = gallery.loading || products.loading;

  return (
    <>
      <PageHero eyebrow={t('gallery')} title={t('productGallery')} art="spools">{t('gallerySub')}</PageHero>
      <section className="section">
        <div className="wrap">
          {cats.length > 0 && (
            <div className="chips" role="group" aria-label={t('filterCat')} style={{ marginBottom: 26 }}>
              <button className="chip" aria-pressed={!cat} onClick={() => setCat('')}>{t('all')}</button>
              {cats.map(c => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
            </div>
          )}
          {loading ? <div className="spinner" role="status" aria-label={t('loading')} />
            : !shown.length ? <EmptyState title={t('photosSoon')}>{t('photosSoonText')}</EmptyState>
            : (
              <div className="photo-grid">
                {shown.map((img, i) => (
                  <Reveal key={img.id} delay={(i % 4) * 60}>
                    <button className="photo" onClick={() => setOpen(i)} aria-label={t('view', { x: img.title || t('photo') })}>
                      <img src={img.image_url} alt={img.title || t('productPhoto')} loading="lazy" />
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
