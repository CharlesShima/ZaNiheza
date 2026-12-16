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
