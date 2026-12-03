import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo';
import { useAuth } from '../lib/auth';

// One persistent top header on every page. Admin only shows for the ZaNiheza team.
export default function Header() {
  const { user, isStaff } = useAuth();
  const { pathname } = useLocation();
  const inDash = pathname === '/me' || pathname === '/host';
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
        </nav>
      </div>
    </header>
  );
}
