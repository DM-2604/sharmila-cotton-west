import { useMemo, useState } from 'react';
import Lightbox from '../../components/Lightbox.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useApi } from '../../lib/useApi.js';
import { date } from '../../lib/format.js';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function Memories() {
  useTitle('Memories', 'Memories and moments from Sharmila Cotton West.');
  const { data, loading } = useApi('/api/public/gallery', { auth: false, query: { type: 'memory' } });
  const [lb, setLb] = useState(null); // { items, index }

  const albums = useMemo(() => {
    const m = new Map();
    for (const g of data || []) {
      const k = g.album || 'Moments';
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(g);
    }
    // newest album first (by latest taken_on)
    return [...m.entries()].map(([name, items]) => ({ name, items, latest: items.map(i => i.taken_on || '').sort().pop() }))
      .sort((a, b) => (b.latest || '').localeCompare(a.latest || ''));
  }, [data]);

  return (
    <>
      <PageHero eyebrow="Memories" title="Moments & memories">Our people, our premises and the occasions we celebrate together.</PageHero>
      <section className="section">
        <div className="wrap">
          {loading ? <div className="spinner" role="status" aria-label="Loading" />
            : !albums.length ? <EmptyState title="Memories coming soon">Photos from our journey will be shared here.</EmptyState>
            : albums.map(a => (
              <section className="album" key={a.name} aria-labelledby={`al-${a.name}`}>
                <Reveal className="album-head">
                  <h2 id={`al-${a.name}`}>{a.name}</h2>
                  <span className="muted">{a.items.length} photo{a.items.length > 1 ? 's' : ''}{a.latest ? ` · ${date(a.latest)}` : ''}</span>
                </Reveal>
                <div className="masonry">
                  {a.items.map((g, i) => (
                    <button key={g.id} className="photo reveal in" onClick={() => setLb({ items: a.items, index: i })} aria-label={`View ${g.title || 'photo'}`}>
                      <img src={g.image_url} alt={g.title || g.caption || 'Memory photo'} loading="lazy" />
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
