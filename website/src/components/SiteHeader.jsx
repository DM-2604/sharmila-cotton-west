// SiteHeader — floating navbar
// - Transparent over the dark hero/page band, white glass once scrolled
// - Logo + two-line brand left, links centred, language switch + Enquire right
// - "More" dropdown for About / Contact; drawer on small screens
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
  const { t, pick, lang } = useLang();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const moreRef = useRef(null);

  useEffect(() => { setOpen(false); setMore(false); }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!open && !more) return undefined;
    const onKey = e => { if (e.key === 'Escape') { setOpen(false); setMore(false); } };
    const onClick = e => { if (more && moreRef.current && !moreRef.current.contains(e.target)) setMore(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick); };
  }, [open, more]);
  useEffect(() => { document.documentElement.classList.toggle('nav-open', open); }, [open]);

  const moreActive = MORE.some(([to]) => pathname.startsWith(to));
  const brand = pick(name, nameGu);
  const words = (lang === 'gu' ? brand : brand.toUpperCase()).split(/\s+/);
  const solid = scrolled || open;

  return (
    <header className={`nh ${solid ? 'nh--solid' : ''} ${open ? 'nh--open' : ''}`}>
      <div className="nh__inner wrap">
        <Link to="/" className="nh__brand" aria-label={`${brand} – ${t('home')}`}>
          <span className="nh__mark"><CottonMark size={26} /></span>
          <span className="nh__name">
            <b>{words[0]}</b>
            {words.length > 1 && <small>{words.slice(1).join(' ')}</small>}
          </span>
        </Link>

        <nav className="nh__links" aria-label="Main">
          {MAIN.map(([to, key]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nh__link${isActive ? ' active' : ''}`}>{t(key)}</NavLink>
          ))}
          <div className={`nh__more ${more ? 'open' : ''}`} ref={moreRef}>
            <button type="button" className={`nh__link nh__more-btn${moreActive ? ' active' : ''}`} aria-expanded={more} aria-haspopup="true" onClick={() => setMore(m => !m)}>
              {t('more')} <Icon name="down" size={14} />
            </button>
            <div className="nh__dropdown" role="menu">
              {MORE.map(([to, key]) => (
                <NavLink key={to} to={to} className="nh__drop-item" role="menuitem">{t(key)}</NavLink>
              ))}
            </div>
          </div>
        </nav>

        <div className="nh__right">
          <LangSwitch className="nh__lang" />
          <Link to="/contact" className="nh__enquire btn btn-gold btn-sm">{t('enquire')}</Link>
          <button type="button" className="nh__burger" aria-expanded={open} aria-controls="site-drawer" onClick={() => setOpen(o => !o)} aria-label={open ? t('closeMenu') : t('openMenu')}>
            <span className={`nh__burger-icon ${open ? 'open' : ''}`}><span /><span /><span /></span>
          </button>
        </div>
      </div>

      <div id="site-drawer" className={`nh__drawer ${open ? 'open' : ''}`} hidden={!open}>
        <nav aria-label="Mobile">
          {[...MAIN, ...MORE].map(([to, key]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nh__drawer-link${isActive ? ' active' : ''}`}>
              {t(key)} <Icon name="right" size={18} />
            </NavLink>
          ))}
          <Link to="/contact" className="btn btn-gold btn-lg nh__drawer-cta">{t('enquire')}</Link>
        </nav>
      </div>
    </header>
  );
}
