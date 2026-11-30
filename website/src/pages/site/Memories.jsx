import { useMemo, useState } from 'react';
import Lightbox from '../../components/Lightbox.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useApi } from '../../lib/useApi.js';
import { date } from '../../lib/format.js';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { useLang } from '../../lib/i18n.jsx';

export default function Memories() {
  const { t } = useLang();
  useTitle(t('memories'), 'Memories and moments from Sharmila Cotton West.');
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
    return [...m.entries()].map(([name, items]) => ({ name, items, latest: items.map(i => i.taken_on || '').sort().pop() }))
      .sort((a, b) => (b.latest || '').localeCompare(a.latest || ''));
  }, [data, t]);

  return (
    <>
      <PageHero eyebrow={t('memories')} title={t('momentsTitle')} art="fabric">{t('memoriesSub')}</PageHero>
      <section className="section">
        <div className="wrap">
          {loading ? <div className="spinner" role="status" aria-label={t('loading')} />
            : !albums.length ? <EmptyState title={t('memoriesSoon')}>{t('memoriesSoonText')}</EmptyState>
            : albums.map(a => (
              <section className="album" key={a.name} aria-labelledby={`al-${a.name}`}>
                <Reveal className="album-head">
                  <h2 id={`al-${a.name}`}>{a.name}</h2>
                  <span className="muted">{a.items.length > 1 ? t('nPhotos', { n: a.items.length }) : t('onePhoto')}{a.latest ? ` · ${date(a.latest)}` : ''}</span>
                </Reveal>
                <div className="masonry">
                  {a.items.map((g, i) => (
                    <button key={g.id} className="photo reveal in" onClick={() => setLb({ items: a.items, index: i })} aria-label={t('view', { x: g.title || t('photo') })}>
                      <img src={g.image_url} alt={g.title || g.caption || t('memoryPhoto')} loading="lazy" />
                      {(g.title || g.caption) && <span className="cap">{g.title || g.caption}</span>}
                    </button>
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
