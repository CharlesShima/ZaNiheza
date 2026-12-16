import { useState } from 'react';
import { supabase, run } from '../lib/supabase';
import ConfirmButton from '../components/ConfirmButton';
import { hostSecurityState } from '../lib/hostFinish';

// Admin > Hosts > Edit: once the security checks are done, pass the host in
// the backend in one action (Charles, 15 Dec 2026). Individual checks stay
// listed here for audit; the host only ever sees "Security passed".
export default function HostSecurity({ row, reload, setNotice }) {
  const [err, setErr] = useState('');
  const security = hostSecurityState(row);
  const checks = [
    ['Application sent', row.vet_application],
    ['Profile complete', row.vet_profile],
    ['ID checked by ZaNiheza', security.idApproved],
    ['Live selfie check', security.liveDone],
    ['Safety pledge agreed', security.pledgeDone],
  ];
  const passed = security.passed && row.status === 'approved';

  async function passSecurity() {
    setErr('');
    const patch = {
      id_status: 'approved',
      id_note: null,
      id_reviewed_at: new Date().toISOString(),
      vet_application: true,
      vet_profile: true,
      vet_id: true,
      vet_liveness: true,
      vet_safety: true,
      status: 'approved',
      // The decision is kept; the ID photos are deleted, as promised to hosts.
      id_front_path: null,
      id_back_path: null,
      id_selfie_path: null,
    };
    try {
      const res = await run(supabase.from('hosts').update(patch).eq('id', row.id).select('id'));
      if (!res?.length) throw new Error('Nothing was saved: you may not have permission to pass this host.');
    } catch (e) {
      // Older database without id_back_path / id_reviewed_at: retry without them.
      if (!/id_back_path|id_reviewed_at/.test(e.message || '')) { setErr(e.message); throw e; }
      const { id_back_path, id_reviewed_at, ...fallback } = patch;
      const res = await run(supabase.from('hosts').update(fallback).eq('id', row.id).select('id'));
      if (!res?.length) { setErr('Nothing was saved: you may not have permission to pass this host.'); throw new Error('Not saved'); }
    }
    setNotice(`Security passed: ${row.name} is an approved host. Create something to host is unlocked for them.`);
    await reload();
  }

  return (
    <div className="dup-box" role="status">
      <p style={{ margin: 0 }}>
        <b>{passed ? '✓ Security passed.' : 'Security checks.'}</b>{' '}
        {checks.map(([label, ok]) => `${ok ? '✓' : '○'} ${label}`).join('   ')}
      </p>
      {!passed && (
        <>
          <p className="small muted" style={{ margin: 0 }}>
            Pass security only once you have checked this host. It approves their ID, completes verification,
            makes their page live and unlocks Create something to host. The host sees one line: “Security passed”.
          </p>
          <ConfirmButton
            className="btn btn--small btn--navy"
            question={`Pass security and approve ${row.name} as a host?`}
            yes="Pass security"
            onConfirm={passSecurity}
          >
            Pass security / Approve host
          </ConfirmButton>
        </>
      )}
      {err && <p className="form-error">{err}</p>}
    </div>
  );
}
