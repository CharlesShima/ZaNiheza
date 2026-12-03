import { Link } from 'react-router-dom';
import { useSettings, useContent } from '../lib/settings';
import Imigongo from './Imigongo';

// Slim footer on computers. Phones and tablets use the ☰ menu instead (no footer there).
export default function Footer() {
  const { settings } = useSettings();
  const c = useContent();
  const socials = [
    settings.instagram_url && ['Instagram', settings.instagram_url],
    settings.tiktok_url && ['TikTok', settings.tiktok_url],
    settings.linkedin_url && ['LinkedIn', settings.linkedin_url],
  ].filter(Boolean);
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
          <Link to="/feed">Feed</Link>
          <Link to="/about">About us</Link>
          <Link to="/umwimerere">Umwimerere</Link>
          <Link to="/organizers">For organizers</Link>
          <Link to="/contact">Contact</Link>
        </nav>
        <div className="footer-slim__social">
          {socials.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer">{name}</a>)}
          {settings.email && <a href={`mailto:${settings.email}`}>{settings.email}</a>}
        </div>
      </div>
      <div className="container footer-base">
        <span>© {new Date().getFullYear()} ZaNiheza · Africa’s Friendliest Travel Community</span>
      </div>
    </footer>
  );
}
