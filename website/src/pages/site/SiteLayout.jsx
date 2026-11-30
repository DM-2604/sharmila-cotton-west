import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import { SlotsProvider, SectionViewsLoader } from '../../three/slots.jsx';
import { useLang } from '../../lib/i18n.jsx';
import '../../styles/site.css';

export default function SiteLayout() {
  const { pathname } = useLocation();
  const { t } = useLang();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <SlotsProvider>
      <a href="#main" className="skip-link">{t('skip')}</a>
      <SiteHeader />
      <main id="main"><Outlet /></main>
      <SiteFooter />
      <SectionViewsLoader />
    </SlotsProvider>
  );
}

export function useTitle(title, description) {
  const { lang } = useLang();
  useEffect(() => {
    const brand = lang === 'gu' ? 'શર્મિલા કોટન વેસ્ટ' : 'Sharmila Cotton West';
    document.title = title
      ? `${title} · ${brand}`
      : `${brand} · ${lang === 'gu' ? 'કપાસ, હિંમતનગર, ગુજરાત' : 'Cotton, Himatnagar, Gujarat'}`;
    if (description)
      document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [title, description, lang]);
}

/**
 * PageHero — compact dark band with title on left, unique 3D scene on right.
 * SceneComponent: a React component that renders a Canvas (from PageScenes.jsx).
 */
export function PageHero({ eyebrow, title, sub, SceneComponent }) {
  return (
    <section className="ph-band">
      <div className="wrap ph-band__inner">
        <div className="ph-band__text">
          {eyebrow && <span className="ph-eyebrow">{eyebrow}</span>}
          <h1 className="ph-title">{title}</h1>
          {sub && <p className="ph-sub">{sub}</p>}
        </div>
        {SceneComponent && (
          <div className="ph-band__scene" aria-hidden="true">
            <SceneComponent />
          </div>
        )}
      </div>
    </section>
  );
}
