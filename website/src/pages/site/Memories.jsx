import { useMemo, useState } from 'react';
import Lightbox from '../../components/Lightbox.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useApi } from '../../lib/useApi.js';
import { date } from '../../lib/format.js';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { MemoriesScene } from '../../three/PageScenes.jsx';

export default function Memories() {
  const { t } = useLang();
  useTitle(t('memories'), 'Memories and moments from Sharmila Cotton West.');
  const { data, loading } = useApi('/api/public/gallery', { auth: false, query: { type: 'memory' } });
  const [lb, setLb] = useState(null);

  const albums = useMemo(() => {
    const m = new Map();
    for (const g of data || []) {
      const k = g.album || t('moments');
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(g);
    }
    return [...m.entries()]
      .map(([name, items]) => ({ name, items, latest: items.map(i => i.taken_on || '').sort().pop() }))
      .sort((a, b) => (b.latest || '').localeCompare(a.latest || ''));
  }, [data, t]);

  return (
    <>
      <PageHero
        eyebrow={t('memories')}
        title={t('momentsTitle')}
        sub={t('memoriesSub')}
        SceneComponent={MemoriesScene}
      />

      <section className="pg-section">
        <div className="pg-wrap">
          {loading ? <div className="spinner" role="status" />
            : !albums.length ? <EmptyState title={t('memoriesSoon')}>{t('memoriesSoonText')}</EmptyState>
            : albums.map(a => (
              <div className="pg-album" key={a.name}>
                <Reveal className="pg-album__head">
                  <h2>{a.name}</h2>
                  <span className="muted">
                    {a.items.length > 1 ? t('nPhotos', { n: a.items.length }) : t('onePhoto')}
                    {a.latest ? ` · ${date(a.latest)}` : ''}
                  </span>
                </Reveal>
                <div className="pg-masonry">
                  {a.items.map((g, i) => (
                    <Reveal key={g.id} delay={(i % 4) * 55} className="pg-photo">
                      <button onClick={() => setLb({ items: a.items, index: i })} aria-label={g.title || t('photo')}>
                        <img src={g.image_url} alt={g.title || g.caption || ''} loading="lazy" />
                        {(g.title || g.caption) && <span className="pg-photo__cap">{g.title || g.caption}</span>}
                      </button>
                    </Reveal>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </section>

      {lb && (
        <Lightbox
          items={lb.items} index={lb.index}
          onIndex={i => setLb(s => ({ ...s, index: i }))}
          onClose={() => setLb(null)}
        />
      )}
    </>
  );
}
