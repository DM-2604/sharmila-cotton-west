import { Link } from 'react-router-dom';
import CottonMark from './CottonMark.jsx';
import { useSite } from './SiteContext.jsx';

export default function SiteFooter() {
  const { name, tagline, address, phone, tel, email, whatsapp, mapsUrl, site } = useSite();
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="cols">
          <div>
            <Link to="/" className="brand-link" style={{ marginBottom: 14 }}>
              <span className="mark" style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--cotton)', display: 'grid', placeItems: 'center' }}><CottonMark size={30} /></span>
              <span><b>{name.toUpperCase()}</b></span>
            </Link>
            {tagline && <p style={{ marginTop: 14 }}>{tagline}</p>}
            <p style={{ fontSize: '.92rem' }}>{address}</p>
            {site.gstin && <p style={{ fontSize: '.85rem', color: '#8FA0BA' }}>GSTIN: {site.gstin}</p>}
          </div>
          <div>
            <h4>Explore</h4>
            <ul>
              <li><Link to="/about">About us</Link></li>
              <li><Link to="/products">Products</Link></li>
              <li><Link to="/gallery">Gallery</Link></li>
              <li><Link to="/memories">Memories</Link></li>
              <li><Link to="/contact">Contact</Link></li>
            </ul>
          </div>
          <div>
            <h4>Get in touch</h4>
            <ul>
              {phone && <li><a href={tel}>Call: {phone}</a></li>}
              {whatsapp && <li><a href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>}
              {email && <li><a href={`mailto:${email}`}>{email}</a></li>}
              {mapsUrl && <li><a href={mapsUrl} target="_blank" rel="noopener noreferrer">Open in Google Maps</a></li>}
              <li><Link to="/contact">Send an enquiry</Link></li>
            </ul>
          </div>
        </div>
        <div className="legal">
          <span>© {new Date().getFullYear()} {name}. All rights reserved.</span>
          <Link to="/portal">Staff login</Link>
        </div>
      </div>
    </footer>
  );
}
