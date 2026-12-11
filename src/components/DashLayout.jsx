import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { initials } from '../lib/format';

const Chev = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>;
const Swap = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4v13M4 14l3 3 3-3M17 20V7M14 10l3-3 3 3" /></svg>;

// Shared frame for both dashboards, Airbnb-style:
// - computers: photo header, side menu
// - phones: no second tab bar. The bottom menu (BottomNav) moves between the main screens;
//   the hub screen (`menuKey`) lists everything else, with a "Switch to hosting/traveling" pill.
export default function DashLayout({ role, kicker, subtitle, items, current, onSelect, menuKey, homeKey = 'overview', menuItems = [], menuOnPhonesOnly = false, backTo, switchTo, children }) {
  const { profile, host, signOut } = useAuth();
  const displayName = (role === 'host' ? host?.name || profile?.full_name : profile?.full_name || host?.name) || '';
  const first = displayName.split(' ')[0];
  const photo = role === 'host' ? host?.photo_url || profile?.avatar_url : profile?.avatar_url;
  const select = (k) => { onSelect(k); window.scrollTo(0, 0); };
  const onHub = current === menuKey;
  const back = backTo?.(current);

  useEffect(() => {
    document.body.dataset.dash = role;
    return () => { delete document.body.dataset.dash; };
  }, [role]);

  return (
    <>
      <section className={`dash-hero dash-hero--${role}${onHub || current === homeKey ? '' : ' dash-hero--sub'}`}>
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
              <Link to="/me" className={role === 'traveler' ? 'is-on' : ''} aria-current={role === 'traveler' ? 'page' : undefined}>Traveling</Link>
              <Link to={host ? '/host' : '/hosts'} className={role === 'host' ? 'is-on' : ''} aria-current={role === 'host' ? 'page' : undefined}>{host ? 'Hosting' : 'Become a host'}</Link>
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
        <div className="dash-main">
          {back && <button type="button" className="dash-back" onClick={() => select(back)}><span aria-hidden="true">‹</span> Back</button>}
          {onHub && menuItems.length > 0 && (
            <nav className={`dash-menu${menuOnPhonesOnly ? ' dash-menu--phones' : ''}`} aria-label="Everything in your dashboard">
              {menuItems.map((i) => (i.to
                ? <Link key={i.key} to={i.to}>{i.icon}<span>{i.label}</span><Chev /></Link>
                : <button key={i.key} type="button" onClick={() => (i.onClick ? i.onClick() : select(i.key))}>{i.icon}<span>{i.label}</span><Chev /></button>))}
              <button type="button" className="dash-menu__out" onClick={signOut}><span>Log out</span></button>
            </nav>
          )}
          {children}
        </div>
      </div>

      {onHub && switchTo && <Link to={switchTo.to} className="switch-pill"><Swap />{switchTo.label}</Link>}
    </>
  );
}
