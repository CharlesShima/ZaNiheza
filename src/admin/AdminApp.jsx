import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import Logo from '../components/Logo';
import Seo from '../components/Seo';
import Login from './Login';
import Dashboard from './Dashboard';
import Inquiries from './Inquiries';
import IdChecks from './IdChecks';
import Travelers from './Travelers';
import CrudManager from './CrudManager';
import Settings from './Settings';
import Team from './Team';
import Account from './Account';
import Analytics from './Analytics';
import { CONFIGS } from './config';
import './admin.css';

function RequireStaff({ children, adminOnly = false }) {
  const { session, loading, isStaff, isAdmin, signOut } = useAuth();
  if (loading) return <p className="admin-loading">Loading…</p>;
  if (!session) return <Navigate to="/admin/login" replace />;
  if (!isStaff || (adminOnly && !isAdmin)) {
    return (
      <div className="login-page"><div className="login-card">
        <h1>No access</h1>
        <p>{adminOnly ? 'Only admins can open this page.' : 'This account isn\'t part of the ZaNiheza team yet. Ask an admin to give you the advisor role.'}</p>
        <button className="btn btn--outline" onClick={signOut}>Log out</button>
      </div></div>
    );
  }
  return children;
}

function Layout() {
  const { profile, isAdmin, signOut } = useAuth();
  const { pathname } = useLocation();
  const [todo, setTodo] = useState({});
  // "To approve" counts next to the menu items (refreshed when you move between pages)
  useEffect(() => {
    const count = (table, col, val) => supabase.from(table).select('*', { count: 'exact', head: true }).eq(col, val).then((r) => r.count || 0).catch(() => 0);
    Promise.all([
      count('trips', 'status', 'pending'), count('events', 'status', 'pending'), count('host_rates', 'status', 'pending'),
      count('organizers', 'status', 'pending'), count('hosts', 'status', 'pending'), count('bookings', 'status', 'requested'),
    ]).then(([trips, events, rates, organizers, hosts, bookings]) => setTodo({ trips, events, host_rates: rates, organizers, hosts, bookings }));
  }, [pathname]);
  const link = (to, label) => {
    const n = todo[to.replace('/admin/', '')];
    return <NavLink to={to} end={to === '/admin'} className="side-link">{label}{n > 0 && <span className="side-badge" title={to.endsWith('bookings') ? 'requests waiting' : 'to approve'}>{n}</span>}</NavLink>;
  };
  return (
    <div className="admin">
      <Seo title="Admin" noindex />
      <aside className="admin-side">
        <div className="admin-brand"><Logo /></div>
        <nav aria-label="Admin">
          {link('/admin', 'Overview')}
          {link('/admin/analytics', 'Analytics')}
          <span className="side-group">People</span>
          {link('/admin/travelers', 'Travelers')}
          {link('/admin/hosts', 'Hosts')}
          {link('/admin/id-checks', 'ID checks')}
          {link('/admin/organizers', 'Organizers')}
          {isAdmin && link('/admin/team', 'Team')}
          <span className="side-group">Communities</span>
          {link('/admin/trips', 'Trips')}
          {link('/admin/events', 'Events')}
          {link('/admin/event_hosts', 'Go together groups')}
          {link('/admin/partners', 'Partners')}
          {link('/admin/host_rates', 'Book-me rates')}
          {link('/admin/bookings', 'Bookings')}
          {link('/admin/trip_private', 'Trip chat links')}
          {link('/admin/posts', 'Feed posts')}
          {link('/admin/blog_posts', 'Blog')}
          {link('/admin/post_comments', 'Comments')}
          {link('/admin/reviews', 'Reviews')}
          {link('/admin/faqs', 'FAQ')}
          {link('/admin/groups', 'Communities')}
          {link('/admin/inquiries', 'Enquiries')}
          <span className="side-group">Trip Builder (inventory)</span>
          {link('/admin/packages', 'Packages')}
          {link('/admin/departures', 'Dates')}
          {link('/admin/experiences', 'Experiences')}
          {link('/admin/hotels', 'Hotels')}
          {link('/admin/cars', 'Vehicles')}
          {link('/admin/attractions', 'Attractions')}
          {isAdmin && <><span className="side-group">Admin</span>{link('/admin/settings', 'Website settings & text')}</>}
          <a className="side-link" href="/" target="_blank" rel="noreferrer">View website ↗</a>
        </nav>
        <div className="admin-user">
          <NavLink to="/admin/account">{profile?.full_name || profile?.email}</NavLink>
          <span className="muted">{profile?.role}</span>
          <button className="btn btn--small btn--ghost-light" onClick={signOut}>Log out</button>
        </div>
      </aside>
      <main className="admin-main"><Outlet /></main>
    </div>
  );
}

export default function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<RequireStaff><Layout /></RequireStaff>}>
        <Route index element={<Dashboard />} />
        <Route path="inquiries" element={<Inquiries />} />
        <Route path="id-checks" element={<IdChecks />} />
        <Route path="travelers" element={<Travelers />} />
        <Route path="analytics" element={<Analytics />} />
        {['trips', 'events', 'host_rates', 'posts', 'post_comments', 'organizers', 'bookings', 'hosts', 'travelers', 'trip_private', 'stories', 'reviews', 'faqs', 'groups', 'event_hosts', 'packages', 'departures', 'experiences', 'hotels', 'cars', 'attractions', 'blog_posts'].map((k) => (
          <Route key={k} path={k} element={<CrudManager key={k} config={CONFIGS[k]} />} />
        ))}
        <Route path="settings" element={<RequireStaff adminOnly><Settings /></RequireStaff>} />
        <Route path="team" element={<RequireStaff adminOnly><Team /></RequireStaff>} />
        <Route path="account" element={<Account />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
