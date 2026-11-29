import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import AuthPanel from '../components/AuthPanel';
import { useAuth } from '../lib/auth';

export default function Login() {
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('as') === 'host' ? 'host' : 'traveller');
  const { user, loading } = useAuth();
  const host = role === 'host';
  const next = host ? '/host' : '/me';
  if (!loading && user) return <Navigate to={params.get('next') || next} replace />;
  return (
    <>
      <Seo title="Log in" description="Log in to ZaNiheza as a traveller or a host." />
      <section className="section">
        <div className="container join-box">
          <div>
            <span className="kicker">Welcome back</span>
            <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.4rem)' }}>{host ? 'Log in to host' : 'Log in to travel'}</h1>
            <p className="lead">{host ? 'Your Trips, bookings, reviews and payouts are in your host dashboard.' : 'Your matches, bookings and Trip chats are in your traveller dashboard.'}</p>
            <p className="note" style={{ marginTop: '1rem' }}>One account works for both. Hosts can also travel, and switch between their dashboards at the top of the page.</p>
          </div>
          <div className="card stack">
            <div className="seg" role="group" aria-label="Log in as">
              <button type="button" aria-pressed={!host} onClick={() => setRole('traveller')}>Traveller</button>
              <button type="button" aria-pressed={host} onClick={() => setRole('host')}>Host</button>
            </div>
            <AuthPanel key={next} next={next} />
            <p className="small center" style={{ margin: 0 }}>New here? <Link to="/join">Join free</Link></p>
            <p className="small center" style={{ margin: 0, borderTop: '1px solid var(--line)', paddingTop: '.9rem' }}>ZaNiheza team? <Link to="/admin/login">Team login</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}
