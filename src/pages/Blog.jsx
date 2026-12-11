import { useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useAsync } from '../lib/useAsync';
import { BLOG_TOPICS, getBlogPosts } from '../lib/api';
import { formatDate } from '../lib/format';

// News by topic: filter pills over a clean grid of article cards, photo, title, date.
// Editorial only: admin, internal and guest writers publish here. Not for sharing meetups.
export default function Blog() {
  const [topic, setTopic] = useState('All');
  const { data, loading } = useAsync(
    () => getBlogPosts({ topic: topic === 'All' ? undefined : topic }),
    [topic],
  );
  const posts = data || [];
  const featured = topic === 'All' ? posts.find((p) => p.featured) : null;
  const rest = featured ? posts.filter((p) => p.id !== featured.id) : posts;

  return (
    <>
      <Seo
        title="Blog"
        description="Stories, tips and hidden gems only locals know, plus what is new at ZaNiheza."
      />
      <section className="page-head">
        <div className="container">
          <span className="kicker">Blog</span>
          <h1>News by topic</h1>
          <p className="about-intro">Stories, tips and hidden gems only locals know, plus what is new at ZaNiheza.</p>
        </div>
      </section>
      <section className="section blog-list">
        <div className="container">
          <div className="blog-pills" role="group" aria-label="Filter by topic">
            {['All', ...BLOG_TOPICS].map((t) => (
              <button key={t} type="button" className={`blog-pill${topic === t ? ' is-active' : ''}`} aria-pressed={topic === t} onClick={() => setTopic(t)}>
                {t}
              </button>
            ))}
          </div>
          {loading && <p className="muted">Loading stories…</p>}
          {!loading && posts.length === 0 && (
            <div className="blog-empty">
              <h2>No stories yet.</h2>
              <p>Our first stories, tips and hidden gems are on the way. Check back soon.</p>
            </div>
          )}
          {featured && (
            <Link to={`/blog/${featured.slug}`} className="blog-featured">
              {featured.cover_image
                ? <img src={featured.cover_image} alt="" loading="lazy" />
                : <span className="blog-card__noimg" aria-hidden="true">{featured.topic}</span>}
              <span className="blog-featured__body">
                <span className="chip">{featured.topic}</span>
                <span className="blog-featured__title">{featured.title}</span>
                <span className="muted small">{formatDate(featured.created_at)}</span>
              </span>
            </Link>
          )}
          {rest.length > 0 && (
            <div className="blog-grid">
              {rest.map((p) => (
                <Link key={p.id} to={`/blog/${p.slug}`} className="card blog-card">
                  {p.cover_image
                    ? <img src={p.cover_image} alt="" loading="lazy" />
                    : <span className="blog-card__noimg" aria-hidden="true">{p.topic}</span>}
                  <span className="blog-card__body">
                    <span className="chip">{p.topic}</span>
                    <span className="blog-card__title">{p.title}</span>
                    <span className="muted small">{formatDate(p.created_at)}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
