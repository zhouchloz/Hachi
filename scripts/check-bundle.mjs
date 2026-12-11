// Fails if the production bundle contains protected library text or anything that looks like a secret.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(join(root, 'dist')).filter((f) => /\.(js|css|html|json|map|txt)$/.test(f));
const bundle = files.map((f) => readFileSync(f, 'utf8')).join('\n');
const lib = (n) => JSON.parse(readFileSync(join(root, 'server/content', n), 'utf8'));
const needles = [];
for (const k of ['year', 'month', 'day', 'hour']) for (const e of Object.values(lib(`libraries/${k}.json`).entries)) { const t = e.text ?? e.interpretation; needles.push([`${k} ${e.ganzhi}`, t.slice(40, 100)]); if (e.archetypeTitle) needles.push([`month title ${e.ganzhi}`, e.archetypeTitle]); }
for (const e of lib('compatibility.json').archetypes) for (const f of ['tagline', 'selection_guidance', 'how_pet_sees_you', 'where_you_may_clash', 'relationship_advice']) needles.push([`compat ${e.id} ${f}`, e[f].slice(0, 60)]);
const leaks = needles.filter(([, n]) => n.length >= 12 && bundle.includes(n)).map(([w]) => w);
const secrets = [/sk_(live|test)_[A-Za-z0-9]{8,}/, /whsec_[A-Za-z0-9]{8,}/, /service_role/, /SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY|sb_secret_|STRIPE_SECRET_KEY|RECOVERY_CODE_SECRET/, /eyJhbGciOi[A-Za-z0-9_-]{20,}/].filter((r) => r.test(bundle)).map(String);
const serverCode = /inpage-server|MemoryStore|applyPaymentEvent/.test(bundle);
console.log(`checked ${files.length} files, ${needles.length} library snippets`);
if (leaks.length || secrets.length || serverCode) { console.error('FAIL', { leaks: leaks.slice(0, 10), leakCount: leaks.length, secrets, serverCode }); process.exit(1); }
console.log('OK: no library text, no secrets, no server code in dist/');
