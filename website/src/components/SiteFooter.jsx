import { Link } from 'react-router-dom';
import CottonMark from './CottonMark.jsx';
import { useSite, useAddress } from './SiteContext.jsx';
import { useLang } from '../lib/i18n.jsx';

export default function SiteFooter() {
  const { name, nameGu, tagline, phone, tel, email, whatsapp, mapsUrl, site } = useSite();
  const { t, lang, pick } = useLang();
  const brand = pick(name, nameGu);
  const addr = useAddress();
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="cols">
          <div>
            <Link to="/" className="brand-link" style={{ marginBottom: 14 }}>
              <span className="mark" style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--cotton)', display: 'grid', placeItems: 'center' }}><CottonMark size={30} /></span>
              <span><b>{brand === name ? name.toUpperCase() : brand}</b></span>
            </Link>
            <p style={{ marginTop: 14 }}>{lang === 'gu' ? t('tagline') : (tagline || t('tagline'))}</p>
            <p style={{ fontSize: '.92rem' }}>{addr}</p>
            {site.gstin && !String(site.gstin).startsWith('[') && <p style={{ fontSize: '.85rem', color: '#8FA0BA' }}>GSTIN: {site.gstin}</p>}
          </div>
          <div>
            <h4>{t('explore')}</h4>
            <ul>
              <li><Link to="/products">{t('products')}</Link></li>
              <li><Link to="/gallery">{t('gallery')}</Link></li>
              <li><Link to="/memories">{t('memories')}</Link></li>
              <li><Link to="/about">{t('aboutUs')}</Link></li>
              <li><Link to="/contact">{t('contact')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('getInTouch')}</h4>
            <ul>
              {phone && <li><a href={tel}>{t('callX', { phone })}</a></li>}
              {whatsapp && <li><a href={whatsapp} target="_blank" rel="noopener noreferrer">{t('whatsapp')}</a></li>}
              {email && <li><a href={`mailto:${email}`}>{email}</a></li>}
              {mapsUrl && <li><a href={mapsUrl} target="_blank" rel="noopener noreferrer">{t('openMaps')}</a></li>}
              <li><Link to="/contact">{t('sendAnEnquiry')}</Link></li>
            </ul>
          </div>
        </div>
        <div className="legal">
          <span>{t('rights', { y: new Date().getFullYear(), name: brand })}</span>
          <Link to="/portal">{t('login')}</Link>
        </div>
      </div>
    </footer>
  );
}
