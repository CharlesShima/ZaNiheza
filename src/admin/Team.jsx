import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

// Only ZaNiheza staff (advisor or admin). Travelers and hosts have their own tabs.
export default function Team() {
  const { profile } = useAuth();
  const [rows, setRows] = useState([]);
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => supabase.from('profiles').select('*').in('role', ['advisor', 'admin']).order('created_at').then(({ data }) => setRows(data || []));
  useEffect(() => { load(); }, []);

  async function setRole(id, role) {
    const { error } = await supabase.from('profiles').update({ role }).eq('id', id);
    if (error) setMsg(`Not saved: ${error.message}`);
    load();
  }

  async function addMember(e) {
    e.preventDefault();
    setMsg('');
    const { data } = await supabase.from('profiles').select('id, role, full_name').eq('email', email.trim().toLowerCase()).maybeSingle();
    if (!data) { setMsg('No account with that email yet. Ask them to join on the website first (or invite them in Supabase), then add them here.'); return; }
    if (data.role !== 'traveler') { setMsg('They are already on the team.'); return; }
    await setRole(data.id, 'advisor');
    setEmail('');
    setMsg(`${data.full_name || 'They'} can now use the admin as an advisor.`);
  }

  return (
    <div>
      <div className="admin-head"><div><h1>Team <span className="count-pill">{rows.length}</span></h1><p className="muted" style={{ margin: '.3rem 0 0' }}>ZaNiheza staff only. Travelers and hosts are in their own tabs.</p></div></div>
      <form className="card" onSubmit={addMember} style={{ display: 'flex', gap: '.75rem', alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
        <label style={{ flex: '1 1 260px' }}>Add a team member by email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></label>
        <button className="btn btn--navy">Make advisor</button>
        {msg && <p className="note" role="status" style={{ flexBasis: '100%', margin: 0 }}>{msg}</p>}
      </form>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td data-label="Name">{r.full_name || '-'}</td>
                <td data-label="Email">{r.email}</td>
                <td data-label="Role">
                  <select value={r.role} disabled={r.id === profile.id} onChange={(e) => setRole(r.id, e.target.value)} aria-label={`Role for ${r.email}`}>
                    <option value="advisor">advisor</option>
                    <option value="admin">admin</option>
                    <option value="traveler">remove from team</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small" style={{ marginTop: '1rem' }}>Advisors manage Trips, hosts, bookings and enquiries. Admins can also delete items, edit website settings and change the team.</p>
    </div>
  );
}
