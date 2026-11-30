import { Link } from 'react-router-dom';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { AboutScene } from '../../three/PageScenes.jsx';

export default function About() {
  const { name, nameGu, about, site } = useSite();
  const address = useAddress();
  const { t, pick } = useLang();
  const brand = pick(name, nameGu);
  useTitle(t('about'), `About ${name} — cotton trading, GIDC Motipura, Himatnagar.`);

  return (
    <>
      <PageHero
        eyebrow={t('aboutUs')}
        title={t('aboutTitle', { name: brand })}
        sub={t('aboutSub')}
        SceneComponent={AboutScene}
      />

      <section className="pg-section">
        <div className="pg-wrap">
          <div className="pg-split">
            <Reveal className="pg-split__text">
              <span className="eyebrow">{t('whoWeAre')}</span>
              <h2>{t('rooted')}</h2>
              {about
                ? about.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)
                : <p className="ph">{t('aboutPh', { name: brand })}</p>}
              <p>{t('operates', { name: brand, address })}</p>
              <Link to="/contact" className="btn btn-primary" style={{ marginTop: 8 }}>
                {t('contactUs')} <Icon name="arrow" size={16} />
              </Link>
            </Reveal>

            <Reveal delay={100} className="pg-facts">
              <div className="pg-fact">
                <span className="pg-fact__icon"><Icon name="pin" size={20} /></span>
                <div>
                  <b>{t('location')}</b>
                  <span>{address}</span>
                </div>
              </div>
              <div className="pg-fact">
                <span className="pg-fact__icon"><Icon name="leaf" size={20} /></span>
                <div>
                  <b>{t('business')}</b>
                  <span>{t('cotton')}</span>
                </div>
              </div>
              {site.gstin && !String(site.gstin).startsWith('[') && (
                <div className="pg-fact">
                  <span className="pg-fact__icon"><Icon name="bill" size={20} /></span>
                  <div>
                    <b>GSTIN</b>
                    <span>{site.gstin}</span>
                  </div>
                </div>
              )}
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
