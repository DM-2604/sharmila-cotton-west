// Home.jsx — Sharmila Cotton West landing page
// Sections: cinematic 3D hero → stats band → products showcase →
//           cotton story split → why us cards → memories teaser → contact CTA
import { Link } from 'react-router-dom';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import HeroCanvas from '../../three/HeroCanvas.jsx';
import {
  FloatingMattress, FloatingCushion, FloatingFoam, CottonBoll,
} from '../../three/MattressScene.jsx';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import ProductCard from '../../components/ProductCard.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useApi } from '../../lib/useApi.js';
import { useLang } from '../../lib/i18n.jsx';
import { useTitle } from './SiteLayout.jsx';

// ─── Inline 3D panels ──────────────────────────────────────────────────────
function MiniScene({ children, style }) {
  return (
    <div className="mini-3d" style={style} aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.5, 3.2], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={0.7} color="#EEF4F0" />
        <directionalLight position={[-2, 4, 2]} intensity={2.2} color="#FFE8C4" castShadow />
        <directionalLight position={[3, 1, -2]} intensity={0.8} color="#C8DFD0" />
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  );
}

// ─── Scroll progress for a ref ─────────────────────────────────────────────
function useScrollProgress(ref) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setProgress(1); },
      { threshold: 0.15 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [ref]);
  return progress;
}

const PRODUCTS_3D = [
  { label: 'Cotton Mattress', labelGu: 'કોટન ગાદલું', desc: 'Pure cotton filling, hand-stitched cover', Scene: FloatingMattress, seed: 1, color: '#E8F4EC' },
  { label: 'Foam Mattress', labelGu: 'ફોમ ગાદલું', desc: 'High-density comfort foam with cotton topper', Scene: FloatingFoam, seed: 7, color: '#F4F0E8' },
  { label: 'Cotton Cushion', labelGu: 'કોટન ઓશીકું', desc: 'Soft cotton cushion for all-night support', Scene: FloatingCushion, seed: 3, color: '#EAF0F4' },
];

const WHY_US = [
  { icon: 'leaf', title: 'Pure Cotton', titleGu: 'શુદ્ધ કપાસ', desc: '100% natural cotton sourced directly from Gujarat farms.' },
  { icon: 'scale', title: 'Fair Pricing', titleGu: 'ઉચિત ભાવ', desc: 'Factory-direct rates — no middlemen, no markups.' },
  { icon: 'truck', title: 'Fast Delivery', titleGu: 'ઝડપી ડિલિવરી', desc: 'Same-day dispatch across Himatnagar and North Gujarat.' },
  { icon: 'shake', title: '30+ Years', titleGu: '30+ વર્ષ', desc: 'Three decades of trust with retailers and households.' },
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

  const storyRef = useRef(null);
  const [activeProduct, setActiveProduct] = useState(0);

  // cycle active product card
  useEffect(() => {
    const id = setInterval(() => setActiveProduct(p => (p + 1) % PRODUCTS_3D.length), 3200);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      {/* ══════════════════════════════════════════════════════════
          HERO — dark forest, text left, 3D right
      ══════════════════════════════════════════════════════════ */}
      <section className="lp-hero" aria-label="Welcome">
        <HeroCanvas />
        <div className="lp-hero__gradient" />

        <div className="lp-hero__content wrap">
          <Reveal className="lp-hero__eyebrow">
            <CottonMark size={18} color="#E0C88A" />
            <span>{lang === 'gu' ? 'ગુજરાત · હિંમતનગર' : 'Himatnagar · Gujarat'}</span>
          </Reveal>

          <Reveal delay={80} className="lp-hero__heading">
            <h1>
              {lang === 'gu' ? (
                <>
                  <span className="lp-hero__brand">
                    શ્રેષ્ઠ <span className="hi">કપાસ</span>
                  </span>
                  <span className="lp-hero__sub">ગુજરાતનો ભરોસો, ઘરઘરનો આરામ</span>
                </>
              ) : (
                <>
                  <span className="lp-hero__brand">
                    Sleep on<br /><span className="hi">pure cotton.</span>
                  </span>
                  <span className="lp-hero__sub">Himatnagar · Gujarat · Since 1994</span>
                </>
              )}
            </h1>
          </Reveal>

          <Reveal delay={160} className="lp-hero__lead">
            <p>
              {lang === 'gu'
                ? 'ઉત્તમ કપાસ ગાદલા, ઓશીકા અને ફોમ ઉત્પાદનો — ૩૦+ વર્ષ'
                : 'Premium cotton mattresses, cushions and foam products made and supplied from Himatnagar.'}
            </p>
          </Reveal>

          <Reveal delay={240} className="lp-hero__actions">
            <Link to="/products" className="btn btn-gold">
              {lang === 'gu' ? 'ઉત્પાદનો જુઓ' : 'View Products'} <Icon name="arrow" size={16} />
            </Link>
            <Link to="/contact" className="btn btn-light">
              {lang === 'gu' ? 'સંપર્ક કરો' : 'Contact us'}
            </Link>
          </Reveal>

          <Reveal delay={300}>
            <div className="lp-hero__stats">
              {[
                { n: '100%', l: lang === 'gu' ? 'શુદ્ધ કપાસ' : 'Natural Cotton' },
                { n: '30+',  l: lang === 'gu' ? 'વર્ષ'       : 'Years'          },
                { n: 'GJ',   l: lang === 'gu' ? 'ગુજરાત'     : 'Gujarat'        },
                { n: '24h',  l: lang === 'gu' ? 'ડિલિવરી'    : 'Delivery'       },
              ].map(({ n, l }) => (
                <div key={l} className="lp-hero__stat">
                  <span className="lp-hero__stat-n">{n}</span>
                  <span className="lp-hero__stat-l">{l}</span>
                </div>
              ))}
            </div>
          </Reveal>

          <div className="lp-hero__location">
            <Icon name="pin" size={13} /> {address}
          </div>
        </div>

        <a href="#our-products" className="lp-hero__scroll" aria-label="Scroll down">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12l7 7 7-7"/></svg>
          <span>scroll</span>
        </a>
      </section>

      {/* ══════════════════════════════════════════════════════════
          PRODUCTS — 3D product cards row
      ══════════════════════════════════════════════════════════ */}
      <section className="lp-products" id="our-products">
        <div className="wrap">
          <Reveal className="lp-section-head">
            <span className="eyebrow">{lang === 'gu' ? 'અમારા ઉત્પાદનો' : 'Our Products'}</span>
            <h2>{lang === 'gu' ? 'ઘરઘર માટે શ્રેષ્ઠ' : 'The Best for Every Home'}</h2>
            <p>{lang === 'gu' ? 'ગ્રાહકો અને વ્યાપારી ખરીદારો માટે ટોચની ગુણવત્તા' : 'Top quality for retail customers and trade buyers alike.'}</p>
          </Reveal>

          {/* 3D product showcase */}
          <div className="lp-products__3d-row">
            {PRODUCTS_3D.map(({ label, labelGu, desc, Scene, seed, color }, i) => (
              <Reveal
                key={label}
                delay={i * 100}
                className={`lp-products__3d-card ${activeProduct === i ? 'active' : ''}`}
                style={{ '--card-color': color }}
                onClick={() => setActiveProduct(i)}
              >
                <MiniScene style={{ height: 200 }}>
                  <Float speed={1.2} floatIntensity={0.4} rotationIntensity={0.3}>
                    <Scene position={[0, 0, 0]} seed={seed} />
                  </Float>
                </MiniScene>
                <div className="lp-products__3d-info">
                  <h3>{lang === 'gu' ? labelGu : label}</h3>
                  <p>{desc}</p>
                </div>
              </Reveal>
            ))}
          </div>

          {/* API product catalogue */}
          {products.loading ? (
            <div className="spinner" role="status" />
          ) : list.length > 0 ? (
            <>
              <div className="lp-products__grid">
                {list.slice(0, 6).map((p, i) => (
                  <Reveal key={p.id} delay={(i % 3) * 70}>
                    <ProductCard p={p} />
                  </Reveal>
                ))}
              </div>
              <Reveal className="lp-products__more" delay={180}>
                <Link to="/products" className="btn btn-primary">
                  {lang === 'gu' ? 'બધા ઉત્પાદનો' : 'All Products'} <Icon name="arrow" size={16} />
                </Link>
              </Reveal>
            </>
          ) : null}
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          COTTON STORY — split screen, 3D bolls left
      ══════════════════════════════════════════════════════════ */}
      <section className="lp-story" ref={storyRef}>
        <div className="lp-story__visual" aria-hidden="true">
          <MiniScene style={{ height: '100%' }}>
            <Float speed={0.8} floatIntensity={0.5}>
              <CottonBoll position={[-0.3, 0, 0]} scale={2.4} seed={5} animate />
            </Float>
            <Float speed={1.2} floatIntensity={0.3}>
              <CottonBoll position={[0.8, 0.5, -0.5]} scale={1.6} seed={12} animate />
            </Float>
            <Float speed={0.6} floatIntensity={0.4}>
              <CottonBoll position={[-0.6, -0.4, 0.3]} scale={1.2} seed={18} animate />
            </Float>
          </MiniScene>
          <div className="lp-story__visual-label">
            {lang === 'gu' ? 'ગુજરાત કપાસ' : 'Gujarat Cotton'}
          </div>
        </div>

        <div className="lp-story__text">
          <Reveal>
            <span className="eyebrow">{lang === 'gu' ? 'અમારી વાર્તા' : 'Our Story'}</span>
            <h2>
              {lang === 'gu'
                ? 'ખેતરથી ઘર સુધી'
                : 'From the Field to Your Home'}
            </h2>
            <p>
              {lang === 'gu'
                ? 'SHARMILA COTTON WEST ૩૦ વર્ષ'
                    + ' થી ગુજરાતના ખેડૂત પાસેથી સીધો કપાસ ખરીદીને, '
                    + 'ઉત્તમ ગાદલા અને ઓશીકા બનાવી, ગ્રાહકો સુધી પહોંચાડે છે.'
                : 'For 30 years, SHARMILA COTTON WEST has bought raw cotton directly '
                    + "from Gujarat's farmers and turned it into premium mattresses and "
                    + 'cushions — no shortcuts, no synthetic fillers.'}
            </p>
            <p>
              {lang === 'gu'
                ? 'GIDC, મોતીપુરા, હિંમતનગર ખાતે આવેલ અમારું ઉત્પાદન કેન્દ્ર '
                    + 'ઉત્તર ગુજરાત અને સૌરાષ્ટ્ર આખામાં ડિલિવર કરે છે.'
                : 'Our unit at GIDC, Motipura, Himatnagar delivers across North Gujarat '
                    + 'and Saurashtra.'}
            </p>
            <Link to="/about" className="btn btn-primary" style={{ marginTop: 28 }}>
              {lang === 'gu' ? 'વધુ જાણો' : 'Learn More'} <Icon name="arrow" size={16} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          WHY US — icon cards
      ══════════════════════════════════════════════════════════ */}
      <section className="lp-why">
        <div className="wrap">
          <Reveal className="lp-section-head center">
            <span className="eyebrow">{lang === 'gu' ? 'શા માટે અમે?' : 'Why Choose Us'}</span>
            <h2>{lang === 'gu' ? 'ગ્રાહકો અમારા ઉપર ભરોસો કરે છે' : 'Trusted by Thousands'}</h2>
          </Reveal>
          <div className="lp-why__grid">
            {WHY_US.map(({ icon, title, titleGu, desc }, i) => (
              <Reveal key={title} className="lp-why__card" delay={i * 90}>
                <div className="lp-why__icon">
                  <Icon name={icon} size={26} />
                </div>
                <h3>{lang === 'gu' ? titleGu : title}</h3>
                <p>{desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          MEMORIES — photo strip with mini 3D
      ══════════════════════════════════════════════════════════ */}
      <section className="lp-memories">
        <div className="lp-memories__inner wrap">
          <Reveal className="lp-memories__copy">
            <span className="eyebrow">{lang === 'gu' ? 'યાદો' : 'Memories'}</span>
            <h2>{lang === 'gu' ? 'આ છે અમારી સફર' : 'Our Journey'}</h2>
            <p>
              {lang === 'gu'
                ? '30 વર્ષ'
                    + 'ના અનુભવ, ઉત્સવો અને ગ્રાહક-સ્નેહ'
                : 'Three decades of work, celebrations and community.'}
            </p>
            <Link to="/memories" className="btn btn-primary" style={{ marginTop: 24 }}>
              {lang === 'gu' ? 'ગેલેરી જુઓ' : 'View Gallery'} <Icon name="arrow" size={16} />
            </Link>
          </Reveal>

          <div className="lp-memories__photos">
            {[0, 1, 2].map(i =>
              mem[i] ? (
                <Reveal key={i} delay={i * 90} className="lp-memories__photo">
                  <img src={mem[i].image_url} alt={mem[i].title || 'Memory'} loading="lazy" />
                </Reveal>
              ) : (
                <Reveal key={i} delay={i * 90} className="lp-memories__photo lp-memories__photo--empty">
                  <CottonMark size={i === 0 ? 56 : 40} />
                </Reveal>
              ),
            )}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          CONTACT CTA — full-width with floating 3D
      ══════════════════════════════════════════════════════════ */}
      <section className="lp-cta">
        <div className="lp-cta__3d" aria-hidden="true">
          <MiniScene style={{ height: '100%' }}>
            <Float speed={1} floatIntensity={0.5}>
              <FloatingMattress position={[0, 0, 0]} seed={9} />
            </Float>
          </MiniScene>
        </div>
        <div className="lp-cta__content wrap">
          <Reveal>
            <h2>
              {lang === 'gu'
                ? 'ઓર્ડર અથવા પૂછપરછ'
                : 'Ready to Order?'}
            </h2>
            <p>
              {lang === 'gu'
                ? 'ફોન, WhatsApp અથવા ઈ-મેઈલ — અમે ૨૪ કલાક ઉપલબ્ધ'
                : 'Call, WhatsApp or email — we respond within the hour.'}
            </p>
            <div className="lp-cta__btns">
              {tel && (
                <a href={tel} className="btn btn-gold">
                  <Icon name="phone" size={16} /> {phone}
                </a>
              )}
              {phone && (
                <a
                  href={`https://wa.me/91${phone.replace(/\D/g, '')}`}
                  className="btn btn-glass"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name="whatsapp" size={16} /> WhatsApp
                </a>
              )}
              <Link to="/contact" className="btn btn-primary">
                {lang === 'gu' ? 'સ્વરૂપ ભરો' : 'Send Enquiry'}
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
