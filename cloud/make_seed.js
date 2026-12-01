// Splits the local tracker's saved data into one JSON file per cloud document (Cloud/seed/<doc>.json).
// node make_seed.js <Manpower_Tracker.html> <outDir>
const fs = require('fs');
const [, , src, outDir] = process.argv;
const h = fs.readFileSync(src, 'utf8');
const s = JSON.parse(h.match(/<script id="snapshot" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const now = new Date().toISOString();
const docs = {
  counts: { entries: s.entries || {} },
  cwa: { cwaEntries: s.cwaEntries || {} },
  clearance: { clr: s.clr || null, clrReadAt: s.clrReadAt || '', clrHistory: s.clrHistory || [] },
  schedule: { sch: s.sch || null, schReadAt: s.schReadAt || '' },
  calendar: { cal: s.cal || null, calReadAt: s.calReadAt || '' },
  update: { upd: s.upd || null, updReadAt: s.updReadAt || '', schHistory: s.schHistory || {} },
  settings: { planChanges: s.planChanges || [], hiddenPanes: s.hiddenPanes || {}, schOverrides: s.schOverrides || {}, schShowClient: !!s.schShowClient },
};
fs.mkdirSync(outDir, { recursive: true });
for (const [k, v] of Object.entries(docs)) {
  const body = Object.assign({}, v, { savedAt: now, savedBy: '' });
  const json = JSON.stringify(body);
  fs.writeFileSync(outDir + '/' + k + '.json', json);
  console.log(k.padEnd(10), json.length, json.length > 250000 ? 'TOO BIG' : 'ok');
}
