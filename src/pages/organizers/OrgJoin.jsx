import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import OrgLink from '../../components/OrgLink';
import { orgPath } from '../../lib/organizerSite';
import Seo from '../../components/Seo';
import AuthPanel from '../../components/AuthPanel';
import PhotoField from '../../components/PhotoField';
import GalleryField from '../../components/GalleryField';
import { Loading } from '../../components/Common';
import { useAuth } from '../../lib/auth';
import { useAsync } from '../../lib/useAsync';
import { getMyOrganizer, saveOrganizer } from '../../lib/api';
import { TOWNS } from '../../lib/content';
import { CURRENCIES } from '../../components/EventForm';

export const ORG_TYPES = [
  ['cafe', 'Café or restaurant', 'Coffee mornings, food nights'],
  ['bar', 'Bar or lounge', 'Music, quiz nights, rooftops'],
  ['hotel', 'Hotel or hostel', 'Events for your guests and locals'],
  ['space', 'Event space or gallery', 'Exhibitions, workshops, shows'],
  ['club', 'Club or community group', 'Run clubs, book clubs, sports'],
  ['other', 'Something else', 'Tell us in the next step'],
];
const STEPS = ['Your place', 'Business details', 'Contact and payouts', 'Photos and events'];

// Organizers have their own sign-up: 4 short steps, then ZaNiheza verifies the business
export default function OrgJoin() {
  const { user, profile, loading } = useAuth();
  const [params] = useSearchParams();
  const mine = useAsync(() => (user ? getMyOrganizer(user.id).catch(() => null) : Promise.resolve(null)), [user?.id]);
  const [step, setStep] = useState(0);
  const [v, setV] = useState({
    type: ORG_TYPES.some(([k]) => k === params.get('type')) ? params.get('type') : 'cafe',
    name: '', registration_no: '', website: '', address: '', town: 'Kigali', district: '', capacity: '',
    contact_name: '', contact_role: '', phone: '', payout_method: 'Business bank account', currency: 'RWF',
    logo_url: '', cover_url: '', gallery: [], about: '', events_note: '', open_to_cohost: true,
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  const ev = (k) => (e) => set(k)(e.target.type === 'checkbox' ? e.target.checked : e.target.value);

  if (loading || mine.loading) return <div className="container section"><Loading /></div>;
  if (mine.data) return <Navigate to={orgPath('/dashboard')} replace />;
  if (!user) {
    return (
      <section className="section container" style={{ maxWidth: 560 }}>
        <Seo title="Organizer sign-up" description="List your venue’s events on ZaNiheza." />
        <h1>Bring travelers to your place</h1>
        <p className="lead">First, sign in or join free. Then four short steps about your venue or group.</p>
        <div className="card"><AuthPanel next={orgPath('/join')} big /></div>
      </section>
    );
  }

  function next() {
    setErr('');
    if (step === 1 && (!v.name.trim() || !v.address.trim())) { setErr('Add the name travelers will see and your address.'); return; }
    if (step === 2 && (!v.contact_name.trim() || !v.phone.trim())) { setErr('Add a contact person and a phone number.'); return; }
    if (step === 3) { submit(); return; }
    setStep((s) => s + 1); window.scrollTo(0, 0);
  }
  async function submit() {
    setBusy(true);
    try {
      const { events_note: note, ...rest } = v;
      await saveOrganizer(user.id, {
        ...rest, name: v.name.trim(), capacity: v.capacity ? Number(v.capacity) : null,
        about: [v.about.trim(), note.trim() && `Events we host: ${note.trim()}`].filter(Boolean).join('\n\n') || null,
        contact_name: v.contact_name.trim() || profile?.full_name || null,
      });
      setStep(4);
    } catch (e) { setErr(`Not sent: ${e.message}`); }
    setBusy(false);
  }

  return (
    <div className="org-join">
      <Seo title="Organizer sign-up" noindex />
      <aside className="org-join__side">
        <h1>Bring travelers to your place</h1>
        <p>For venues, cafés, hotels, hostels and community groups that host events. Four short steps, then we verify you.</p>
        <ol>{STEPS.map((s, i) => <li key={s} className={i === step ? 'is-on' : i < step ? 'is-done' : ''}><span>{i + 1}</span>{s}</li>)}</ol>
        <small>Signed in as {user.email}. Organizer accounts are separate from traveler and host profiles.</small>
      </aside>
      <main className="org-join__main">
        {step < 4 && <p className="org-join__kicker">Step {step + 1} of 4</p>}
        {step === 0 && (
          <section className="stack">
            <h2>What kind of place or group are you?</h2>
            <div className="org-types" role="radiogroup" aria-label="Type">
              {ORG_TYPES.map(([k, label, hint]) => (
                <button key={k} type="button" role="radio" aria-checked={v.type === k} className={v.type === k ? 'is-on' : ''} onClick={() => set('type')(k)}><b>{label}</b><span>{hint}</span></button>
              ))}
            </div>
          </section>
        )}
        {step === 1 && (
          <section className="form stack">
            <h2>Business details</h2>
            <label>Name travelers will see<input value={v.name} onChange={ev('name')} placeholder="e.g. Inzora Rooftop Café" /></label>
            <div className="form-grid">
              <label>Business registration number <span className="hint">(clubs and groups can skip this; we’ll call you)</span><input value={v.registration_no} onChange={ev('registration_no')} /></label>
              <label>Website or Instagram<input value={v.website} onChange={ev('website')} /></label>
            </div>
            <label>Street address<input value={v.address} onChange={ev('address')} placeholder="Street, building" /></label>
            <div className="form-grid">
              <label>Town<select value={v.town} onChange={ev('town')}>{TOWNS.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label>District<input value={v.district} onChange={ev('district')} placeholder="e.g. Gasabo" /></label>
              <label>Capacity (people)<input type="number" min="1" value={v.capacity} onChange={ev('capacity')} /></label>
            </div>
          </section>
        )}
        {step === 2 && (
          <section className="form stack">
            <h2>Who we talk to, and how you get paid</h2>
            <div className="form-grid">
              <label>Contact person<input value={v.contact_name} onChange={ev('contact_name')} placeholder={profile?.full_name || 'Full name'} /></label>
              <label>Their role<input value={v.contact_role} onChange={ev('contact_role')} placeholder="Owner, manager…" /></label>
              <label>Phone<input type="tel" value={v.phone} onChange={ev('phone')} placeholder="+250 …" /></label>
              <label>Payouts for paid events<select value={v.payout_method} onChange={ev('payout_method')}><option>Business bank account</option><option>Mobile money merchant code</option></select></label>
              <label>Ticket currency<select value={v.currency} onChange={ev('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            </div>
            <p className="small muted" style={{ margin: 0 }}>Most venues sell in Rwandan francs (RWF); you can change this for any event. Paid to the business, not a person. We’ll ask for the account details when you have your first paid event. Free events need nothing.</p>
          </section>
        )}
        {step === 3 && (
          <section className="form stack">
            <h2>Show travelers your place</h2>
            <div className="form-grid">
              <PhotoField label="Logo" value={v.logo_url} onChange={set('logo_url')} userId={user.id} round={false} />
              <PhotoField label="Cover photo" value={v.cover_url} onChange={set('cover_url')} userId={user.id} round={false} />
            </div>
            <GalleryField value={v.gallery} featured={v.cover_url || v.gallery[0]} onChange={set('gallery')} onFeature={set('cover_url')} userId={user.id} />
            <label>About your place<textarea value={v.about} onChange={ev('about')} placeholder="A few lines: the vibe, what you serve, who comes" /></label>
            <label>Events you’d host<input value={v.events_note} onChange={ev('events_note')} placeholder="Live music, coffee mornings, workshops…" /></label>
            <label className="check org-cohost"><input type="checkbox" checked={v.open_to_cohost} onChange={ev('open_to_cohost')} /> <span><b>Open to co-hosting with ZaNiheza youth hosts</b><br /><span className="small muted">A local host leads the evening and welcomes travelers; you provide the space.</span></span></label>
          </section>
        )}
        {step === 4 && (
          <section className="card stack">
            <h2>Thanks, we’re verifying you</h2>
            <p style={{ margin: 0 }}>We’ll call {v.contact_name || 'you'} within 2 working days to confirm your details. Meanwhile your dashboard is ready and you can draft your first event.</p>
            <OrgLink className="btn btn--amber" to="/dashboard" style={{ justifySelf: 'start' }}>Go to my organizer dashboard</OrgLink>
          </section>
        )}
        {err && <p className="form-error" role="alert">{err}</p>}
        {step < 4 && (
          <div className="org-join__actions">
            {step > 0 && <button type="button" className="btn btn--outline" onClick={() => setStep((s) => s - 1)}>Back</button>}
            <button type="button" className="btn btn--navy" disabled={busy} onClick={next}>{busy ? 'Sending…' : step === 3 ? 'Send for verification' : 'Continue'}</button>
          </div>
        )}
      </main>
    </div>
  );
}
