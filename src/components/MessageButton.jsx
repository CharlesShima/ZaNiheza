import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { startDirect } from '../lib/api';

// "Message Aline": opens (or starts) a conversation on ZaNiheza. Phone numbers stay private.
export default function MessageButton({ userId, label = 'Message', className = 'btn btn--outline btn--small' }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!userId || user?.id === userId) return null;
  async function go() {
    if (!user) { navigate(`/join?next=${encodeURIComponent(pathname + search)}`); return; }
    setBusy(true); setErr('');
    try { navigate(`/messages/${await startDirect(userId)}`); } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return (
    <>
      <button type="button" className={className} onClick={go} disabled={busy}>{busy ? 'Opening…' : label}</button>
      {err && <span className="form-error small" role="alert">{err}</span>}
    </>
  );
}
