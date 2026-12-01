// Reads an RKM schedule with the tracker's own parser and saves it into the tracker's saved data, as an upload would.
// node tools/embed_sch.js <tracker.html> <schedule.xlsx>
const fs = require('fs'), path = require('path');
const [, , html, file] = process.argv;
let h = fs.readFileSync(html, 'utf8');
const part = (a, b) => h.split(a)[1].split(b)[0];
const { parseSchedule } = new Function(part('// ==TIMESHEET-PARSER-START==', '// ==TIMESHEET-PARSER-END==') + part('// ==SCHEDULE-PARSER-START==', '// ==SCHEDULE-PARSER-END==') + ';return {parseSchedule}')();
const OPEN = '<script id="snapshot" type="application/json">';
const a = h.indexOf(OPEN) + OPEN.length, b = h.indexOf('</script>', a);
const snap = JSON.parse(h.slice(a, b));
const buf = fs.readFileSync(file);
parseSchedule(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), path.basename(file)).then((s) => {
  snap.sch = s; snap.schReadAt = new Date().toISOString();
  const key = s.dataDate; snap.schHistory = snap.schHistory || {}; snap.schHistory[key] = {};
  for (const x of s.acts) if (x.key) snap.schHistory[key][x.id] = (x.finish || x.start || '').slice(0, 16);
  snap.savedAt = new Date().toISOString();
  h = h.slice(0, a) + JSON.stringify(snap).replace(/</g, '\\u003c') + h.slice(b);
  fs.writeFileSync(html, h);
  console.log('schedule saved: data date', s.dataDate, '|', s.acts.length, 'activities kept');
});
