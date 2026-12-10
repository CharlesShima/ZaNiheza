import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getLatestFollower } from '../lib/api';
import { initials } from '../lib/format';
import { avatarSrc } from '../lib/avatars';

const ago = (iso) => {
  const d = Math.floor((Date.now() - new Date(iso)) / 864e5);
  return d < 1 ? 'Today' : d === 1 ? 'Yesterday' : `${d}d ago`;
};

// The top of a host or traveler page: cover photo, round photo, name, one-line intro, numbers and actions.
// The cover is the person's own photo; with none, a plain navy gradient (never a stock picture).
export default function ProfileHero({ userId, cover, photo, illustration, name, badge, place, tagline, stats = [], actions, own }) {
  const { user } = useAuth();
  const [broken, setBroken] = useState(false);
  const [note, setNote] = useState(null);
  const mine = own ?? (user && user.id === userId);
  useEffect(() => { if (mine) getLatestFollower(userId).then(setNote).catch(() => {}); }, [mine, userId]);
  return (
    <section className="phero">
      <div className="container phero__inner">
        <div className="phero__card">
          <div className={`phero__cover${cover ? '' : ' phero__cover--plain'}`} style={cover ? { backgroundImage: `url("${cover}")` } : undefined} />
          <div className="phero__body">
            {photo && !broken ? <img className="phero__photo" src={photo} alt={name} onError={() => setBroken(true)} /> : illustration ? <img className="phero__photo" src={avatarSrc(illustration)} alt="Illustrated avatar — not a photo" /> : <span className="phero__photo phero__photo--blank" aria-hidden="true">{initials(name)}</span>}
            <div className="phero__name">
              <h1>{name}</h1>
              {badge}
            </div>
            {place && <p className="phero__place">{place}</p>}
            {tagline && <p className="phero__tagline">{tagline}</p>}
            {mine && note && (
              <Link to="/me?tab=followers" className="phero__note"><span aria-hidden="true">●</span> {note.title} · {ago(note.created_at)}</Link>
            )}
            {stats.filter(Boolean).length > 0 && (
              <dl className="phero__stats">
                {stats.filter(Boolean).map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
              </dl>
            )}
            {actions && <div className="phero__actions">{actions}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
