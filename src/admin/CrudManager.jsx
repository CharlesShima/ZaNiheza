import { useEffect, useMemo, useState } from 'react';
import { supabase, run } from '../lib/supabase';
import { slugify } from '../lib/format';
import { useAuth } from '../lib/auth';
import { FieldInput, emptyFor } from './Fields';
import ConfirmButton from '../components/ConfirmButton';

export default function CrudManager({ config }) {
  const { table, title, singular, fields, columns, orderBy = 'created_at', ascending = false, select = '*', folder, noAdd = false, intro, idKey = 'id', filter, readOnly = false, enrich, Extra } = config;
  const { isAdmin } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');
  // Shown on the page (browser pop-ups get blocked, which made Save look like it did nothing)
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState(''); const [sort,setSort]=useState({key:'',dir:1});

  const blank = useMemo(() => Object.fromEntries(fields.map((f) => [f.key, emptyFor(f)])), [fields]);

  async function load() {
    setLoading(true);
    try { let q = supabase.from(table).select(select).order(orderBy, { ascending }); if (filter) q = filter(q); let data = await run(q); if (enrich) data = await enrich(data); setRows(data); setError(''); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); setEditing(null); }, [table]);

  async function save(e) {
    e.preventDefault();
    setSaving(true); setSaveError(''); setNotice('');
    const payload = {};
    for (const f of fields.filter((x) => x.type !== 'readonly' && !x.virtual)) {
      let v = editing[f.key];
      if (f.type === 'list' && Array.isArray(v)) v = v.map((s) => s.trim()).filter(Boolean);
      if (f.type === 'slug' && !v) v = slugify(editing[f.from]);
      payload[f.key] = v === '' && ['number', 'relation', 'date', 'datetime'].includes(f.type) ? null : v;
    }
    if ('updated_at' in (editing || {})) payload.updated_at = new Date().toISOString();
    try {
      // .select() so a save the database silently skipped (no permission) is reported, not ignored
      const res = editing.__existing
        ? await run(supabase.from(table).update(payload).eq(idKey, editing[idKey]).select(idKey))
        : await run(supabase.from(table).insert(payload).select(idKey));
      if (!res?.length) throw new Error('Nothing was saved: you may not have permission to change this.');
      const name = editing[columns[0].key] || singular;
      setEditing(null);
      setNotice(`Saved ${name}.`);
      await load();
    } catch (err) {
      setSaveError(err.message);
      window.scrollTo(0, 0);
    } finally { setSaving(false); }
  }

  async function remove(row) {
    const res = await run(supabase.from(table).delete().eq(idKey, row[idKey]).select(idKey));
    if (!res?.length) throw new Error('Not deleted: you may not have permission.');
    setNotice(`Deleted ${row[columns[0].key] || singular}.`);
    await load();
  }

  const shown = rows.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase())).sort((a,b)=>{if(!sort.key)return 0;const c=columns.find(x=>x.key===sort.key);const va=c?.sortValue?c.sortValue(a):a[sort.key];const vb=c?.sortValue?c.sortValue(b):b[sort.key];return String(va??'').localeCompare(String(vb??''),undefined,{numeric:true})*sort.dir;});
  const cell = (row, c) => (c.render ? c.render(row) : String(row[c.key] ?? ''));

  if (editing) {
    return (
      <form className="editor" onSubmit={save}>
        <div className="admin-head">
          <h1>{editing.__existing ? `Edit ${singular}` : `New ${singular}`}</h1>
          <div className="admin-head__actions">
            <button type="button" className="btn btn--outline" onClick={() => { setEditing(null); setSaveError(''); }}>Cancel</button>
            <button className="btn btn--navy" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
        {saveError && <p className="form-error editor-error" role="alert"><b>Not saved.</b> {saveError}</p>}
        {Extra && editing.__existing && <Extra row={editing} reload={async () => { setEditing(null); await load(); }} setNotice={setNotice} />}
        <div className="editor-grid">
          {fields.map((f) => (
            <div key={f.key} className={`field ${f.wide ? 'field--wide' : ''} ${f.type === 'checkbox' ? 'field--check' : ''}`}>
              <label htmlFor={`f-${f.key}`}>{f.label}</label>
              <div id={`f-${f.key}`}>
                <FieldInput
                  field={f}
                  value={editing[f.key]}
                  values={editing}
                  folder={folder || table}
                  onChange={(v) => setEditing((cur) => ({ ...cur, [f.key]: v }))}
                />
              </div>
              {f.help && <small className="help">{f.help}</small>}
            </div>
          ))}
        </div>
        <div className="editor-foot">
          <button type="button" className="btn btn--outline" onClick={() => setEditing(null)}>Cancel</button>
          <button className="btn btn--navy" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    );
  }

  return (
    <div>
      <div className="admin-head">
        <div><h1>{title} <span className="count-pill">{loading ? '…' : rows.length}</span></h1>{intro && <p className="muted" style={{ margin: '.3rem 0 0', maxWidth: '70ch' }}>{intro}</p>}</div>
        <div className="admin-head__actions">
          <input className="search" type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${title}`} />
          {!noAdd && <button className="btn btn--amber" onClick={() => setEditing({ ...blank })}>Add {singular}</button>}
        </div>
      </div>
      {error && <p className="form-error">{error}</p>}
      {notice && <p className="note" role="status">{notice}</p>}
      {loading ? <p>Loading…</p> : shown.length === 0 ? (
        <div className="empty">
          <p>No {title.toLowerCase()} yet.</p>
          {!noAdd && <button className="btn btn--navy" onClick={() => setEditing({ ...blank })}>Add the first {singular}</button>}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr>{columns.map((c) => <th key={c.key}><button type="button" onClick={()=>setSort(x=>({key:c.key,dir:x.key===c.key?-x.dir:1}))}>{c.label} {sort.key===c.key?(sort.dir>0?'▲':'▼'):'↕'}</button></th>)}<th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r[idKey]}>
                  {columns.map((c) => <td key={c.key} data-label={c.label}>{cell(r, c)}</td>)}
                  <td className="row-actions">
                    {!readOnly && <button className="btn btn--small btn--outline" onClick={() => { setSaveError(''); setNotice(''); setEditing({ ...blank, ...r, __existing: true }); }}>Edit</button>}
                    {!readOnly && isAdmin && <ConfirmButton className="btn btn--small btn--text danger" question={`Delete “${r[columns[0].key] || singular}”? This can’t be undone.`} yes="Delete" onConfirm={() => remove(r)}>Delete</ConfirmButton>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
