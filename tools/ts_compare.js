// Reads an attendance workbook with the tracker's own timesheet reader and compares each day with counts already in the tracker.
// node tools/ts_compare.js <tracker.html> <attendance.xlsx> [counts.json from the online tracker] [fromDate]
const fs = require('fs');
const [, , html, file, countsJson, from] = process.argv;
const h = fs.readFileSync(html, 'utf8');
const part = (a, b) => h.split(a)[1].split(b)[0];
const { parseTimesheet } = new Function(part('// ==TIMESHEET-PARSER-START==', '// ==TIMESHEET-PARSER-END==') + ';return {parseTimesheet}')();
let entries;
if (countsJson) { const d = JSON.parse(fs.readFileSync(countsJson, 'utf8')); entries = (d.data || d).entries || d.entries; }
else entries = JSON.parse(h.match(/<script id="snapshot" type="application\/json">([\s\S]*?)<\/script>/)[1]).entries;
const b = fs.readFileSync(file);
parseTimesheet(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).then((t) => {
  const dates = Object.keys(t.byDate).filter((d) => d >= (from || '2026-11-09')).sort();
  console.log('people read', t.people || '?', '| dates with data', Object.keys(t.byDate).length, '| review cells', t.review.length);
  const f = (o) => (o ? [o.shift_count, o.orientation, o.called_in, o.sick].map((v) => String(v || 0).padStart(3)).join('') : '   -  -  -  -');
  console.log('date        | attendance day (cnt ori off sick) night        | tracker now day            night         | on site: att vs tracker');
  for (const d of dates) {
    const a = t.byDate[d], e = { day: entries[d + '_day'], night: entries[d + '_night'] };
    const bog = (o) => (o ? (o.shift_count || 0) + (o.orientation || 0) : 0);
    const att = bog(a.day) + bog(a.night), tr = bog(e.day) + bog(e.night);
    const src = [e.day, e.night].filter(Boolean).map((x) => x.source)[0] || '';
    console.log(d, '|', f(a.day), ' ', f(a.night), ' |', f(e.day), ' ', f(e.night), ' |', String(att).padStart(4), String(tr).padStart(4), (att - tr > 0 ? '+' : '') + (att - tr), src);
  }
});
