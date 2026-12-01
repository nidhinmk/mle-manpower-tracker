// Copies every row of manpower_data.csv and cwa_actuals.csv into the tracker's embedded snapshot (the CSVs are the master copy).
// node sync_snapshot.js <tracker.html> <manpower_data.csv> <cwa_actuals.csv>
const fs = require('fs');
const [, , html, dataCsv, cwaCsv] = process.argv;
const parse = (t) => { const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c; } if (cur || row.length) { row.push(cur); rows.push(row); } return rows.filter((r) => r.some((x) => x.trim())); };
const objs = (file) => { const rows = parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); const head = rows.shift().map((x) => x.trim().toLowerCase()); return rows.map((r) => { const o = {}; head.forEach((k, i) => { o[k] = (r[i] || '').trim(); }); return o; }); };
let h = fs.readFileSync(html, 'utf8');
const OPEN = '<script id="snapshot" type="application/json">';
const a = h.indexOf(OPEN) + OPEN.length, b = h.indexOf('</script>', a);
const snap = JSON.parse(h.slice(a, b));
const before = { entries: Object.keys(snap.entries).length, cwa: Object.keys(snap.cwaEntries || {}).length };
const num = (v) => (v === '' ? 0 : Number(v));
const entries = {};
for (const o of objs(dataCsv)) entries[o.date + '_' + o.shift] = { date: o.date, shift: o.shift, source: o.source, saved_at: o.saved_at, shift_count: num(o.shift_count), orientation: num(o.orientation), called_in: num(o.called_in), sick: num(o.sick), scheduled_off: num(o.scheduled_off) };
// Keep anything only the snapshot has (e.g. timesheet rows), CSV wins where both have a row.
for (const [k, v] of Object.entries(snap.entries)) if (!entries[k]) entries[k] = v;
const cwa = {};
for (const o of objs(cwaCsv)) cwa[o.date + '|' + o.cwa] = { date: o.date, cwa: o.cwa, workers: Number(o.workers), saved_at: o.saved_at || '' };
snap.entries = entries; snap.cwaEntries = cwa; snap.savedAt = new Date().toISOString();
h = h.slice(0, a) + JSON.stringify(snap).replace(/</g, '\\u003c') + h.slice(b);
fs.writeFileSync(html, h);
const last = (m, f) => Object.values(m).map(f).sort().pop();
console.log('entries', before.entries, '->', Object.keys(entries).length, '| last', last(entries, (e) => e.date), '| cwa', before.cwa, '->', Object.keys(cwa).length, '| last', last(cwa, (e) => e.date));
