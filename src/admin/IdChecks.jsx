import { useEffect, useState } from 'react';
import { supabase, run, privateIdUrl, deletePrivateIds } from '../lib/supabase';
import { formatDate } from '../lib/format';
import { ID_TYPES } from '../lib/content';
import { hostPlace } from '../lib/rwanda';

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

function Check({ host, onDone }) {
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
  useEffect(() => {
    run(supabase.from('hosts').select('id, name, photo_url, town, district, area, id_type, id_front_path, id_back_path, id_selfie_path, id_submitted_at, vet_profile, vet_liveness, vet_safety')
      .eq('id_status', 'submitted').order('id_submitted_at')).then(setRows).catch(() => run(supabase.from('hosts').select('id, name, photo_url, town, district, area, id_type, id_front_path, id_selfie_path, id_submitted_at, vet_profile, vet_liveness, vet_safety').eq('id_status','submitted').order('id_submitted_at')).then(setRows).catch(()=>setRows([])));
  }, [tick]);
  return (
    <>
      <div className="admin-head"><div><h1>ID checks</h1><p className="muted" style={{ margin: 0 }}>Hosts waiting for their ID to be checked, oldest first. Photos are private and deleted after your decision.</p></div></div>
      {rows === null ? <p>Loading…</p> : !rows.length
        ? <div className="empty"><p>No IDs waiting. New ones appear here when hosts send them from their dashboard.</p></div>
        : <ul className="idc-list">{rows.map((h) => <Check key={h.id} host={h} onDone={() => setTick((t) => t + 1)} />)}</ul>}
    </>
  );
}
