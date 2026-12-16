import { Component } from 'react';
import { supabase } from '../lib/supabase';

// Safety net: if a page ever crashes, visitors see a friendly message instead of a white screen.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) {
    // A new deploy replaced old files: reload once to get the fresh ones
    const stale = /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(String(error?.message));
    // Reload to pick up the fresh bundle, but not in a loop: at most once
    // a minute, so a later deploy in the same tab can still self-heal
    // instead of sitting on a blank cream screen (Charles, 15 Dec 2026).
    const last = Number(sessionStorage.getItem('zn-reloaded') || 0);
    if (stale && Date.now() - last > 60000) {
      sessionStorage.setItem('zn-reloaded', String(Date.now()));
      window.location.reload();
    }
  }
  // A stuck user must always be able to sign out (Charles, 15 Dec 2026),
  // even when the page itself crashed before any dashboard loaded.
  async logOut() {
    try { sessionStorage.removeItem('zn_me'); } catch { /* private mode */ }
    try { await supabase.auth.signOut(); } catch { /* still leave */ }
    window.location.href = '/login';
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="error-screen">
        <div>
          <h1 style={{ fontSize: '2rem' }}>Something went wrong loading this page</h1>
          <p className="muted">Please reload. If it keeps happening, email us at muraho@zaniheza.com.</p>
          <div style={{ display: 'flex', gap: '.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn--navy" onClick={() => window.location.reload()}>Reload the page</button>
            <button className="btn btn--outline" onClick={() => { window.location.href = '/'; }}>Go home</button>
            <button className="btn btn--outline" onClick={() => this.logOut()}>Log out</button>
          </div>
        </div>
      </div>
    );
  }
}
