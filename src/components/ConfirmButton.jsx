import { useEffect, useRef, useState } from 'react';

// "Are you sure?" on the page itself, not a browser pop-up (pop-ups get blocked or missed,
// which made Delete and Cancel look like they did nothing).
export default function ConfirmButton({ children, question = 'Are you sure?', yes = 'Yes', no = 'No', onConfirm, className = 'link-btn small', disabled }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const yesRef = useRef(null);
  useEffect(() => { if (asking) yesRef.current?.focus(); }, [asking]);

  async function confirm() {
    setBusy(true); setErr('');
    try { await onConfirm(); setAsking(false); }
    catch (e) { setErr(e?.message || 'That didn’t work. Please try again.'); }
    setBusy(false);
  }

  if (!asking) return <button type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>{children}</button>;
  return (
    <span className="confirm-inline" role="group" aria-label={question}>
      <span className="confirm-inline__q">{question}</span>
      <button ref={yesRef} type="button" className="confirm-inline__yes" disabled={busy} onClick={confirm}>{busy ? '…' : yes}</button>
      <button type="button" className="confirm-inline__no" disabled={busy} onClick={() => setAsking(false)}>{no}</button>
      {err && <span className="confirm-inline__err" role="alert">{err}</span>}
    </span>
  );
}
