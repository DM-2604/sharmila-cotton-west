// Home.jsx — Sharmila Cotton West
import { Link } from 'react-router-dom';
import { Suspense, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import HeroCanvas from '../../three/HeroCanvas.jsx';
import { FloatingMattress, FloatingCushion, FloatingFoam, CottonBoll } from '../../three/MattressScene.jsx';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import ProductCard from '../../components/ProductCard.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useApi } from '../../lib/useApi.js';
import { useLang } from '../../lib/i18n.jsx';
import { useTitle } from './SiteLayout.jsx';

// ─── Lightweight inline 3D canvas ─────────────────────────────────────────
// Use a stable pixel height so the WebGL context initialises correctly.
// Never put this inside a Reveal (opacity:0 on mount = zero-size canvas).
function MiniScene({ children, height = 220 }) {
  return (
    <div
      style={{ height, flexShrink: 0, pointerEvents: 'none', overflow: 'hidden', position: 'relative' }}
      aria-hidden="true"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.5, 3.4], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ background: 'transparent', position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <ambientLight intensity={0.8} />
        <directionalLight position={[-2, 4, 2]} intensity={2.4} color="#FFE8C4" />
        <directionalLight position={[3, 1, -2]} intensity={0.9} color="#D0E8D8" />
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  );
}

// ─── Product types shown with 3D ──────────────────────────────────────────
const PRODUCT_TYPES = [
  { label: 'Cotton Mattress', gu: 'કોટન ગાદલું', desc: 'Pure cotton filling, hand-stitched cover', Scene: FloatingMattress, seed: 1 },
  { label: 'Foam Mattress',   gu: 'ફોમ ગાદલું',  desc: 'High-density comfort foam with cotton topper', Scene: FloatingFoam,     seed: 7 },
  { label: 'Cotton Cushion',  gu: 'કોટન ઓશીકું', desc: 'Soft cotton fill for all-night support',  Scene: FloatingCushion,  seed: 3 },
];

const WHY_US = [
  { icon: 'leaf',  en: 'Pure Cotton',   gu: 'શુદ્ધ કપાસ',      desc: '100% natural cotton from Gujarat farms.' },
  { icon: 'scale', en: 'Fair Pricing',  gu: 'ઉચિત ભાવ',       desc: 'Factory-direct — no middlemen.' },
  { icon: 'truck', en: 'Fast Delivery', gu: 'ઝડપી ડિલિવરી',   desc: 'Same-day across North Gujarat.' },
  { icon: 'shake', en: '30+ Years',     gu: '30+ વર્ષ',        desc: 'Three decades of family trust.' },
];

export default function Home() {
  const { name, nameGu, tagline, tel, phone } = useSite();
  const address = useAddress();
  const { lang, pick } = useLang();
  useTitle(null);

  const products = useApi('/api/public/products', { auth: false });
  const memories = useApi('/api/public/gallery', { auth: false, query: { type: 'memory' } });
  const list = products.data || [];
  const mem  = (memories.data || []).slice(0, 3);
  const brand = pick(name, nameGu);

  const [activeCard, setActiveCard] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setActiveCard(c => (c + 1) % PRODUCT_TYPES.length), 3000);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      {/* ══════ HERO ══════════════════════════════════════════════════════ */}
      <section className="lp-hero" aria-label="Welcome to Sharmila Cotton West">
        {/* Full-viewport 3D background */}
        <HeroCanvas />
        {/* Left-to-right gradient so text is readable, 3D shows on the right */}
        <div className="lp-hero__gradient" />

        <div className="lp-hero__content wrap">
          {/* location pill */}
          <div className="lp-hero__eyebrow">
            <CottonMark size={16} color="#E0C88A" />
            <span>{lang === 'gu' ? 'ગુજરાત · હિંમતનગર' : 'Himatnagar, Gujarat'}</span>
          </div>

          {/* main headline */}
          <h1 className="lp-hero__h1">
            {lang === 'gu' ? (
              <>
                શ્રેષ્ઠ <span className="lp-hero__gold">કપાસ</span><br />
                ઉત્પાદનો
              </>
            ) : (
              <>
                Sleep on<br />
                <span className="lp-hero__gold">pure cotton.</span>
              </>
            )}
          </h1>

          {/* sub line */}
          <p className="lp-hero__sub">
            {lang === 'gu'
              ? 'ઉત્તમ ગાદલા, ઓશીકા અને ફોમ — ૩૦+ વર્ષ'
              : 'Cotton mattresses, cushions & foam — made in Himatnagar.'}
          </p>

          {/* CTAs */}
          <div className="lp-hero__ctas">
            <Link to="/products" className="btn btn-gold">
              {lang === 'gu' ? 'ઉત્પાદનો જુઓ' : 'View Products'} <Icon name="arrow" size={16} />
            </Link>
            <Link to="/contact" className="btn btn-light">
              {lang === 'gu' ? 'સંપર્ક' : 'Contact us'}
            </Link>
          </div>

          {/* location */}
          <div className="lp-hero__loc">
            <Icon name="pin" size={13} /> {address}
          </div>
        </div>

        {/* scroll cue */}
        <a href="#products" className="lp-hero__scroll-cue" aria-label="Scroll to products">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 5v14M5 12l7 7 7-7" />
          </svg>
        </a>
      </section>

      {/* ══════ PRODUCT TYPES (3D cards) ══════════════════════════════════ */}
      <section className="hp-types" id="products">
        <div className="wrap">
          <Reveal className="hp-types__head">
            <span className="eyebrow">{lang === 'gu' ? 'અમારા ઉત્પાદનો' : 'What We Make'}</span>
            <h2>{lang === 'gu' ? 'ઘરઘર માટે શ્રેષ્ઠ' : 'The Best for Every Home'}</h2>
          </Reveal>

          <div className="hp-types__grid">
            {PRODUCT_TYPES.map(({ label, gu, desc, Scene, seed }, i) => (
              <div
                key={label}
                className={`hp-type-card${activeCard === i ? ' active' : ''}`}
                onClick={() => setActiveCard(i)}
              >
                {/* NO Reveal here — canvas must have real dimensions on mount */}
                <div className="hp-type-card__scene">
                  <MiniScene height={190}>
                    <Float speed={1.1} floatIntensity={0.4} rotationIntensity={0.25}>
                      <Scene seed={seed} />
                    </Float>
                  </MiniScene>
                </div>
                <div className="hp-type-card__body">
                  <h3>{lang === 'gu' ? gu : label}</h3>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ PRODUCT CATALOGUE (from API) ══════════════════════════════ */}
      {list.length > 0 && (
        <section className="hp-catalogue">
          <div className="wrap">
            <Reveal className="hp-catalogue__head">
              <h2>{lang === 'gu' ? 'ઉત્પાદન સૂચિ' : 'Our Catalogue'}</h2>
            </Reveal>
            <div className="hp-catalogue__grid">
              {list.slice(0, 6).map((p, i) => (
                <Reveal key={p.id} delay={(i % 3) * 60}>
                  <ProductCard p={p} />
                </Reveal>
              ))}
            </div>
            <div className="hp-catalogue__more">
              <Link to="/products" className="btn btn-primary">
                {lang === 'gu' ? 'બધા ઉત્પાદનો' : 'All Products'} <Icon name="arrow" size={16} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ══════ STORY SPLIT ════════════════════════════════════════════════ */}
      <section className="hp-story">
        {/* Dark panel: 3D cotton bolls */}
        <div className="hp-story__visual" aria-hidden="true">
          <MiniScene height="100%">
            <Float speed={0.8} floatIntensity={0.5}>
              <CottonBoll position={[-0.3, 0, 0]} scale={2.2} seed={5} animate />
            </Float>
            <Float speed={1.1} floatIntensity={0.3}>
              <CottonBoll position={[0.9, 0.5, -0.5]} scale={1.5} seed={12} animate />
            </Float>
            <Float speed={0.7} floatIntensity={0.4}>
              <CottonBoll position={[-0.7, -0.5, 0.3]} scale={1.1} seed={18} animate />
            </Float>
          </MiniScene>
          <div className="hp-story__label">{lang === 'gu' ? 'ગુજરાત કપાસ' : 'Gujarat Cotton'}</div>
        </div>

        {/* White panel: text */}
        <div className="hp-story__text">
          <Reveal>
            <span className="eyebrow">{lang === 'gu' ? 'અમારી વાર્તા' : 'Our Story'}</span>
            <h2>{lang === 'gu' ? 'ખેતરથી ઘર સુધી' : 'Field to Home'}</h2>
            <p>
              {lang === 'gu'
                ? 'SHARMILA COTTON WEST ૩૦ વર્ષ'
                    + ' થી ગુજરાતના ખેડૂત પાસેથી સીધો કપાસ ખરીદીને, '
                    + 'ઉત્તમ ગાદલા અને ઓશીકા બનાવી, ગ્રાહકો સુધી પહોંચાડે છે.'
                : 'For 30 years we have sourced raw cotton directly from Gujarat farmers '
                    + "and turned it into quality mattresses and cushions — no shortcuts."}
            </p>
            <p>
              {lang === 'gu'
                ? 'GIDC, મોતીપુરા, હિંમતનગર — ઉત્તર ગુજરાત અને સૌરાષ્ટ્ર.'
                : 'Based at GIDC Motipura, Himatnagar — supplying North Gujarat and Saurashtra.'}
            </p>
            <Link to="/about" className="btn btn-primary" style={{ marginTop: 24 }}>
              {lang === 'gu' ? 'વધુ જાણો' : 'Learn More'} <Icon name="arrow" size={15} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ══════ WHY US ═════════════════════════════════════════════════════ */}
      <section className="hp-why">
        <div className="wrap">
          <Reveal className="hp-section-head center">
            <span className="eyebrow">{lang === 'gu' ? 'શા માટે?' : 'Why Us'}</span>
            <h2>{lang === 'gu' ? 'ભરોસો, ગુણ, ઝડપ' : 'Quality You Can Trust'}</h2>
          </Reveal>
          <div className="hp-why__grid">
            {WHY_US.map(({ icon, en, gu, desc }, i) => (
              <Reveal key={en} delay={i * 70} className="hp-why__card">
                <div className="hp-why__icon"><Icon name={icon} size={24} /></div>
                <h3>{lang === 'gu' ? gu : en}</h3>
                <p>{desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ MEMORIES ═══════════════════════════════════════════════════ */}
      <section className="hp-memories">
        <div className="wrap hp-memories__inner">
          <Reveal className="hp-memories__copy">
            <span className="eyebrow" style={{ color: 'var(--gold)' }}>
              {lang === 'gu' ? 'યાદો' : 'Memories'}
            </span>
            <h2 style={{ color: '#fff' }}>
              {lang === 'gu' ? 'આ છે અમારી સફર' : 'Our Journey'}
            </h2>
            <p>{lang === 'gu' ? 'ઉત્સવો, ટીમ અને ૩૦ વર્ષ' : 'Three decades of work and community.'}</p>
            <Link to="/memories" className="btn btn-primary" style={{ marginTop: 20 }}>
              {lang === 'gu' ? 'ગેલેરી' : 'View Gallery'} <Icon name="arrow" size={15} />
            </Link>
          </Reveal>

          <div className="hp-memories__photos">
            {[0, 1, 2].map(i =>
              mem[i] ? (
                <Reveal key={i} delay={i * 80} className="hp-memories__photo">
                  <img src={mem[i].image_url} alt={mem[i].title || ''} loading="lazy" />
                </Reveal>
              ) : (
                <Reveal key={i} delay={i * 80} className="hp-memories__photo hp-memories__photo--ph">
                  <CottonMark size={i === 0 ? 52 : 36} />
                </Reveal>
              ),
            )}
          </div>
        </div>
      </section>

      {/* ══════ CONTACT CTA ════════════════════════════════════════════════ */}
      <section className="hp-cta">
        <div className="wrap hp-cta__inner">
          <Reveal>
            <h2>{lang === 'gu' ? 'ઓર્ડર અથવા પૂછપરછ' : 'Ready to Order?'}</h2>
            <p>
              {lang === 'gu'
                ? 'ફોન, WhatsApp અથવા ઈ-મેઈલ — ૨૪ કલાક ઉપલબ્ધ'
                : 'Call, WhatsApp or message us — we respond fast.'}
            </p>
            <div className="hp-cta__btns">
              {tel && (
                <a href={tel} className="btn btn-gold">
                  <Icon name="phone" size={15} /> {phone}
                </a>
              )}
              {phone && (
                <a href={`https://wa.me/91${phone.replace(/\D/g, '')}`} className="btn btn-light" target="_blank" rel="noopener noreferrer">
                  <Icon name="whatsapp" size={15} /> WhatsApp
                </a>
              )}
              <Link to="/contact" className="btn btn-glass" style={{ color: 'var(--ink)' }}>
                {lang === 'gu' ? 'ફોર્મ' : 'Enquiry Form'}
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
