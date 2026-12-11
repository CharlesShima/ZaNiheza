import { Link, useParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { useAsync } from '../lib/useAsync';
import { getBlogPost } from '../lib/api';
import { formatDate } from '../lib/format';

function readingTime(body) {
  const words = String(body || '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function isImageUrl(text) {
  return /^https?:\/\/\S+\.(?:jpg|jpeg|png|webp)$/i.test(text);
}

function renderInline(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, j) => {
    const m = /^\*\*([^*]+)\*\*$/.exec(part);
    if (m) return <strong key={j}>{m[1]}</strong>;
    return part;
  });
}

function parseTable(text) {
  const lines = String(text).split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 3) return null;
  if (!lines[0].startsWith('|') || !lines[1].startsWith('|')) return null;
  if (!/^\|[\s:|-]+\|$/.test(lines[1]) || !lines[1].includes('-')) return null;
  const cells = (line) => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const header = cells(lines[0]);
  if (header.length < 2) return null;
  const rows = lines.slice(2).map(cells).filter((r) => r.length === header.length);
  if (!rows.length) return null;
  return { header, rows };
}

export default function BlogPost() {
  const { slug } = useParams();
  const { data: post, loading } = useAsync(() => getBlogPost(slug), [slug]);

  if (loading) return <section className="section"><div className="container narrow"><p className="muted">Loading story…</p></div></section>;
  if (!post) {
    return (
      <section className="section">
        <div className="container narrow">
          <h1>This story is not here.</h1>
          <p>It may have been moved, or it is still a draft.</p>
          <Link to="/blog" className="btn btn--amber">Back to the blog</Link>
        </div>
      </section>
    );
  }
  const paras = String(post.body || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <>
      <Seo title={post.title} description={post.summary || post.title} image={post.cover_image || undefined} />
      <article className="section blog-article">
        <div className="container narrow">
          <Link to="/blog" className="link-arrow">← All stories</Link>
          <p><span className="chip">{post.topic}</span></p>
          <h1>{post.title}</h1>
          <p className="muted">
            {post.author_name ? `${post.author_name} · ` : ''}{formatDate(post.created_at)} · {readingTime(post.body)} min read
          </p>
          {post.cover_image && <img className="blog-article__cover" src={post.cover_image} alt="" />}
          {post.summary && <p className="blog-article__summary">{post.summary}</p>}
          {paras.map((p, i) => {
            const table = parseTable(p);
            if (table) {
              return (
                <div key={i} className="blog-article__table-wrap">
                  <table className="blog-article__table">
                    <thead>
                      <tr>{table.header.map((h, j) => <th key={j}>{renderInline(h)}</th>)}</tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row, r) => (
                        <tr key={r}>{row.map((cell, j) => <td key={j}>{renderInline(cell)}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            if (isImageUrl(p)) return <img key={i} className="blog-article__inline-image" src={p} alt="" loading="lazy" />;
            if (i > 0 && isImageUrl(paras[i - 1]) && p.startsWith('Photo: ')) {
              return <p key={i} className="blog-article__caption">{p}</p>;
            }
            if (p.startsWith('## ')) return <h2 key={i} className="blog-article__h2">{renderInline(p.slice(3))}</h2>;
            if (p.startsWith('### ')) return <h3 key={i} className="blog-article__h3">{renderInline(p.slice(4))}</h3>;
            return <p key={i}>{renderInline(p)}</p>;
          })}
          <div className="blog-article__foot">
            <Link to="/join" className="btn btn--amber">Join free</Link>
            <Link to="/blog" className="btn btn--outline">More stories</Link>
          </div>
        </div>
      </article>
    </>
  );
}
