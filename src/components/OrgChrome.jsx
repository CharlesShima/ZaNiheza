import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Logo from './Logo';
import OrgLink from './OrgLink';
import Social from './Social';
import { useAuth } from '../lib/auth';
import { MAIN_URL, orgPath } from '../lib/organizerSite';

// The organizer site's own header and footer. Nothing from the traveler/host site
// (no Trips, Hosts, Community, Join free): only Feed, Pricing and Create an Event.
export function OrgHeader() {
  const { user } = useAuth();
  return (
    <header className="site-header org-header">
      <div className="container header-inner">
        <OrgLink to="/" className="brand" aria-label="ZaNiheza for organizers"><Logo /><span className="org-header__tag">for organizers</span></OrgLink>
        <nav className="nav org-header__nav" aria-label="Organizer">
          <a href={`${MAIN_URL}/feed`} className="nav-plain org-header__hide-sm">Feed</a>
          <OrgLink to="/pricing" className="nav-plain">Pricing</OrgLink>
          {user && <OrgLink to="/dashboard" className="nav-plain org-header__hide-sm">Dashboard</OrgLink>}
          <OrgLink to={user ? '/dashboard' : '/join'} className="org-header__cta">Create an Event</OrgLink>
        </nav>
      </div>
    </header>
  );
}

export function OrgFooter() {
  const { user } = useAuth();
  return (
    <footer className="org-footer">
      <div className="container org-footer__inner">
        <span className="org-footer__links">
          <a href={`${MAIN_URL}/feed`}>Feed</a>
          <OrgLink to="/pricing">Pricing</OrgLink>
          <OrgLink to="/dashboard">{user ? 'Dashboard' : 'Sign in'}</OrgLink>
          <a href={`${MAIN_URL}/contact`}>Contact us</a>
        </span>
        <Social className="social-icons social-icons--light" />
        <span>© {new Date().getFullYear()} ZaNiheza</span>
      </div>
    </footer>
  );
}

// On zaniheza.com, /organizers/... moves to organizer.zaniheza.com/...
export function ToOrganizerSite({ path, children }) {
  const { search } = useLocation();
  const target = orgPath(path);
  const leave = /^https?:\/\//.test(target);
  useEffect(() => { if (leave) window.location.replace(`${target}${search}`); }, [leave, target, search]);
  return leave ? <p className="container section">Taking you to ZaNiheza for organizers…</p> : children;
}

// On organizer.zaniheza.com, any traveler/host page (Trips, a host, an event) opens on zaniheza.com
export function ToMainSite() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => { window.location.replace(`${MAIN_URL}${pathname}${search}${hash}`); }, [pathname, search, hash]);
  return <p className="container section">Opening ZaNiheza…</p>;
}
