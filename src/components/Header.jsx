import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo';
import Social from './Social';
import { useAuth } from '../lib/auth';
import { useMode } from '../lib/mode';
import OrgLink from './OrgLink';

const MenuIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
const CloseIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>;

// One top header on every traveler/host page: Feed and Join free (or Dashboard) on computers, ☰ for the rest.
// On phones Trips, Hosts, Community, Feed and Me sit in the bottom menu, so ☰ doesn't repeat them.
export default function Header() {
  const { user, host, isStaff } = useAuth();
  const mode = useMode();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const inDash = pathname === '/me' || pathname === '/host';
  const dashTo = host && mode === 'hosting' ? '/host' : '/me';
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand" aria-label="ZaNiheza home"><Logo /></Link>
        <nav className="nav" aria-label="Top">
          <NavLink to="/feed" className="nav-feed">Feed</NavLink>
          {user
            ? <NavLink to={dashTo} className={`nav-join${inDash ? ' active' : ''}`}>Dashboard</NavLink>
            : <NavLink to="/join" className="nav-login nav-signin">Join free</NavLink>}
          {isStaff && <NavLink to="/admin" className="nav-admin">Admin</NavLink>}
          <button type="button" className="menu-btn" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}><MenuIcon /></button>
        </nav>
      </div>
      {open && (
        <div className="menu-sheet" onClick={() => setOpen(false)}>
          <div className="menu-sheet__panel" role="dialog" aria-modal="true" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div className="menu-sheet__head">
              <strong>Menu</strong>
              <button type="button" className="menu-btn menu-btn--close" aria-label="Close menu" onClick={() => setOpen(false)}><CloseIcon /></button>
            </div>
            <nav aria-label="More" className="menu-sheet__links">
              {/* On phones Trips and Community are already in the bottom menu */}
              <Link to="/trips" className="menu-wide-only">Trips</Link>
              <Link to="/events" className="menu-wide-only">What’s on</Link>
              <Link to="/hosts">Become a host</Link>
              <Link to="/community" className="menu-wide-only">Community</Link>
              <Link to="/about">About us</Link>
              <OrgLink to="/">Organizers</OrgLink>
              <Link to="/help">Help Center</Link>
              <Link to="/contact">Contact us</Link>
              {isStaff && <Link to="/admin">Admin</Link>}
            </nav>
            <Social className="social-icons menu-sheet__social" />
            <span className="small muted menu-sheet__foot">© {new Date().getFullYear()} ZaNiheza</span>
          </div>
        </div>
      )}
    </header>
  );
}
