// Wraps the cloud page in a full document with a stand-in window.claude (in-memory db, user, downloads) for local testing.
// node make_cloud_test.js <cloud.html> <seedDir> <out.html>
const fs = require('fs');
const [, , page, seedDir, out] = process.argv;
const seed = {};
for (const f of fs.readdirSync(seedDir)) seed[f.replace('.json', '')] = JSON.parse(fs.readFileSync(seedDir + '/' + f, 'utf8'));
const mock = `<script>
(function () {
  const store = new Map(); const subs = new Map();
  const SEED = ${JSON.stringify(seed).replace(/</g, '\\u003c')};
  for (const k in SEED) store.set('tracker/' + k, SEED[k]);
  const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
  const snap = (p) => { const v = store.get(p); const d = v === undefined ? undefined : deepFreeze(JSON.parse(JSON.stringify(v))); return { id: p.split('/').pop(), exists: v !== undefined, data: () => d, metadata: { fromCache: false, hasPendingWrites: false } }; };
  window.__writes = []; window.__saved = [];
  const db = { doc: (p) => ({ path: p,
    get: async () => snap(p),
    set: async (d) => { if (window.__denyWrites && window.__denyWrites.test(p)) throw { code: 'invalid_argument', message: 'denied' }; store.set(p, JSON.parse(JSON.stringify(d))); window.__writes.push(p); (subs.get(p) || []).forEach((f) => setTimeout(() => f(snap(p)), 5)); },
    onSnapshot: (next) => { if (!subs.has(p)) subs.set(p, []); subs.get(p).push(next); setTimeout(() => next(snap(p)), 30); return () => {}; },
  }) };
  window.__store = store;
  window.__remote = (p, d) => { store.set(p, d); (subs.get(p) || []).forEach((f) => f(snap(p))); };
  const user = { id: async () => 'u1', can: async () => true, canEdit: async () => window.__admin !== false, profiles: async (ids) => Object.fromEntries([].concat(ids).map((i) => [i, { id: i, name: i === 'u2' ? 'Colleague' : 'Tester' }])) };
  const downloads = { save: async (r) => { window.__saved.push({ filename: r.filename, size: r.data.size || r.data.length }); return { status: 'saved' }; } };
  window.claude = { use: (n) => Promise.resolve(n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? downloads : null) };
})();
</script>`;
const body = fs.readFileSync(page, 'utf8');
fs.writeFileSync(out, '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + mock + body + '</body></html>');
console.log('test page', out);
