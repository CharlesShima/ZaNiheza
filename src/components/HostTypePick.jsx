import { useState } from 'react';
import { PictoHostCreator, PictoHostCulinary, PictoHostDj, PictoHostGuide } from './Icons';

export const HOST_TYPE_TILES = [
  ['Local Guides', PictoHostGuide, 'Show places and stories'],
  ['DJs', PictoHostDj, 'Music and nightlife'],
  ['Travel Creators', PictoHostCreator, 'Film and create together'],
  ['Culinary Hosts', PictoHostCulinary, 'Food and family recipes'],
];

// How you'd host (Charles phone test, 15 Dec 2026): pick up to 2, with
// pictograms. A third tap explains instead of silently adding.
export default function HostTypePick({ value = [], onChange }) {
  const [msg, setMsg] = useState('');
  const selected = value.slice(0, 2);
  function toggle(name) {
    if (selected.includes(name)) { setMsg(''); onChange(selected.filter((x) => x !== name)); return; }
    if (selected.length >= 2) {
      setMsg(`Pick up to 2. You chose ${selected.join(' and ')}. Tap one to remove it, then choose ${name}.`);
      return;
    }
    setMsg('');
    onChange([...selected, name]);
  }
  return (
    <fieldset className="host-type-pick">
      <legend>How you’d host <span className="hint">(pick up to 2)</span></legend>
      <div className="host-type-tiles" role="group" aria-label="How you would host, pick up to 2">
        {HOST_TYPE_TILES.map(([name, Icon, text]) => {
          const on = selected.includes(name);
          return (
            <button key={name} type="button" aria-pressed={on} onClick={() => toggle(name)}>
              <span className="host-type-tile__icon" aria-hidden="true"><Icon /></span>
              <span className="host-type-tile__text"><b>{name}</b><small>{text}</small></span>
              <span className="host-type-tile__check" aria-hidden="true">{on ? '✓' : ''}</span>
            </button>
          );
        })}
      </div>
      <p className="small muted" style={{ margin: '.45rem 0 0' }}>{selected.length} of 2 chosen{selected.length ? `: ${selected.join(' · ')}` : ''}</p>
      {msg && <p className="note host-type-pick__msg" role="status">{msg}</p>}
    </fieldset>
  );
}
