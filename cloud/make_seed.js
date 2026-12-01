// Splits the local tracker's saved data into one JSON file per cloud document (Cloud/seed/<doc>.json).
// node make_seed.js <Manpower_Tracker.html> <outDir>
const fs = require('fs');
const [, , src, outDir] = process.argv;
const h = fs.readFileSync(src, 'utf8');
const s = JSON.parse(h.match(/<script id="snapshot" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const now = new Date().toISOString();
// The schedule is stored packed online, exactly as the page packs it.
const cm = fs.readFileSync(require('path').join(__dirname, 'cloud_module.js'), 'utf8');
const packCode = cm.split('  // The master schedule is stored packed')[1].split('  function cloudPayload')[0];
const { schPack } = new Function(packCode.slice(packCode.indexOf('\n') + 1) + ';return {schPack}')();
const docs = {
  counts: { entries: s.entries || {} },
  cwa: { cwaEntries: s.cwaEntries || {} },
  clearance: { clr: s.clr || null, clrReadAt: s.clrReadAt || '', clrHistory: s.clrHistory || [] },
  schedule: { sch: schPack(s.sch || null), schReadAt: s.schReadAt || '' },
  calendar: { cal: s.cal || null, calReadAt: s.calReadAt || '' },
  update: { upd: s.upd || null, updReadAt: s.updReadAt || '', schHistory: s.schHistory || {} },
  alignment: { alignReg: s.alignReg || { items: [] } },
  settings: { planChanges: s.planChanges || [], hiddenPanes: s.hiddenPanes || {}, schOverrides: s.schOverrides || {}, schShowClient: !!s.schShowClient },
};
fs.mkdirSync(outDir, { recursive: true });
for (const [k, v] of Object.entries(docs)) {
  const body = Object.assign({}, v, { savedAt: now, savedBy: '' });
  const json = JSON.stringify(body);
  fs.writeFileSync(outDir + '/' + k + '.json', json);
  console.log(k.padEnd(10), json.length, json.length > 250000 ? 'TOO BIG' : 'ok');
}
