import { CONTENT_DEFAULTS } from './content';
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isConfigured } from './supabase';

export const DEFAULT_SETTINGS = {
  site_name: 'ZaNiheza',
  logo_url: null,
  hero_image_url: null,
  hero_position: 'center 30%',
  hero_title: 'Life happens together.',
  hero_subtitle: 'ZaNiheza turns feeling alone in a new place into real connection — young local hosts, small meetups, trips, and the hidden gems only locals know.',
  about_text: 'ZaNiheza is the social planning app for real-life hangouts. Ineza matches you with people who share your vibe. Join the plan, chat, and link up in person, with youth local hosts when you want a guide.',
  email: 'muraho@zaniheza.com',
  whatsapp: '250787426884',
  phone: '+250 787 426 884',
  whatsapp_community_url: null,
  instagram_url: 'https://www.instagram.com/zaniheza/',
  instagram_handle: '@zaniheza',
  linkedin_url: 'https://www.linkedin.com/company/zanihezainc',
  tiktok_url: 'https://www.tiktok.com/@zanihezatravel',
  content: {},
};

const SettingsContext = createContext({ settings: DEFAULT_SETTINGS, reload: () => {} });

const CACHE_KEY = 'zn-settings-v4';
function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch { return {}; }
}

export function SettingsProvider({ children }) {
  // Show the last known logo, hero photo and texts instantly, then refresh from the database
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...readCache() }));

  const reload = async () => {
    if (!isConfigured) return;
    const { data } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
    if (data) {
      const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== null && v !== ''));
      setSettings({ ...DEFAULT_SETTINGS, ...clean });
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(clean)); } catch { /* private mode */ }
    }
  };

  useEffect(() => { reload(); }, []);

  return <SettingsContext.Provider value={{ settings, reload }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);

// Page text: admin-edited wording, falling back to the defaults in content.js
export function useContent() {
  const { settings } = useSettings();
  return { ...CONTENT_DEFAULTS, ...Object.fromEntries(Object.entries(settings.content || {}).filter(([, v]) => v)) };
}
