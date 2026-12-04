import { useState } from 'react';
import { supabase } from '../lib/supabase';
import ConfirmButton from '../components/ConfirmButton';

// Shown at the top of a host's edit form when they look like a second application from the same person
export default function HostDuplicate({ row, reload, setNotice }) {
  const [err, setErr] = useState('');
  if (!row.possible_duplicate_of || row.status === 'rejected') return null;
  async function merge() {
    setErr('');
    const { error } = await supabase.rpc('admin_merge_hosts', { p_keep: row.possible_duplicate_of, p_drop: row.id });
    if (error) throw error;
    setNotice(`Merged: ${row.name}’s second application is archived, and anything it had was moved to the first one.`);
    await reload();
  }
  return (
    <div className="dup-box" role="status">
      <p style={{ margin: 0 }}><b>Possible duplicate.</b> This looks like a second application from <b>{row.duplicate_name}</b> (same name, and the same district or photo, from a different account). Compare their emails and photos before merging.</p>
      <p className="small muted" style={{ margin: 0 }}>Merge keeps the first application, moves any Trips, events, bookings and reviews from this one onto it, and archives this application and its account.</p>
      <ConfirmButton className="btn btn--small btn--navy" question="Merge into the first application?" yes="Merge" onConfirm={merge}>Merge into the first application</ConfirmButton>
      {err && <p className="form-error">{err}</p>}
    </div>
  );
}
