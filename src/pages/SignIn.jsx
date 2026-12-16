import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import AuthPanel from '../components/AuthPanel';
import Logo from '../components/Logo';
import { useAuth } from '../lib/auth';

// One account, straight in. General Join free never asks "What brings you
// here?" — everyone joins as a ZaNiheza Member and discovers the community.
// Host intent only comes from a Become a host CTA (?as=host), which goes
// straight to host onboarding after auth. Organizers use their own portal.
export default function SignIn() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
  const hostIntent = params.get('as') === 'host';
  const next = params.get('next') || (hostIntent ? '/me?as=host' : '/me');
  if (!loading && user) return <Navigate to={next} replace />;
  const joining = pathname === '/join';
  return (
    <>
      <Seo title={joining ? 'Join free' : 'Sign in'} description="Join ZaNiheza free. Meet people. Link up at events. Go together." />
      <div className="signin">
        <section className="signin-art">
          <picture>
            <source media="(max-width: 760px)" srcSet="/media/hero-kigali-mobile.webp" />
            <img src="/media/hero-kigali.webp" alt="Young people walking and laughing together" />
          </picture>
          <div className="signin-art__text">
            <h1>Travel with people, <em>not crowds.</em></h1>
            <p className="signin-kicker">Meet people. Link up at events. Go together.</p>
          </div>
        </section>
        <section className="signin-panel">
          <div className="signin-box">
            <Logo />
            <h2>{hostIntent ? 'Become a ZaNiheza Host' : joining ? 'Welcome to ZaNiheza' : 'Welcome back'}</h2>
            <p className="muted">
              {hostIntent
                ? 'Free to apply. Then a coffee chat with our team to get verified. Same account, hosting added.'
                : 'Meet people. Link up at events. Go together.'}
            </p>
            <AuthPanel key={next} next={next} big />
            <p className="small center" style={{ marginTop: '1rem' }}>
              {joining
                ? <>Already a member? <Link to={`/login${params.get('next') ? `?next=${encodeURIComponent(params.get('next'))}` : ''}`}>Sign in</Link></>
                : <>New here? <Link to="/join">Join free</Link></>}
            </p>
            <p className="small muted center" style={{ marginTop: '.5rem' }}>
              Free to join. By continuing, you agree to our Terms of Service and Privacy Policy.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
