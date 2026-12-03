import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { initials } from '../lib/format';

// Shared frame for both dashboards: big photo header, side menu on web, bottom tab buttons on phones.
export default function DashLayout({ role, kicker, subtitle, items, current, onSelect, children }) {
  const { profile, host, signOut } = useAuth();
  const displayName = (role === 'host' ? host?.name || profile?.full_name : profile?.full_name || host?.name) || '';
  const first = displayName.split(' ')[0];
  const photo = role === 'host' ? host?.photo_url || profile?.avatar_url : profile?.avatar_url;
  const select = (k) => { onSelect(k); window.scrollTo(0, 0); };

  useEffect(() => {
    document.body.dataset.dash = role;
    return () => { delete document.body.dataset.dash; };
  }, [role]);

  return (
    <>
      <section className={`dash-hero dash-hero--${role}`}>
        <div className="container dash-hero__inner">
          <div className="dash-who">
            {photo
              ? <img className="dash-photo" src={photo} alt="" />
              : <span className="dash-photo dash-photo--empty" aria-hidden="true">{initials(displayName)}</span>}
            <div>
              {kicker && <p className="dash-kicker">{kicker}</p>}
              <h1>Muraho{first ? `, ${first}` : ''}</h1>
              {subtitle && <p className="dash-sub">{subtitle}</p>}
            </div>
          </div>
          <div className="dash-actions">
            <nav className="dash-switch" aria-label="Choose dashboard">
              <Link to="/me" className={role === 'traveler' ? 'is-on' : ''} aria-current={role === 'traveler' ? 'page' : undefined}>Traveler</Link>
              <Link to="/host" className={role === 'host' ? 'is-on' : ''} aria-current={role === 'host' ? 'page' : undefined}>{host ? 'Host' : 'Become a host'}</Link>
            </nav>
            <button type="button" className="btn btn--text dash-logout" onClick={signOut}>Log out</button>
          </div>
        </div>
      </section>

      <div className="container dash-body">
        <nav className="dash-side" aria-label={role === 'host' ? 'Host menu' : 'Traveler menu'}>
          {items.map((i) => (
            <button key={i.key} type="button" className={[current === i.key ? 'is-on' : '', i.accent ? 'dash-side__accent' : ''].join(' ').trim()} aria-current={current === i.key ? 'page' : undefined} onClick={() => select(i.key)}>
              {i.accent ? null : i.icon}<span>{i.label}</span>
            </button>
          ))}
        </nav>
        <div className="dash-main">{children}</div>
      </div>

      <nav className={`dash-tabbar dash-tabbar--${role}`} aria-label={role === 'host' ? 'Host menu' : 'Traveler menu'}>
        {items.filter((i) => i.mobile !== false).map((i) => (
          <button key={i.key} type="button" className={current === i.key ? 'is-on' : ''} aria-current={current === i.key ? 'page' : undefined} onClick={() => select(i.key)}>
            {i.icon}<span>{i.short || i.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
