// Home — Sharmila Cotton West landing page.
// Layout: cinematic hero → scroll story band → product showcase → cotton origins →
//         memories teaser → why us → contact strip
import { Link } from 'react-router-dom';
import { Suspense, useEffect, useRef, useState } from 'react';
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

const FEATURES = [
  ['leaf', 'why1t', 'why1'],
  ['scale', 'why2t', 'why2'],
  ['truck', 'why3t', 'why3'],
  ['shake', 'why4t', 'why4'],
];

const STATS = [
  { num: '100%', labelKey: 'statNatural' },
  { num: '30+', labelKey: 'statYears' },
  { num: 'Gujarat', labelKey: 'statOrigin' },
];

export default function Home() {
  const { name, nameGu, tagline, tel, phone } = useSite();
  const address = useAddress();
  const { t, lang, pick } = useLang();
  useTitle(null);
  const products = useApi('/api/public/products', { auth: false });
  const memories = useApi('/api/public/gallery', { auth: false, query: { type: 'memory' } });
  const list = products.data || [];
  const mem = (memories.data || []).slice(0, 3);
  const brand = pick(name, nameGu);
  const heroRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section className="home-hero" aria-label="Introduction" ref={heroRef}>
        <HeroCanvas />
        <div className="home-hero__overlay" />
        <div className="wrap home-hero__inner">
          <Reveal className="home-hero__content">
            <div className="home-hero__badge">
              <CottonMark size={22} color="#D9A85B" />
              <span>{t('heroEyebrow')}</span>
            </div>
            <h1 className="home-hero__title">
              {brand}
              <em>{lang === 'gu' ? t('tagline') : (tagline || t('tagline'))}</em>
            </h1>
            <p className="home-hero__lead">{t('heroLead')}</p>
            <div className="home-hero__ctas">
              <Link to="/products" className="btn btn-gold">
                {t('viewProducts')} <Icon name="arrow" size={18} />
              </Link>
              <Link to="/contact" className="btn btn-light">{t('contactUs')}</Link>
            </div>
            <div className="home-hero__loc">
              <Icon name="pin" size={16} /> {address}
            </div>
          </Reveal>

          {/* stats bar */}
          <div className="home-hero__stats">
            {STATS.map(({ num, labelKey }) => (
              <div key={labelKey} className="home-hero__stat">
                <span className="home-hero__stat-num">{num}</span>
                <span className="home-hero__stat-label">{t(labelKey)}</span>
              </div>
            ))}
          </div>
        </div>
        <a href="#products" className="home-hero__scroll" aria-label={t('scrollCue')}>
          <span />
        </a>
      </section>

      {/* ── PRODUCTS SHOWCASE ──────────────────────────────────────────── */}
      <section className="home-products" id="products">
        <div className="wrap">
          <div className="home-products__head">
            <Reveal>
              <span className="eyebrow">{t('ourProducts')}</span>
              <h2>{t('highlights')}</h2>
              <p className="home-products__sub">{t('productsSub')}</p>
            </Reveal>
            <Reveal delay={120} className="home-products__art">
              <Art3D variant="showcase" className="art-showcase" />
            </Reveal>
          </div>

          {products.loading ? (
            <div className="spinner" role="status" aria-label={t('loading')} />
          ) : list.length ? (
            <div className="home-products__grid">
              {list.slice(0, 6).map((p, i) => (
                <Reveal key={p.id} delay={(i % 3) * 80}>
                  <ProductCard p={p} />
                </Reveal>
              ))}
            </div>
          ) : (
            <EmptyState title={t('catalogueSoon')}>{t('catalogueSoonText')}</EmptyState>
          )}

          <Reveal className="home-products__more" delay={200}>
            <Link to="/products" className="btn btn-primary">
              {t('allProducts')} <Icon name="arrow" size={18} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── COTTON ORIGINS — split visual section ───────────────────────── */}
      <section className="home-origins">
        <div className="home-origins__visual">
          <Art3D variant="bolls" className="art-origins" />
        </div>
        <div className="home-origins__text">
          <Reveal>
            <span className="eyebrow">{t('originsEyebrow')}</span>
            <h2>{t('originsTitle')}</h2>
            <p>{t('originsText')}</p>
            <Link to="/about" className="btn btn-ghost" style={{ marginTop: 20 }}>
              {t('about')} <Icon name="arrow" size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── WHY US — 4 cards ─────────────────────────────────────────────── */}
      <section className="home-why">
        <div className="wrap">
          <Reveal className="section-head center">
            <span className="eyebrow">{t('whyEyebrow')}</span>
            <h2>{t('whyTitle')}</h2>
          </Reveal>
          <div className="home-why__grid">
            {FEATURES.map(([icon, tk, dk], i) => (
              <Reveal key={tk} className="home-why__card" delay={i * 90}>
                <div className="home-why__icon">
                  <Icon name={icon} size={28} />
                </div>
                <h3>{t(tk)}</h3>
                <p>{t(dk)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── MEMORIES TEASER ───────────────────────────────────────────────── */}
      <section className="home-memories">
        <div className="wrap home-memories__inner">
          <Reveal className="home-memories__text">
            <span className="eyebrow">{t('memories')}</span>
            <h2>{t('journey')}</h2>
            <p>{t('journeyText')}</p>
            <Link to="/memories" className="btn btn-primary" style={{ marginTop: 24 }}>
              {t('seeMemories')} <Icon name="arrow" size={18} />
            </Link>
          </Reveal>
          <Reveal className="home-memories__photos" delay={120}>
            {[0, 1, 2].map(i =>
              mem[i] ? (
                <div key={i} className="home-memories__photo">
                  <img src={mem[i].image_url} alt={mem[i].title || t('memoryPhoto')} loading="lazy" />
                </div>
              ) : (
                <div key={i} className="home-memories__photo home-memories__photo--empty">
                  <CottonMark size={i === 0 ? 70 : 48} />
                </div>
              )
            )}
          </Reveal>
        </div>
      </section>

      {/* ── CONTACT STRIP ─────────────────────────────────────────────────── */}
      <section className="home-contact-strip">
        <div className="wrap home-contact-strip__inner">
          <Reveal>
            <h2>{t('talkTitle')}</h2>
            <p>{phone ? t('talkCall') : t('talkNoCall')}</p>
          </Reveal>
          <Reveal className="home-contact-strip__ctas" delay={100}>
            {tel && (
              <a href={tel} className="btn btn-light">
                <Icon name="phone" size={18} /> {phone}
              </a>
            )}
            {phone && (
              <a href={`https://wa.me/91${phone.replace(/\D/g, '')}`} className="btn btn-light" target="_blank" rel="noopener noreferrer">
                <Icon name="whatsapp" size={18} /> WhatsApp
              </a>
            )}
            <Link to="/contact" className="btn btn-gold">
              {t('sendEnquiry')}
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
