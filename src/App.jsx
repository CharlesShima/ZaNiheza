import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import BottomNav from './components/BottomNav';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
import Trips from './pages/Trips';
import TripDetail from './pages/TripDetail';
import Hosts from './pages/Hosts';
import HostProfile from './pages/HostProfile';
import Community from './pages/Community';
import TravelerProfile from './pages/TravelerProfile';
import SignIn from './pages/SignIn';
import Me from './pages/Me';
import HostApply from './pages/HostApply';
import Feed from './pages/Feed';
import EventDetail from './pages/EventDetail';
import VenuePage from './pages/VenuePage';
import OrgLanding from './pages/organizers/OrgLanding';
import OrgJoin from './pages/organizers/OrgJoin';
import OrgDashboard from './pages/organizers/OrgDashboard';
import Umwimerere from './pages/Umwimerere';
import About from './pages/About';
import Contact from './pages/Contact';
import BookingResult from './pages/BookingResult';
import NotFound from './pages/NotFound';

// organizer.zaniheza.com opens the organizer landing page; everything else is the same site
const ORGANIZER_SITE = typeof window !== 'undefined' && window.location.hostname.startsWith('organizer.');

// /host/olivier (singular) also works: it goes to /hosts/olivier
function HostRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/hosts/${slug}`} replace />;
}

const AdminApp = lazy(() => import('./admin/AdminApp'));

function PublicLayout() {
  const { pathname, hash } = useLocation();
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
      <Header />
      <main id="main"><ErrorBoundary key={pathname}><Outlet /></ErrorBoundary></main>
      <Footer />
      <BottomNav />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={ORGANIZER_SITE ? <OrgLanding /> : <Home />} />
        <Route path="trips" element={<Trips />} />
        <Route path="trips/:slug" element={<TripDetail />} />
        <Route path="hosts" element={<Hosts />} />
        <Route path="hosts/:slug" element={<HostProfile />} />
        <Route path="community" element={<Community />} />
        <Route path="travelers/:slug" element={<TravelerProfile />} />
        <Route path="join" element={<SignIn />} />
        <Route path="login" element={<SignIn />} />
        <Route path="me" element={<Me />} />
        <Route path="host" element={<HostApply />} />
        <Route path="host/:slug" element={<HostRedirect />} />
        <Route path="feed" element={<Feed />} />
        <Route path="events/:slug" element={<EventDetail />} />
        <Route path="venues/:slug" element={<VenuePage />} />
        <Route path="organizers" element={<OrgLanding />} />
        <Route path="organizers/join" element={<OrgJoin />} />
        <Route path="organizers/dashboard" element={<OrgDashboard />} />
        <Route path="stories/*" element={<Navigate to="/feed" replace />} />
        <Route path="umwimerere" element={<Umwimerere />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="booking/success" element={<BookingResult />} />
        {/* Old addresses from the first site */}
        <Route path="experiences" element={<Navigate to="/trips" replace />} />
        <Route path="experiences/umwimerere" element={<Navigate to="/umwimerere" replace />} />
        <Route path="experiences/:slug" element={<Navigate to="/trips" replace />} />
        <Route path="packages/*" element={<Navigate to="/trips" replace />} />
        <Route path="reels/*" element={<Navigate to="/feed" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="admin/*" element={<ErrorBoundary><Suspense fallback={<p className="container section">Loading…</p>}><AdminApp /></Suspense></ErrorBoundary>} />
    </Routes>
  );
}
