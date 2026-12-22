import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import { SlotsProvider, SectionViewsLoader, Art3D } from '../../three/slots.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { useSite } from '../../components/SiteContext.jsx';
import { applySeo, applyBusinessJsonLd } from '../../lib/seo.js';
import { startSmoothScroll, scrollToTop } from './smooth.js';
import '../../styles/site.css';

export default function SiteLayout() {
  const { pathname } = useLocation();
  const { t } = useLang();
  useEffect(() => startSmoothScroll(), []);
  useEffect(() => { scrollToTop(); }, [pathname]);
  useMagnetic();
  const site = useSite();
  useEffect(() => { applyBusinessJsonLd(site); }, [site.name, site.nameGu, site.tel, site.email, site.address, site.mapsUrl, site.whatsapp]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <SlotsProvider>
      <div className="site">
        <a href="#main" className="skip-link">{t('skip')}</a>
        <SiteHeader />
        <main id="main"><Outlet /></main>
        <SiteFooter />
      </div>
      <SectionViewsLoader />
    </SlotsProvider>
  );
}

/** Page title + description + canonical/OG tags. `opts.noindex` keeps a page (404) out of search results. */
export function useTitle(title, description, opts = {}) {
  const { lang } = useLang();
  const { pathname } = useLocation();
  useEffect(() => {
    const brand = lang === 'gu' ? 'શર્મિલા કોટન વેસ્ટ' : 'Sharmila Cotton West';
    applySeo({
      title: title
        ? `${title} · ${brand}`
        : `${brand} · ${lang === 'gu' ? 'કોટન ગાદલા, કુશન અને કપાસ, હિંમતનગર' : 'Cotton mattresses, cushions and cotton, Himatnagar'}`,
      description: description || undefined,
      path: pathname,
      noindex: !!opts.noindex,
      locale: lang === 'gu' ? 'gu_IN' : 'en_IN',
    });
  }, [title, description, lang, pathname, opts.noindex]);
}

/**
 * PageHero — dark band: eyebrow + title + sub on the left, a 3D product scene on the right
 * (below the text on phones). `scene` is an Art3D variant (page-products, page-about, …).
 */
export function PageHero({ eyebrow, title, sub, scene }) {
  return (
    <section className="ph-band">
      <div className="wrap ph-band__inner">
        <div className="ph-band__text">
          {eyebrow && <span className="ph-eyebrow">{eyebrow}</span>}
          <h1 className="ph-title">{title}</h1>
          {sub && <p className="ph-sub">{sub}</p>}
        </div>
        {scene && <Art3D variant={scene} className="ph-band__scene" />}
      </div>
    </section>
  );
}

// Buttons marked .magnetic lean slightly towards the pointer (mouse only, motion allowed).
function useMagnetic() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let el = null;
    const reset = () => { if (el) { el.style.transform = ''; el = null; } };
    const move = e => {
      const m = e.target.closest?.('.magnetic');
      if (m !== el) reset();
      if (!m) return;
      el = m;
      const r = m.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * 0.18, y = (e.clientY - (r.top + r.height / 2)) * 0.28;
      m.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', reset);
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', reset); reset(); };
  }, []);
}
