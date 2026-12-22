import { Link } from 'react-router-dom';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { publicGstin } from './siteUtils.js';

export default function About() {
  const { name, nameGu, about, site, phone, tel } = useSite();
  const address = useAddress();
  const { t, pick } = useLang();
  const brand = pick(name, nameGu);
  useTitle(t('about'), `About ${name}: cotton mattresses, cushions, foam mattresses, pillows and cotton from Motipura, Himatnagar, Dist. Sabarkantha, Gujarat.`);
  const gstin = publicGstin(site?.gstin);

  return (
    <>
      <PageHero eyebrow={t('aboutUs')} title={t('aboutTitle', { name: brand })} sub={t('aboutSub')} scene="page-about" />

      <section className="pg-section">
        <div className="wrap pg-split">
          <Reveal className="pg-split__text">
            <span className="eyebrow">{t('whoWeAre')}</span>
            <h2>{t('rooted')}</h2>
            {/* Only real text from settings is shown; placeholders never reach the public site */}
            {about
              ? about.split(/\n{2,}/).map((p, i) => <p key={i} style={{ whiteSpace: 'pre-line' }}>{p}</p>)
              : <p>{t('aboutFallback', { name: brand })}</p>}
            <p>{t('operates', { name: brand, address })}</p>
            <div className="pg-actions">
              <Link to="/contact" className="btn btn-primary magnetic">{t('contactUs')} <Icon name="arrow" size={16} /></Link>
              <Link to="/products" className="btn btn-ghost">{t('ourProducts')}</Link>
            </div>
          </Reveal>

          <Reveal delay={100} className="pg-facts">
            <span className="eyebrow">{t('atGlance')}</span>
            <div className="pg-fact">
              <span className="pg-fact__icon"><Icon name="pin" size={20} /></span>
              <div><b>{t('location')}</b><span>{address}</span></div>
            </div>
            <div className="pg-fact">
              <span className="pg-fact__icon"><Icon name="leaf" size={20} /></span>
              <div><b>{t('business')}</b><span>{t('businessValue')}</span></div>
            </div>
            {phone && (
              <div className="pg-fact">
                <span className="pg-fact__icon"><Icon name="phone" size={20} /></span>
                <div><b>{t('phone')}</b><a href={tel}>{phone}</a></div>
              </div>
            )}
            {gstin && (
              <div className="pg-fact">
                <span className="pg-fact__icon"><Icon name="bill" size={20} /></span>
                <div><b>GSTIN</b><span className="mono">{gstin}</span></div>
              </div>
            )}
          </Reveal>
        </div>
      </section>
    </>
  );
}
