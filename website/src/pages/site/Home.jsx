// Home.jsx — Sharmila Cotton West
// Block design: hero → product blocks (alternating) → story → why us → memories → CTA
import { Link } from 'react-router-dom';
import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import HeroCanvas from '../../three/HeroCanvas.jsx';
import { FloatingMattress, FloatingCushion, FloatingFoam, CottonBoll } from '../../three/MattressScene.jsx';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { useTitle } from './SiteLayout.jsx';

// ─── Inline 3D — fixed size, never inside Reveal ──────────────────────────
function Scene3D({ height = 280, children }) {
  return (
    <div style={{ width: '100%', height, position: 'relative', flexShrink: 0 }} aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.4, 3.6], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ position: 'absolute', inset: 0, background: 'transparent' }}
      >
        <ambientLight intensity={0.75} color="#F5F0E8" />
        <directionalLight position={[-2, 5, 3]} intensity={2.2} color="#FFE8C0" castShadow />
        <directionalLight position={[3, 1, -2]} intensity={0.7} color="#D8E8D0" />
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  );
}

// ─── Product block — text left/right, 3D the other side ───────────────────
function ProductBlock({ title, titleGu, desc, tag, tagGu, reverse, children, lang }) {
  return (
    <div className={`hp-block ${reverse ? 'hp-block--rev' : ''}`}>
      <div className="hp-block__scene">
        <Scene3D height={300}>
          <Float speed={1.0} floatIntensity={0.35} rotationIntensity={0.2}>
            {children}
          </Float>
        </Scene3D>
      </div>
      <Reveal className="hp-block__text">
        {tag && <span className="hp-block__tag">{lang === 'gu' ? tagGu : tag}</span>}
        <h3>{lang === 'gu' ? titleGu : title}</h3>
        <p>{desc}</p>
        <Link to="/contact" className="btn btn-primary btn-sm">
          {lang === 'gu' ? 'ભાવ પૂછો' : 'Get Price'} <Icon name="arrow" size={14} />
        </Link>
      </Reveal>
    </div>
  );
}

export default function Home() {
  const { name, nameGu, tagline, tel, phone } = useSite();
  const address = useAddress();
  const { lang, pick } = useLang();
  useTitle(null);

  const brand = pick(name, nameGu);

  return (
    <>
      {/* ══════════════════════════════════════════════════════════
          HERO — dark, full viewport, 3D background
      ══════════════════════════════════════════════════════════ */}
      <section className="hp-hero">
        <HeroCanvas />
        <div className="hp-hero__overlay" />
        <div className="wrap hp-hero__inner">
          <div className="hp-hero__pill">
            <CottonMark size={15} color="#C8A86A" />
            {lang === 'gu' ? 'હિંમતનગર, ગુજરાત' : 'Himatnagar, Gujarat'}
          </div>
          <h1 className="hp-hero__h1">
            {lang === 'gu' ? (
              <><span>શ્રેષ્ઠ</span> <span className="accent">કપાસ</span><br />ઉત્પાદનો</>
            ) : (
              <><span>Sleep on</span><br /><span className="accent">pure cotton.</span></>
            )}
          </h1>
          <p className="hp-hero__sub">
            {lang === 'gu'
              ? 'ગાદલા, ઓશીકા અને ફોમ — ૩૦+ વર્ષ, હિંમતનગર'
              : 'Mattresses, cushions & foam — 30+ years, Himatnagar.'}
          </p>
          <div className="hp-hero__btns">
            <Link to="/products" className="btn btn-gold">
              {lang === 'gu' ? 'ઉત્પાદનો' : 'View Products'} <Icon name="arrow" size={15} />
            </Link>
            <Link to="/contact" className="btn btn-light">
              {lang === 'gu' ? 'સંપર્ક' : 'Contact Us'}
            </Link>
          </div>
          <div className="hp-hero__addr">
            <Icon name="pin" size={13} /> {address}
          </div>
        </div>
        <a href="#products" className="hp-hero__down" aria-label="Scroll down">
          <Icon name="down" size={22} />
        </a>
      </section>

      {/* ══════════════════════════════════════════════════════════
          INTRO STRIP — 3 stat boxes
      ══════════════════════════════════════════════════════════ */}
      <div className="hp-strip">
        {[
          { n: '30+', l: lang === 'gu' ? 'વર્ષ અનુભવ' : 'Years Experience' },
          { n: '100%', l: lang === 'gu' ? 'શુદ્ધ કપાસ' : 'Natural Cotton' },
          { n: 'Gujarat', l: lang === 'gu' ? 'ઉત્પત્તિ' : 'Origin' },
        ].map(({ n, l }) => (
          <div key={l} className="hp-strip__item">
            <strong>{n}</strong>
            <span>{l}</span>
          </div>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════
          PRODUCTS — alternating blocks
      ══════════════════════════════════════════════════════════ */}
      <section className="hp-products" id="products">
        <div className="wrap">
          <Reveal className="hp-sec-head">
            <span className="eyebrow">{lang === 'gu' ? 'અમારા ઉત્પાદનો' : 'What We Make'}</span>
            <h2>{lang === 'gu' ? 'ઘર માટે શ્રેષ્ઠ' : 'The Best for Every Home'}</h2>
          </Reveal>

          <ProductBlock
            title="Cotton Mattress" titleGu="કોટન ગાદલું"
            desc={lang === 'gu'
              ? 'ગુજરાત ના ખેતર માંથી સીધો કપાસ — હાથ ટાંકા, ટકાઉ ઢક્કણ. દરેક ઘર માટે.'
              : 'Pure cotton sourced directly from Gujarat farms, hand-stitched cover, built to last.'}
            tag="Cotton Mattress" tagGu="કોટન ગાદલું"
            reverse={false} lang={lang}
          >
            <FloatingMattress seed={1} />
          </ProductBlock>

          <ProductBlock
            title="Foam Mattress" titleGu="ફોમ ગાદલું"
            desc={lang === 'gu'
              ? 'ઉચ્ચ ઘનતા ફોમ + કોટન ટોપર — ઉંઘ માટે ઉત્તમ આધાર.'
              : 'High-density support foam with a cotton topper. Designed for restful, supported sleep.'}
            tag="Foam Mattress" tagGu="ફોમ ગાદલું"
            reverse={true} lang={lang}
          >
            <FloatingFoam seed={7} />
          </ProductBlock>

          <ProductBlock
            title="Cotton Cushion" titleGu="કોટન ઓશીકું"
            desc={lang === 'gu'
              ? 'નરમ કપાસ ભરણ, પ્રિન્ટેડ ઢક્કણ — ઘરમાં આરામ.'
              : 'Soft cotton fill with a printed fabric cover. Comfortable all night, every night.'}
            tag="Cotton Cushion" tagGu="કોટન ઓશીકું"
            reverse={false} lang={lang}
          >
            <FloatingCushion seed={3} />
          </ProductBlock>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          STORY — dark split block
      ══════════════════════════════════════════════════════════ */}
      <section className="hp-story">
        <div className="hp-story__visual" aria-hidden="true">
          <Scene3D height="100%">
            <Float speed={0.7} floatIntensity={0.4}>
              <CottonBoll position={[-0.2, 0.1, 0]} scale={2.2} seed={5} animate />
            </Float>
            <Float speed={1.0} floatIntensity={0.3}>
              <CottonBoll position={[0.8, 0.5, -0.5]} scale={1.4} seed={12} animate />
            </Float>
            <Float speed={0.6} floatIntensity={0.5}>
              <CottonBoll position={[-0.7, -0.5, 0.2]} scale={1.0} seed={18} animate />
            </Float>
          </Scene3D>
          <div className="hp-story__label">{lang === 'gu' ? 'ગુજરાત કપાસ' : 'Gujarat Cotton'}</div>
        </div>
        <div className="hp-story__text">
          <Reveal>
            <span className="eyebrow">{lang === 'gu' ? 'અમારી વાર્તા' : 'Our Story'}</span>
            <h2>{lang === 'gu' ? 'ખેતરથી ઘર સુધી' : 'Field to Home'}</h2>
            <p>
              {lang === 'gu'
                ? 'SHARMILA COTTON WEST ૩૦ વર્ષ'
                    + 'થી ગુજરાતના ખેડૂત પાસેથી સીધો કપાસ ખરીદીને '
                    + 'ઉત્તમ ગાદલા-ઓશીકા બનાવી ઘર-ઘર પહોંચાડે છે.'
                : 'For 30 years we have sourced raw cotton directly from Gujarat farmers '
                    + "and turned it into quality mattresses and cushions — no shortcuts."}
            </p>
            <p>
              {lang === 'gu'
                ? 'GIDC, મોતીપુરા, હિંમતનગર — ઉત્તર ગુજરાત.'
                : 'Based at GIDC Motipura, Himatnagar. Supplying North Gujarat and Saurashtra.'}
            </p>
            <Link to="/about" className="btn btn-primary" style={{ marginTop: 20 }}>
              {lang === 'gu' ? 'વધુ જાણો' : 'About Us'} <Icon name="arrow" size={14} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          WHY US — 4 clean icon blocks
      ══════════════════════════════════════════════════════════ */}
      <section className="hp-why">
        <div className="wrap">
          <Reveal className="hp-sec-head">
            <span className="eyebrow">{lang === 'gu' ? 'શા માટે?' : 'Why Choose Us'}</span>
            <h2>{lang === 'gu' ? 'ભરોસો, ગુણ, ઝડપ' : 'Quality You Can Trust'}</h2>
          </Reveal>
          <div className="hp-why__grid">
            {[
              { icon: 'leaf',  en: 'Pure Cotton',   gu: 'શુદ્ધ કપાસ',    desc: lang === 'gu' ? '100% કુદરતી કપાસ, સીધો ખેડૂત પાસેથી.' : '100% natural cotton sourced from Gujarat farms.' },
              { icon: 'scale', en: 'Fair Pricing',  gu: 'ઉચિત ભાવ',     desc: lang === 'gu' ? 'ફેક્ટરી ભાવ — કોઈ વચેટિયા નહીં.' : 'Factory-direct rates — no middlemen, no markups.' },
              { icon: 'truck', en: 'Fast Delivery', gu: 'ઝડપી ડિલિવરી', desc: lang === 'gu' ? 'ઉત્તર ગુજરાત સમ-દિન ડિલિવરી.' : 'Same-day dispatch across North Gujarat.' },
              { icon: 'shake', en: '30+ Years',     gu: '30+ વર્ષ',      desc: lang === 'gu' ? 'ત્રણ દાયકા ઘરો અને વ્યાપારીઓ સાથે.' : 'Three decades of trust with families and trade buyers.' },
            ].map(({ icon, en, gu, desc }, i) => (
              <Reveal key={en} delay={i * 70} className="hp-why__card">
                <div className="hp-why__icon"><Icon name={icon} size={22} /></div>
                <h3>{lang === 'gu' ? gu : en}</h3>
                <p>{desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          CTA BAND
      ══════════════════════════════════════════════════════════ */}
      <section className="hp-cta">
        <div className="wrap">
          <Reveal className="hp-cta__inner">
            <div>
              <h2>{lang === 'gu' ? 'ઓર્ડર અથવા પૂછપરછ?' : 'Ready to Order?'}</h2>
              <p>{lang === 'gu' ? 'ફોન, WhatsApp — ૨૪ કલાક ઉપલબ્ધ' : 'Call or WhatsApp — we respond within the hour.'}</p>
            </div>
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
