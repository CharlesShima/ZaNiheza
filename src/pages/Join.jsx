import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import AuthPanel from '../components/AuthPanel';
import { useAuth } from '../lib/auth';
import { HOST_TOWNS } from '../lib/content';

// One sign-up for everyone: choose to travel (from anywhere) or host (in Rwanda for now)
export default function Join() {
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('as') === 'host' ? 'host' : 'traveller');
  const { user, loading } = useAuth();
  const host = role === 'host';
  const next = params.get('next') || (host ? '/host' : '/me');
  if (!loading && user) return <Navigate to={next} replace />;
  return (
    <>
      <Seo title="Join now" description="Join ZaNiheza free: travel with youth-hosted Trips, or host travellers in your town in Rwanda." />
      <section className="section">
        <div className="container stack" style={{ gap: '1.75rem', maxWidth: 980 }}>
          <div>
            <span className="kicker">Join free</span>
            <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.4rem)' }}>How will you use ZaNiheza?</h1>
            <p className="lead">One account for everything. Pick where to start, and you can add the other role later.</p>
          </div>
          <div className="role-cards">
            <button type="button" className="role-card" aria-pressed={!host} onClick={() => setRole('traveller')}>
              <span className="role-top"><small>From anywhere</small>{!host && <span className="status-pill status-pill--navy">Selected</span>}</span>
              <strong>I want to travel</strong>
              <span className="muted">Join from Lagos, London, Nairobi or Kigali. Answer 8 quick questions and see the Trips and hosts matched for you.</span>
              <span className="chips"><span className="chip">Matched Trips</span><span className="chip">Book instantly</span><span className="chip">Travel buddies</span></span>
            </button>
            <button type="button" className="role-card" aria-pressed={host} onClick={() => setRole('host')}>
              <span className="role-top"><small>In Rwanda for now</small>{host && <span className="status-pill status-pill--navy">Selected</span>}</span>
              <strong>I want to host</strong>
              <span className="muted">Show travellers your town. Hosting is open in {HOST_TOWNS.slice(0, -1).join(', ')} and {HOST_TOWNS.slice(-1)}. More countries soon.</span>
              <span className="chips"><span className="chip">Vetted by ZaNiheza</span><span className="chip">Your own host page</span><span className="chip">Get paid per Trip</span></span>
            </button>
          </div>
          <div className="card stack" style={{ maxWidth: 520, width: '100%', alignSelf: 'center' }}>
            <h2 style={{ fontSize: '1.3rem', margin: 0 }}>{host ? 'Create your host account' : 'Create your traveller account'}</h2>
            <AuthPanel key={next} next={next} />
            <p className="small center" style={{ margin: 0 }}>Already a member? <Link to="/login">Log in</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}
