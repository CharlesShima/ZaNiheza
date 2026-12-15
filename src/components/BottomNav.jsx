import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useMode } from '../lib/mode';
import { IconCalendar, IconFeed, IconUser, IconUsers, PictoCommunities, PictoFeed, PictoLinkUp, PictoPeople, PictoProfile } from './Icons';

const IconMenu = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
const IconPlus = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 8v8M8 12h8" /></svg>;

// Phones only: Feed, People, Link Up center, Communities, Profile.
// Home lives in the hamburger menu and logo tap. Colorful pictograms,
// Airbnb-style illustrations for belonging, always labelled.
export default function BottomNav() {
  const { user, host, profile } = useAuth();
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

  const ownProfile = host?.slug && host.status === 'approved' ? `/hosts/${host.slug}` : profile?.slug ? `/travelers/${profile.slug}` : '/me?tab=profile';
  const meActive = ['/me', '/host', '/join', '/login'].includes(pathname) || pathname === ownProfile;
  const items = [
    ['/feed', 'Feed', <PictoFeed key="i" />, pathname === '/feed', ''],
    ['/people', 'People', <PictoPeople key="i" />, pathname === '/people', ''],
    ['/link-up', 'Link Up', <PictoLinkUp key="i" />, pathname === '/link-up', 'bottom-nav__center'],
    ['/communities', 'Communities', <PictoCommunities key="i" />, pathname === '/communities' || pathname.startsWith('/communities/'), ''],
    [user ? ownProfile : '/login', user ? 'Profile' : 'Sign in', user ? <PictoProfile key="i" /> : <IconUser key="i" />, meActive, ''],
  ];
  return (
    <nav className="bottom-nav" aria-label="Main">
      {items.map(([to, label, icon, on, cls]) => (
        <NavLink key={label} to={to} className={`${cls} ${on ? 'is-on' : ''}`.trim()}>{icon}<span>{label}</span></NavLink>
      ))}
    </nav>
  );
}
