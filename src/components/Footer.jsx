import { Link } from 'react-router-dom';
import { useSettings, useContent } from '../lib/settings';
import Imigongo from './Imigongo';
import OrgLink from './OrgLink';
import Social from './Social';

// Slim footer on computers. Phones use the bottom menu and ☰ instead (no footer there).
export default function Footer() {
  const { settings } = useSettings();
  const c = useContent();
  return (
    <footer className="site-footer site-footer--slim">
      <Imigongo />
      <div className="container footer-slim">
        <div className="footer-slim__brand">
          <span className="brand-word">Za<b>Niheza</b></span>
          <span className="small">{c.footer_tagline || 'Africa’s Friendliest Travel Community'}</span>
        </div>
        <nav aria-label="Footer" className="footer-slim__links">
          <Link to="/trips">Trips</Link>
          <Link to="/hosts">Hosts</Link>
          <Link to="/community">Community</Link>
          <Link to="/about">About us</Link>
          <Link to="/host">Become a host</Link>
          <OrgLink to="/">Organizers</OrgLink>
          <Link to="/contact">Contact</Link>
        </nav>
        <div className="footer-slim__social">
          <Social className="social-icons social-icons--light" />
          {settings.email && <a href={`mailto:${settings.email}`}>{settings.email}</a>}
        </div>
      </div>
      <div className="container footer-base">
        <span>© {new Date().getFullYear()} ZaNiheza · Africa’s Friendliest Travel Community</span>
      </div>
    </footer>
  );
}
