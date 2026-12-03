import { Navigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import AuthPanel from '../components/AuthPanel';
import { useAuth } from '../lib/auth';
import { IconCheck } from '../components/Icons';

// One sign-in for everyone, new or returning. Choosing traveler or host happens in onboarding.
export default function SignIn() {
  const [params] = useSearchParams();
  const { user, loading } = useAuth();
  const as = params.get('as');
  const next = params.get('next') || (as === 'host' ? '/me?as=host' : '/me');
  if (!loading && user) return <Navigate to={next} replace />;
  return (
    <>
      <Seo title="Sign in or join" description="Join ZaNiheza free with Google or email: Africa’s Friendliest Travel Community." />
      <div className="signin">
        <section className="signin-art">
          <picture>
            <source media="(max-width: 760px)" srcSet="/media/hero-kigali-mobile.webp" />
            <img src="/media/hero-kigali.webp" alt="Young Rwandans walking and laughing together in Kigali" />
          </picture>
          <div className="signin-art__text">
            <h1>Africa’s Friendliest <em>Travel Community</em></h1>
            <p className="signin-kicker">When you join</p>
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
            <h2>Join free or sign in</h2>
            <p className="muted">New here? This creates your account. Been here before? It signs you in. Same button either way.</p>
            <AuthPanel key={next} next={next} big />
          </div>
        </section>
      </div>
    </>
  );
}
