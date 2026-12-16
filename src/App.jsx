import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { notePage } from './lib/track';
import Header from './components/Header';
import Footer from './components/Footer';
import BottomNav from './components/BottomNav';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
const Trips = lazy(() => import('./pages/Trips'));
const TripDetail = lazy(() => import('./pages/TripDetail'));
const Hosts = lazy(() => import('./pages/Hosts'));
const HostProfile = lazy(() => import('./pages/HostProfile'));
const Community = lazy(() => import('./pages/Community'));
const Communities = lazy(() => import('./pages/Communities'));
const CommunityPage = lazy(() => import('./pages/CommunityPage'));
const TravelerProfile = lazy(() => import('./pages/TravelerProfile'));
const SignIn = lazy(() => import('./pages/SignIn'));
const Me = lazy(() => import('./pages/Me'));
const HostApply = lazy(() => import('./pages/HostApply'));
const Feed = lazy(() => import('./pages/Feed'));
const LinkUp = lazy(() => import('./pages/LinkUp'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Messages = lazy(() => import('./pages/Messages'));
const EventDetail = lazy(() => import('./pages/EventDetail'));
const VenuePage = lazy(() => import('./pages/VenuePage'));
const OrgLanding = lazy(() => import('./pages/organizers/OrgLanding'));
const OrgJoin = lazy(() => import('./pages/organizers/OrgJoin'));
const OrgDashboard = lazy(() => import('./pages/organizers/OrgDashboard'));
const OrgPricing = lazy(() => import('./pages/organizers/OrgPricing'));
import { OrgFooter, OrgHeader, ToMainSite, ToOrganizerSite } from './components/OrgChrome';
import { ORGANIZER_SITE } from './lib/organizerSite';
const About = lazy(() => import('./pages/About'));
const Blog = lazy(() => import('./pages/Blog'));
const BlogPost = lazy(() => import('./pages/BlogPost'));
const Contact = lazy(() => import('./pages/Contact'));
const Help = lazy(() => import('./pages/Help'));
const Terms = lazy(() => import('./pages/Legal').then(m => ({ default: m.Terms })));
const Privacy = lazy(() => import('./pages/Legal').then(m => ({ default: m.Privacy })));
const Safety = lazy(() => import('./pages/Legal').then(m => ({ default: m.Safety })));
const WhatsOn = lazy(() => import('./pages/WhatsOn'));
const BookingResult = lazy(() => import('./pages/BookingResult'));
const NotFound = lazy(() => import('./pages/NotFound'));

// /host/olivier (singular) also works: it goes to /hosts/olivier
function HostRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/hosts/${slug}`} replace />;
}

const AdminApp = lazy(() => import('./admin/AdminApp'));

function PublicLayout() {
  const { pathname, hash } = useLocation();
  useEffect(() => { notePage(pathname); }, [pathname]);
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) { el.scrollIntoView(); return; }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      {ORGANIZER_SITE ? <OrgHeader /> : <Header />}
      <main id="main"><ErrorBoundary key={pathname}><Suspense fallback={<div style={{minHeight:'60vh'}} />}><Outlet /></Suspense></ErrorBoundary></main>
      {ORGANIZER_SITE ? <OrgFooter /> : <><Footer /><BottomNav /></>}
    </>
  );
}

// organizer.zaniheza.com: only the organizer pages. Anything else opens on zaniheza.com.
function OrganizerRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<OrgLanding />} />
        <Route path="pricing" element={<OrgPricing />} />
        <Route path="join" element={<OrgJoin />} />
        <Route path="dashboard" element={<OrgDashboard />} />
        <Route path="login" element={<Navigate to="/dashboard" replace />} />
        <Route path="organizers" element={<Navigate to="/" replace />} />
        <Route path="organizers/:page" element={<OrgOldPath />} />
        <Route path="*" element={<ToMainSite />} />
      </Route>
    </Routes>
  );
}
function OrgOldPath() {
  const { page } = useParams();
  return <Navigate to={`/${page}`} replace />;
}

export default function App() {
  if (ORGANIZER_SITE) return <OrganizerRoutes />;
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="trips" element={<Trips />} />
        <Route path="trips/:slug" element={<TripDetail />} />
        <Route path="hosts" element={<Hosts />} />
        <Route path="hosts/:slug" element={<HostProfile />} />
        <Route path="people" element={<Community />} />
        <Route path="community" element={<Navigate to="/people" replace />} />
        <Route path="communities" element={<Communities />} />
        <Route path="communities/:group" element={<CommunityPage />} />
        <Route path="travelers/:slug" element={<TravelerProfile />} />
        <Route path="join" element={<SignIn />} />
        <Route path="login" element={<SignIn />} />
        <Route path="me" element={<Me />} />
        <Route path="host" element={<HostApply />} />
        <Route path="host/:slug" element={<HostRedirect />} />
        <Route path="feed" element={<Feed />} />
        <Route path="link-up" element={<LinkUp />} />
        <Route path="link-up/:venueSlug" element={<LinkUp />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="messages" element={<Messages />} />
        <Route path="messages/:id" element={<Messages />} />
        <Route path="events" element={<WhatsOn />} />
        <Route path="events/:slug" element={<EventDetail />} />
        <Route path="venues/:slug" element={<VenuePage />} />
        {/* On zaniheza.com these move to organizer.zaniheza.com; on previews they show here */}
        <Route path="organizers" element={<ToOrganizerSite path="/"><OrgLanding /></ToOrganizerSite>} />
        <Route path="organizers/pricing" element={<ToOrganizerSite path="/pricing"><OrgPricing /></ToOrganizerSite>} />
        <Route path="organizers/join" element={<ToOrganizerSite path="/join"><OrgJoin /></ToOrganizerSite>} />
        <Route path="organizers/dashboard" element={<ToOrganizerSite path="/dashboard"><OrgDashboard /></ToOrganizerSite>} />
        <Route path="stories/*" element={<Navigate to="/feed" replace />} />
        <Route path="about" element={<About />} />
        <Route path="blog" element={<Blog />} />
        <Route path="blog/:slug" element={<BlogPost />} />
        <Route path="contact" element={<Contact />} />
        <Route path="help" element={<Help />} />
        <Route path="terms" element={<Terms />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="safety" element={<Safety />} />
        <Route path="faq" element={<Navigate to="/help" replace />} />
        <Route path="booking/success" element={<BookingResult />} />
        {/* Old addresses */}
        <Route path="umwimerere" element={<Navigate to="/trips" replace />} />
        <Route path="experiences" element={<Navigate to="/trips" replace />} />
        <Route path="experiences/*" element={<Navigate to="/trips" replace />} />
        <Route path="packages/*" element={<Navigate to="/trips" replace />} />
        <Route path="reels/*" element={<Navigate to="/feed" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="admin/*" element={<ErrorBoundary><Suspense fallback={<p className="container section">Loading…</p>}><AdminApp /></Suspense></ErrorBoundary>} />
    </Routes>
  );
}
