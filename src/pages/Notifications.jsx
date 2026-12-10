import { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { getNotifications, getWhatsNew, markEventsSeen, markNotificationsRead } from '../lib/api';
import { formatDate } from '../lib/format';

const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return formatDate(iso, { day: 'numeric', month: 'short' });
};
const ICON = { message: '💬', post_like: '❤️', comment: '💬', repost: '🔁', follow: '👋', join: '🎟️', cancel: '↩️', removed: '↩️', event_cancelled: '⚠️', live: '✅', rejected: '✉️', group: '🧭', confirmed: '✅' };

// zaniheza.com/notifications: new followers, joins, cancellations and approvals. Opening it marks them read.
export default function Notifications() {
  const { user, loading } = useAuth();
  const list = useAsync(() => (user ? getNotifications() : Promise.resolve([])), [user?.id]);
  const news = useAsync(() => (user ? getWhatsNew() : Promise.resolve(null)), [user?.id]);
  // Seeing the summary counts as a visit: next time it only counts newer events
  useEffect(() => { if (news.data?.count > 0) markEventsSeen().then(() => window.dispatchEvent(new Event('zn-notifications'))); }, [news.data]);
  useEffect(() => {
    if (!user || list.loading) return;
    if ((list.data || []).some((n) => !n.read_at)) markNotificationsRead().then(() => window.dispatchEvent(new Event('zn-notifications'))).catch(() => {});
  }, [user, list.loading, list.data]);
  if (loading) return <div className="container section"><Loading /></div>;
  if (!user) return <Navigate to="/join?next=/notifications" replace />;
  const rows = list.data || [];
  return (
    <section className="section container" style={{ maxWidth: 720, paddingTop: '2rem' }}>
      <Seo title="Notifications" noindex />
      <h1 style={{ fontSize: '2rem' }}>Notifications</h1>
      {news.data?.count > 0 && (
        <Link className="whats-new" to={news.data.weekend ? '/events?show=week' : '/events'}>
          <span aria-hidden="true">🗓️</span>
          <span><b>{news.data.weekend ? `${news.data.weekend} new event${news.data.weekend > 1 ? 's' : ''} in ${news.data.town} this weekend` : `${news.data.count} new event${news.data.count > 1 ? 's' : ''} in ${news.data.town}`}</b>
            <span className="small muted">{news.data.weekend && news.data.count > news.data.weekend ? `${news.data.count} new in all since your last visit. ` : ''}See what’s on</span></span>
        </Link>
      )}
      {list.loading ? <Loading /> : !rows.length && !(news.data?.count > 0) ? (
        <div className="empty"><strong>Nothing new yet</strong>New followers, people joining your events and updates on your bookings show up here.</div>
      ) : (
        <ul className="notes-list">
          {rows.map((n) => {
            const body = <><span className="notes-list__icon" aria-hidden="true">{ICON[n.kind] || '•'}</span><span><span className="notes-list__title">{n.title}</span><span className="small muted">{ago(n.created_at)}</span></span></>;
            return <li key={n.id} className={n.read_at ? '' : 'is-new'}>{n.link ? <Link to={n.link}>{body}</Link> : <span className="notes-list__row">{body}</span>}</li>;
          })}
        </ul>
      )}
    </section>
  );
}
