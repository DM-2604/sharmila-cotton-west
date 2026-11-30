import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import CottonMark from './CottonMark.jsx';
import Icon from './Icon.jsx';
import { useSite } from './SiteContext.jsx';

const LINKS = [['/', 'Home'], ['/about', 'About'], ['/products', 'Products'], ['/gallery', 'Gallery'], ['/memories', 'Memories'], ['/contact', 'Contact']];

export default function SiteHeader() {
  const { name } = useSite();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = e => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [open]);
  const solid = scrolled || open;
  return (
    <header className={`site-header ${solid ? 'solid' : ''}`}>
      <div className="wrap bar">
        <Link to="/" className="brand-link" aria-label={`${name} – home`}>
          <span className="mark"><CottonMark size={30} /></span>
          <span><b>{name.toUpperCase()}</b><small>Himatnagar · Gujarat</small></span>
        </Link>
        <button className="menu-toggle" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(o => !o)}>
          <Icon name={open ? 'close' : 'menu'} size={26} /><span className="sr-only">Menu</span>
        </button>
        <nav id="site-nav" className={`nav ${open ? 'open' : ''}`} aria-label="Main">
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
          <Link to="/contact" className="btn btn-gold btn-sm">Enquire</Link>
          <Link to="/portal" className="staff-login" title="Login for the Sharmila Cotton West team">
            <Icon name="lock" size={16} /><span>Staff Login</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
