import { useEffect, useRef, useState } from 'react';
import { connectionInfo } from '../lib/offline';
import { useSearchParams } from 'react-router-dom';
import { Lightbox } from './PhotoGallery';
import { uploadImage } from '../lib/supabase';
import { deleteAlbum, getAlbums, saveAlbum, syncGallery } from '../lib/api';
import { useAuth } from '../lib/auth';
import ConfirmButton from './ConfirmButton';
import { PictoAlbum, PictoComment, PictoDelete, PictoEdit, PictoHeart, PictoPhoto, PictoPlus, PictoSave, PictoShare, PictoVideo } from './Icons';
const isVideo = (u='') => /\.(mp4|webm|mov)(\?|$)/i.test(u);
const Media = ({p,full}) => isVideo(p.url) ? <video src={p.url} muted={!full} loop autoPlay={!connectionInfo().slow && connectionInfo().online} playsInline controls={!!full || connectionInfo().slow} preload="metadata" /> : <img src={p.url} alt={p.caption||''} loading="lazy" />;

const MAX_PHOTOS = 20;

// Someone's albums on their public page: each with a title and photos with captions. Tap a photo for the slider.
export function AlbumsView({ albums = [], ownerId = null, onMediaChange = null }) {
  const { user, host, profile, refresh } = useAuth();
  const [params] = useSearchParams();
  const [open, setOpen] = useState(null); // { album, index }
  const [all, setAll] = useState({});
  const [editing, setEditing] = useState(false);
  const [manage, setManage] = useState(false);
  const [local, setLocal] = useState(null);
  const [sheet, setSheet] = useState(false);
  const [liked, setLiked] = useState({}); const [saved, setSaved] = useState({}); const [commentOpen, setCommentOpen] = useState(false); const [comments, setComments] = useState({});
  const [captionOverrides, setCaptionOverrides] = useState(() => { try { return JSON.parse(localStorage.getItem('zaniheza-caption-overrides') || '{}'); } catch { return {}; } });
  const overrideOf = (p) => { const o = captionOverrides[p.url]; return typeof o === 'string' ? { caption: o } : (o || {}); };
  const captionOf = (p) => (overrideOf(p).caption ?? p.caption ?? '').trim();
  const cityOf = (p) => (overrideOf(p).city ?? p.city ?? '').trim();
  const [sheetType, setSheetType] = useState(null); // 'video' | 'photo' | 'album'
  const smartTab = (list) => list.some((a) => (a.photos || []).some((x) => isVideo(x.url))) ? 'video' : list.some((a) => (a.photos || []).some((x) => !isVideo(x.url))) ? 'photo' : 'album';
  const [tab, setTab] = useState(() => smartTab(albums));
  const tabTouched = useRef(false);
  const chooseTab = (t) => { tabTouched.current = true; setTab(t); };
  const [upCaption, setUpCaption] = useState(''); const [upCity, setUpCity] = useState(''); const [upActivity, setUpActivity] = useState('');
  const [upFiles, setUpFiles] = useState([]); const [upBusy, setUpBusy] = useState(false); const [upMsg, setUpMsg] = useState('');
  async function saveUpload() {
    if (!upActivity) { setUpMsg('Pick the activity this shows — ZaNiheza videos showcase activities, travel and social moments.'); return; }
    if (!upCaption.trim()) { setUpMsg('Add a caption: what are you doing, where, with who?'); return; }
    if (!upCity.trim()) { setUpMsg('Add the city or place.'); return; }
    if (!upFiles.length) { setUpMsg('Choose a file first.'); return; }
    setUpBusy(true); setUpMsg('');
    try {
      const urls = [];
      for (const f of upFiles) urls.push(await uploadImage(f, `members/${user.id}`));
      const entries = urls.map((url) => ({ url, caption: upCaption.trim(), city: upCity.trim(), activity: upActivity }));
      const real = data.filter((a) => a.id !== 'charles-videos');
      const title = sheetType === 'album' ? (upCaption.trim() || 'New album') : sheetType === 'video' ? 'My videos' : 'My photos';
      const existing = sheetType === 'album' ? null : real.find((a) => a.title === title);
      const saved = existing
        ? await saveAlbum({ ...existing, photos: [...(existing.photos || []), ...entries] })
        : await saveAlbum({ owner_id: user.id, title, photos: entries, sort_order: real.length });
      const next = existing ? data.map((x) => x.id === saved.id ? saved : x) : [...data, saved];
      setLocal(next);
      onMediaChange?.();
      await syncGallery(user.id, host?.id, next.flatMap((x) => (x.photos || []).map((y) => y.url)), profile?.featured_photo || host?.featured_photo).catch(() => {});
      setSheet(false); setUpCaption(''); setUpCity(''); setUpActivity(''); setUpFiles([]); chooseTab(sheetType === 'album' ? 'album' : sheetType); setSheetType(null);
    } catch (x) { setUpMsg(`Upload failed: ${x.message}`); }
    setUpBusy(false);
  }
  const data = local || albums;
  const list = data.filter((a) => (a.photos || []).length);
  // Smart default until the person taps a tab: videos first, then photos, then albums.
  useEffect(() => { if (!tabTouched.current) setTab(smartTab(list)); }, [albums]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownList = tab === 'album' ? list : list
    .map((a) => ({ ...a, filtered: true, photos: a.photos.filter((x) => tab === 'video' ? isVideo(x.url) : !isVideo(x.url)) }))
    .filter((a) => a.photos.length);
  // Owner = signed in as the profile owner. Visitors/signed-out see share only, never the plus.
  const isOwner = !!user && (ownerId ? user.id === ownerId : list.some((a) => a.owner_id === user.id));
  const addParam = params.get('add');
  const addNonce = params.get('t');
  useEffect(() => {
    if (isOwner && ['video', 'photo', 'album'].includes(addParam)) { setSheet(true); setSheetType(addParam); chooseTab(addParam === 'album' ? 'album' : addParam); }
  }, [isOwner, addParam, addNonce]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length && !isOwner) return null;
  return (
    <section className="albums" aria-label="Photo albums">
      <div className="profile-tabs" role="tablist" aria-label="Profile media">
        <button type="button" role="tab" aria-label="Videos" aria-selected={tab === 'video'} className={tab === 'video' ? 'is-active' : ''} onClick={() => chooseTab('video')}><PictoVideo /></button>
        <button type="button" role="tab" aria-label="Photos" aria-selected={tab === 'photo'} className={tab === 'photo' ? 'is-active' : ''} onClick={() => chooseTab('photo')}><PictoPhoto /></button>
        <button type="button" role="tab" aria-label="Albums" aria-selected={tab === 'album'} className={tab === 'album' ? 'is-active' : ''} onClick={() => chooseTab('album')}><PictoAlbum /></button>
      </div>
      <button type="button" className="profile-share" aria-label="Share profile" onClick={() => navigator.share ? navigator.share({ title: 'ZaNiheza profile', url: location.href }) : navigator.clipboard?.writeText(location.href)}><PictoShare /></button>
      {isOwner && <button type="button" className="profile-plus" aria-label="Add to your profile" onClick={() => setSheet(!sheet)}><PictoPlus /></button>}
      {sheet && <div className="plus-sheet" role="dialog" aria-label="Add to your profile"><b>Add to your profile</b>
        {!sheetType ? <div className="plus-sheet__opts">
          <button type="button" onClick={() => setSheetType('video')}><PictoVideo /><span>Video</span></button>
          <button type="button" onClick={() => setSheetType('photo')}><PictoPhoto /><span>Photo</span></button>
          <button type="button" onClick={() => setSheetType('album')}><PictoAlbum /><span>Album</span></button>
        </div> : <div className="plus-sheet__form">
          <p className="small muted" style={{ margin: 0 }}>Show the activity, the place, the people. ZaNiheza is for travel and social moments, not anything-goes posting. Posts that break the community rules can be reported and removed.</p>
          <label>Activity / vibe (required)
            <select value={upActivity} onChange={(e) => setUpActivity(e.target.value)} required>
              <option value="">What does this show?</option>
              {['Nightlife','Food','Culture','Coffee','Hiking','Posh','Creators','Trip / travel moment','Event / meetup'].map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label>{sheetType === 'album' ? 'Album name / description' : 'Caption'} (required)<input value={upCaption} onChange={(e) => setUpCaption(e.target.value)} maxLength={120} placeholder="What are you doing, where, with who?" required /></label>
          <label>City / place (required)<input value={upCity} onChange={(e) => setUpCity(e.target.value)} maxLength={60} placeholder="e.g. Kigali, Lagos, Vancouver" required /></label>
          <label className="btn btn--outline btn--small" style={{ cursor: 'pointer', textAlign: 'center' }}>{upFiles.length ? `${upFiles.length} file${upFiles.length > 1 ? 's' : ''} chosen` : `Choose ${sheetType === 'video' ? 'video' : 'photos'}`}
            <input type="file" hidden multiple={sheetType !== 'video'} accept={sheetType === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp,video/mp4,video/webm'} onChange={(e) => setUpFiles([...(e.target.files || [])])} /></label>
          {upMsg && <p className="form-error" role="alert" style={{ margin: 0 }}>{upMsg}</p>}
          <div style={{ display: 'flex', gap: '.6rem' }}>
            <button type="button" className="btn btn--outline btn--small" onClick={() => setSheetType(null)}>Back</button>
            <p className="small muted">Music coming soon. Your video sound stays yours for now.</p><button type="button" className="btn btn--amber btn--small" disabled={upBusy || !upFiles.length || !upActivity || !upCaption.trim() || !upCity.trim()} onClick={saveUpload}>{upBusy ? 'Saving…' : 'Add to my profile'}</button>
          </div>
        </div>}
      </div>}
      {!list.length && isOwner && <p className="small muted">Tap the amber + to add your first video, photo, or album.</p>}
      {!!list.length && !shownList.length && <p className="small muted">{tab === 'video' ? 'No videos yet.' : tab === 'photo' ? 'No photos yet.' : 'No albums yet.'}{isOwner ? ' Tap the amber + to add one.' : ''}</p>}
      {shownList.map((a) => {
        const shown = all[a.id] ? a.photos : a.photos.slice(0, 4);
        return (
          <div key={a.id} className="album">
            <h2 className="album__title">{a.title}</h2>
            <div className="album__grid">
              {shown.map((p, i) => (
                <button key={p.url} type="button" className="album__photo" onClick={() => setOpen({ album: a, index: i })} aria-label={captionOf(p) || `Photo ${i + 1}`}>
                  <Media p={p} />{isVideo(p.url) && <span className="album__play">▶</span>}{(captionOf(p) || cityOf(p)) && <span className="album__caption">{[captionOf(p), cityOf(p)].filter(Boolean).join(' · ')}</span>}
                </button>
              ))}
            </div>
            {a.photos.length > 4 && !all[a.id] && <button type="button" className="btn btn--text" onClick={() => setAll((x) => ({ ...x, [a.id]: true }))}>See all {a.photos.length} {tab === 'video' ? 'videos' : 'photos'}</button>}
          </div>
        );
      })}
      {open ? (() => { const a = open.album; const orig = data.find((x) => x.id === a.id) || a; const p = a.photos[open.index]; if (!p) return null; const go = (d) => setOpen({ album: a, index: (open.index + d + a.photos.length) % a.photos.length }); const persist = async (photos) => { const removed = a.photos.filter((y) => !photos.some((z) => z.url === y.url)).map((y) => y.url); const merged = (orig.photos || []).filter((y) => !removed.includes(y.url)).map((y) => photos.find((z) => z.url === y.url) || y); if (a.id === 'charles-videos') { const next = { ...captionOverrides }; photos.forEach((y) => { next[y.url] = { caption: y.caption || '', city: y.city || '' }; }); setCaptionOverrides(next); try { localStorage.setItem('zaniheza-caption-overrides', JSON.stringify(next)); } catch {} setLocal(data.map((x) => x.id === a.id ? { ...x, photos: merged } : x)); return; } const saved = await saveAlbum({ ...orig, photos: merged }); const next = data.map((x) => x.id === a.id ? saved : x); setLocal(next); await syncGallery(user.id, host?.id, next.flatMap((x) => x.photos.map((y) => y.url)), profile?.featured_photo || host?.featured_photo); }; return (
        <div className="photo-full" role="dialog" aria-label="Photo full view">
          <button type="button" className="photo-full__close" aria-label="Close" onClick={() => setOpen(null)}>×</button>
          <Media p={p} full />{(captionOf(p) || cityOf(p)) && <div className="photo-full__caption">{captionOf(p)}{cityOf(p) && <span className="photo-full__city">📍 {cityOf(p)}</span>}</div>}
          {a.photos.length > 1 && <><button type="button" className="photo-full__nav photo-full__nav--prev" aria-label="Previous photo" onClick={() => go(-1)}>‹</button><button type="button" className="photo-full__nav photo-full__nav--next" aria-label="Next photo" onClick={() => go(1)}>›</button></>}
          <div className="photo-full__bar"><span>{open.index + 1} / {a.photos.length}</span>
            <span className="interact-bar">
              <button type="button" aria-label="Like" aria-pressed={!!liked[p.url]} onClick={() => setLiked(x=>({...x,[p.url]:!x[p.url]}))}><PictoHeart /></button>
              <button type="button" aria-label="Comment" onClick={() => setCommentOpen(!commentOpen)}><PictoComment /></button>
              <button type="button" aria-label="Share" onClick={() => navigator.share ? navigator.share({title:captionOf(p)||'ZaNiheza',url:location.href}) : navigator.clipboard?.writeText(location.href)}><PictoShare /></button>
              <button type="button" aria-label="Save" aria-pressed={!!saved[p.url]} onClick={() => setSaved(x=>({...x,[p.url]:!x[p.url]}))}><PictoSave /></button>
            </span>
            {isOwner && <button type="button" className="photo-full__edit" onClick={() => setEditing(!editing)}><PictoEdit /> Edit</button>}</div>
          {commentOpen && <div className="photo-full__actions"><input aria-label="Add a comment" placeholder="Add a comment" onKeyDown={(e)=>{if(e.key==='Enter'&&e.target.value.trim()){setComments(x=>({...x,[p.url]:[...(x[p.url]||[]),e.target.value.trim()]}));e.target.value='';}}} />{(comments[p.url]||[]).map((c,i)=><p key={i} style={{margin:0}}>{c}</p>)}</div>}
          {editing && <div className="photo-full__actions">
            {a.id !== 'charles-videos' && <button type="button" className="btn btn--amber btn--small" onClick={async () => { await syncGallery(user.id, host?.id, data.flatMap((x) => x.photos.map((y) => y.url)), p.url); refresh(); }}>Make main photo</button>}
            <input aria-label="Description" defaultValue={captionOf(p)} maxLength={120} placeholder="Where are you? What are you doing?" onBlur={(e) => persist(a.photos.map((y,k)=>k===open.index?{...y,caption:e.target.value,city:cityOf(p)}:y))} />
            <input aria-label="City" defaultValue={cityOf(p)} maxLength={60} placeholder="City" onBlur={(e) => persist(a.photos.map((y,k)=>k===open.index?{...y,caption:captionOf(p),city:e.target.value}:y))} />
            {a.id !== 'charles-videos' && <ConfirmButton question="Delete this photo?" yes="Delete photo" no="Keep it" onConfirm={async () => { await persist(a.photos.filter((_,k)=>k!==open.index)); setOpen(null); }}><PictoDelete /> Delete photo</ConfirmButton>}
          </div>}
        </div> ); })() : null}
      {isOwner && tab === 'photo' && shownList.some((a) => a.photos.length) && <button type="button" className="btn btn--outline btn--small" onClick={() => setManage(!manage)}>{manage ? 'Close manage photos' : 'Manage photos'}</button>}
      {manage && tab === 'photo' && <AlbumsEditor />}
    </section>
  );
}

// The owner's editor: make albums ("My trip to Rwanda"), add photos, write captions, star the photo for the People card
export function AlbumsEditor() {
  const { user, host, profile, refresh } = useAuth();
  const [albums, setAlbums] = useState(null);
  const [featured, setFeatured] = useState(host?.featured_photo || profile?.featured_photo || null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [view, setView] = useState(null); // {albumId,index}
  const [editing, setEditing] = useState(false);
  const load = () => getAlbums(user.id).then(setAlbums).catch(() => setAlbums([]));
  useEffect(() => { load(); }, [user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function persist(album, next) {
    setMsg('');
    try {
      const saved = await saveAlbum({ ...album, ...next });
      const updated = (albums || []).map((a) => (a.id === saved.id ? saved : a));
      setAlbums(updated);
      await syncGallery(user.id, host?.id, updated.flatMap((a) => a.photos.map((p) => p.url)), featured);
    } catch (x) { setMsg(x.message); }
  }
  async function addDirect(e) {
    const files = [...(e.target.files || [])].slice(0, MAX_PHOTOS);
    e.target.value = '';
    if (!files.length) return;
    setBusy('direct'); setMsg('');
    try {
      const album = await saveAlbum({ owner_id: user.id, title: 'My photos', photos: [], sort_order: 0 });
      const urls = [];
      for (const f of files) urls.push(await uploadImage(f, `members/${user.id}`));
      const saved = await saveAlbum({ ...album, photos: urls.map((url) => ({ url, caption: '' })) });
      setAlbums([saved]);
      await syncGallery(user.id, host?.id, urls, featured || urls[0]);
      if (!featured) setFeatured(urls[0]);
    } catch (x) { setMsg(`Upload failed: ${x.message}`); }
    setBusy('');
  }
  async function create(e) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setMsg('');
    try { const a = await saveAlbum({ owner_id: user.id, title: newTitle, photos: [], sort_order: (albums || []).length }); setAlbums([...(albums || []), a]); setNewTitle(''); } catch (x) { setMsg(x.message); }
  }
  async function add(album, e) {
    const files = [...(e.target.files || [])].slice(0, MAX_PHOTOS - album.photos.length);
    e.target.value = '';
    if (!files.length) return;
    setBusy(album.id); setMsg('');
    try {
      const urls = [];
      for (const f of files) urls.push(await uploadImage(f, `members/${user.id}`));
      await persist(album, { photos: [...album.photos, ...urls.map((url) => ({ url, caption: '' }))] });
    } catch (x) { setMsg(`Upload failed: ${x.message}`); }
    setBusy('');
  }
  async function star(url) {
    setFeatured(url);
    await syncGallery(user.id, host?.id, (albums || []).flatMap((a) => a.photos.map((p) => p.url)), url).catch(() => {});
    refresh();
  }
  const setCaption = (album, i, caption) => setAlbums((list) => list.map((a) => (a.id === album.id ? { ...a, photos: a.photos.map((p, k) => (k === i ? { ...p, caption } : p)) } : a)));

  if (!albums) return <p className="small muted">Loading albums…</p>;
  return (
    <section className="card stack albums-edit">
      <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Photo albums</h2>
      <p className="small muted" style={{ margin: 0 }}>Make an album for each story, like “My trip to Rwanda”. Up to {MAX_PHOTOS} photos each, with a caption if you like. Tap a photo to view it full screen. Edit from there. Only your own real photos, please.</p>
      {albums.map((a) => (
        <div key={a.id} className="albums-edit__album">
          <div className="albums-edit__head">
            <input aria-label="Album name" value={a.title} maxLength={60} onChange={(e) => setAlbums((l) => l.map((x) => (x.id === a.id ? { ...x, title: e.target.value } : x)))} onBlur={() => a.title.trim() && persist(a, { title: a.title })} />
            <ConfirmButton question={`Delete “${a.title}” and its photos?`} yes="Delete album" no="Keep it" onConfirm={async () => { await deleteAlbum(a.id); const rest = albums.filter((x) => x.id !== a.id); setAlbums(rest); syncGallery(user.id, host?.id, rest.flatMap((x) => x.photos.map((p) => p.url)), featured).catch(() => {}); }}>Delete</ConfirmButton>
          </div>
          <div className="albums-edit__grid">
            {a.photos.map((p, i) => (
              <button key={p.url} type="button" className={`album__photo ${featured === p.url ? 'is-featured' : ''}`} onClick={() => { setView({ albumId: a.id, index: i }); setEditing(false); }} aria-label={`View photo ${i + 1}`}>
                <Media p={p} />{featured === p.url && <span>Main photo</span>}
              </button>
            ))}
            {a.photos.length < MAX_PHOTOS && (
              <label className="gallery-edit__add">
                <span>{busy === a.id ? 'Uploading…' : '+ Add photos'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple hidden onChange={(e) => add(a, e)} disabled={busy === a.id} />
              </label>
            )}
          </div>
        </div>
      ))}
      {albums.length === 0 && (
        <label className="btn btn--amber" style={{ justifySelf: 'start', cursor: 'pointer' }}>
          {busy === 'direct' ? 'Uploading…' : '+ Add photos to my gallery'}
          <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple hidden onChange={addDirect} disabled={busy === 'direct'} />
        </label>
      )}
      {albums.length < 10 && (
        <form className="albums-edit__new" onSubmit={create}>
          <input value={newTitle} maxLength={60} onChange={(e) => setNewTitle(e.target.value)} placeholder={albums.length ? 'New album, e.g. My trip to Rwanda' : 'Your first album, e.g. My trip to Rwanda'} aria-label="New album name" />
          <button className="btn btn--outline btn--small" disabled={!newTitle.trim()}>+ New album</button>
        </form>
      )}
      {view && (() => { const a = albums.find((x) => x.id === view.albumId); if (!a || !a.photos[view.index]) return null; const p = a.photos[view.index]; const go = (d) => setView({ albumId: a.id, index: (view.index + d + a.photos.length) % a.photos.length }); return (
        <div className="photo-full" role="dialog" aria-label="Photo full view">
          <button type="button" className="photo-full__close" aria-label="Close" onClick={() => setView(null)}>×</button>
          <Media p={p} full />{p.caption && <div className="photo-full__caption">{p.caption}</div>}
          {a.photos.length > 1 && <><button type="button" className="photo-full__nav photo-full__nav--prev" aria-label="Previous photo" onClick={() => go(-1)}>‹</button><button type="button" className="photo-full__nav photo-full__nav--next" aria-label="Next photo" onClick={() => go(1)}>›</button></>}
          <div className="photo-full__bar">
            <span>{view.index + 1} / {a.photos.length}</span>
            <button type="button" className="photo-full__edit" onClick={() => setEditing(!editing)}><PictoEdit /> Edit photo</button>
          </div>
          {editing && <div className="photo-full__actions">
            <button type="button" className="btn btn--amber btn--small" onClick={() => star(p.url)}>{featured === p.url ? '★ Main photo' : 'Make main photo'}</button>
            <input aria-label="Caption" value={p.caption || ''} maxLength={80} placeholder="Caption (optional)" onChange={(e) => setCaption(a, view.index, e.target.value)} onBlur={() => persist(a, { photos: a.photos })} />
            <ConfirmButton question="Delete this photo?" yes="Delete photo" no="Keep it" onConfirm={async () => { await persist(a, { photos: a.photos.filter((_, k) => k !== view.index) }); setView(null); }}><PictoDelete /> Delete photo</ConfirmButton>
          </div>}
        </div> ); })()}
      {msg && <p className="form-error" role="alert">{msg}</p>}
    </section>
  );
}
