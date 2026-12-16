// Server-state host onboarding resume (Charles, 15 Dec 2026).
// A host can start on web and continue on phone (QR selfie handoff), so the
// next step must come from the saved host record, never from localStorage on
// the device where they started. Order: profile -> ID -> live selfie ->
// safety pledge -> optimize host profile.
//
// Submitted ID takes precedence over any stale profile-complete flag
// (vet_profile / profile_done). Charles's test record had
// photo/about/languages/categories and ID waiting, yet the flag was unchecked
// and phone resume landed on Step 1. Nobody redoes saved steps: derive
// completeness from the saved fields themselves.
export function hostResumeState(host) {
  if (!host) {
    return { next: 'profile', profileSubmitted: false, idSubmitted: false, liveDone: false, pledgeDone: false, complete: false };
  }
  // ID evidence in the record itself, not only the status string: a saved
  // front path or submission time means the ID step is done (unless the team
  // sent it back, which clears the paths and sets status rejected).
  const idSubmitted = host.id_status !== 'rejected' && Boolean(
    ['submitted', 'approved'].includes(host.id_status)
    || host.id_front_path
    || host.id_submitted_at
    || host.vet_id,
  );
  const liveDone = Boolean(host.vet_liveness || host.liveness_at);
  const pledgeDone = Boolean(host.vet_safety || host.safety_pledge_at);
  // Profile submitted = the onboarding form saved the essentials. Derive it
  // from saved fields (name, place, host categories, photo/about/languages),
  // never from the vet_profile flag alone, which can lag behind the record.
  const hasPlace = Boolean(host.district || host.town || host.area || host.province);
  const hasCategories = Array.isArray(host.formats) && host.formats.length > 0;
  const hasAbout = Boolean(host.tagline?.trim() || host.bio?.trim());
  const hasPhoto = Boolean(host.photo_url);
  const hasLanguages = Array.isArray(host.languages) && host.languages.length > 0;
  const profileSubmitted = Boolean(
    host.name?.trim()
    && hasPlace
    && hasCategories
    && (hasAbout || hasPhoto || hasLanguages),
  ) || Boolean(host.vet_profile);
  let next = 'optimize';
  // ID submitted wins over profile flags: straight to live selfie.
  if (idSubmitted && !liveDone) next = 'selfie';
  else if (!profileSubmitted && !idSubmitted && !liveDone) next = 'profile';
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
