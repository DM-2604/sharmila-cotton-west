import { Link } from 'react-router-dom';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import { Art3D } from '../../three/slots.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function About() {
  const { name, nameGu, about, site } = useSite();
  const address = useAddress();
  const { t, pick } = useLang();
  const brand = pick(name, nameGu);
  useTitle(t('about'), `About ${name}, a cotton business at GIDC, Motipura, Himatnagar, Gujarat.`);
  return (
    <>
      <PageHero eyebrow={t('aboutUs')} title={t('aboutTitle', { name: brand })} art="bolls">{t('aboutSub')}</PageHero>
      <section className="section">
        <div className="wrap split">
          <Reveal>
            <span className="eyebrow">{t('whoWeAre')}</span>
            <h2 style={{ fontSize: 'clamp(1.8rem,3.2vw,2.5rem)' }}>{t('rooted')}</h2>
            {about
              ? about.split(/\n{2,}/).map((para, i) => <p key={i} style={{ whiteSpace: 'pre-line' }}>{para}</p>)
              : <p className="ph">{t('aboutPh', { name: brand })}</p>}
            <p>{t('operates', { name: brand, address })}</p>
            <Link to="/contact" className="btn btn-primary">{t('contactUs')} <Icon name="arrow" size={18} /></Link>
          </Reveal>
          <Reveal delay={120}>
            <Art3D variant="bale" className="art-block" style={{ height: 360 }} />
          </Reveal>
        </div>
      </section>
      <section className="section section-linen">
        <div className="wrap split">
          <Reveal className="section-head" style={{ marginBottom: 0 }}>
            <span className="eyebrow">{t('atGlance')}</span>
            <h2>{t('keyDetails')}</h2>
            <p>{t('keyDetailsSub')}</p>
          </Reveal>
          <Reveal className="facts" delay={100}>
            <div><Icon name="pin" /><span><b>{t('location')}</b>{address}</span></div>
            <div><Icon name="leaf" /><span><b>{t('business')}</b>{t('cotton')}</span></div>
            {site.gstin && !String(site.gstin).startsWith('[') && <div><Icon name="bill" /><span><b>GSTIN</b>{site.gstin}</span></div>}
          </Reveal>
        </div>
      </section>
    </>
  );
}
