import { Link } from 'react-router-dom';
import HeroCanvas from '../../three/HeroCanvas.jsx';
import { Art3D } from '../../three/slots.jsx';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import ProductCard from '../../components/ProductCard.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useApi } from '../../lib/useApi.js';
import { useLang } from '../../lib/i18n.jsx';
import { useTitle } from './SiteLayout.jsx';

// Neutral, factual "why us" points — no invented claims, numbers or certifications.
const WHY = [['leaf', 'why1t', 'why1'], ['scale', 'why2t', 'why2'], ['truck', 'why3t', 'why3'], ['shake', 'why4t', 'why4']];

export default function Home() {
  const { name, nameGu, tagline, tel, phone } = useSite();
  const address = useAddress();
  const { t, lang, pick } = useLang();
  useTitle(null);
  const products = useApi('/api/public/products', { auth: false });
  const memories = useApi('/api/public/gallery', { auth: false, query: { type: 'memory' } });
  const list = products.data || [];
  const mem = (memories.data || []).slice(0, 4);
  const brand = pick(name, nameGu);

  return (
    <>
      <section className="hero" aria-label="Introduction">
        <HeroCanvas />
        <div className="wrap">
          <div className="hero-content">
            <span className="eyebrow">{t('heroEyebrow')}</span>
            <h1>{brand}<span>{lang === 'gu' ? t('tagline') : (tagline || t('tagline'))}</span></h1>
            <p className="lead">{t('heroLead')}</p>
            <div className="ctas">
              <Link to="/products" className="btn btn-gold">{t('viewProducts')} <Icon name="arrow" size={18} /></Link>
              <Link to="/contact" className="btn btn-light">{t('contactUs')}</Link>
            </div>
            <div className="loc"><Icon name="pin" size={18} /> {address}</div>
          </div>
        </div>
        <a href="#why" className="scroll-cue" aria-label={t('scrollCue')} />
      </section>

      <section className="section" id="why">
        <div className="wrap">
          <div className="head-row">
            <Reveal className="section-head">
              <span className="eyebrow">{t('whyEyebrow')}</span>
              <h2>{t('whyTitle')}</h2>
              <p>{t('whySub')}</p>
            </Reveal>
            <Art3D variant="bolls" className="art-side" />
          </div>
          <div className="grid grid-4">
            {WHY.map(([icon, tk, dk], i) => (
              <Reveal key={tk} className="feature" delay={i * 90}>
                <div className="ic"><Icon name={icon} size={26} /></div>
                <h3>{t(tk)}</h3>
                <p>{t(dk)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-linen">
        <div className="wrap">
          <Reveal className="toolbar" style={{ alignItems: 'center' }}>
            <div className="section-head" style={{ marginBottom: 0 }}>
              <span className="eyebrow">{t('ourProducts')}</span>
              <h2>{t('highlights')}</h2>
            </div>
            <Art3D variant="carousel" className="art-fill" />
            <Link to="/products" className="btn btn-ghost">{t('allProducts')} <Icon name="arrow" size={18} /></Link>
          </Reveal>
          {products.loading ? <div className="spinner" role="status" aria-label={t('loading')} /> :
            list.length ? (
              <div className="grid grid-3">
                {list.slice(0, 6).map((p, i) => <Reveal key={p.id} delay={(i % 3) * 90}><ProductCard p={p} /></Reveal>)}
              </div>
            ) : (
              <EmptyState title={t('catalogueSoon')}>{t('catalogueSoonText')}</EmptyState>
            )}
        </div>
      </section>

      <section className="section">
        <div className="wrap memories-teaser">
          <Reveal>
            <span className="eyebrow">{t('memories')}</span>
            <h2 style={{ fontSize: 'clamp(1.9rem,3.6vw,2.8rem)' }}>{t('journey')}</h2>
            <p className="muted" style={{ fontSize: '1.06rem' }}>{t('journeyText')}</p>
            <Link to="/memories" className="btn btn-primary" style={{ marginTop: 8 }}>{t('seeMemories')} <Icon name="arrow" size={18} /></Link>
            <Art3D variant="fabric" className="art-block" />
          </Reveal>
          <Reveal className="teaser-stack" delay={120}>
            {[0, 1, 2].map(i => mem[i]
              ? <div key={i}><img src={mem[i].image_url} alt={mem[i].title || t('memoryPhoto')} loading="lazy" /></div>
              : <div key={i} style={{ display: 'grid', placeItems: 'center' }}><CottonMark size={i ? 44 : 90} /></div>)}
          </Reveal>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <Reveal className="contact-strip">
            <div>
              <h2>{t('talkTitle')}</h2>
              <p>{phone ? t('talkCall') : t('talkNoCall')}</p>
            </div>
            <Art3D variant="yarn" className="art-fill" />
            <div className="ctas">
              {tel && <a href={tel} className="btn btn-light"><Icon name="phone" size={18} /> {phone}</a>}
              <Link to="/contact" className="btn btn-gold">{t('sendEnquiry')}</Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
