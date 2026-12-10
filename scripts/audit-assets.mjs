// Audits every breed named in the Day Pillar library against the portrait files, and lists image sizes.
// Usage: node scripts/audit-assets.mjs
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const day = JSON.parse(readFileSync(join(root, 'server/content/libraries/day.json'), 'utf8')).entries;
const src = readFileSync(join(root, 'src/breeds/manifest.ts'), 'utf8');
const size = (f) => { const b = readFileSync(f);
  if (f.endsWith('.png')) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  const t = b.toString('ascii', 12, 16);
  if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (t === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; };
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const rows = {};
for (const [gz, e] of Object.entries(day)) for (const [sp, name] of [['dog', e.dogMatch], ['cat', e.catMatch]]) { const k = sp + '|' + name; (rows[k] ??= { sp, name, pillars: [] }).pillars.push(gz); }
const alias = Object.fromEntries([...src.matchAll(/'([^']+)':\s*'([^']+)'/g)].map((m) => [m[1].toLowerCase(), m[2]]));
let refs = 0, ok = 0; const missing = [];
console.log('| Species | Breed in library | Day Pillars | Asset | Size | Renders |\n|---|---|---|---|---|---|');
for (const r of Object.values(rows).sort((a, b) => a.sp.localeCompare(b.sp) || a.name.localeCompare(b.name))) {
  const cands = [slug(r.name), alias[r.name.toLowerCase()], alias[slug(r.name)]].filter(Boolean);
  const file = cands.map((c) => `public/assets/breeds/${r.sp}s/${c}.webp`).find((f) => existsSync(join(root, f)));
  refs += r.pillars.length; if (file) ok += r.pillars.length; else missing.push(`${r.sp}: ${r.name} (${r.pillars.length})`);
  console.log(`| ${r.sp} | ${r.name} | ${r.pillars.join(' ')} | ${file ? '`' + file + '`' : '**none**'} | ${file ? size(join(root, file)).join('×') : ''} | ${file ? 'yes' : 'no: generic placeholder'} |`);
}
console.log(`\n${refs} references, ${ok} with artwork, ${refs - ok} without.\nMissing: ${missing.join('; ') || 'none'}`);
console.log('\n| File | Size | Bytes |\n|---|---|---|');
for (const d of ['scenes', 'scenes/bond', 'elements']) for (const f of readdirSync(join(root, 'public/assets', d)).sort()) { const p = join(root, 'public/assets', d, f); if (statSync(p).isDirectory() || f.endsWith('.svg')) continue; console.log(`| \`public/assets/${d}/${f}\` | ${size(p).join('×')} | ${statSync(p).size} |`); }
