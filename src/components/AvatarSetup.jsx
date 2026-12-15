import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

export const LINKUP_AVATARS = [
  ['nightlife-woman', 'Young woman, nightlife', '/avatars/creator-woman.svg'],
  ['foodie-man', 'Young man, foodies', '/avatars/foodie-man.svg'],
  ['culture-woman', 'Young woman, culture', '/avatars/culture-woman.svg'],
  ['hiker-man', 'Young man, hikers', '/avatars/explorer-man.svg'],
  ['posh-woman', 'Young woman, posh', '/avatars/posh-woman.svg'],
  ['coffee-man', 'Young man, coffee', '/avatars/coffee-man.svg'],
  ['creator-woman', 'Young woman, creators', '/avatars/creator-woman.svg'],
  ['explorer-man', 'Young man, explorer', '/avatars/explorer-man.svg'],
];

export default function AvatarSetup({ compact = false }) {
  const { user, profile, refresh } = useAuth();
  const [name, setName] = useState('');
  const [key, setKey] = useState('nightlife-woman');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    setName(profile?.avatar_name || localStorage.getItem('zn-avatar-name') || '');
    setKey(profile?.avatar_key || localStorage.getItem('zn-avatar-key') || 'nightlife-woman');
  }, [profile]);
  async function save() {
    localStorage.setItem('zn-avatar-name', name.trim());
    localStorage.setItem('zn-avatar-key', key);
    if (!user) { setMsg('Saved on this device. Join free to sync your avatar.'); return; }
    const { error } = await supabase.from('profiles').update({ avatar_name: name.trim() || null, avatar_key: key }).eq('id', user.id);
    setMsg(error ? error.message : `Your avatar is ${name.trim() || 'ready'}.`);
    if (!error) refresh?.();
  }
  return (
    <div className={compact ? '' : 'card'}>
      <h2>Set up avatar for Link Me Up</h2><p>Would you like friends to find you when you attend events? Opt in to Link Me Up, then choose your avatar for Link Me Up.</p>
      <p>Adult young-person avatar, not a child and not a letter. This lives on your profile and appears when you Link Up.</p>
      <div className="linkup-avatars">{LINKUP_AVATARS.map(([k, label, src]) => (
        <button key={k} type="button" className={key === k ? 'is-on' : ''} onClick={() => setKey(k)}>
          <img src={src} alt="" /><span>{label}</span>
        </button>))}</div>
      <label>Avatar name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Lagos Ada" maxLength="32" /></label>
      <button type="button" className="btn btn--navy" onClick={save}>Save avatar</button>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
