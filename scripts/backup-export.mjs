// Weekly ZaNiheza backup export — run off Supabase, keep last 4.
// Needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in env (never commit them).
// Exports every public table as JSON + storage bucket file lists.
// Usage: node scripts/backup-export.mjs [outDir]
import { mkdir, writeFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY'); process.exit(1); }
const headers = { apikey: key, Authorization: `Bearer ${key}` };
const stamp = new Date().toISOString().slice(0, 10);
const base = process.argv[2] || path.join(process.env.HOME, 'workspace/backups/zaniheza');
const dir = path.join(base, stamp);
await mkdir(dir, { recursive: true });

// Tables via PostgREST OpenAPI spec
const spec = await (await fetch(`${url}/rest/v1/`, { headers })).json();
const tables = Object.keys(spec.paths || {}).map(p => p.slice(1)).filter(t => t && !t.includes('/'));
const manifest = { stamp, tables: {}, buckets: {} };
for (const t of tables) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${url}/rest/v1/${t}?select=*`, { headers: { ...headers, Range: `${from}-${from + 999}` } });
    if (!r.ok) break;
    const batch = await r.json();
    rows.push(...batch);
    if (batch.length < 1000) break;
  }
  await writeFile(path.join(dir, `${t}.json`), JSON.stringify(rows));
  manifest.tables[t] = rows.length;
}
// Storage buckets: file lists (download separately for large media / ID files)
const buckets = await (await fetch(`${url}/storage/v1/bucket`, { headers })).json();
for (const b of Array.isArray(buckets) ? buckets : []) {
  const r = await fetch(`${url}/storage/v1/object/list/${b.name}`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: '', limit: 10000 }),
  });
  const files = r.ok ? await r.json() : [];
  await writeFile(path.join(dir, `storage-${b.name}.json`), JSON.stringify(files));
  manifest.buckets[b.name] = Array.isArray(files) ? files.length : 0;
}
await writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
// Keep last 4 dated exports
const dated = (await readdir(base)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
for (const old of dated.slice(0, -4)) await rm(path.join(base, old), { recursive: true, force: true });
console.log(`Backup ${stamp} -> ${dir}`, manifest);
