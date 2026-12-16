import { useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import AuthPanel from '../components/AuthPanel';
import JoinChooser from '../components/JoinChooser';
import { useAuth } from '../lib/auth';
import { IconCheck } from '../components/Icons';

const COPY = {
  traveler: { title: 'Join as a traveler', line: 'Free. Your matches are ready after 2 quick questions.' },
  host: { title: 'Join as a host', line: 'Free to apply. Then a coffee chat with our team to get verified.' },
};

// /join: "What brings you here?" first (traveler, host, or organizer → organizer.zaniheza.com), then sign-up.
// /login: straight to the sign-in buttons for people coming back.
export default function SignIn() {
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
  const as = ['traveler', 'host'].includes(params.get('as')) ? params.get('as') : null;
  const [choosing, setChoosing] = useState(pathname === '/join' && !as && !params.get('next'));
  const next = params.get('next') || (as ? `/me?as=${as}` : '/me');
  if (!loading && user) return <Navigate to={next} replace />;
  const pick = (role) => { setParams((p) => { p.set('as', role); return p; }, { replace: true }); setChoosing(false); };
  const copy = COPY[as];
  return (
    <>
      <Seo title={pathname === '/join' ? 'Join free' : 'Sign in'} description="Join ZaNiheza free with Google or email — travel with people, not crowds." />
      <div className="signin">
        <section className="signin-art">
          <picture>
            <source media="(max-width: 760px)" srcSet="/media/hero-kigali-mobile.webp" />
            <img src="/media/hero-kigali.webp" alt="Young Rwandans walking and laughing together in Kigali" />
          </picture>
          <div className="signin-art__text">
            <h1>Travel with people, <em>not crowds.</em></h1>
            <p className="signin-kicker">{pathname === '/login' ? 'Welcome back' : 'When you join'}</p>
            <ul className="signin-benefits">
              <li><IconCheck /><span><b>Meet locals who share your interests</b>AI matches you with verified youth hosts.</span></li>
              <li><IconCheck /><span><b>Go together</b>Small-group Trips and events, or book a host by the hour.</span></li>
              <li><IconCheck /><span><b>Find your people before you land</b>See who’s traveling on your dates and follow them.</span></li>
            </ul>
          </div>
        </section>
        <section className="signin-panel">
          <div className="signin-box">
            <p className="signin-kicker signin-kicker--ink">Muraho!</p>
            <h2>{copy ? copy.title : pathname === '/join' ? 'Join free' : 'Sign in'}</h2>
            <p className="muted">
              {copy ? copy.line : pathname === '/login' ? 'Been here before? This signs you in.' : 'Been here before? This signs you in. New? It creates your account.'}{' '}
              {(copy || pathname === '/join') && <button type="button" className="link-btn" onClick={() => setChoosing(true)}>{copy ? 'Change' : 'New here? Choose how you’ll join'}</button>}
            </p>
            <AuthPanel key={next} next={next} big />
          </div>
        </section>
      </div>
      {choosing && <JoinChooser onPick={pick} onClose={() => setChoosing(false)} />}
    </>
  );
}
