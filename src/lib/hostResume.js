// Server-state host onboarding resume (Charles, 15 Dec 2026).
// A host can start on web and continue on phone (QR selfie handoff), so the
// next step must come from the saved host record, never from localStorage on
// the device where they started. Order: profile -> ID -> live selfie ->
// safety pledge -> optimize host profile.
export function hostResumeState(host) {
  if (!host) {
    return { next: 'profile', profileSubmitted: false, idSubmitted: false, liveDone: false, pledgeDone: false, complete: false };
  }
  const idSubmitted = ['submitted', 'approved'].includes(host.id_status);
  const liveDone = Boolean(host.vet_liveness || host.liveness_at);
  const pledgeDone = Boolean(host.vet_safety || host.safety_pledge_at);
  // Profile step submitted = the onboarding form saved a host record with the
  // essentials. A missing photo (vet_profile false) does not send them back to
  // Step 1 once later steps are submitted; photo is finished in Optimize.
  const profileSubmitted = Boolean(
    host.name?.trim()
    && (host.district || host.town)
    && (host.formats || []).length
    && (host.tagline?.trim() || host.bio?.trim()),
  );
  let next = 'optimize';
  if (!profileSubmitted && !idSubmitted && !liveDone) next = 'profile';
  else if (!idSubmitted) next = 'id';
  else if (!liveDone) next = 'selfie';
  else if (!pledgeDone) next = 'pledge';
  return { next, profileSubmitted, idSubmitted, liveDone, pledgeDone, complete: next === 'optimize' };
}

export const HOST_RESUME_LABEL = {
  profile: 'Profile',
  id: 'Your ID',
  selfie: 'Live selfie check',
  pledge: 'Safety pledge',
  optimize: 'Optimize your host profile',
};
