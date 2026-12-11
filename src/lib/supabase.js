import { createClient } from '@supabase/supabase-js';

// Clean up common copy-paste mistakes: spaces, a trailing slash, or the /rest/v1 ending
const url = (import.meta.env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isConfigured = Boolean(url && key);
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key');

// Only the preview build replaces this with a pretend checkout
export const demoCheckout = null;
export const demoSignIn = null;
export const resetDemo = null;
export const demoAiMatch = null;

export async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// Shrinks photos before upload: max 2000 px wide, saved as WebP (keeps transparency for logos).
// A 6 MB phone photo usually becomes 200 to 400 KB, so pages load much faster.
async function shrink(file, maxWidth = 2000, quality = 0.82) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { return file; }
  const scale = Math.min(1, maxWidth / bitmap.width);
  if (scale === 1 && file.size < 300 * 1024) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob || blob.size >= file.size) return file;
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type.split('/')[1] || 'img';
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.${ext}`, { type: blob.type });
}

export async function uploadImage(original, folder = 'uploads') {
  const file = await shrink(original);
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
  const path = `${folder}/${Date.now()}-${safe}`;
  const { error } = await supabase.storage.from('media').upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

// Public URL for a file in the site-media bucket (About page photos, press logos).
// The URL is built from the configured Supabase project at runtime, so no
// project URL is hardcoded here.
export function siteMediaUrl(path) {
  return supabase.storage.from('site-media').getPublicUrl(path).data.publicUrl;
}

// Host ID photos: a PRIVATE folder (host-ids/<user id>/...) only the host and the ZaNiheza team can open
export async function uploadPrivateId(original, userId, label) {
  const file = await shrink(original);
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${userId}/${label}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('host-ids').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}
export async function privateIdUrl(path) {
  const { data, error } = await supabase.storage.from('host-ids').createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}
export async function deletePrivateIds(paths) {
  const list = paths.filter(Boolean);
  if (list.length) await supabase.storage.from('host-ids').remove(list);
}
