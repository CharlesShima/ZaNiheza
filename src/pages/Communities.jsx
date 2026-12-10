import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { Avatar } from '../components/Common';
import { IconCamera, IconCup, IconFork, IconGem, IconLandmark, IconMountain } from '../components/Icons';
import { useAsync } from '../lib/useAsync';
import { getHosts, getMembers } from '../lib/api';
import { CATEGORIES, categoriesOf } from '../lib/categories';

// The Communities index: one card per community.
// Phones: a swipe slider, one card at a time with the next peeking — the same
// pattern as the homepage video row (78% card, snap-scroll, hidden scrollbar).
// Computers: the same six cards as a grid, for comparing all six at a glance.
// Cards reuse the Home grid's look: the community's own cover photo, icon badge
// top-left inside the picture, name, member count, interest-only About.
const VIBE_ICONS = { hikers: <IconMountain />, foodies: <IconFork />, culture: <IconLandmark />, posh: <IconGem />, coffee: <IconCup />, content: <IconCamera /> };

export default function Communities() {
  const hosts = useAsync(getHosts, []);
  const members = useAsync(() => getMembers(200), []);
  const all = [...(hosts.data || []), ...(members.data || [])];

  return (
    <>
      <Seo
        title="Communities"
        description="Six ZaNiheza communities: Hikers, Foodies, Cultural enthusiasts, Posh, Coffee mates and Creators. Pick your vibe and meet the people who share it."
      />
      <section className="section" aria-labelledby="communities-title">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Communities</span>
            <h1 id="communities-title" style={{ margin: 0 }}>Pick your vibe.</h1>
            <p>Six communities, one for each thing you love doing. Tap a card to see who&rsquo;s in it, what they&rsquo;re planning and what&rsquo;s happening.</p>
          </div>
          <p className="comm-index__hint" aria-hidden="true">Swipe to see each community &rarr;</p>
          <div className="comm-index">
            {CATEGORIES.map((cat, i) => {
              const people = all.filter((x) => categoriesOf(x).includes(cat.key));
              return (
                <Link key={cat.key} to={`/communities/${cat.group}`} className="vibe-card">
                  {cat.cover ? (
                    <span className="vibe-card__media" style={{ backgroundImage: `url(${cat.cover})` }}>
                      <img src={cat.cover} alt={`${cat.label} — community cover`} loading={i < 2 ? 'eager' : 'lazy'} />
                      <span className={`vibe-card__icon vibe-card__icon--in-photo${i % 2 ? ' vibe-card__icon--amber' : ''}`}>{VIBE_ICONS[cat.key]}</span>
                    </span>
                  ) : (
                    <span className={`vibe-card__icon${i % 2 ? ' vibe-card__icon--amber' : ''}`}>{VIBE_ICONS[cat.key]}</span>
                  )}
                  <strong>{cat.label}</strong>
                  {people.length > 0 && (
                    <span className="vibe-card__faces" aria-label={`${people.length} ${people.length === 1 ? 'person' : 'people'}`}>
                      {people.slice(0, 3).map((x) => <Avatar key={x.id} src={x.photo_url || x.avatar_url} illustration={x.avatar_illustration} name={x.name || x.first_name} size="sm" />)}
                      <b>{people.length} {people.length === 1 ? 'member' : 'members'}</b>
                    </span>
                  )}
                  <span className="vibe-card__line">{cat.about}</span>
                  <span className="vibe-card__go">Explore {cat.label.split(' ')[0]} &rarr;</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
