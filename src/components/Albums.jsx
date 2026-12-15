import { useEffect, useState } from 'react';
import { Lightbox } from './PhotoGallery';
import { uploadImage } from '../lib/supabase';
import { deleteAlbum, getAlbums, saveAlbum, syncGallery } from '../lib/api';
import { useAuth } from '../lib/auth';
import ConfirmButton from './ConfirmButton';
import { PictoAlbum, PictoDelete, PictoEdit, PictoPhoto, PictoPlus, PictoShare, PictoVideo } from './Icons';

const MAX_PHOTOS = 20;

// Someone's albums on their public page: each with a title and photos with captions. Tap a photo for the slider.
export function AlbumsView({ albums = [] }) {
  const { user, host, profile, refresh } = useAuth();
  const [open, setOpen] = useState(null); // { album, index }
  const [all, setAll] = useState({});
  const [editing, setEditing] = useState(false);
  const [manage, setManage] = useState(false);
  const [local, setLocal] = useState(null);
  const data = local || albums;
  const list = data.filter((a) => (a.photos || []).length);
  if (!list.length) return null;
  return (
    <section className="albums" aria-label="Photo albums">
      <div className="profile-tabs" aria-hidden="true"><span><PictoVideo /></span><span className="is-active"><PictoPhoto /></span><span><PictoAlbum /></span></div>
      {user && list.some((a) => a.owner_id === user.id) && <>
        <button type="button" className="profile-share" aria-label="Share profile" onClick={() => navigator.share ? navigator.share({ title: 'ZaNiheza profile', url: location.href }) : navigator.clipboard?.writeText(location.href)}><PictoShare /></button>
        <button type="button" className="profile-plus" aria-label="Add photos" onClick={() => setManage(true)}><PictoPlus /></button>
      </>}
      {list.map((a) => {
        const shown = all[a.id] ? a.photos : a.photos.slice(0, 4);
        return (
          <div key={a.id} className="album">
            <h2 className="album__title">{a.title}</h2>
            <div className="album__grid">
              {shown.map((p, i) => (
                <button key={p.url} type="button" className="album__photo" onClick={() => setOpen({ album: a, index: i })} aria-label={p.caption || `Photo ${i + 1}`}>
                  <img src={p.url} alt={p.caption || ''} loading="lazy" />
                  {p.caption && <span>{p.caption}</span>}
                </button>
              ))}
            </div>
            {a.photos.length > 4 && !all[a.id] && <button type="button" className="btn btn--text" onClick={() => setAll((x) => ({ ...x, [a.id]: true }))}>See all {a.photos.length} photos</button>}
          </div>
        );
      })}
      {open && user?.id === open.album.owner_id ? (() => { const a = data.find((x) => x.id === open.album.id) || open.album; const p = a.photos[open.index]; if (!p) return null; const go = (d) => setOpen({ album: a, index: (open.index + d + a.photos.length) % a.photos.length }); const persist = async (photos) => { const saved = await saveAlbum({ ...a, photos }); const next = data.map((x) => x.id === a.id ? saved : x); setLocal(next); await syncGallery(user.id, host?.id, next.flatMap((x) => x.photos.map((y) => y.url)), profile?.featured_photo || host?.featured_photo); }; return (
        <div className="photo-full" role="dialog" aria-label="Photo full view">
          <button type="button" className="photo-full__close" aria-label="Close" onClick={() => setOpen(null)}>×</button>
          <img src={p.url} alt={p.caption || ''} />
          {a.photos.length > 1 && <><button type="button" className="photo-full__nav photo-full__nav--prev" aria-label="Previous photo" onClick={() => go(-1)}>‹</button><button type="button" className="photo-full__nav photo-full__nav--next" aria-label="Next photo" onClick={() => go(1)}>›</button></>}
          <div className="photo-full__bar"><span>{open.index + 1} / {a.photos.length}</span><button type="button" className="photo-full__edit" onClick={() => setEditing(!editing)}><PictoEdit /> Edit photo</button></div>
          {editing && <div className="photo-full__actions">
            <button type="button" className="btn btn--amber btn--small" onClick={async () => { await syncGallery(user.id, host?.id, data.flatMap((x) => x.photos.map((y) => y.url)), p.url); refresh(); }}>Make main photo</button>
            <input aria-label="Caption" defaultValue={p.caption || ''} maxLength={80} placeholder="Caption (optional)" onBlur={(e) => persist(a.photos.map((y,k)=>k===open.index?{...y,caption:e.target.value}:y))} />
            <ConfirmButton question="Delete this photo?" yes="Delete photo" no="Keep it" onConfirm={async () => { await persist(a.photos.filter((_,k)=>k!==open.index)); setOpen(null); }}><PictoDelete /> Delete photo</ConfirmButton>
          </div>}
        </div> ); })() : open && <Lightbox photos={open.album.photos.map((p) => p.url)} captions={open.album.photos.map((p) => p.caption)} start={open.index} onClose={() => setOpen(null)} label={open.album.title} />}
      {user && list.some((a) => a.owner_id === user.id) && <button type="button" className="btn btn--outline btn--small" onClick={() => setManage(!manage)}>{manage ? 'Close manage photos' : 'Manage photos'}</button>}
      {manage && <AlbumsEditor />}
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
                <img src={p.url} alt={p.caption || ''} loading="lazy" />
                {featured === p.url && <span>Main photo</span>}
              </button>
            ))}
            {a.photos.length < MAX_PHOTOS && (
              <label className="gallery-edit__add">
                <span>{busy === a.id ? 'Uploading…' : '+ Add photos'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => add(a, e)} disabled={busy === a.id} />
              </label>
            )}
          </div>
        </div>
      ))}
      {albums.length === 0 && (
        <label className="btn btn--amber" style={{ justifySelf: 'start', cursor: 'pointer' }}>
          {busy === 'direct' ? 'Uploading…' : '+ Add photos to my gallery'}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={addDirect} disabled={busy === 'direct'} />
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
          <img src={p.url} alt={p.caption || ''} />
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
