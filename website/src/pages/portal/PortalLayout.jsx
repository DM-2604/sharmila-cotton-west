import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../components/AuthContext.jsx';
import Icon from '../../components/Icon.jsx';
import { initials, Loading, MeldiMaLogo } from './ui.jsx';
import '../../styles/portal.css';

const NAV = [
  ['/portal', 'Dashboard', 'home', true], ['/portal/bills', 'Bills', 'bill'], ['/portal/bills/new', 'New bill', 'plus', true], ['/portal/eway-bills', 'E-way bills', 'truck'],
  ['/portal/parties', 'Customers', 'users'], ['/portal/products', 'Products', 'box'], ['/portal/gallery', 'Gallery', 'image'],
  ['/portal/inquiries', 'Enquiries', 'inbox'],
];

export function usePortalTitle(t) { useEffect(() => { document.title = `${t} · Sharmila Cotton West`; }, [t]); }

export function RequireAuth({ children }) {
  const { user, checking } = useAuth();
  const loc = useLocation();
  if (checking) return <div className="portal p-boot"><Loading size={96} /></div>;
  if (!user) return <Navigate to="/portal/login" replace state={{ from: loc.pathname + loc.search }} />;
  return children;
}

const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
};

export function BrandTile({ size = 38 }) {
  return <span className="brand-tile" style={{ width: size, height: size }}><MeldiMaLogo size={Math.round(size * 0.82)} /></span>;
}

function UserMenu({ user, isAdmin, logout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const off = e => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="user-menu" ref={ref}>
      <button className="user-btn" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="menu" aria-label="Account menu">
        <span className="p-avatar t0">{initials(user?.name || user?.username)}</span>
        <span className="user-btn-text"><b>{user?.name}</b><small>{user?.role === 'admin' ? 'Administrator' : 'Staff'}</small></span>
        <Icon name="down" size={16} />
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          <div className="menu-head"><b>{user?.name}</b><span>@{user?.username} · {user?.role}</span></div>
          <Link role="menuitem" to="/portal/settings"><Icon name="cog" size={17} />Settings &amp; password</Link>
          {isAdmin && <Link role="menuitem" to="/portal/users"><Icon name="user" size={17} />Users</Link>}
          <a role="menuitem" href="/" target="_blank" rel="noopener noreferrer"><Icon name="external" size={17} />View website</a>
          <button role="menuitem" className="danger" onClick={logout}><Icon name="logout" size={17} />Log out</button>
        </div>
      )}
    </div>
  );
}

function TopSearch() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  return (
    <form className="top-search" role="search" onSubmit={e => { e.preventDefault(); const v = q.trim(); nav(v ? `/portal/bills?q=${encodeURIComponent(v)}` : '/portal/bills'); setQ(''); e.currentTarget.querySelector('input')?.blur(); }}>
      <Icon name="search" size={18} />
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search bill no / customer" aria-label="Search bills by bill number or customer" lang="gu" />
      <kbd aria-hidden="true">↵</kbd>
    </form>
  );
}

export default function PortalLayout() {
  const { user, logout, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => store.get('scw_side') === 'mini');
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const esc = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc);
  }, [open]);
  const toggleMini = () => setCollapsed(c => { store.set('scw_side', c ? 'full' : 'mini'); return !c; });
  // Form pages have their own sticky save bar on mobile, so the bottom navigation is hidden there.
  const formPage = /^\/portal\/bills\/(new|\d+\/edit)\/?$/.test(pathname);
  const isActive = (to, isA) => isA && !(to === '/portal/bills' && pathname === '/portal/bills/new');

  return (
    <div className={`portal ${collapsed ? 'mini' : ''} ${formPage ? 'form-page' : ''}`}>
      {open && <div className="scrim no-print" onClick={() => setOpen(false)} />}
      <aside className={`sidebar no-print ${open ? 'open' : ''}`} aria-label="Main menu">
        <div className="side-brand">
          <Link to="/portal" className="side-brand-link" title="Sharmila Cotton West – Admin panel"><BrandTile size={38} />
            <span className="side-brand-text"><b>Sharmila Cotton West</b><small>Admin panel</small></span></Link>
          <button className="icon-btn side-close" onClick={() => setOpen(false)} aria-label="Close menu"><Icon name="close" size={20} /></button>
        </div>
        <nav className="side-nav" aria-label="Portal">
          <div className="side-label">Menu</div>
          {NAV.map(([to, label, icon, end]) => (
            <NavLink key={to} to={to} end={end} title={collapsed ? label : undefined}
              className={({ isActive: a }) => (isActive(to, a) ? 'active' : '')}>
              <span className="nav-ic"><Icon name={icon} size={19} /></span><span className="nav-tx">{label}</span></NavLink>
          ))}
          <div className="side-label">Admin</div>
          {isAdmin && <NavLink to="/portal/users" title={collapsed ? 'Users' : undefined}><span className="nav-ic"><Icon name="user" size={19} /></span><span className="nav-tx">Users</span></NavLink>}
          <NavLink to="/portal/settings" title={collapsed ? 'Settings' : undefined}><span className="nav-ic"><Icon name="cog" size={19} /></span><span className="nav-tx">Settings</span></NavLink>
          <a href="/" target="_blank" rel="noopener noreferrer" title={collapsed ? 'View website' : undefined}><span className="nav-ic"><Icon name="external" size={19} /></span><span className="nav-tx">View website</span></a>
        </nav>
        <div className="side-foot">
          <div className="side-user">
            <span className="p-avatar t0">{initials(user?.name || user?.username)}</span>
            <span className="side-user-text"><b>{user?.name}</b><small>{user?.username} · {user?.role}</small></span>
          </div>
          <button className="side-logout" onClick={logout} title="Log out"><Icon name="logout" size={18} /><span className="nav-tx">Log out</span></button>
        </div>
      </aside>

      <div className="portal-col">
        <header className="topbar no-print">
          <button className="icon-btn tb-menu" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" size={22} /></button>
          <button className="icon-btn tb-collapse" onClick={toggleMini} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><Icon name="panel" size={20} /></button>
          <Link to="/portal" className="tb-brand" aria-label="Dashboard"><BrandTile size={34} /></Link>
          <TopSearch />
          <Link className="btn btn-primary tb-new" to="/portal/bills/new"><Icon name="plus" size={18} /><span>New bill</span></Link>
          <UserMenu user={user} isAdmin={isAdmin} logout={logout} />
        </header>
        <main className="portal-main" id="main"><Outlet /></main>
      </div>

      <nav className="bottom-bar no-print" aria-label="Quick navigation">
        <NavLink to="/portal" end><Icon name="home" size={21} /><span>Home</span></NavLink>
        <NavLink to="/portal/bills" className={({ isActive: a }) => (isActive('/portal/bills', a) ? 'active' : '')}><Icon name="bill" size={21} /><span>Bills</span></NavLink>
        <NavLink to="/portal/bills/new" end className="bb-new" aria-label="New bill"><span className="bb-fab"><Icon name="plus" size={24} stroke={2.2} /></span></NavLink>
        <NavLink to="/portal/parties"><Icon name="users" size={21} /><span>Customers</span></NavLink>
        <button onClick={() => setOpen(true)} aria-label="More"><Icon name="grid" size={21} /><span>More</span></button>
      </nav>
    </div>
  );
}
