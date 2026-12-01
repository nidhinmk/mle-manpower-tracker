// Embeds a clearance sheet in the tracker's snapshot, the same way the tracker does when the sheet is read.
// node embed_clr.js <tracker.html> <sheet.xlsx> <fileName> <dateIso>
const fs = require('fs');
const [, , html, sheet, fileName, date] = process.argv;
let h = fs.readFileSync(html, 'utf8');
const part = (a, b) => h.split(a)[1].split(b)[0];
const { parseClearance, clrCounts } = new Function(
  part('// ==TIMESHEET-PARSER-START==', '// ==TIMESHEET-PARSER-END==') +
  part('// ==CLEARANCE-PARSER-START==', '// ==CLEARANCE-PARSER-END==') +
  ';return {parseClearance, clrCounts: typeof clrCounts === "function" ? clrCounts : null}')();
const OPEN = '<script id="snapshot" type="application/json">';
const a = h.indexOf(OPEN) + OPEN.length, b = h.indexOf('</script>', a);
const snap = JSON.parse(h.slice(a, b));
const buf = fs.readFileSync(sheet);
parseClearance(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), date).then((d) => {
  const P = d.people;
  const counts = clrCounts ? clrCounts(d) : {
    people: P.length, letter: P.filter((p) => p.letter).length, booked: P.filter((p) => p.orientation && p.letter).length,
    loto: P.filter((p) => p.lotoOk).length, mill: P.filter((p) => p.millOk).length, welcome: P.filter((p) => p.welcomeOk).length };
  const sum = Object.assign({ date, file: fileName }, counts);
  snap.clr = d;
  snap.clrReadAt = new Date().toISOString();
  snap.clrHistory = (snap.clrHistory || []).filter((x) => x.date !== date).concat([sum]).sort((x, y) => (x.date < y.date ? -1 : 1));
  snap.savedAt = new Date().toISOString();
  h = h.slice(0, a) + JSON.stringify(snap).replace(/</g, '\\u003c') + h.slice(b);
  fs.writeFileSync(html, h);
  console.log('embedded', JSON.stringify(sum), '| clrCounts from page:', !!clrCounts);
});
