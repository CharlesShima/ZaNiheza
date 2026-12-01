import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import AuthPanel from '../components/AuthPanel';
import { useAuth } from '../lib/auth';
import { IconPin, IconSparkle, IconUsers } from '../components/Icons';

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
            <div className="signin-badges">
              <span><IconPin />Youth-hosted Trips</span>
              <span><IconSparkle />AI matching</span>
              <span><IconUsers />A real community</span>
            </div>
          </div>
        </section>
        <section className="signin-panel">
          <div className="signin-box">
            <h2>Muraho!</h2>
            <p className="muted">Sign in or join in one step. New and returning members use the same button.</p>
            <AuthPanel key={next} next={next} big />
            <p className="small center" style={{ margin: 0, borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>ZaNiheza team? <Link to="/admin/login">Team login</Link></p>
          </div>
        </section>
      </div>
    </>
  );
}
