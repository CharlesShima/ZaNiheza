import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { Avatar } from '../components/Common';
import { IconCamera, IconCup, IconFork, IconGem, IconLandmark, IconMoon, IconMountain } from '../components/Icons';
import { useAsync } from '../lib/useAsync';
import { getGroupMemberIds, getGroups, getHosts, getMembers } from '../lib/api';
import { CATEGORIES, categoriesOf } from '../lib/categories';

// The Communities index: one card per community.
// Phones: a swipe slider, ONE full card at a time, Tinder-style — swipe to
// the next, no partial card peeking. Computers: the same seven cards as a grid,
// for comparing all seven at a glance.
// Cards reuse the Home grid's look: the community's own cover photo, icon badge
// top-left inside the picture, name, member count, interest-only About.
// The member count is the joined-member count from getGroups — the same
// number the community page header, its People tab and the Home grid show.
const VIBE_ICONS = { hikers: <IconMountain />, foodies: <IconFork />, culture: <IconLandmark />, posh: <IconGem />, coffee: <IconCup />, content: <IconCamera />, nightlife: <IconMoon /> };

export default function Communities() {
  const hosts = useAsync(getHosts, []);
  const members = useAsync(() => getMembers(200), []);
  const groups = useAsync(getGroups, []);
  // Joined member ids per community, in CATEGORIES order (null per community
  // until the group_member_ids function is deployed — see api.js).
  const joined = useAsync(() => Promise.all(CATEGORIES.map((c) => getGroupMemberIds(c.group))), []);
  const all = [...(hosts.data || []), ...(members.data || [])];

  return (
    <>
      <Seo
        title="Communities"
        description="Seven ZaNiheza communities: Hikers, Foodies, Cultural enthusiasts, Posh, Coffee mates, Creators and Nightlife. Pick your vibe and meet the people who share it."
      />
      <section className="section" aria-labelledby="communities-title">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Communities</span>
            <h1 id="communities-title" style={{ margin: 0 }}>Pick your vibe.</h1>
            <p>Seven communities, one for each thing you love doing. Tap a card to see who&rsquo;s in it, what they&rsquo;re planning and what&rsquo;s happening.</p>
          </div>
          <p className="comm-index__hint" aria-hidden="true">Swipe to see each community &rarr;</p>
          <div className="comm-index">
            {CATEGORIES.map((cat, i) => {
              const people = all.filter((x) => categoriesOf(x).includes(cat.key));
              const groupRow = (groups.data || []).find((g) => g.slug === cat.group);
              const count = groupRow?.members ?? null;
              const ids = joined.data?.[i];
              const faces = ids ? all.filter((x) => ids.includes(x.user_id || x.id)) : people;
              return (
                <Link key={cat.key} to={`/communities/${cat.group}`} className="vibe-card">
                  {cat.cover ? (
                    <span className="vibe-card__media" style={{ backgroundImage: `url(${cat.cover})` }}>
                      <img src={cat.cover} alt={`${cat.label} — community cover`} loading={i < 2 ? 'eager' : 'lazy'} />
                      <span className="vibe-card__icon vibe-card__icon--in-photo" style={{ background: cat.accent, color: cat.accentInk }}>{VIBE_ICONS[cat.key]}</span>
                    </span>
                  ) : (
                    <span className="vibe-card__icon" style={{ background: cat.accent, color: cat.accentInk }}>{VIBE_ICONS[cat.key]}</span>
                  )}
                  <strong>{cat.label}</strong>
                  {count !== null && (
                    <span className="vibe-card__faces" aria-label={`${count} ${count === 1 ? 'person' : 'people'}`}>
                      {faces.slice(0, 3).map((x) => <Avatar key={x.id} src={x.photo_url || x.avatar_url} illustration={x.avatar_illustration} name={x.name || x.first_name} size="sm" />)}
                      <b>{count} {count === 1 ? 'member' : 'members'}</b>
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
