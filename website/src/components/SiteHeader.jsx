// SiteHeader — modern floating pill navbar
// - Transparent over hero, white glass on scroll
// - Logo left, centered links, Enquire CTA + lang switch right
// - "More" dropdown for About/Contact
// - Clean mobile drawer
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
  const [open, setOpen]       = useState(false);
  const [more, setMore]       = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const moreRef = useRef(null);

  useEffect(() => { setOpen(false); setMore(false); }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open && !more) return;
    const onKey   = e => { if (e.key === 'Escape') { setOpen(false); setMore(false); } };
    const onClick = e => { if (more && moreRef.current && !moreRef.current.contains(e.target)) setMore(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick); };
  }, [open, more]);

  const moreActive = MORE.some(([to]) => pathname.startsWith(to));
  const brand = pick(name, nameGu);
  const solid = scrolled || open;

  return (
    <header className={`nh ${solid ? 'nh--solid' : ''} ${open ? 'nh--open' : ''}`} role="banner">
      <div className="nh__inner wrap">

        {/* ── Logo ── */}
        <Link to="/" className="nh__brand" aria-label={`${brand} — home`}>
          <span className="nh__mark"><CottonMark size={26} /></span>
          <span className="nh__name">
            {brand === name ? name.toUpperCase() : brand}
          </span>
        </Link>

        {/* ── Desktop nav (centered) ── */}
        <nav className="nh__links" id="site-nav" aria-label="Main navigation">
          {MAIN.map(([to, key]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nh__link${isActive ? ' active' : ''}`}>
              {t(key)}
            </NavLink>
          ))}

          {/* More dropdown */}
          <div className={`nh__more ${more ? 'open' : ''}`} ref={moreRef}>
            <button
              type="button"
              className={`nh__link nh__more-btn${moreActive ? ' active' : ''}`}
              aria-expanded={more}
              aria-haspopup="true"
              onClick={() => setMore(m => !m)}
            >
              {t('more')}
              <Icon name="down" size={13} />
            </button>
            <div className="nh__dropdown" role="menu">
              {MORE.map(([to, key]) => (
                <NavLink key={to} to={to} className="nh__drop-item" role="menuitem">
                  {t(key)}
                </NavLink>
              ))}
            </div>
          </div>
        </nav>

        {/* ── Right: lang + enquire ── */}
        <div className="nh__right">
          <LangSwitch />
          <Link to="/contact" className="nh__enquire btn btn-primary btn-sm">
            {t('enquire')}
          </Link>
          <button
            className="nh__burger"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen(o => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <span className={`nh__burger-icon ${open ? 'open' : ''}`}>
              <span /><span /><span />
            </span>
          </button>
        </div>
      </div>

      {/* ── Mobile drawer ── */}
      <div className={`nh__drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
        <nav aria-label="Mobile navigation">
          {MAIN.map(([to, key]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nh__drawer-link${isActive ? ' active' : ''}`}>
              {t(key)}
            </NavLink>
          ))}
          {MORE.map(([to, key]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nh__drawer-link${isActive ? ' active' : ''}`}>
              {t(key)}
            </NavLink>
          ))}
          <Link to="/contact" className="btn btn-primary" style={{ marginTop: 12, width: '100%', justifyContent: 'center' }}>
            {t('enquire')}
          </Link>
        </nav>
      </div>
    </header>
  );
}
