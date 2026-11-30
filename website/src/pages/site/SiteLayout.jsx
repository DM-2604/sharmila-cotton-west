import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import { SlotsProvider, SectionViewsLoader, Art3D } from '../../three/slots.jsx';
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
    document.title = title ? `${title} · ${brand}` : `${brand} · ${lang === 'gu' ? 'કપાસ, હિંમતનગર, ગુજરાત' : 'Cotton Trading, Himatnagar, Gujarat'}`;
    if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [title, description, lang]);
}

/** Page header band. `art` = 3D variant shown beside the title. */
export function PageHero({ eyebrow, title, children, art }) {
  return (
    <section className="page-hero">
      <div className={`wrap ${art ? 'with-art' : ''}`}>
        <div className="page-hero-text">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1>{title}</h1>
          {children && <p>{children}</p>}
        </div>
        {art && <Art3D variant={art} className="art-hero" />}
      </div>
    </section>
  );
}
