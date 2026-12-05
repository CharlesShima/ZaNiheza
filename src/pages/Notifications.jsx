import { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { getNotifications, markNotificationsRead } from '../lib/api';
import { formatDate } from '../lib/format';

const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return formatDate(iso, { day: 'numeric', month: 'short' });
};
const ICON = { follow: '👋', join: '🎟️', cancel: '↩️', removed: '↩️', event_cancelled: '⚠️', live: '✅', rejected: '✉️', group: '🧭', confirmed: '✅' };

// zaniheza.com/notifications: new followers, joins, cancellations and approvals. Opening it marks them read.
export default function Notifications() {
  const { user, loading } = useAuth();
  const list = useAsync(() => (user ? getNotifications() : Promise.resolve([])), [user?.id]);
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
      {list.loading ? <Loading /> : !rows.length ? (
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
