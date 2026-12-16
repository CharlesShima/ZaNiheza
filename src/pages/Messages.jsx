import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import { useAuth } from '../lib/auth';
import { getConversation, getConversations, sendMessage } from '../lib/api';
import { formatDate, formatTime, initials } from '../lib/format';

// Phone numbers and emails in a message: we gently suggest keeping the conversation here
const CONTACT = /(\+?\d[\d\s-]{7,}\d)|([\w.+-]+@[\w-]+\.[\w.]+)|(wa\.me|whatsapp)/i;
const when = (iso) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? formatTime(iso) : formatDate(iso, { day: 'numeric', month: 'short' });
};
const Face = ({ src, name, size = 44 }) => (src ? <img className="msg-face" src={src} alt="" width={size} height={size} /> : <span className="msg-face msg-face--blank" style={{ width: size, height: size }}>{initials(name || '?')}</span>);

function Thread({ id, onSent }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const load = () => getConversation(id).then((d) => { setData(d); setErr(''); }).catch((x) => setErr(x.message));
  useEffect(() => {
    setData(null); load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [data?.messages?.length]);
  async function send(e) {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true); setErr('');
    try { await sendMessage(id, body.trim()); setBody(''); await load(); onSent?.(); } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  if (err && !data) return <div className="msg-thread"><p className="note">{err}</p></div>;
  if (!data) return <div className="msg-thread"><Loading /></div>;
  const pool = data.kind === 'pool';
  return (
    <div className="msg-thread">
      <header className="msg-thread__head">
        <Link to="/messages" className="msg-back" aria-label="All messages">‹</Link>
        <Face src={data.photo} name={data.title} size={40} />
        <span>
          <b>{data.link ? <Link to={data.link}>{data.title}</Link> : data.title}</b>
          <span className="small muted">{pool ? `Trip or event group chat · ${data.members} ${data.members === 1 ? 'person' : 'people'}` : 'Messages stay on ZaNiheza'}</span>
        </span>
      </header>
      {pool && data.members < 2 && <p className="note msg-note">You’re the first one here. Names show once a second person joins, and anyone can leave at any time.</p>}
      {pool && data.closed && (
        <div className="note msg-note">
          {data.host ? <><b>{data.host.name} is taking a group to this event.</b> This chat is closed; join the host’s group to go together. <Link className="btn btn--amber btn--small" to={`${data.link}#go-together`}>Join {data.host.name.split(' ')[0]}’s group</Link></> : 'This event is over, so the chat is closed.'}
        </div>
      )}
      <div className="msg-list" aria-live="polite">
        {!data.messages.length && <p className="small muted" style={{ textAlign: 'center' }}>{pool ? 'Say hello and plan how to go together.' : 'No messages yet. Say hello!'}</p>}
        {data.messages.map((m, i) => {
          const prev = data.messages[i - 1];
          const showName = pool && !m.mine && (!prev || prev.name !== m.name);
          return (
            <div key={m.id} className={`msg${m.mine ? ' msg--mine' : ''}`}>
              {showName && <span className="msg__name">{m.name}</span>}
              <p>{m.body}</p>
              <span className="msg__time">{when(m.at)}</span>
            </div>
          );
        })}
        <span ref={end} />
      </div>
      {!(pool && data.closed) && (
        <form className="msg-form" onSubmit={send}>
          {CONTACT.test(body) && <p className="small msg-tip">Tip: keep chatting here. Your number stays private, and ZaNiheza can help if plans change.</p>}
          <label className="sr-only" htmlFor="msg-body">Message</label>
          <textarea id="msg-body" rows={1} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message…"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }} />
          <button className="btn btn--amber btn--small" disabled={busy || !body.trim()}>{busy ? '…' : 'Send'}</button>
        </form>
      )}
      {err && data && <p className="form-error" role="alert">{err}</p>}
    </div>
  );
}

// zaniheza.com/messages: conversations with hosts, venues and travelers, and event group chats
export default function Messages() {
  const { user, loading } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const load = () => getConversations().then(setList).catch(() => setList([]));
  useEffect(() => {
    if (!user) return undefined;
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (id) window.dispatchEvent(new Event('zn-notifications')); }, [id, list]);
  if (loading) return <div className="container section"><Loading /></div>;
  if (!user) return <Navigate to={`/join?next=${encodeURIComponent(id ? `/messages/${id}` : '/messages')}`} replace />;
  return (
    <section className={`container msg-page${id ? ' has-thread' : ''}`}>
      <Seo title="Messages" noindex />
      <aside className="msg-inbox">
        <h1>Messages</h1>
        {list === null ? <Loading /> : !list.length ? (
          <div className="empty"><strong>No messages yet</strong>Chats open after a booking, an accepted Wave, or in a Trip or event group. No cold messages on ZaNiheza.</div>
        ) : (
          <ul>
            {list.map((c) => (
              <li key={c.id}>
                <button type="button" className={`msg-row${c.id === id ? ' is-on' : ''}${c.unread ? ' is-unread' : ''}`} onClick={() => navigate(`/messages/${c.id}`)}>
                  <Face src={c.photo} name={c.title} />
                  <span className="msg-row__text">
                    <span className="msg-row__top"><b>{c.title}</b><span className="small muted">{when(c.last_at)}</span></span>
                    <span className="small muted msg-row__last">{c.kind === 'pool' ? `Group · ${c.members} · ` : ''}{c.last || (c.kind === 'pool' ? 'No messages yet' : '')}</span>
                  </span>
                  {c.unread > 0 && <span className="msg-row__n">{c.unread}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
      {id ? <Thread id={id} onSent={load} /> : <div className="msg-thread msg-thread--empty"><p className="muted">Choose a conversation.</p></div>}
    </section>
  );
}
