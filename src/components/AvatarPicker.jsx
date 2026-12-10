import { AVATARS, suggestedActivity } from '../lib/avatars';

// Pick an illustrated avatar: a person doing an activity, never a symbol, never a face.
// One per person, not per community — the same avatar shows in every community they join.
// The member picks the version themselves; we never guess or assign gender.
// `interests` only highlights a suggested activity; nothing is saved until they tap one.
export default function AvatarPicker({ value, onChange, interests }) {
  const suggested = suggestedActivity(interests);
  return (
    <div className="avatar-picker">
      <div className="avatar-picker__grid" role="group" aria-label="Choose an illustrated avatar">
        {AVATARS.map((a) => (
          <button
            key={a.key}
            type="button"
            className={`avatar-opt${value === a.key ? ' is-on' : ''}${suggested === a.activity ? ' is-suggested' : ''}`}
            aria-pressed={value === a.key}
            onClick={() => onChange(value === a.key ? null : a.key)}
          >
            <img src={a.src} alt="" />
            <span>{a.label}</span>
            <small>{a.gender === 'woman' ? 'Woman' : 'Man'}</small>
            {suggested === a.activity && <em>Suggested for you</em>}
          </button>
        ))}
      </div>
      <p className="small muted" style={{ margin: '.5rem 0 0' }}>An illustration, not a photo — and never a fake face. It shows the same in every community you join, and you can change it anytime in your profile.</p>
    </div>
  );
}
