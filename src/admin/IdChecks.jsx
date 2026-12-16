import { useEffect, useState } from 'react';
import { supabase, run, privateIdUrl, deletePrivateIds } from '../lib/supabase';
import { formatDate } from '../lib/format';
import { ID_TYPES } from '../lib/content';
import { hostPlace } from '../lib/rwanda';
import { compareIdFeatures } from '../lib/idFeatures';

const typeName = (k) => ID_TYPES.find(([key]) => key === k)?.[1] || 'ID';
const REASONS = ['The photo is blurry or cut off', 'The name doesn’t match your profile', 'This ID has expired'];

// One host's ID photos: private links that work for 5 minutes, never public
function Photos({ host }) {
  const [urls, setUrls] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    Promise.all([host.id_front_path, host.id_back_path, host.id_selfie_path].filter(Boolean).map(privateIdUrl))
      .then(setUrls).catch((e) => setErr(e.message));
  }, [host.id_front_path, host.id_back_path, host.id_selfie_path]);
  if (err) return <p className="danger">Couldn’t open the photos: {err}</p>;
  return (
    <div className="idc-photos">
      {urls.map((u, i) => { const path = [host.id_front_path,host.id_back_path,host.id_selfie_path].filter(Boolean)[i]; const pdf = /\.pdf$/i.test(path || ''); return <a key={u} href={u} target="_blank" rel="noreferrer">{pdf ? <iframe src={u} title="ID PDF" style={{ width: '100%', height: 420, border: 0 }} /> : <img src={u} alt={i === 0 ? 'ID' : 'Selfie with ID'} />}<span>{path===host.id_front_path ? typeName(host.id_type)+' front' : path===host.id_back_path ? typeName(host.id_type)+' back' : 'Selfie holding the ID'}{pdf ? ' (PDF, tap to open)' : ''}</span></a>; })}
    </div>
  );
}

function Check({ host, flags = [], onDone }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const steps = [['Profile complete', host.vet_profile], ['Live selfie check', host.vet_liveness], ['Safety pledge', host.vet_safety]];
  async function decide(status) {
    setBusy(true); setMsg('');
    try {
      // The decision is kept (who, when); the photos are deleted, as we promise hosts
      try{await run(supabase.from('hosts').update({ id_status: status, id_note: status === 'rejected' ? reason : null, id_front_path: null, id_back_path: null, id_selfie_path: null }).eq('id', host.id).select('id'));}catch{await run(supabase.from('hosts').update({ id_status: status, id_note: status === 'rejected' ? reason : null, id_front_path: null, id_selfie_path: null }).eq('id', host.id).select('id'));}
      await deletePrivateIds([host.id_front_path, host.id_back_path, host.id_selfie_path]).catch(() => {});
      onDone();
    } catch (e) { setMsg(e.message); setBusy(false); }
  }
  return (
    <li className="idc">
      <div className="idc-who">
        {host.photo_url ? <img src={host.photo_url} alt="" /> : <span className="idc-blank" />}
        <div>
          <strong>{host.name}</strong>
          <span className="muted">{hostPlace(host) || host.district} · sent {formatDate(host.id_submitted_at)}</span>
          <span className="idc-steps">{steps.map(([l, ok]) => <span key={l} className={ok ? 'ok' : 'todo'}>{ok ? '✓' : '○'} {l}</span>)}</span>
        </div>
      </div>
      {flags.length > 0 && (
        <p className="note" role="status" style={{ margin: 0 }}>
          <strong>Possible duplicate — review only, never auto-reject.</strong>{' '}
          {flags.join(' ')} Check the ID against ZaNiheza’s own submitted IDs before deciding.
        </p>
      )}
      <Photos host={host} />
      <p className="muted" style={{ margin: 0 }}>Check: the name matches <b>{host.name}</b>, the photo matches their profile photo{host.id_selfie_path ? ' and the selfie' : ''}, and the ID hasn’t expired.</p>
      <div className="idc-actions">
        <button type="button" className="btn btn--navy" disabled={busy} onClick={() => decide('approved')}>ID is fine: approve</button>
        <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason">{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
        <button type="button" className="btn btn--ghost danger" disabled={busy} onClick={() => decide('rejected')}>Ask them to send it again</button><button type="button" className="btn btn--ghost danger" disabled={busy} onClick={() => { if(window.confirm('Delete this ID file only? Admin only.')) decide('none'); }}>Delete ID</button>
      </div>
      {!(host.vet_profile && host.vet_liveness && host.vet_safety) && <p className="help" style={{ margin: 0 }}>Approving the ID now is fine: they become verified automatically as soon as their profile, live check and pledge are done.</p>}
      {msg && <p className="danger">{msg}</p>}
    </li>
  );
}

// Admin > ID checks: hosts waiting for their ID to be checked. Approving verifies them (page live, Verified badge, Trips open).
export default function IdChecks() {
  const [rows, setRows] = useState(null);
  const [tick, setTick] = useState(0);
  const [flagsById, setFlagsById] = useState({});
  useEffect(() => {
    const base = 'id, user_id, name, photo_url, photo_hash, possible_duplicate_of, town, district, area, id_type, id_front_path, id_back_path, id_selfie_path, id_submitted_at, vet_profile, vet_liveness, vet_safety';
    const loadQueue = () => run(supabase.from('hosts').select(base).eq('id_status', 'submitted').order('id_submitted_at'))
      .catch(() => run(supabase.from('hosts').select('id, name, photo_url, town, district, area, id_type, id_front_path, id_selfie_path, id_submitted_at, vet_profile, vet_liveness, vet_safety').eq('id_status', 'submitted').order('id_submitted_at')));
    // Duplicate signals from ZaNiheza's own records only: same ID file hash,
    // same profile photo hash, or same name + phone. Flags for review only.
    // Hashes/features live in private host_id_checks (staff-read RLS), never
    // on public-readable hosts. Graceful empty list until migration runs.
    const loadSignals = () => Promise.all([
      run(supabase.from('hosts').select('id, user_id, name, photo_hash, possible_duplicate_of, id_status')).catch(() => []),
      run(supabase.from('profiles').select('id, phone')).catch(() => []),
      run(supabase.from('host_id_checks').select('host_id, user_id, id_front_hash, id_back_hash, id_duplicate_of, id_features, id_fake_flags')).catch(() => []),
    ]);
    Promise.all([loadQueue(), loadSignals()]).then(([queueRaw, [allHostsRaw, profiles, idChecks]]) => {
      const checkByHost = Object.fromEntries((idChecks || []).map((c) => [c.host_id, c]));
      const queue = (queueRaw || []).map((h) => ({ ...h, ...(checkByHost[h.id] || {}) }));
      const allHosts = (allHostsRaw || []).map((h) => ({ ...h, ...(checkByHost[h.id] || {}) }));
      const phoneByUser = Object.fromEntries((profiles || []).filter((x) => x.phone).map((x) => [x.id, String(x.phone).replace(/\D/g, '')]));
      const norm = (n) => String(n || '').toLowerCase().replace(/[^a-z]/g, '');
      const flags = {};
      (queue || []).forEach((h) => {
        const out = [];
        const others = (allHosts || []).filter((o) => o.id !== h.id && o.user_id !== h.user_id);
        const hashMatch = others.find((o) => (h.id_front_hash && o.id_front_hash === h.id_front_hash) || (h.id_back_hash && o.id_back_hash === h.id_back_hash)
          || (h.id_front_hash && o.id_back_hash === h.id_front_hash) || (h.id_back_hash && o.id_front_hash === h.id_back_hash));
        if (hashMatch) out.push(`Same ID file fingerprint as ${hashMatch.name || 'another host'}.`);
        else if (h.id_duplicate_of) out.push('Database flagged a possible duplicate ID.');
        const photoMatch = h.photo_hash && others.find((o) => o.photo_hash === h.photo_hash);
        if (photoMatch) out.push(`Same profile photo as ${photoMatch.name || 'another host'}.`);
        const phone = phoneByUser[h.user_id];
        const namePhone = phone && norm(h.name) && others.find((o) => norm(o.name) === norm(h.name) && phoneByUser[o.user_id] === phone);
        if (namePhone) out.push(`Same name and phone as ${namePhone.name || 'another host'}.`);
        if (h.id_features) {
          const cmp = compareIdFeatures(h.id_features, others);
          if (cmp.flags.length) out.push(`ID commonality score ${cmp.score}/100 (${cmp.confidence} confidence, baseline ${cmp.baseline_size} approved): ${cmp.flags.join('; ')}. ${cmp.note}`);
          else out.push(`ID commonality: no flags (${cmp.confidence} confidence, baseline ${cmp.baseline_size} approved).`);
        } else if (Array.isArray(h.id_fake_flags) && h.id_fake_flags.length) {
          out.push(`ID flags: ${h.id_fake_flags.join('; ')}`);
        }
        if (!out.length && h.possible_duplicate_of) out.push('Flagged as a possible duplicate host.');
        if (out.length) flags[h.id] = out;
      });
      setFlagsById(flags);
      setRows(queue || []);
    }).catch(() => setRows([]));
  }, [tick]);
  return (
    <>
      <div className="admin-head"><div><h1>ID checks</h1><p className="muted" style={{ margin: 0 }}>Hosts waiting for their ID to be checked, oldest first. Photos are private and deleted after your decision.</p></div></div>
      {rows === null ? <p>Loading…</p> : !rows.length
        ? <div className="empty"><p>No IDs waiting. New ones appear here when hosts send them from their dashboard.</p></div>
        : <ul className="idc-list">{rows.map((h) => <Check key={h.id} host={h} flags={flagsById[h.id] || []} onDone={() => setTick((t) => t + 1)} />)}</ul>}
    </>
  );
}
