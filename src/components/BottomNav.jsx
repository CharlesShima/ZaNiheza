import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { IconHome, IconPin, IconPlay, IconUser, IconUsers } from './Icons';

// Phones only: one app-style menu at the bottom of every page
export default function BottomNav() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const meActive = ['/me', '/host', '/join', '/login'].includes(pathname);
  const items = [
    ['/trips', 'Trips', <IconPin key="i" />],
    ['/hosts', 'Hosts', <IconHome key="i" />],
    ['/community', 'Community', <IconUsers key="i" />],
    ['/stories', 'Stories', <IconPlay key="i" />],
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
