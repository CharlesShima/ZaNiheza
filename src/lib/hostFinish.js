// Host finish flow (Charles, 15 Dec 2026): the Today checklist ends with
// Preview your host profile, then Add your first video and images on that
// profile. It cannot complete until the owner has previewed the page and
// added at least one gallery video and one gallery image. Profile and cover
// photos never count as gallery media.

const isVideoUrl = (u = '') => /\.(mp4|webm|mov)(\?|$)/i.test(u);
const isImageUrl = (u = '') => /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(u);

export const hostPreviewKey = (hostId) => `zn_host_previewed_${hostId}`;

export function markHostPreviewed(hostId) {
  if (!hostId) return;
  try { localStorage.setItem(hostPreviewKey(hostId), '1'); } catch { /* private mode */ }
}

export function hasPreviewedHost(hostId) {
  if (!hostId) return false;
  try { return localStorage.getItem(hostPreviewKey(hostId)) === '1'; } catch { return false; }
}

// Security passed (Charles, 15 Dec 2026): ID approved by the team (not
// merely submitted), live selfie done, safety pledge agreed. vet_id mirrors
// id_status = 'approved' in the database trigger.
export function hostSecurityState(host) {
  const liveDone = Boolean(host?.vet_liveness || host?.liveness_at);
  const pledgeDone = Boolean(host?.vet_safety || host?.safety_pledge_at);
  // Auto-pass: an already-approved host with selfie + pledge has passed,
  // even if an ID flag lags behind the record.
  const idApproved = host?.id_status === 'approved' || Boolean(host?.vet_id)
    || (host?.status === 'approved' && liveDone && pledgeDone);
  const idChecking = !idApproved && host?.id_status === 'submitted';
  return { idApproved, liveDone, pledgeDone, idChecking, passed: idApproved && liveDone && pledgeDone };
}

// Today sequence (Charles, 15 Dec 2026), so a new account is never
// overwhelmed and never shows 0 0 0:
//   Stage 1 — new/incomplete or security not passed: checklist only.
//   Stage 2 — security passed + profile finished: Create something to host.
//   Stage 3 — hosting/using the account with real activity (> 0 views,
//             bookings, reviews…): stats/overview sections appear.
export function hostTodayStage({ profileComplete, securityPassed, hasRealActivity }) {
  if (!profileComplete || !securityPassed) return 1;
  return hasRealActivity ? 3 : 2;
}

// Any real number worth showing? Views, followers, bookings, revenue,
// reviews, upcoming offerings, payouts due. All zeros = not yet.
export function hostHasRealActivity({ analytics, upcoming = 0, seats = 0, reviews = 0, payoutsDue = 0 } = {}) {
  const d = analytics || {};
  const views = [d.page?.views, d.trips?.views, d.events?.views]
    .reduce((s, x) => s + (Number(x) || 0), 0);
  const bookingCount = Object.values(d.bookings || {}).reduce((s, x) => s + (Number(x) || 0), 0);
  const revenue = (d.revenue_by_type || []).reduce((s, r) => s + (Number(r.amount) || 0), 0);
  return views > 0
    || (Number(d.followers) || 0) > 0
    || bookingCount > 0
    || revenue > 0
    || upcoming > 0
    || seats > 0
    || reviews > 0
    || payoutsDue > 0;
}

// Gallery media only: album entries plus the legacy host gallery, minus the
// profile/cover photos so those never satisfy the first-video/photos steps.
export function hostMediaState(host, albums = []) {
  const albumUrls = (albums || []).flatMap((a) => (a.photos || []).map((p) => p.url)).filter(Boolean);
  const notProfileOrCover = (u) => u && u !== host?.photo_url && u !== host?.cover_url;
  const galleryUrls = (host?.gallery || []).filter(notProfileOrCover);
  const urls = [...albumUrls, ...galleryUrls];
  return {
    hasVideo: urls.some(isVideoUrl),
    hasPhoto: urls.some(isImageUrl),
  };
}
