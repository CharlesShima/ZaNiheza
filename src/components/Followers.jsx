import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getFollowers, getFollowing } from '../lib/api';
import { initials } from '../lib/format';
import { avatarSrc } from '../lib/avatars';

// The people who follow someone. Private profiles are never shown, only counted.
export function FollowersList({ userId, empty = 'No followers yet.' }) {
  const [data, setData] = useState(null);
  useEffect(() => { getFollowers(userId).then(setData).catch(() => setData({ people: [], hidden: 0 })); }, [userId]);
  if (!data) return <p className="small muted">Loading…</p>;
  if (!data.people.length && !data.hidden) return <p className="small muted" style={{ margin: 0 }}>{empty}</p>;
  return (
    <div className="stack" style={{ gap: '.5rem' }}>
      <ul className="followers">
        {data.people.map((p) => {
          const face = p.photo ? <img src={p.photo} alt="" width="44" height="44" /> : p.illustration ? <img src={avatarSrc(p.illustration)} alt="Illustrated avatar — not a photo" width="44" height="44" /> : <span className="followers__blank">{initials(p.name || '?')}</span>;
          const body = <>{face}<span><b>{p.name}</b>{p.host && <span className="ev-badge ev-badge--host">Host</span>}<span className="small muted">{p.place}</span></span></>;
          return <li key={p.id}>{p.href ? <Link to={p.href}>{body}</Link> : <span className="followers__row">{body}</span>}</li>;
        })}
      </ul>
      {data.hidden > 0 && <p className="small muted" style={{ margin: 0 }}>+ {data.hidden} with a private profile</p>}
    </div>
  );
}

// The people someone follows. Private profiles are never shown, only counted.
export function FollowingList({ userId, empty = 'Not following anyone yet.' }) {
  const [data, setData] = useState(null);
  useEffect(() => { getFollowing(userId).then(setData).catch(() => setData({ people: [], hidden: 0 })); }, [userId]);
  if (!data) return <p className="small muted">Loading…</p>;
  if (!data.people.length && !data.hidden) return <p className="small muted" style={{ margin: 0 }}>{empty}</p>;
  return (
    <div className="stack" style={{ gap: '.5rem' }}>
      <ul className="followers">
        {data.people.map((p) => {
          const face = p.photo ? <img src={p.photo} alt="" width="44" height="44" /> : p.illustration ? <img src={avatarSrc(p.illustration)} alt="Illustrated avatar — not a photo" width="44" height="44" /> : <span className="followers__blank">{initials(p.name || '?')}</span>;
          const body = <>{face}<span><b>{p.name}</b>{p.host && <span className="ev-badge ev-badge--host">Host</span>}<span className="small muted">{p.place}</span></span></>;
          return <li key={p.id}>{p.href ? <Link to={p.href}>{body}</Link> : <span className="followers__row">{body}</span>}</li>;
        })}
      </ul>
      {data.hidden > 0 && <p className="small muted" style={{ margin: 0 }}>+ {data.hidden} with a private profile</p>}
    </div>
  );
}

// "12 followers", tappable: opens the list in a sheet
export function FollowersCount({ userId, count, label = 'followers' }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
      <button type="button" className="link-btn small followers-count" onClick={() => setOpen(true)} disabled={!count}><b>{count}</b> {count === 1 ? label.replace(/s$/, '') : label}</button>
      {open && (
        <div className="sheet" onClick={() => setOpen(false)}>
          <div className="sheet__panel" role="dialog" aria-modal="true" aria-label="Followers" onClick={(e) => e.stopPropagation()}>
            <div className="sheet__head">
              <button type="button" className="sheet__x" aria-label="Close" onClick={() => setOpen(false)}>×</button>
              <strong>Followers</strong><span />
            </div>
            <div style={{ padding: '1rem' }}><FollowersList userId={userId} /></div>
          </div>
        </div>
      )}
    </>
  );
}
