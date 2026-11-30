import { Link } from 'react-router-dom';
import HeroCanvas from '../../three/HeroCanvas.jsx';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import ProductCard from '../../components/ProductCard.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import { useSite } from '../../components/SiteContext.jsx';
import { useApi } from '../../lib/useApi.js';
import { useTitle } from './SiteLayout.jsx';

// Neutral, factual "why us" points — no invented claims, numbers or certifications.
const WHY = [
  { icon: 'leaf', title: 'Cotton is our focus', text: 'Cotton is our core business, and our team works with it every day.' },
  { icon: 'scale', title: 'Clear, documented trade', text: 'GST invoices, e-way bills and transparent weights and rates on every dispatch.' },
  { icon: 'truck', title: 'Based in Himatnagar', text: 'Operating from GIDC, Motipura, Himatnagar in North Gujarat, with dispatch by road.' },
  { icon: 'shake', title: 'Direct communication', text: 'Talk to us directly about products, quantities and delivery. Website enquiries reach our team directly.' },
];

export default function Home() {
  const { name, tagline, address, tel, phone } = useSite();
  useTitle(null);
  const products = useApi('/api/public/products', { auth: false });
  const memories = useApi('/api/public/gallery', { auth: false, query: { type: 'memory' } });
  const list = products.data || [];
  const mem = (memories.data || []).slice(0, 4);

  return (
    <>
      <section className="hero" aria-label="Introduction">
        <HeroCanvas />
        <div className="wrap">
          <div className="hero-content">
            <span className="eyebrow">Cotton · Himatnagar, Gujarat</span>
            <h1>{name}<span>{tagline || 'Pure Cotton · Honest Trade'}</span></h1>
            <p className="lead">A cotton business at GIDC, Motipura, Himatnagar. Explore our products, see our work and get in touch with our team.</p>
            <div className="ctas">
              <Link to="/products" className="btn btn-gold">View Products <Icon name="arrow" size={18} /></Link>
              <Link to="/contact" className="btn btn-light">Contact Us</Link>
            </div>
            <div className="loc"><Icon name="pin" size={18} /> {address}</div>
          </div>
        </div>
        <a href="#why" className="scroll-cue" aria-label="Scroll to content" />
      </section>

      <section className="section" id="why">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="eyebrow">Why work with us</span>
            <h2>Straightforward cotton trade, from Gujarat</h2>
            <p>We keep things simple: good communication, proper paperwork and dependable dispatch.</p>
          </Reveal>
          <div className="grid grid-4">
            {WHY.map((w, i) => (
              <Reveal key={w.title} className="feature" delay={i * 90}>
                <div className="ic"><Icon name={w.icon} size={26} /></div>
                <h3>{w.title}</h3>
                <p>{w.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-linen">
        <div className="wrap">
          <Reveal className="toolbar" style={{ alignItems: 'flex-end' }}>
            <div className="section-head" style={{ marginBottom: 0 }}>
              <span className="eyebrow">Our products</span>
              <h2>Product highlights</h2>
            </div>
            <Link to="/products" className="btn btn-ghost">All products <Icon name="arrow" size={18} /></Link>
          </Reveal>
          {products.loading ? <div className="spinner" role="status" aria-label="Loading" /> :
            list.length ? (
              <div className="grid grid-3">
                {list.slice(0, 6).map((p, i) => <Reveal key={p.id} delay={(i % 3) * 90}><ProductCard p={p} /></Reveal>)}
              </div>
            ) : (
              <EmptyState title="Product catalogue coming soon">Our product list is being prepared. Please contact us for current availability.</EmptyState>
            )}
        </div>
      </section>

      <section className="section">
        <div className="wrap memories-teaser">
          <Reveal>
            <span className="eyebrow">Memories</span>
            <h2 style={{ fontSize: 'clamp(1.9rem,3.6vw,2.8rem)' }}>Moments from our journey</h2>
            <p className="muted" style={{ fontSize: '1.06rem' }}>Photos from our premises, our people and the events along the way.</p>
            <Link to="/memories" className="btn btn-primary" style={{ marginTop: 8 }}>See memories <Icon name="arrow" size={18} /></Link>
          </Reveal>
          <Reveal className="teaser-stack" delay={120}>
            {[0, 1, 2].map(i => mem[i]
              ? <div key={i}><img src={mem[i].image_url} alt={mem[i].title || 'Memory photo'} loading="lazy" /></div>
              : <div key={i} style={{ display: 'grid', placeItems: 'center' }}><CottonMark size={i ? 44 : 90} /></div>)}
          </Reveal>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <Reveal className="contact-strip">
            <div>
              <h2>Looking for cotton? Let’s talk.</h2>
              <p>Send us an enquiry{phone ? ' or call us directly' : ''} — we will get back to you.</p>
            </div>
            <div className="ctas">
              {tel && <a href={tel} className="btn btn-light"><Icon name="phone" size={18} /> {phone}</a>}
              <Link to="/contact" className="btn btn-gold">Send enquiry</Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
