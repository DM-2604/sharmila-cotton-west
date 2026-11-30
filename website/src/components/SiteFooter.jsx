// SiteFooter — dark footer: brand | explore | get in touch | location, then © and the Login link
import { Link } from 'react-router-dom';
import CottonMark from './CottonMark.jsx';
import { useSite, useAddress } from './SiteContext.jsx';
import { useLang } from '../lib/i18n.jsx';
import Icon from './Icon.jsx';
import { publicGstin } from '../pages/site/siteUtils.js';

export default function SiteFooter() {
  const { name, nameGu, tagline, phone, tel, email, whatsapp, mapsUrl, site } = useSite();
  const { t, lang, pick } = useLang();
  const brand = pick(name, nameGu);
  const addr = useAddress();
  const gstin = publicGstin(site?.gstin);

  return (
    <footer className="ft">
      <div className="ft__top wrap">
        <div className="ft__brand">
          <Link to="/" className="ft__logo" aria-label={brand}>
            <span className="ft__mark"><CottonMark size={28} /></span>
            <span className="ft__logo-text">{lang === 'gu' ? brand : brand.toUpperCase()}</span>
          </Link>
          <p className="ft__tagline">{lang === 'gu' ? t('tagline') : (tagline || t('tagline'))}</p>
          <div className="ft__pills">
            {tel && <a href={tel} className="ft__pill"><Icon name="phone" size={15} /> {phone}</a>}
            {whatsapp && <a href={whatsapp} className="ft__pill" target="_blank" rel="noopener noreferrer"><Icon name="chat" size={15} /> {t('whatsapp')}</a>}
          </div>
        </div>

        <div className="ft__col">
          <h2 className="ft__heading">{t('explore')}</h2>
          <ul className="ft__list">
            <li><Link to="/products">{t('products')}</Link></li>
            <li><Link to="/gallery">{t('gallery')}</Link></li>
            <li><Link to="/memories">{t('memories')}</Link></li>
            <li><Link to="/about">{t('aboutUs')}</Link></li>
            <li><Link to="/contact">{t('contact')}</Link></li>
          </ul>
        </div>

        <div className="ft__col">
          <h2 className="ft__heading">{t('getInTouch')}</h2>
          <ul className="ft__list">
            {phone && <li><a href={tel}>{t('callX', { phone })}</a></li>}
            {whatsapp && <li><a href={whatsapp} target="_blank" rel="noopener noreferrer">{t('chatWa')}</a></li>}
            {email && <li><a href={`mailto:${email}`}>{email}</a></li>}
            <li><Link to="/contact">{t('sendAnEnquiry')}</Link></li>
          </ul>
        </div>

        <div className="ft__col">
          <h2 className="ft__heading">{t('location')}</h2>
          <address className="ft__address"><Icon name="pin" size={15} /><span>{addr}</span></address>
          {mapsUrl && <a className="ft__maps" href={mapsUrl} target="_blank" rel="noopener noreferrer">{t('openMaps')} <Icon name="external" size={13} /></a>}
          {gstin && <p className="ft__gstin">GSTIN: {gstin}</p>}
        </div>
      </div>

      <div className="ft__bottom">
        <div className="wrap ft__bottom-inner">
          <span className="ft__copy">{t('rights', { y: new Date().getFullYear(), name: brand })}</span>
          <Link to="/portal" className="ft__staff-link">{t('login')}</Link>
        </div>
      </div>
    </footer>
  );
}
