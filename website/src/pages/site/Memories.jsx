import { useMemo, useState } from 'react';
import Lightbox from '../../components/Lightbox.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useApi } from '../../lib/useApi.js';
import { date } from '../../lib/format.js';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function Memories() {
  const { t } = useLang();
  useTitle(t('memories'), 'Memories and moments from Sharmila Cotton West, cotton mattresses and cotton in Himatnagar, Gujarat.');
  const { data, loading } = useApi('/api/public/gallery', { auth: false, query: { type: 'memory' } });
  const [lb, setLb] = useState(null); // { items, index }

  const albums = useMemo(() => {
    const m = new Map();
    for (const g of data || []) {
      const k = g.album || t('moments');
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(g);
    }
    // newest album first (by latest taken_on)
    return [...m.entries()]
      .map(([name, items]) => ({ name, items, latest: items.map(i => i.taken_on || '').sort().pop() }))
      .sort((a, b) => (b.latest || '').localeCompare(a.latest || ''));
  }, [data, t]);

  return (
    <>
      <PageHero eyebrow={t('memories')} title={t('momentsTitle')} sub={t('memoriesSub')} scene="page-memories" />

      <section className="pg-section">
        <div className="wrap">
          {loading ? <div className="spinner" role="status" aria-label={t('loading')} />
            : !albums.length ? <EmptyState art="page-memories" title={t('memoriesSoon')}>{t('memoriesSoonText')}</EmptyState>
            : albums.map((a, ai) => (
              <section className="pg-album" key={a.name} aria-labelledby={`al-${ai}`}>
                <Reveal className="pg-album__head">
                  <h2 id={`al-${ai}`}>{a.name}</h2>
                  <span className="muted">
                    {a.items.length > 1 ? t('nPhotos', { n: a.items.length }) : t('onePhoto')}
                    {a.latest ? ` · ${date(a.latest)}` : ''}
                  </span>
                </Reveal>
                <div className="pg-masonry">
                  {a.items.map((g, i) => (
                    <Reveal key={g.id} delay={(i % 4) * 55}>
                      <button type="button" className="pg-photo lift" onClick={() => setLb({ items: a.items, index: i })} aria-label={t('view', { x: g.title || t('photo') })}>
                        <img src={g.image_url} alt={g.title || g.caption || t('memoryPhoto')} loading="lazy" />
                        {(g.title || g.caption) && <span className="pg-photo__cap">{g.title || g.caption}</span>}
                      </button>
                    </Reveal>
                  ))}
                </div>
              </section>
            ))}
        </div>
      </section>

      {lb && <Lightbox items={lb.items} index={lb.index} onIndex={i => setLb(s => ({ ...s, index: i }))} onClose={() => setLb(null)} />}
    </>
  );
}
