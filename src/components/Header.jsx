import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo';
import { useAuth } from '../lib/auth';
import { useSettings } from '../lib/settings';

const MenuIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
const CloseIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>;

// One persistent top header on every page. Admin only shows for the ZaNiheza team.
// On phones and tablets, ☰ opens the menu that replaces the footer.
export default function Header() {
  const { user, isStaff } = useAuth();
  const { settings } = useSettings();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const inDash = pathname === '/me' || pathname === '/host';
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);
  const socials = [settings.instagram_url && ['Instagram', settings.instagram_url], settings.tiktok_url && ['TikTok', settings.tiktok_url], settings.linkedin_url && ['LinkedIn', settings.linkedin_url]].filter(Boolean);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand" aria-label="ZaNiheza home"><Logo /></Link>
        <nav className="nav" aria-label="Top">
          <NavLink to="/trips">Trips</NavLink>
          <NavLink to="/hosts">Hosts</NavLink>
          <NavLink to="/community">Community</NavLink>
          <NavLink to="/feed">Feed</NavLink>
          {user ? (
            <NavLink to="/me" className={`nav-join${inDash ? ' active' : ''}`}>Dashboard</NavLink>
          ) : (
            <>
              <NavLink to="/login" className="nav-plain">Sign in</NavLink>
              <NavLink to="/join" className="nav-login nav-signin">Join free</NavLink>
            </>
          )}
          {isStaff && <NavLink to="/admin">Admin</NavLink>}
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
              <Link to="/feed">Feed and events</Link>
              <Link to="/about">About us</Link>
              <Link to="/umwimerere">Umwimerere private trips</Link>
              <Link to="/contact">Contact us</Link>
              <Link to="/#faq">Questions (FAQ)</Link>
              <Link to="/host">Become a host</Link>
              <Link to="/organizers">For venues and organizers</Link>
              {isStaff && <Link to="/admin">Admin</Link>}
            </nav>
            {socials.length > 0 && <div className="menu-sheet__social">{socials.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noreferrer">{n}</a>)}</div>}
            <span className="small muted menu-sheet__foot">© {new Date().getFullYear()} ZaNiheza</span>
          </div>
        </div>
      )}
    </header>
  );
}
