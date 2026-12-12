import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo';
import Social from './Social';
import { useAuth } from '../lib/auth';
import { useMode } from '../lib/mode';
import { useTheme, toggleTheme } from '../lib/theme';
import OrgLink from './OrgLink';
import { getUnreadCount, getUnreadMessages, getWhatsNew } from '../lib/api';

// Messages: how many unread, checked on every page change
function MessagesLink() {
  const { pathname } = useLocation();
  const [n, setN] = useState(0);
  useEffect(() => {
    const load = () => getUnreadMessages().then((x) => setN(Number(x) || 0)).catch(() => {});
    load();
    window.addEventListener('zn-notifications', load);
    return () => window.removeEventListener('zn-notifications', load);
  }, [pathname]);
  return (
    <Link to="/messages" className="bell" aria-label={n ? `Messages, ${n} unread` : 'Messages'}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
      {n > 0 && <span className="bell__n">{n > 9 ? '9+' : n}</span>}
    </Link>
  );
}

// The bell: how many notifications are unread, checked on every page change
function NotificationBell({ userId }) {
  const { pathname } = useLocation();
  const [n, setN] = useState(0);
  useEffect(() => {
    // unread notifications, plus one for "new events since your last visit"
    const load = () => Promise.all([getUnreadCount(userId), getWhatsNew()]).then(([u, w]) => setN(u + (w?.count > 0 ? 1 : 0))).catch(() => {});
    load();
    window.addEventListener('zn-notifications', load);
    return () => window.removeEventListener('zn-notifications', load);
  }, [userId, pathname]);
  return (
    <Link to="/notifications" className="bell" aria-label={n ? `Notifications, ${n} new` : 'Notifications'}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
      {n > 0 && <span className="bell__n">{n > 9 ? '9+' : n}</span>}
    </Link>
  );
}

const MenuIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
const CloseIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>;
// Dark mode: a sun in dark mode (tap for light), a moon in light mode (tap for dark).
const MoonIcon = () => <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" /></svg>;
const SunIcon = () => <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;

export function ThemeToggle({ className = '' }) {
  const theme = useTheme();
  return (
    <button type="button" className={`theme-btn ${className}`} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-pressed={theme === 'dark'} onClick={toggleTheme}>
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

// One top header on every traveler/host page: Feed, People, Join free and Sign in (or Dashboard) on computers, ☰ for the rest.
// On phones Home, Feed, People, Communities and Profile sit in the bottom menu, so ☰ doesn't repeat them.
export default function Header() {
  const { user, host, isStaff } = useAuth();
  const mode = useMode();
  const theme = useTheme();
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
          <NavLink to="/people" className="nav-people">People</NavLink>
          <NavLink to="/link-up" className="nav-linkup">Link Up</NavLink>
          <NavLink to="/blog" className="nav-blog">Blog</NavLink>
          {user
            ? <NavLink to={dashTo} className={`nav-join${inDash ? ' active' : ''}`}>Dashboard</NavLink>
            : <><NavLink to="/login" className="nav-signin-link">Sign in</NavLink><NavLink to="/join" className="nav-login nav-signin">Join free</NavLink></>}
          {isStaff && <NavLink to="/admin" className="nav-admin">Admin</NavLink>}
          {user && <MessagesLink />}
          {user && <NotificationBell userId={user.id} />}
          <ThemeToggle className="theme-btn--nav" />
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
              {/* On phones Home, Feed, People and Communities are already in the bottom menu */}
              <button type="button" className="menu-sheet__theme" onClick={toggleTheme} aria-pressed={theme === 'dark'}>
                {theme === 'dark' ? <SunIcon /> : <MoonIcon />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
              <Link to="/">Home</Link>
              <Link to="/link-up">Link Up</Link>
              <Link to="/trips" className="menu-wide-only">Trips</Link>
              <Link to="/events" className="menu-wide-only">What’s on</Link>
              <Link to="/hosts">Become a host</Link>
              <Link to="/about">About us</Link>
              <Link to="/blog">Blog</Link>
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
