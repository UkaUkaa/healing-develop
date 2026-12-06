// Verifies every internal href/src in dist resolves to a built file (run after `npm run build`).
import fs from 'node:fs';
import path from 'node:path';

// With the Node adapter the prerendered pages live in dist/client (dist/server is the admin panel runtime).
const DIST = fs.existsSync(path.resolve('dist/client')) ? path.resolve('dist/client') : path.resolve('dist');
const files = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) walk(p); else if (p.endsWith('.html')) files.push(p);
});
walk(DIST);

const exists = (url) => {
  const clean = decodeURIComponent(url.split(/[?#]/)[0]);
  const p = path.join(DIST, clean);
  if (clean.endsWith('/')) return fs.existsSync(path.join(p, 'index.html'));
  return fs.existsSync(p);
};

const broken = new Map();
const anchorsMissing = [];
let count = 0;
for (const f of files) {
  const html = fs.readFileSync(f, 'utf8');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\s(?:href|src|srcset)="([^"]+)"/g)) {
    for (const raw of m[1].split(',').map((s) => s.trim().split(' ')[0])) {
      if (!raw.startsWith('/') || raw.startsWith('//')) {
        if (raw.startsWith('#') && raw.length > 1 && !ids.has(raw.slice(1))) anchorsMissing.push(`${path.relative(DIST, f)} → ${raw}`);
        continue;
      }
      count++;
      if (!exists(raw)) broken.set(raw, path.relative(DIST, f));
    }
  }
}
console.log(`Pages: ${files.length}, internal links/assets checked: ${count}`);
console.log(broken.size ? `BROKEN (${broken.size}):\n` + [...broken].map(([u, f]) => `  ${u}  (in ${f})`).join('\n') : 'No broken internal links.');
console.log(anchorsMissing.length ? `Missing in-page anchors (${anchorsMissing.length}):\n  ` + [...new Set(anchorsMissing)].slice(0, 30).join('\n  ') : 'All in-page anchors resolve.');
process.exitCode = broken.size || anchorsMissing.length ? 1 : 0;
