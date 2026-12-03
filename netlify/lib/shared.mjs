// Shared helpers for the server functions. Runs on Netlify's servers only, never in the browser.
import { createClient } from '@supabase/supabase-js';

export const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export function env() {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
    .trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  return {
    supabaseUrl,
    serviceKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    siteUrl: (process.env.SITE_URL || process.env.URL || '').replace(/\/+$/, ''),
  };
}

export const admin = (e) => createClient(e.supabaseUrl, e.serviceKey, { auth: { persistSession: false } });
