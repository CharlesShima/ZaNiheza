import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useMode } from '../lib/mode';
import { IconCalendar, IconFeed, IconHome, IconPin, IconUser, IconUsers } from './Icons';

const IconMenu = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
const IconPlus = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 8v8M8 12h8" /></svg>;

// Phones only: one app-style menu at the bottom, like Airbnb.
// Traveling: Trips, Hosts, Community, Feed, Me.
// Hosting (hosts who tapped "Switch to hosting"): Today, Create, Bookings, Feed, Menu.
export default function BottomNav() {
  const { user, host } = useAuth();
  const mode = useMode();
  const { pathname, search } = useLocation();
  const tab = new URLSearchParams(search).get('tab') || 'overview';

  if (host && mode === 'hosting') {
    const onHost = pathname === '/host';
    const on = (keys) => (onHost && keys.includes(tab) ? 'is-on' : '');
    return (
      <nav className="bottom-nav bottom-nav--host" aria-label="Hosting">
        <NavLink to="/host" end className={() => on(['overview'])}><IconCalendar /><span>Today</span></NavLink>
        <NavLink to="/host?tab=create" className={() => on(['create', 'create-trip', 'create-event'])}><IconPlus /><span>Create</span></NavLink>
        <NavLink to="/host?tab=bookings" className={() => on(['bookings'])}><IconUsers /><span>Bookings</span></NavLink>
        <NavLink to="/feed" className={({ isActive }) => (isActive ? 'is-on' : '')}><IconFeed /><span>Feed</span></NavLink>
        <NavLink to="/host?tab=menu" className={() => on(['menu', 'trips', 'events', 'rates', 'reviews', 'verification', 'profile'])}><IconMenu /><span>Menu</span></NavLink>
      </nav>
    );
  }

  const meActive = ['/me', '/host', '/join', '/login'].includes(pathname);
  const items = [
    ['/trips', 'Trips', <IconPin key="i" />],
    ['/events', 'Events', <IconCalendar key="i" />],
    ['/community', 'Community', <IconUsers key="i" />],
    ['/feed', 'Feed', <IconFeed key="i" />],
  ];
  return (
    <nav className="bottom-nav" aria-label="Main">
      {items.map(([to, label, icon]) => (
        <NavLink key={to} to={to} className={({ isActive }) => (isActive || pathname.startsWith(`${to}/`) ? 'is-on' : '')}>{icon}<span>{label}</span></NavLink>
      ))}
      <NavLink to={user ? '/me' : '/login'} className={meActive ? 'is-on' : ''}><IconUser /><span>{user ? 'Me' : 'Sign in'}</span></NavLink>
    </nav>
  );
}
