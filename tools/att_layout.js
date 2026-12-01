// Shows the layout of an attendance workbook's "Manpower" sheet: section headings, people per section, and one day's cells.
// node tools/att_layout.js <unzipped dir> [date YYYY-MM-DD]
const fs = require('fs');
const [, , dir, day] = process.argv;
const rd = (p) => fs.readFileSync(dir + '/' + p, 'utf8');
const dec = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const ss = []; for (const m of rd('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)) ss.push(dec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')).replace(/\s+/g, ' ').trim());
const wb = rd('xl/workbook.xml'), rels = rd('xl/_rels/workbook.xml.rels');
const tag = [...wb.matchAll(/<sheet [^>]*>/g)].map((x) => x[0]).find((t) => /name="Manpower"/.test(t));
const rid = tag.match(/r:id="([^"]+)"/)[1];
const target = rels.match(new RegExp('Id="' + rid + '"[^>]*Target="([^"]+)"'))?.[1] || rels.match(new RegExp('Target="([^"]+)"[^>]*Id="' + rid + '"'))[1];
const x = rd('xl/' + target.replace(/^\/?xl\//, ''));
const colNum = (s) => { let n = 0; for (const c of s) n = n * 26 + c.charCodeAt(0) - 64; return n; };
const rows = [];
for (const r of x.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
  const o = { r: +r[1], c: {} };
  for (const c of r[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const t = (c[2].match(/t="(\w+)"/) || [])[1]; let v = ((c[3] || '').match(/<v>([\s\S]*?)<\/v>/) || [])[1];
    if (t === 's' && v != null) v = ss[+v]; else if (v != null) v = dec(v);
    if (v != null && v !== '') o.c[colNum(c[1])] = v;
  }
  rows.push(o);
}
// Date columns from row 4.
const hdr = rows.find((o) => o.r === 4);
const dateCol = {}; for (const [c, v] of Object.entries(hdr.c)) { const n = Number(v); if (n > 40000) dateCol[new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().slice(0, 10)] = +c; }
const dc = day ? dateCol[day] : null;
let section = '(top)'; const secs = [];
for (const o of rows) {
  if (o.r <= 5) continue;
  const a = (o.c[1] || '').trim(), cls = o.c[3] || '', crew = o.c[6] || '';
  const has = Object.keys(o.c).some((c) => +c >= 7);
  if (a && !cls && !crew && (/^[A-Z0-9 &\/\-()]+$/.test(a) || !has)) { section = a; secs.push({ name: a, row: o.r, n: 0, sample: [] }); continue; }
  if (!a) continue;
  if (!secs.length) secs.push({ name: '(top)', row: o.r, n: 0, sample: [] });
  const s = secs[secs.length - 1]; s.n++;
  if (s.sample.length < 3) s.sample.push(a + ' [' + cls + '|' + (o.c[2] || '') + '|' + crew + ']' + (dc ? ' ' + day + '=' + (o.c[dc] ?? '') : ''));
}
console.log('date columns', Object.keys(dateCol)[0], '->', Object.keys(dateCol).slice(-1)[0], dc ? '| ' + day + ' col ' + dc : '');
for (const s of secs) console.log('row', s.row, '|', s.name, '|', s.n, 'people |', s.sample.join(' ; '));
