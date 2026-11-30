import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../components/AuthContext.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import Icon from '../../components/Icon.jsx';
import '../../styles/portal.css';

const NAV = [
  ['/portal', 'Dashboard', 'home', true], ['/portal/bills', 'Bills', 'bill'], ['/portal/bills/new', 'New bill', 'plus', true],
  ['/portal/parties', 'Parties', 'users'], ['/portal/products', 'Products', 'box'], ['/portal/gallery', 'Gallery', 'image'],
  ['/portal/inquiries', 'Enquiries', 'inbox'],
];

export function usePortalTitle(t) { useEffect(() => { document.title = `${t} · SCW Portal`; }, [t]); }

export function RequireAuth({ children }) {
  const { user, checking } = useAuth();
  const loc = useLocation();
  if (checking) return <div className="spinner" role="status" aria-label="Loading" />;
  if (!user) return <Navigate to="/portal/login" replace state={{ from: loc.pathname + loc.search }} />;
  return children;
}

export default function PortalLayout() {
  const { user, logout, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="portal">
      <div className="topbar no-print">
        <Link to="/portal" className="brand-link"><CottonMark size={26} /><b>SCW Portal</b></Link>
        <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" size={24} /></button>
      </div>
      {open && <div className="scrim no-print" onClick={() => setOpen(false)} />}
      <aside className={`sidebar no-print ${open ? 'open' : ''}`}>
        <Link to="/portal" className="brand-link">
          <span className="mark" style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--cotton)', display: 'grid', placeItems: 'center' }}><CottonMark size={26} /></span>
          <span><b>SHARMILA COTTON WEST</b><small style={{ display: 'block', fontSize: '.66rem', letterSpacing: '.18em', opacity: .7 }}>STAFF PORTAL</small></span>
        </Link>
        <nav className="side-nav" aria-label="Portal">
          {NAV.map(([to, label, icon, end]) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => (isActive && !(to === '/portal/bills' && pathname === '/portal/bills/new') ? 'active' : '')}>
              <Icon name={icon} size={18} />{label}</NavLink>
          ))}
          <div className="sep">Admin</div>
          {isAdmin && <NavLink to="/portal/users"><Icon name="user" size={18} />Users</NavLink>}
          <NavLink to="/portal/settings"><Icon name="cog" size={18} />Settings</NavLink>
          <a href="/" target="_blank" rel="noopener noreferrer"><Icon name="external" size={18} />View website</a>
        </nav>
        <div className="side-foot">
          <b>{user?.name}</b><span>{user?.username} · {user?.role}</span>
          <div><button className="btn btn-light btn-sm" onClick={logout}><Icon name="logout" size={16} /> Log out</button></div>
        </div>
      </aside>
      <main className="portal-main" id="main"><Outlet /></main>
    </div>
  );
}
