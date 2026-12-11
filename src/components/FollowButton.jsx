import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getMyFollowees, setFollow } from '../lib/api';

// Follow a person (one account), whether they host, travel, or both
export default function FollowButton({ userId, className = '', onChange, label }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (user && userId) getMyFollowees(user.id).then((s) => alive && setOn(s.has(userId))).catch(() => {});
    return () => { alive = false; };
  }, [user, userId]);

  if (!userId || user?.id === userId) return null;
  async function toggle() {
    if (!user) { navigate(`/join?next=${encodeURIComponent(pathname)}`); return; }
    setBusy(true);
    try { await setFollow(user.id, userId, !on); setOn(!on); onChange?.(!on ? 1 : -1); } catch { /* keep state */ }
    setBusy(false);
  }
  return (
    <button type="button" className={`follow-btn ${on ? 'is-on' : ''} ${className}`} aria-pressed={on} onClick={toggle} disabled={busy}>
      {on ? 'Following' : (label || '+ Follow')}
    </button>
  );
}
