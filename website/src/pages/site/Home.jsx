// Home — Sharmila Cotton West
// Dark hero (3D bed assembles on load) → product blocks (one 3D scene each) →
// raw-cotton story → why us → call-to-action band.
// All 3D is drawn by the one shared canvas (three/slots.jsx); this file holds no three.js.
import { Link } from 'react-router-dom';
import Reveal, { SplitText } from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import { Art3D } from '../../three/slots.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { useTitle } from './SiteLayout.jsx';

const BLOCKS = [
  { scene: 'block-mattress', name: 'p1Name', desc: 'p1Desc' },
  { scene: 'block-foam', name: 'p2Name', desc: 'p2Desc' },
  { scene: 'block-cushion', name: 'p3Name', desc: 'p3Desc' },
];
const WHY = [['leaf', 'why1t', 'why1'], ['scale', 'why2t', 'why2'], ['truck', 'why3t', 'why3'], ['shake', 'why4t', 'why4']];

export default function Home() {
  const { tel, phone, whatsapp } = useSite();
  const address = useAddress();
  const { t, lang } = useLang();
  useTitle(null);

  return (
    <>
      {/* ── HERO ───────────────────────────────────────────── */}
      <section className="hp-hero" aria-labelledby="hp-title">
        <div className="hp-hero__glow" aria-hidden="true" />
        <Art3D variant="hero" className="hp-hero__stage" />
        <div className="wrap hp-hero__inner">
          <div className="hp-hero__copy">
            <span className="hp-hero__pill"><CottonMark size={16} /> {t('heroPlace')}</span>
            <h1 className="hp-hero__h1" id="hp-title" key={lang}>
              <SplitText text={t('heroL1')} />
              <br />
              <SplitText text={t('heroL2')} className="accent" start={2} />
            </h1>
            <p className="hp-hero__sub">{t('heroLead')}</p>
            <div className="hp-hero__btns">
              <Link to="/products" className="btn btn-gold btn-lg magnetic">{t('viewProducts')} <Icon name="arrow" size={16} /></Link>
              <Link to="/contact" className="btn btn-outline-light btn-lg magnetic">{t('contactUs')}</Link>
            </div>
            <p className="hp-hero__addr"><Icon name="pin" size={14} /> {address}</p>
          </div>
        </div>
        <a href="#products" className="hp-hero__down" aria-label={t('scrollCue')}><Icon name="down" size={20} /></a>
      </section>

      {/* ── PRODUCTS ───────────────────────────────────────── */}
      <section className="hp-products" id="products" aria-labelledby="hp-products-title">
        <div className="wrap">
          <Reveal className="hp-sec-head">
            <span className="eyebrow">{t('productsEyebrow')}</span>
            <h2 id="hp-products-title">{t('productsTitle')}</h2>
          </Reveal>
          <div className="hp-blocks">
            {BLOCKS.map((b, i) => (
              <Reveal key={b.scene} className={`hp-block ${i % 2 ? 'hp-block--rev' : ''}`}>
                <div className="hp-block__scene"><Art3D variant={b.scene} className="fill" /></div>
                <div className="hp-block__text">
                  <span className="hp-block__num">0{i + 1}</span>
                  <h3>{t(b.name)}</h3>
                  <p>{t(b.desc)}</p>
                  <div className="hp-block__actions">
                    <Link to="/contact" className="btn btn-primary magnetic">{t('askPrice')} <Icon name="arrow" size={15} /></Link>
                    <Link to="/products" className="btn btn-ghost">{t('allProducts')}</Link>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── RAW COTTON STORY ───────────────────────────────── */}
      <section className="hp-story" aria-labelledby="hp-story-title">
        <div className="hp-story__visual">
          <Art3D variant="cotton" className="fill" />
          <span className="hp-story__label" aria-hidden="true">{t('storyEyebrow')}</span>
        </div>
        <div className="hp-story__text">
          <Reveal>
            <span className="eyebrow">{t('storyEyebrow')}</span>
            <h2 id="hp-story-title">{t('storyTitle')}</h2>
            <p>{t('storyText')}</p>
            <p>{t('storyText2')}</p>
            <Link to="/about" className="btn btn-primary magnetic">{t('aboutUs')} <Icon name="arrow" size={15} /></Link>
          </Reveal>
        </div>
      </section>

      {/* ── WHY US ─────────────────────────────────────────── */}
      <section className="hp-why" aria-labelledby="hp-why-title">
        <div className="wrap">
          <Reveal className="hp-sec-head">
            <span className="eyebrow">{t('whyEyebrow')}</span>
            <h2 id="hp-why-title">{t('whyTitle')}</h2>
            <p>{t('whySub')}</p>
          </Reveal>
          <div className="hp-why__grid">
            {WHY.map(([icon, title, desc], i) => (
              <Reveal key={title} delay={i * 80}>
                <div className="hp-why__card lift">
                  <div className="hp-why__icon"><Icon name={icon} size={22} /></div>
                  <h3>{t(title)}</h3>
                  <p>{t(desc)}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ────────────────────────────────────────────── */}
      <section className="hp-cta" aria-labelledby="hp-cta-title">
        <div className="wrap">
          <Reveal className="hp-cta__inner">
            <div className="hp-cta__copy">
              <h2 id="hp-cta-title">{t('ctaTitle')}</h2>
              <p>{phone ? t('talkCall') : t('talkNoCall')}</p>
            </div>
            <div className="hp-cta__btns">
              {tel && <a href={tel} className="btn btn-gold btn-lg magnetic"><Icon name="phone" size={16} /> {phone}</a>}
              {whatsapp && <a href={whatsapp} className="btn btn-outline-light btn-lg" target="_blank" rel="noopener noreferrer"><Icon name="chat" size={16} /> {t('whatsapp')}</a>}
              <Link to="/contact" className="btn btn-outline-light btn-lg">{t('enquiryForm')}</Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
