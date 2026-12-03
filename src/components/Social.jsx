import { useSettings } from '../lib/settings';

const P = { width: 20, height: 20, viewBox: '0 0 24 24', 'aria-hidden': 'true' };
const Instagram = () => (
  <svg {...P} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);
const TikTok = () => (
  <svg {...P} fill="currentColor"><path d="M16.6 2h-3.3v13.1a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V8.9a6.2 6.2 0 1 0 5.3 6.2V8.4a7.6 7.6 0 0 0 4.4 1.4V6.5a4.4 4.4 0 0 1-4.4-4.5z" /></svg>
);
const LinkedIn = () => (
  <svg {...P} fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4z" /></svg>
);

// Instagram, TikTok and LinkedIn icons. Links come from Admin > Website settings.
export default function Social({ className = 'social-icons' }) {
  const { settings } = useSettings();
  const list = [
    ['Instagram', settings.instagram_url, <Instagram key="i" />],
    ['TikTok', settings.tiktok_url, <TikTok key="i" />],
    ['LinkedIn', settings.linkedin_url, <LinkedIn key="i" />],
  ].filter(([, url]) => url);
  if (!list.length) return null;
  return (
    <div className={className}>
      {list.map(([name, url, icon]) => (
        <a key={name} href={url} target="_blank" rel="noreferrer" aria-label={`ZaNiheza on ${name}`} title={name}>{icon}</a>
      ))}
    </div>
  );
}
