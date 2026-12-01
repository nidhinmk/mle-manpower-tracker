// Same as ts_compare.js, but with section rules for the new attendance layout ("A SHIFT DAYS" … day; "B SHIFT"/"C SHIFT" after them = nights;
// "Instrumentation X shift" = CELCO instrumentation, reported apart). node tools/ts_compare2.js <tracker.html> <attendance.xlsx> <counts.json> [from]
const fs = require('fs');
const [, , html, file, countsJson, from] = process.argv;
const h = fs.readFileSync(html, 'utf8');
let src = h.split('// ==TIMESHEET-PARSER-START==')[1].split('// ==TIMESHEET-PARSER-END==')[0];
const a = "      if (!counting) { if (up === 'A SHIFT') counting = true; continue; }\n      if (up === 'NIGHTS') { shift = 'night'; continue; }\n      if (up === 'INSTRUMENTATION') { shift = 'day'; continue; }\n      if (/^(INSTRUMENTATION )?[ABC] SHIFT$/.test(up) || !name) continue;";
if (!src.includes(a)) throw new Error('parser text changed');
src = src.replace(a, "      if (/^[ABC] SHIFT DAYS$/.test(up)) { counting = true; shift = 'day'; inst = false; continue; }\n      if (!counting) continue;\n      if (/^[ABC] SHIFT( NIGHTS?)?$/.test(up) || up === 'NIGHTS') { shift = 'night'; inst = false; continue; }\n      if (/^INSTRUMENTATION [ABC] SHIFT$/.test(up)) { inst = true; shift = 'day'; continue; }\n      if (!name) continue;\n      const sh = inst ? (/night shift/i.test(name) ? 'inst_night' : 'inst_day') : shift;")
  .replace("let counting = false, shift = 'day', people = 0;", "let counting = false, shift = 'day', people = 0, inst = false;")
  .replace("        if (cat === 'review') { review.push({ date, shift, name", "        if (cat === 'review') { review.push({ date, shift: sh, name")
  .replace("        const s = (d[shift] = d[shift] || {});", "        const s = (d[sh] = d[sh] || {});");
const { parseTimesheet } = new Function(src + ';return {parseTimesheet}')();
const d0 = JSON.parse(fs.readFileSync(countsJson, 'utf8')); const entries = d0.entries;
const b = fs.readFileSync(file);
parseTimesheet(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).then((t) => {
  const dates = Object.keys(t.byDate).filter((d) => d >= (from || '2026-11-09')).sort();
  console.log('people', t.people, '| review cells', t.review.length, '| last date with data', Object.keys(t.byDate).sort().pop());
  const f = (o) => (o ? [o.shift_count, o.orientation, o.called_in, o.sick, o.scheduled_off].map((v) => String(v || 0).padStart(3)).join('') : '   -  -  -  -  -');
  console.log('date       | ATT day cnt ori off sick rot | night               | inst d/n | TRACKER day cnt ori off sick | night       | on site att / trk / diff');
  for (const d of dates) {
    const A = t.byDate[d], e = { day: entries[d + '_day'], night: entries[d + '_night'] };
    const bog = (o) => (o ? (o.shift_count || 0) + (o.orientation || 0) : 0);
    const att = bog(A.day) + bog(A.night), tr = bog(e.day) + bog(e.night), ins = bog(A.inst_day) + bog(A.inst_night);
    console.log(d, '|', f(A.day), '|', f(A.night), '|', String(bog(A.inst_day)).padStart(3), String(bog(A.inst_night)).padStart(3), '|', f(e.day).slice(0, 12), '|', f(e.night).slice(0, 12), '|', att, '/', tr, '/', (att - tr > 0 ? '+' : '') + (att - tr), e.day ? e.day.source : '');
  }
  const rv = {}; t.review.forEach((r) => { const k = r.text.slice(0, 30); rv[k] = (rv[k] || 0) + 1; }); console.log('review texts', JSON.stringify(rv).slice(0, 600));
});
