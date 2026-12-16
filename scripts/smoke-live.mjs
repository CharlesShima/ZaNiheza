#!/usr/bin/env node
// Live smoke check (Charles, 15 Dec 2026): after every push, confirm the
// public pages answer and the JS/CSS bundles they reference actually load,
// so a blank screen is caught by us, not by a phone.
// Usage: node scripts/smoke-live.mjs [baseUrl]
const base = (process.argv[2] || 'https://zaniheza.com').replace(/\/$/, '');
const pages = ['/', '/me', '/hosts', '/link-up'];
let failed = 0;

async function check(url, label) {
  try {
    const res = await fetch(url, { redirect: 'follow' });
    const body = await res.text();
    const ok = res.status === 200 && body.length > 0;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${label} -> ${res.status}, ${body.length} bytes`);
    if (!ok) failed += 1;
    return ok ? body : '';
  } catch (e) {
    console.log(`FAIL ${label} -> ${e.message}`);
    failed += 1;
    return '';
  }
}

let homeHtml = '';
for (const p of pages) {
  const html = await check(base + p, p);
  if (p === '/') homeHtml = html;
}

// The bundles the homepage HTML points at must exist (stale-index guard).
const assets = [...new Set([...homeHtml.matchAll(/\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)/g)].map((m) => m[0]))];
if (!assets.length) { console.log('FAIL homepage references no JS/CSS assets'); failed += 1; }
for (const a of assets) await check(base + a, a);

// Every route chunk named inside the main bundle must load too, otherwise
// a phone holding this index blank-screens on that route after a deploy.
const mainJs = assets.find((a) => /\/index-[^/]+\.js$/.test(a));
if (mainJs) {
  const bundle = await (await fetch(base + mainJs)).text();
  const chunks = [...new Set([...bundle.matchAll(/assets\/[A-Za-z0-9_-]+\.js/g)].map((m) => '/' + m[0]))];
  console.log(`Checking ${chunks.length} route chunks from ${mainJs}…`);
  for (const c of chunks) await check(base + c, c);
}

console.log(failed ? `\nSMOKE FAILED: ${failed} check(s)` : '\nSMOKE PASSED: all pages, bundles and chunks load');
process.exit(failed ? 1 : 0);
