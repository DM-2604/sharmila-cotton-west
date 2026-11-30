import { useMemo, useState } from 'react';
import Lightbox from '../../components/Lightbox.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useApi } from '../../lib/useApi.js';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { GalleryScene } from '../../three/PageScenes.jsx';

export default function Gallery() {
  const { t, pick } = useLang();
  useTitle(t('gallery'), 'Product photo gallery – Sharmila Cotton West.');
  const gallery  = useApi('/api/public/gallery',  { auth: false, query: { type: 'product' } });
  const products = useApi('/api/public/products', { auth: false });
  const [cat, setCat] = useState('');
  const [open, setOpen] = useState(-1);

  const images = useMemo(() => {
    const out = [], seen = new Set();
    for (const p of products.data || []) {
      if (p.image_url && !seen.has(p.image_url)) {
        seen.add(p.image_url);
        out.push({ id: `p${p.id}`, image_url: p.image_url, title: pick(p.name, p.name_gu), caption: p.description, category: p.category || '' });
      }
    }
    for (const g of gallery.data || []) {
      if (!seen.has(g.image_url)) {
        seen.add(g.image_url);
        out.push({ ...g, category: g.album || '' });
      }
    }
    return out;
  }, [gallery.data, products.data, pick]);

  const cats  = [...new Set(images.map(i => i.category).filter(Boolean))].sort();
  const shown = images.filter(i => !cat || i.category === cat);
  const loading = gallery.loading || products.loading;

  return (
    <>
      <PageHero
        eyebrow={t('gallery')}
        title={t('productGallery')}
        sub={t('gallerySub')}
        SceneComponent={GalleryScene}
      />

      <section className="pg-section">
        <div className="pg-wrap">
          {cats.length > 0 && (
            <div className="pg-chips" style={{ marginBottom: 32 }}>
              <button className={`pg-chip${!cat ? ' active' : ''}`} onClick={() => setCat('')}>{t('all')}</button>
              {cats.map(c => (
                <button key={c} className={`pg-chip${cat === c ? ' active' : ''}`} onClick={() => setCat(c)}>{c}</button>
              ))}
            </div>
          )}

          {loading ? <div className="spinner" role="status" />
            : !shown.length ? <EmptyState title={t('photosSoon')}>{t('photosSoonText')}</EmptyState>
            : (
              <div className="pg-photo-grid">
                {shown.map((img, i) => (
                  <Reveal key={img.id} delay={(i % 4) * 55}>
                    <button className="pg-photo" onClick={() => setOpen(i)} aria-label={img.title || t('photo')}>
                      <img src={img.image_url} alt={img.title || ''} loading="lazy" />
                      {img.title && <span className="pg-photo__cap">{img.title}</span>}
                    </button>
                  </Reveal>
                ))}
              </div>
            )}
        </div>
      </section>

      {open >= 0 && (
        <Lightbox items={shown} index={open} onIndex={setOpen} onClose={() => setOpen(-1)} />
      )}
    </>
  );
}
