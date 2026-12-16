import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import App from './App';
import DemoBar from './components/DemoBar';
import ErrorBoundary from './components/ErrorBoundary';
import { SettingsProvider } from './lib/settings';
import { AuthProvider } from './lib/auth';
import './lib/theme'; // applies the saved light/dark choice before first paint
import './styles.css';
import { initOffline } from './lib/offline';
initOffline();

const DEMO = import.meta.env.MODE === 'demo';
// Auto-update: if a newer deploy is live, reload once so phones never sit on an old bundle.
if (!DEMO && typeof window !== 'undefined') {
  const current = document.querySelector('script[src*="/assets/index-"]')?.getAttribute('src');
  const check = async () => {
    try {
      const html = await (await fetch('/?update-check=' + Date.now(), { cache: 'no-store' })).text();
      const latest = html.match(/\/assets\/index-[^"']+\.js/)?.[0];
      if (current && latest && latest !== current && !sessionStorage.getItem('zn_reloaded_for_' + latest)) {
        sessionStorage.setItem('zn_reloaded_for_' + latest, '1');
        window.location.reload();
      }
    } catch { /* offline */ }
  };
  setTimeout(check, 3000);
  setInterval(check, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
const Router = DEMO ? MemoryRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <Router>
          <SettingsProvider>
            <AuthProvider>
              {DEMO && <DemoBar />}
              <App />
            </AuthProvider>
          </SettingsProvider>
        </Router>
      </HelmetProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
