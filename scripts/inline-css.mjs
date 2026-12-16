// Runs after `vite build`: inlines the built CSS into dist/index.html and
// removes the external stylesheet link, so page styling can never fail as a
// separate request (deploy-window stale-asset unstyled pages, 15 Dec 2026).
// JS stays external. The CSS asset file is left in dist/assets so any old
// cached index still requesting it keeps working.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const indexPath = join(root, 'dist', 'index.html');
let html = readFileSync(indexPath, 'utf8');

const linkRe = /<link[^>]*rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/;
const match = html.match(linkRe);
if (!match) {
  console.error('inline-css: no /assets/*.css stylesheet link found in dist/index.html');
  process.exit(1);
}

const cssPath = join(root, 'dist', match[1]);
const css = readFileSync(cssPath, 'utf8').replace(/<\/style/gi, '<\\/style');
html = html.replace(linkRe, `<style>${css}</style>`);
writeFileSync(indexPath, html);

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log(`inline-css: inlined ${match[1]} (${kb(css.length)}) into dist/index.html (now ${kb(statSync(indexPath).size)})`);
