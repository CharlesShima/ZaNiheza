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
          <span className="small">{c.footer_tagline || 'Life happens together.'}</span>
        </div>
        <nav aria-label="Footer" className="footer-slim__links">
          <Link to="/trips">Trips</Link>
          <Link to="/events">What’s on</Link>
          <Link to="/hosts">Become a host</Link>
          <Link to="/people">People</Link>
          <Link to="/about">About us</Link>
          <Link to="/blog">Blog</Link>
          <OrgLink to="/">Organizers</OrgLink>
          <Link to="/help">Help Center</Link>
          <Link to="/contact">Contact us</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/safety">Safety</Link>
        </nav>
        <div className="footer-slim__social">
          <Social className="social-icons social-icons--light" />
          {settings.email && <a href={`mailto:${settings.email}`}>{settings.email}</a>}
        </div>
      </div>
      <div className="container footer-base">
        <span>© {new Date().getFullYear()} ZaNiheza · Life happens together.</span>
      </div>
    </footer>
  );
}
