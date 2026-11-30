import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import CottonMark from './CottonMark.jsx';
import Icon from './Icon.jsx';
import { useSite } from './SiteContext.jsx';
import { LangSwitch, useLang } from '../lib/i18n.jsx';

const MAIN = [['/', 'home'], ['/products', 'products'], ['/gallery', 'gallery'], ['/memories', 'memories']];
const MORE = [['/about', 'about'], ['/contact', 'contact']];

export default function SiteHeader() {
  const { name, nameGu } = useSite();
  const { t, pick } = useLang();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);        // mobile menu
  const [more, setMore] = useState(false);        // "More" dropdown
  const [scrolled, setScrolled] = useState(false);
  const moreRef = useRef(null);
  useEffect(() => { setOpen(false); setMore(false); }, [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    if (!open && !more) return;
    const k = e => { if (e.key === 'Escape') { setOpen(false); setMore(false); } };
    const click = e => { if (more && moreRef.current && !moreRef.current.contains(e.target)) setMore(false); };
    document.addEventListener('keydown', k); document.addEventListener('mousedown', click);
    return () => { document.removeEventListener('keydown', k); document.removeEventListener('mousedown', click); };
  }, [open, more]);
  const solid = scrolled || open;
  const moreActive = MORE.some(([to]) => pathname.startsWith(to));
  const brand = pick(name, nameGu);
  return (
    <header className={`site-header ${solid ? 'solid' : ''}`}>
      <div className="wrap bar">
        <Link to="/" className="brand-link" aria-label={`${brand} – ${t('home')}`}>
          <span className="mark"><CottonMark size={30} /></span>
          <span><b>{brand === name ? name.toUpperCase() : brand}</b><small>{t('place')}</small></span>
        </Link>
        <div className="bar-right">
          <LangSwitch className="lang-mobile" />
          <button className="menu-toggle" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(o => !o)}>
            <Icon name={open ? 'close' : 'menu'} size={26} /><span className="sr-only">{t('menu')}</span>
          </button>
        </div>
        <nav id="site-nav" className={`nav ${open ? 'open' : ''}`} aria-label="Main">
          {MAIN.map(([to, key]) => <NavLink key={to} to={to} end={to === '/'}>{t(key)}</NavLink>)}
          <div className={`more ${more ? 'open' : ''}`} ref={moreRef}>
            <button type="button" className={`more-btn ${moreActive ? 'active' : ''}`} aria-expanded={more} aria-haspopup="true" onClick={() => setMore(m => !m)}>
              {t('more')} <Icon name="down" size={14} />
            </button>
            <div className="more-menu" role="menu">
              {MORE.map(([to, key]) => <NavLink key={to} to={to} role="menuitem">{t(key)}</NavLink>)}
            </div>
          </div>
          <Link to="/contact" className="btn btn-gold btn-sm">{t('enquire')}</Link>
          <LangSwitch className="lang-desktop" />
        </nav>
      </div>
    </header>
  );
}
