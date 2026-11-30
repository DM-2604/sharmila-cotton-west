// SiteFooter — modern dark footer
// 4-column layout: brand | explore | contact | location
// Bottom bar: copyright + staff login link
import { Link } from 'react-router-dom';
import CottonMark from './CottonMark.jsx';
import { useSite, useAddress } from './SiteContext.jsx';
import { useLang } from '../lib/i18n.jsx';
import Icon from './Icon.jsx';

export default function SiteFooter() {
  const { name, nameGu, tagline, phone, tel, email, whatsapp, mapsUrl, site } = useSite();
  const { t, lang, pick } = useLang();
  const brand = pick(name, nameGu);
  const addr  = useAddress();
  const year  = new Date().getFullYear();

  return (
    <footer className="ft">
      <div className="ft__top wrap">

        {/* ── Brand column ── */}
        <div className="ft__brand">
          <Link to="/" className="ft__logo" aria-label={brand}>
            <span className="ft__mark"><CottonMark size={28} color="#D9C090" /></span>
            <span className="ft__logo-text">{brand === name ? name.toUpperCase() : brand}</span>
          </Link>
          <p className="ft__tagline">
            {lang === 'gu' ? t('tagline') : (tagline || t('tagline'))}
          </p>
          {/* Socials / contact pills */}
          <div className="ft__pills">
            {tel && (
              <a href={tel} className="ft__pill">
                <Icon name="phone" size={15} /> {phone}
              </a>
            )}
            {whatsapp && (
              <a href={whatsapp} className="ft__pill" target="_blank" rel="noopener noreferrer">
                <Icon name="whatsapp" size={15} /> WhatsApp
              </a>
            )}
          </div>
        </div>

        {/* ── Explore column ── */}
        <div className="ft__col">
          <h4 className="ft__heading">{t('explore')}</h4>
          <ul className="ft__list">
            <li><Link to="/">{t('home')}</Link></li>
            <li><Link to="/products">{t('products')}</Link></li>
            <li><Link to="/gallery">{t('gallery')}</Link></li>
            <li><Link to="/memories">{t('memories')}</Link></li>
            <li><Link to="/about">{t('aboutUs')}</Link></li>
          </ul>
        </div>

        {/* ── Contact column ── */}
        <div className="ft__col">
          <h4 className="ft__heading">{t('getInTouch')}</h4>
          <ul className="ft__list">
            <li><Link to="/contact">{t('sendAnEnquiry')}</Link></li>
            {email && <li><a href={`mailto:${email}`}>{email}</a></li>}
            {mapsUrl && (
              <li>
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                  {t('openMaps')}
                </a>
              </li>
            )}
          </ul>
        </div>

        {/* ── Location column ── */}
        <div className="ft__col">
          <h4 className="ft__heading">{lang === 'gu' ? 'સ્થળ' : 'Location'}</h4>
          <address className="ft__address">
            <Icon name="pin" size={14} />
            <span>{addr || 'GIDC, Motipura, Himatnagar, Gujarat 383001'}</span>
          </address>
          {site?.gstin && !String(site.gstin).startsWith('[') && (
            <p className="ft__gstin">GSTIN: {site.gstin}</p>
          )}
        </div>
      </div>

      {/* ── Bottom bar ── */}
      <div className="ft__bottom">
        <div className="wrap ft__bottom-inner">
          <span className="ft__copy">
            © {year} {brand}. {lang === 'gu' ? 'સર્વ હક્ક સુરક્ષિત.' : 'All rights reserved.'}
          </span>
          <Link to="/portal" className="ft__staff-link">
            {lang === 'gu' ? 'સ્ટાફ લોગિન' : 'Login'}
          </Link>
        </div>
      </div>
    </footer>
  );
}
