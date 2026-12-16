import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { supabase } from '../lib/supabase';

// Web-to-phone selfie handoff v1 (Charles, 15 Dec 2026): no SQL, no email/SMS.
// The QR points at sign-in with a return address, so the phone proves it owns
// the same account and resumes host onboarding at the exact missing step from
// server state (live selfie when profile + ID are submitted), and this page watches the host
// record and advances on its own when liveness_at appears.
export default function SelfiePhoneHandoff({ host, onDone, autoOpen = false }) {
  const [open, setOpen] = useState(false);
  const [small, setSmall] = useState(false);
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const doneRef = useRef(false);

  const url = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://zaniheza.com';
    return `${origin}/login?next=${encodeURIComponent('/me?as=host&resume=verification')}`;
  }, []);

  const qrPath = useMemo(() => {
    try {
      const qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      const n = qr.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
        }
      }
      return { d, n };
    } catch { return null; }
  }, [url]);

  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const apply = () => setSmall(mq.matches);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  const check = useCallback(async (manual = false) => {
    if (doneRef.current || !host?.id) return;
    if (manual) { setChecking(true); setNote(''); }
    try {
      const { data } = await supabase.from('hosts').select('liveness_at, vet_liveness').eq('id', host.id).maybeSingle();
      if (data?.liveness_at || data?.vet_liveness) {
        doneRef.current = true;
        setNote('Done on your phone. Live check passed — moving you on…');
        await onDone?.();
      } else if (manual) {
        setNote('Not yet. Finish the live selfie check on your phone, then tap again. Make sure you signed in with the same account.');
      }
    } catch {
      if (manual) setNote('Could not check just now. Wait a moment and tap again.');
    }
    if (manual) setChecking(false);
  }, [host?.id, onDone]);

  useEffect(() => {
    if (!open) return undefined;
    const t = setInterval(() => check(false), 4000);
    return () => clearInterval(t);
  }, [open, check]);

  async function copyLink() {
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); }
  }

  return (
    <div className="phone-handoff">
      <button type="button" className="btn btn--outline btn--small" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        No camera? Continue on my phone
      </button>
      {open && (
        <div className="phone-handoff__panel" role="region" aria-label="Continue the live selfie check on your phone">
          {small ? (
            <p style={{ margin: 0 }}>
              <strong>You are already on your phone.</strong> The camera check above is the fastest way.
              If the camera will not start, allow camera access for this site in your browser settings, then tap Start again.
            </p>
          ) : (
            <>
              <div className="phone-handoff__qr" aria-hidden="true">
                {qrPath && (
                  <svg viewBox={`-2 -2 ${qrPath.n + 4} ${qrPath.n + 4}`} width="176" height="176" role="img" aria-label="QR code to continue on your phone">
                    <rect x="-2" y="-2" width={qrPath.n + 4} height={qrPath.n + 4} fill="#fff" />
                    <path d={qrPath.d} fill="#032F60" />
                  </svg>
                )}
              </div>
              <div className="phone-handoff__text">
                <strong>Scan with your phone camera</strong>
                <span>Sign in with the <b>same account</b> on your phone. You will land right where you left off, on the live selfie check. Finish it there and this page moves on by itself.</span>
                <span className="phone-handoff__link">{url.replace(/^https?:\/\//, '')}</span>
                <span className="phone-handoff__actions">
                  <button type="button" className="btn btn--outline btn--small" onClick={copyLink}>{copied ? 'Link copied' : 'Copy link'}</button>
                  <button type="button" className="btn btn--navy btn--small" disabled={checking} onClick={() => check(true)}>
                    {checking ? 'Checking…' : 'I finished on my phone'}
                  </button>
                </span>
                <span className="small muted">Waiting for your phone… this page checks every few seconds.</span>
                {note && <span className="small" role="status">{note}</span>}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
